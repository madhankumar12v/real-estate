import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const required = ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','YOUTUBE_CLIENT_ID','YOUTUBE_CLIENT_SECRET','YOUTUBE_REFRESH_TOKEN'];
for (const key of required) {
  if (!String(process.env[key] || '').trim()) throw new Error('Missing GitHub Actions secret: ' + key);
}
const base = process.env.SUPABASE_URL.replace(/\/$/, '');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const headers = {
  apikey: serviceKey,
  Authorization: 'Bearer ' + serviceKey,
  'Content-Type': 'application/json',
  Accept: 'application/json'
};
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function db(pathname, options = {}) {
  const response = await fetch(base + '/rest/v1/' + pathname, {
    method: options.method || 'GET',
    headers: { ...headers, ...(options.prefer ? { Prefer: options.prefer } : {}) },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: AbortSignal.timeout(45000)
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) throw new Error(data?.message || data?.hint || 'Supabase request failed (' + response.status + ').');
  return data;
}
async function setQueue(id, fields) {
  return db('youtube_shorts?id=eq.' + encodeURIComponent(id), {
    method: 'PATCH', prefer: 'return=representation', body: fields
  });
}
function run(command, args) {
  execFileSync(command, args, { stdio: 'inherit', maxBuffer: 16 * 1024 * 1024 });
}
function textFileSafe(value, max = 70) {
  return Array.from(String(value || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, max).join('');
}
function wrapText(value, maxChars) {
  const words = Array.from(String(value || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean));
  const lines = [];
  let line = '';
  for (const originalWord of words) {
    let word = originalWord;
    while (word.length > maxChars) {
      const part = word.slice(0, maxChars);
      if (line) { lines.push(line); line = ''; }
      lines.push(part);
      word = word.slice(maxChars);
    }
    if (!word) continue;
    const candidate = line ? line + ' ' + word : word;
    if (candidate.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.join('\\n');
}
function ffmpegPath(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'");
}
async function getYoutubeAccessToken() {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({
      client_id: process.env.YOUTUBE_CLIENT_ID,
      client_secret: process.env.YOUTUBE_CLIENT_SECRET,
      refresh_token: process.env.YOUTUBE_REFRESH_TOKEN,
      grant_type: 'refresh_token'
    }),
    signal: AbortSignal.timeout(30000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) throw new Error(data.error_description || data.error || 'Google could not refresh the YouTube access token.');
  return data.access_token;
}
async function verifyChannel(accessToken) {
  const url = new URL('https://www.googleapis.com/youtube/v3/channels');
  url.searchParams.set('part', 'id,snippet');
  url.searchParams.set('mine', 'true');
  const response = await fetch(url, { headers: { Authorization: 'Bearer ' + accessToken }, signal: AbortSignal.timeout(30000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || 'YouTube could not verify the connected channel.');
  const channel = data.items?.[0];
  if (!channel) throw new Error('The authorized Google account does not have a YouTube channel.');
  const expected = String(process.env.YOUTUBE_CHANNEL_ID || '').trim();
  if (expected && expected !== channel.id) throw new Error('Connected YouTube channel does not match YOUTUBE_CHANNEL_ID. Upload blocked.');
  return channel;
}
async function downloadImage(url, destination) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:') throw new Error('Property photos must use public HTTPS URLs.');
  const response = await fetch(parsed, { signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error('Could not download a property photo (' + response.status + ').');
  const type = (response.headers.get('content-type') || '').toLowerCase();
  if (!type.startsWith('image/')) throw new Error('A property photo URL did not return an image.');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > 12 * 1024 * 1024) throw new Error('A property photo is empty or larger than 12 MB.');
  await writeFile(destination, bytes);
}
async function renderShort(listing, imageRows, directory) {
  const photos = imageRows.slice(0, 6);
  if (photos.length < 2) throw new Error('At least two approved property photos are required to render a Short.');
  await mkdir(directory, { recursive: true });
  for (let i = 0; i < photos.length; i++) {
    const source = path.join(directory, 'source-' + i);
    const target = path.join(directory, 'slide-' + String(i + 1).padStart(2, '0') + '.jpg');
    await downloadImage(photos[i].url, source);
    run('ffmpeg', ['-hide_banner','-loglevel','error','-y','-i',source,'-vf','scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1','-frames:v','1','-q:v','3',target]);
  }

  const place = [listing.locality, listing.city, listing.district].filter(Boolean).join(', ');
  const rate = Number(listing.price_per_sqft) > 0
    ? '₹' + Number(listing.price_per_sqft).toLocaleString('en-IN') + ' / sq.ft.'
    : 'Price on request';
  const title = textFileSafe(listing.title || 'Property for Sale', 42);
  const location = textFileSafe(place || 'Vellore Region', 48);
  const titleFile = path.join(directory, 'title.txt');
  const locationFile = path.join(directory, 'location.txt');
  const rateFile = path.join(directory, 'rate.txt');
  const contactFile = path.join(directory, 'contact.txt');
  await writeFile(titleFile, wrapText(title, 28));
  await writeFile(locationFile, wrapText(location, 36));
  await writeFile(rateFile, wrapText(rate, 30));
  await writeFile(contactFile, wrapText('Enquire: +91 88380 37689', 28));

  const count = photos.length;
  const duration = count * 4;
  const font = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
  const filter = [
    'scale=1080:1920:force_original_aspect_ratio=increase',
    'crop=1080:1920',
    'fps=30',
    'drawtext=fontfile=' + ffmpegPath(font) + ":text='MRSA PROPERTIES':fontcolor=white:fontsize=34:box=1:boxcolor=black@0.42:boxborderw=16:x=40:y=90",
    'drawtext=fontfile=' + ffmpegPath(font) + ':textfile=' + ffmpegPath(titleFile) + ':fontcolor=white:fontsize=46:line_spacing=8:box=1:boxcolor=black@0.55:boxborderw=16:x=(w-text_w)/2:y=h-490',
    'drawtext=fontfile=' + ffmpegPath(font) + ':textfile=' + ffmpegPath(locationFile) + ':fontcolor=white:fontsize=34:line_spacing=6:box=1:boxcolor=black@0.55:boxborderw=14:x=(w-text_w)/2:y=h-335',
    'drawtext=fontfile=' + ffmpegPath(font) + ':textfile=' + ffmpegPath(rateFile) + ':fontcolor=white:fontsize=34:line_spacing=6:box=1:boxcolor=black@0.55:boxborderw=14:x=(w-text_w)/2:y=h-205',
    'drawtext=fontfile=' + ffmpegPath(font) + ':textfile=' + ffmpegPath(contactFile) + ':fontcolor=white:fontsize=30:line_spacing=4:box=1:boxcolor=black@0.55:boxborderw=12:x=(w-text_w)/2:y=h-115',
    'format=yuv420p'
  ].join(',');
  const output = path.join(directory, 'mrsa-property-short.mp4');
  const args = [
    '-hide_banner','-loglevel','error','-y',
    '-framerate','1/4','-start_number','1','-i',path.join(directory,'slide-%02d.jpg'),
    '-f','lavfi','-i','sine=frequency=220:sample_rate=44100:duration='+duration,
    '-f','lavfi','-i','sine=frequency=277.18:sample_rate=44100:duration='+duration,
    '-f','lavfi','-i','sine=frequency=329.63:sample_rate=44100:duration='+duration,
    '-filter_complex',
    '[0:v]' + filter + '[v];[1:a]volume=0.10[a1];[2:a]volume=0.075[a2];[3:a]volume=0.05[a3];[a1][a2][a3]amix=inputs=3:duration=longest,lowpass=f=1800,afade=t=in:st=0:d=1,afade=t=out:st='+Math.max(0,duration-2)+':d=2[a]',
    '-map','[v]','-map','[a]',
    '-t',String(duration),'-r','30',
    '-c:v','libx264','-preset','veryfast','-crf','25','-pix_fmt','yuv420p',
    '-c:a','aac','-b:a','96k','-movflags','+faststart',
    output
  ];
  run('ffmpeg', args);
  return { output, duration, place, rate };
}
async function uploadShort(accessToken, listing, rendered, privacyStatus) {
  const propertyTitle = textFileSafe(listing.title || 'Property for Sale', 55);
  const place = textFileSafe(rendered.place || 'Vellore', 65);
  const title = (propertyTitle + ' | ' + place + ' | MrSa Properties #Shorts').slice(0, 100);
  const propertyType = listing.property_type || 'Property';
  const description = [
    propertyTitle,
    propertyType + ' for sale in ' + place + '.',
    'Rate: ' + rendered.rate,
    Number(listing.area_sqft) > 0 ? 'Area: ' + Number(listing.area_sqft).toLocaleString('en-IN') + ' sq.ft.' : '',
    listing.description ? String(listing.description).slice(0, 700) : '',
    '',
    'வேலூர் மற்றும் சுற்றுப்புறங்களில் உங்கள் அடுத்த சொத்து வாய்ப்பை MrSa Properties உடன் கண்டறியுங்கள்.',
    'மேலும் விவரங்கள் மற்றும் பார்வைக்கு தொடர்புகொள்ளுங்கள்: +91 88380 37689',
    '',
    'Property details are shared as provided in the listing. Please independently verify title, approvals and documents before purchase.',
    '',
    'BUY • SELL • DISCOVER | MrSa Properties',
    'https://mrsa.mrsaproperties.workers.dev/',
    '',
    '#Shorts #MrSaProperties #VelloreRealEstate #PropertyForSale #TamilNaduRealEstate'
  ].filter(Boolean).join('\n').slice(0, 4900);

  const metadata = {
    snippet: {
      title,
      description,
      tags: ['Shorts','MrSa Properties','Vellore Real Estate','Property for Sale','Tamil Nadu Real Estate'],
      categoryId: '22',
      defaultLanguage: 'en'
    },
    status: {
      privacyStatus,
      selfDeclaredMadeForKids: false
    }
  };
  const video = await readFile(rendered.output);
  const boundary = 'mrsa_youtube_' + crypto.randomUUID().replace(/-/g,'');
  const prefix = Buffer.from('--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(metadata) + '\r\n--' + boundary + '\r\nContent-Type: video/mp4\r\nContent-Transfer-Encoding: binary\r\n\r\n');
  const suffix = Buffer.from('\r\n--' + boundary + '--');
  const body = Buffer.concat([prefix, video, suffix]);
  const endpoint = new URL('https://www.googleapis.com/upload/youtube/v3/videos');
  endpoint.searchParams.set('uploadType','multipart');
  endpoint.searchParams.set('part','snippet,status');
  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + accessToken,
        'Content-Type': 'multipart/related; boundary=' + boundary,
        'Content-Length': String(body.length)
      },
      body,
      signal: AbortSignal.timeout(180000)
    });
  } catch (error) {
    error.uncertain = true;
    throw error;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.id) {
    const error = new Error(data.error?.message || 'YouTube did not confirm the video upload (' + response.status + ').');
    if (response.status >= 500 || response.status === 429) error.uncertain = true;
    throw error;
  }
  return { id: data.id, url: 'https://www.youtube.com/shorts/' + data.id };
}

async function claimQueue(job, attempt) {
  const dueBefore = new Date().toISOString();
  return db(
    'youtube_shorts?id=eq.' + encodeURIComponent(job.id) +
    '&status=eq.pending&next_attempt_at=lte.' + encodeURIComponent(dueBefore),
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: {
        status: 'processing',
        attempt_count: attempt,
        processing_started_at: dueBefore,
        last_error: null
      }
    }
  );
}

function nextSundayRun(from = new Date(), lastPublishedAt = null) {
  const india = new Date(from.getTime() + 330 * 60 * 1000);
  const day = india.getUTCDay();
  const days = (7 - day) % 7;
  let target = new Date(Date.UTC(india.getUTCFullYear(), india.getUTCMonth(), india.getUTCDate() + days, 10, 30) - 330 * 60 * 1000);
  if (target <= from) target = new Date(target.getTime() + 7 * 24 * 60 * 60 * 1000);
  if (lastPublishedAt) {
    const cooldownEnd = new Date(new Date(lastPublishedAt).getTime() + 7 * 24 * 60 * 60 * 1000);
    while (target < cooldownEnd) target = new Date(target.getTime() + 7 * 24 * 60 * 60 * 1000);
  }
  return target.toISOString();
}

async function main() {
  const runStartedAt = new Date().toISOString();
  let runStatus = 'success';
  let runMessage = 'Run started.';
  let cooldownPublishedAt = null;
  await db('youtube_automation_settings?id=eq.1', {
    method: 'PATCH', body: { last_run_started_at: runStartedAt, last_run_status: 'running', last_run_message: 'Checking approved properties and the publishing queue.' }
  });
  try {
  const settingsRows = await db('youtube_automation_settings?select=enabled,last_published_at&id=eq.1&limit=1');
  const settings = settingsRows?.[0];
  if (!settings) throw new Error('Run the MrSa YouTube Shorts SQL migration before enabling automation.');
  if (!settings.enabled) {
    runMessage = 'Automation is paused in the admin settings. No listing was processed.';
    console.log('MrSa YouTube Shorts automation is paused in the admin settings. No listing was processed.');
    return;
  }

  // Public publishing is the requested unattended mode; persist it for the admin dashboard too.
  await db('youtube_automation_settings?id=eq.1', {
    method: 'PATCH',
    body: { privacy_status: 'public', updated_at: new Date().toISOString() }
  });

  // Recover only stale processing records as review_required; never auto-upload them again.
  const staleBefore = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  await db('youtube_shorts?status=eq.processing&processing_started_at=lt.' + encodeURIComponent(staleBefore), {
    method: 'PATCH',
    body: { status: 'review_required', processing_started_at: null, last_error: 'A previous runner stopped during processing. Check YouTube Studio before retrying to avoid duplicate uploads.' }
  });

  const enqueue = await db('rpc/enqueue_youtube_shorts', { method: 'POST', body: {} });
  console.log('Queue scan:', JSON.stringify(enqueue));

  await db('youtube_automation_settings?id=eq.1', { method: 'PATCH', body: { last_scan_at: new Date().toISOString() } });

  // A manual workflow dispatch must not bypass the seven-day publishing interval.
  // Use the latest queue publication as the source of truth, including older records.
  const lastPublishedRows = await db('youtube_shorts?select=published_at&status=eq.published&published_at=not.is.null&order=published_at.desc&limit=1');
  const lastPublishedAt = lastPublishedRows?.[0]?.published_at || settings.last_published_at || null;
  cooldownPublishedAt = lastPublishedAt;
  if (lastPublishedAt && Date.now() - new Date(lastPublishedAt).getTime() < 7 * 24 * 60 * 60 * 1000) {
    runMessage = 'Weekly cooldown active. Last Short was published at ' + lastPublishedAt + '; no second Short will be published before seven days.';
    console.log(runMessage);
    return;
  }

  // Inspect a bounded batch. A failed property is recorded and skipped so the next
  // eligible property can still publish during this same weekly run.
  const due = await db('youtube_shorts?select=id,listing_id,attempt_count&status=eq.pending&next_attempt_at=lte.' + encodeURIComponent(new Date().toISOString()) + '&order=created_at.asc&limit=50');
  if (!due?.length) {
    console.log('No due approved property Shorts are waiting.');
    return;
  }

  // Validate OAuth/channel once before claiming any listing.
  const accessToken = await getYoutubeAccessToken();
  const channel = await verifyChannel(accessToken);
  console.log('Verified YouTube channel:', channel.snippet?.title || channel.id);

  let published = false;
  let attempted = 0;
  for (const job of due) {
    const attempt = Number(job.attempt_count || 0) + 1;
    const claimed = await claimQueue(job, attempt);
    if (!claimed?.length) {
      console.log('Skipped queue item already claimed or no longer due:', job.id);
      continue;
    }

    attempted++;
    const directory = await mkdtemp(path.join(os.tmpdir(), 'mrsa-short-'));
    let uploadConfirmed = false;
    try {
      const listings = await db('listings?select=id,title,property_type,city,district,locality,price_per_sqft,area_sqft,description,status&id=eq.' + encodeURIComponent(job.listing_id) + '&limit=1');
      const listing = listings?.[0];
      if (!listing || listing.status !== 'approved') throw new Error('The property is no longer admin-approved. Upload blocked.');

      const images = await db('listing_images?select=url,position&listing_id=eq.' + encodeURIComponent(job.listing_id) + '&url=like.https%3A%2F%2F*&order=position.asc&limit=8');
      const imageRows = (images || []).filter(item => item.url && item.url.startsWith('https://'));
      if (imageRows.length < 2) throw new Error('At least two public HTTPS photos are required. Upload blocked.');

      const rendered = await renderShort(listing, imageRows, directory);
      const result = await uploadShort(accessToken, listing, rendered, 'public');
      uploadConfirmed = true;

      await setQueue(job.id, {
        status: 'published',
        video_id: result.id,
        video_url: result.url,
        privacy_status: 'public',
        published_at: new Date().toISOString(),
        processing_started_at: null,
        last_error: null
      });
      await db('youtube_automation_settings?id=eq.1', { method: 'PATCH', body: { last_published_at: new Date().toISOString() } })
        .catch(error => console.error('Queue confirms publication, but last-published dashboard timestamp could not be updated:', error?.message || error));
      cooldownPublishedAt = new Date().toISOString();
      console.log('Published PUBLIC MrSa Short:', result.url, 'listing:', job.listing_id);
      published = true;
      break; // At most one successful Short per weekly schedule.
    } catch (error) {
      const message = String(error?.message || 'YouTube Shorts automation failed.').slice(0, 1000);
      const uncertain = Boolean(error?.uncertain || uploadConfirmed);
      const retry = !uncertain && attempt < 3;
      const nextStatus = uncertain ? 'review_required' : retry ? 'pending' : 'failed';
      await setQueue(job.id, {
        status: nextStatus,
        next_attempt_at: retry ? new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString() : new Date().toISOString(),
        processing_started_at: null,
        last_error: message
      }).catch(queueError => {
        console.error('Could not update failed queue item; stale-processing recovery will protect it:', queueError?.message || queueError);
      });
      console.error('MrSa Short failed:', message, 'state:', nextStatus, '— continuing to the next eligible property.');
    } finally {
      await rm(directory, { recursive: true, force: true }).catch(() => {});
    }
  }

  if (!published) {
    runMessage = 'No Short published. Queue items attempted: ' + attempted + '. Failures were recorded; the next weekly run will continue with due eligible items.';
    console.log(runMessage);
  } else {
    runMessage = 'One public Short published successfully. Remaining approved properties stay queued for the next weekly slot.';
  }
  } catch (error) {
    runStatus = 'failed';
    runMessage = String(error?.message || 'YouTube automation run failed.').slice(0, 1000);
    throw error;
  } finally {
    await db('youtube_automation_settings?id=eq.1', {
      method: 'PATCH',
      body: {
        last_run_finished_at: new Date().toISOString(),
        last_run_status: runStatus,
        last_run_message: runMessage,
        next_run_at: nextSundayRun(new Date(), cooldownPublishedAt)
      }
    }).catch(error => console.error('Could not save run summary:', error?.message || error));
  }
}
main().catch(error => {
  console.error(error?.message || error);
  process.exitCode = 1;
});
