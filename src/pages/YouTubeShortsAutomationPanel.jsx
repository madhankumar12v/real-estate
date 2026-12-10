import { useEffect, useState } from 'react'
import { Clock3, ExternalLink, Pause, Play, RefreshCw, Youtube, ChevronDown } from 'lucide-react'
import { supabase } from '../lib/supabase'

const PAGE_SIZE = 3
const statusLabel = (status, attempts = 0) => {
  if (status === 'pending' && attempts > 0) return 'Retry scheduled'
  return ({
    pending: 'Waiting',
    processing: 'Creating video',
    published: 'Published',
    failed: 'Failed',
    review_required: 'Needs review',
    rejected: 'Rejected'
  }[status] || status || 'Unknown')
}
const indiaTime = value => value
  ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST'
  : '—'

function nextHourlySlot(from = new Date()) {
  const target = new Date(from)
  target.setUTCMinutes(0, 0, 0)
  target.setUTCHours(target.getUTCHours() + 1)
  return target.toISOString()
}

export default function YouTubeShortsAutomationPanel({ user }) {
  const [settings, setSettings] = useState(null)
  const [posts, setPosts] = useState([])
  const [rotationRows, setRotationRows] = useState([])
  const [counts, setCounts] = useState({ pending: 0, processing: 0, published: 0, failed: 0, rejected: 0, review_required: 0, total: 0 })
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [rotationVisibleCount, setRotationVisibleCount] = useState(PAGE_SIZE)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [connection, setConnection] = useState(null)
  const [checkingConnection, setCheckingConnection] = useState(false)
  const [connectionError, setConnectionError] = useState('')

  const checkYouTubeConnection = async () => {
    setCheckingConnection(true)
    setConnectionError('')
    try {
      const { data, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw sessionError
      if (!data.session?.access_token) throw new Error('Your session has expired. Please sign in again.')
      const response = await fetch('/api/youtube/check-connection', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + data.session.access_token }
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || 'YouTube connection check failed.')
      setConnection(result)
    } catch (err) {
      setConnectionError(err?.message || 'Could not check YouTube connection.')
    } finally {
      setCheckingConnection(false)
    }
  }

  const load = async () => {
    setBusy(true)
    setError('')
    try {
      const statuses = ['pending', 'processing', 'published', 'failed', 'rejected', 'review_required']
      const [settingResult, postsResult, rotationResult, ...countResults] = await Promise.all([
        supabase.from('youtube_automation_settings')
          .select('id,enabled,privacy_status,updated_at,last_run_started_at,last_run_finished_at,last_run_status,last_run_message,last_scan_at,last_published_at,next_run_at')
          .eq('id', 1).maybeSingle(),
        supabase.from('youtube_shorts')
          .select('id,listing_id,status,attempt_count,next_attempt_at,processing_started_at,video_id,video_url,last_error,created_at,updated_at,published_at,listing:listings(title,city,partners(name))')
          .order('created_at', { ascending: false }).range(0, PAGE_SIZE - 1),
        supabase.from('youtube_shorts')
          .select('id,listing_id,status,attempt_count,next_attempt_at,processing_started_at,published_at,last_error,created_at,updated_at,listing:listings(title,city,partners(name))')
          .not('listing_id', 'is', null).order('updated_at', { ascending: false }).limit(1000),
        ...statuses.map(status => supabase.from('youtube_shorts').select('id', { count: 'exact', head: true }).eq('status', status))
      ])
      if (settingResult.error) throw settingResult.error
      if (postsResult.error) throw postsResult.error
      if (rotationResult.error) throw rotationResult.error
      const nextCounts = { pending: 0, processing: 0, published: 0, failed: 0, rejected: 0, review_required: 0, total: 0 }
      statuses.forEach((status, index) => {
        if (countResults[index].error) throw countResults[index].error
        nextCounts[status] = countResults[index].count || 0
        nextCounts.total += nextCounts[status]
      })
      setSettings(settingResult.data)
      setPosts(postsResult.data || [])
      setRotationRows(rotationResult.data || [])
      setRotationVisibleCount(PAGE_SIZE)
      setCounts(nextCounts)
      setHasMore((postsResult.data || []).length === PAGE_SIZE)
    } catch (err) {
      setError(err?.message || 'Could not load YouTube automation. Apply the YouTube Shorts SQL migrations first.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => { load() }, [])

  const loadMore = async () => {
    setLoadingMore(true)
    setError('')
    try {
      const from = posts.length
      const { data, error: queryError } = await supabase.from('youtube_shorts')
        .select('id,listing_id,status,attempt_count,next_attempt_at,processing_started_at,video_url,last_error,created_at,updated_at,published_at,listing:listings(title,city,partners(name))')
        .order('created_at', { ascending: false }).range(from, from + PAGE_SIZE - 1)
      if (queryError) throw queryError
      setPosts(current => [...current, ...(data || [])])
      setHasMore((data || []).length === PAGE_SIZE)
    } catch (err) {
      setError(err?.message || 'Could not load more queue history.')
    } finally {
      setLoadingMore(false)
    }
  }

  const updateSettings = async patch => {
    if (!settings) return
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const { data, error: updateError } = await supabase
        .from('youtube_automation_settings')
        .update({ ...patch, updated_by: user?.id || null, updated_at: new Date().toISOString() })
        .eq('id', 1)
        .select('id,enabled,privacy_status,updated_at,last_run_started_at,last_run_finished_at,last_run_status,last_run_message,last_scan_at,last_published_at,next_run_at')
        .single()
      if (updateError) throw updateError
      setSettings(data)
      setMessage('YouTube automation settings saved.')
    } catch (err) {
      setError(err?.message || 'Could not save YouTube automation settings.')
    } finally {
      setSaving(false)
    }
  }

  const latestPublished = settings?.last_published_at || posts.find(post => post.status === 'published')?.published_at
  const propertyCycles = Object.values((rotationRows || []).reduce((groups, row) => {
    const key = row.listing_id
    if (!groups[key]) groups[key] = {
      listingId: key,
      title: row.listing?.title || 'Property listing',
      city: row.listing?.city || 'Location not available',
      partnerName: row.listing?.partners?.name || '',
      publishedCount: 0,
      latestPublished: null,
      latestQueueRecord: null,
      latestError: null
    }
    const item = groups[key]
    item.partnerName = item.partnerName || row.listing?.partners?.name || ''
    if (row.status === 'published') {
      item.publishedCount += 1
      if (!item.latestPublished || new Date(row.published_at || 0) > new Date(item.latestPublished)) item.latestPublished = row.published_at
    }
    if (!item.latestQueueRecord || new Date(row.updated_at || row.created_at || 0) > new Date(item.latestQueueRecord.updated_at || item.latestQueueRecord.created_at || 0)) {
      item.latestQueueRecord = row
    }
    if (row.last_error && (!item.latestError || new Date(row.updated_at || row.created_at || 0) > new Date(item.latestError.updated_at || item.latestError.created_at || 0))) {
      item.latestError = row
    }
    return groups
  }, {})).sort((a,b) => new Date(b.latestPublished || b.latestQueueRecord?.updated_at || 0) - new Date(a.latestPublished || a.latestQueueRecord?.updated_at || 0) || a.title.localeCompare(b.title))
  const visiblePropertyCycles = propertyCycles.slice(0, rotationVisibleCount)
  const cooldownEnd = value => value ? new Date(new Date(value).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString() : null
  const nextRun = settings?.next_run_at || nextHourlySlot(new Date())

  return <section className="youtube-shorts-panel" aria-label="Automatic YouTube Shorts">
    <div className="youtube-shorts-heading">
      <div><b><Youtube size={17}/> Automatic image-to-Shorts</b><small>Approved property photos are turned into vertical 9:16 videos and queued automatically.</small></div>
      <button className="btn btn-outline" type="button" onClick={load} disabled={busy}><RefreshCw size={14}/>{busy ? 'Refreshing…' : 'Refresh'}</button>
    </div>

    <section className="youtube-connection-card" aria-label="YouTube channel connection">
      <div className="youtube-connection-heading">
        <div><b>YouTube channel connection</b><small>Uses the saved Cloudflare secrets to request a short-lived access token and read your channel. No token values are shown or stored in the dashboard.</small></div>
        <button className="btn btn-outline" type="button" onClick={checkYouTubeConnection} disabled={checkingConnection}><RefreshCw size={14}/>{checkingConnection ? 'Checking…' : 'Check YouTube Connection'}</button>
      </div>
      <div className="youtube-connection-result">
        <span className={'youtube-connection-status '+(connection?.status==='LIVE'?'is-live':connection?'is-warning':'')}>{connection?.status || 'NOT CHECKED'}</span>
        <div>
          <strong>{connection?.channel?.title || (connection?.status==='LIVE'?'YouTube channel verified':'')}</strong>
          <p>{connection?.message || 'Run a check to verify the saved refresh token and channel access.'}</p>
          {connection?.checkedAt && <small>Last checked: {indiaTime(connection.checkedAt)}</small>}
        </div>
      </div>
      {connectionError && <p className="youtube-connection-error" role="alert">{connectionError}</p>}
      <small className="youtube-connection-secrets">Required Cloudflare secrets: YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET and YOUTUBE_REFRESH_TOKEN. YOUTUBE_CHANNEL_ID is optional but recommended to detect connecting the wrong channel. This check does not upload or publish a video.</small>
    </section>

    {error && <p className="social-token-error" role="alert">{error}</p>}
    {message && <p className="youtube-shorts-success" role="status">{message}</p>}

    {settings && <>
      <div className="youtube-shorts-control-row">
        <div className="youtube-shorts-state">
          <strong style={{ color: settings.enabled ? '#18794e' : '#8a5a12' }}>{settings.enabled ? 'AUTOMATION ON' : 'AUTOMATION PAUSED'}</strong>
          <small>One public Short is published per hourly run when an eligible property is available. Approved listings with at least two public HTTPS photos are queued automatically and each property can repeat after its own seven-day cooldown.</small>
        </div>
        <button className={settings.enabled ? 'btn btn-outline' : 'btn btn-primary'} type="button" disabled={saving} onClick={() => updateSettings({ enabled: !settings.enabled })}>
          {settings.enabled ? <><Pause size={15}/> Pause automation</> : <><Play size={15}/> Enable automation</>}
        </button>
      </div>

      <div className="youtube-shorts-schedule">
        <div><small>NEXT AUTOMATION RUN</small><strong>{indiaTime(nextRun)}</strong></div>
        <div><small>LAST SUCCESSFUL PUBLISH</small><strong>{indiaTime(latestPublished)}</strong></div>
        <div><small>LAST RUN FINISHED</small><strong>{indiaTime(settings.last_run_finished_at)}</strong></div>
      </div>

      <div className="youtube-shorts-privacy">Video visibility: <strong>PUBLIC — automatic, no per-video approval</strong></div>
      <p className="youtube-shorts-note">Videos use a branded 9:16 property-photo slideshow, gentle zoom motion, original synthesized background audio, English titles and Tamil-friendly descriptions. No paid AI video service or stock music is used. A failed property is recorded and the runner moves to the next eligible property.</p>

      <div className="youtube-shorts-stats">
        <span><b>{counts.total}</b><small>Total queued</small></span>
        <span><b>{counts.pending}</b><small>Waiting / retry</small></span>
        <span><b>{counts.processing}</b><small>Processing</small></span>
        <span><b>{counts.published}</b><small>Published</small></span>
        <span><b>{counts.failed}</b><small>Failed</small></span>
        <span><b>{counts.rejected}</b><small>Rejected</small></span>
        <span><b>{counts.review_required}</b><small>Needs review</small></span>
      </div>

      <div className="youtube-shorts-run">
        <b>Automation health</b>
        <span className={'youtube-shorts-run-status run-' + (settings.last_run_status || 'never_run')}>{settings.last_run_status === 'success' ? 'Last run successful' : settings.last_run_status === 'failed' ? 'Last run failed' : settings.last_run_status === 'running' ? 'Run in progress' : 'No run recorded yet'}</span>
        <small>Runner result (recorded by publisher): {settings.last_run_status || 'never_run'}</small>
        <small>Started: {indiaTime(settings.last_run_started_at)} · Finished: {indiaTime(settings.last_run_finished_at)}</small>
        <small>Queue last scanned: {indiaTime(settings.last_scan_at)}</small>
        {settings.last_run_message && <p>{settings.last_run_message}</p>}
      </div>

      <div className="youtube-shorts-history youtube-shorts-rotation">
        <div className="youtube-shorts-history-heading"><b>Property-wise 7-day rotation</b><small>{visiblePropertyCycles.length} of {propertyCycles.length} properties shown · latest 1,000 queue records</small></div>
        {visiblePropertyCycles.length ? visiblePropertyCycles.map(item => {
          const nextEligible = cooldownEnd(item.latestPublished)
          const cooldownActive = nextEligible && new Date(nextEligible) > new Date()
          const queueRecord = item.latestQueueRecord
          const queueStatus = queueRecord?.status || 'not_queued'
          const queueLabel = queueStatus === 'not_queued' ? 'Not queued' : statusLabel(queueStatus, queueRecord?.attempt_count)
          const detailText = queueRecord?.last_error || (queueStatus === 'not_queued' ? 'No YouTube queue record' : queueStatus === 'pending' ? 'Waiting for the next hourly publishing run' : queueStatus === 'processing' ? 'Video creation or publishing is in progress' : queueStatus === 'published' ? 'Latest queue record was published successfully' : queueStatus === 'rejected' ? 'Publishing was rejected' : queueStatus === 'failed' ? 'Publishing attempt failed' : queueStatus === 'review_required' ? 'Requires manual verification; automatic retry is paused' : queueLabel)
          const scheduledAttempt = queueRecord?.next_attempt_at || (queueStatus === 'pending' ? nextRun : null)
          const errorRecord = item.latestError
          return <article key={item.listingId} className="youtube-property-row">
            <div className="youtube-shorts-item-main">
              <strong>{item.title}</strong>
              <small>{item.city} · Successful Shorts: {item.publishedCount}</small>
              <small>Channel partner: {item.partnerName || 'Direct listing'}</small>
              <small>Last posted: {indiaTime(item.latestPublished)}</small>
              <small>Next eligible: {indiaTime(nextEligible)}{cooldownActive ? ' · 7-day cooldown active' : ''}</small>
              <small>Queue: <b className={'youtube-shorts-status status-' + queueStatus}>{queueLabel}</b></small>
              <small>Details: {detailText}</small>
              <small>Scheduled / next attempt: {indiaTime(scheduledAttempt)}</small>
              {errorRecord?.last_error && <small className="youtube-shorts-error">Error recorded: {indiaTime(errorRecord.updated_at || errorRecord.created_at)} · {errorRecord.last_error}</small>}
            </div>
            <span className={'youtube-shorts-status ' + (queueStatus === 'failed' || queueStatus === 'rejected' || queueStatus === 'review_required' ? 'status-failed' : cooldownActive ? 'status-pending' : queueStatus === 'published' ? 'status-published' : 'status-pending')}>{queueStatus === 'failed' ? 'Failed' : queueStatus === 'rejected' ? 'Rejected' : queueStatus === 'review_required' ? 'Needs review' : cooldownActive ? '7-day cooldown' : item.latestPublished ? 'Cooldown complete' : queueLabel}</span>
          </article>
        }) : <p className="muted">No property rotation history is available yet.</p>}
        <div className="youtube-shorts-history-actions">
          {rotationVisibleCount < propertyCycles.length && <button className="btn btn-outline youtube-shorts-more" type="button" onClick={() => setRotationVisibleCount(current => Math.min(current + PAGE_SIZE, propertyCycles.length))}><ChevronDown size={14}/>Show more properties</button>}
          {rotationVisibleCount > PAGE_SIZE && <button className="btn btn-outline youtube-shorts-more" type="button" onClick={() => setRotationVisibleCount(PAGE_SIZE)}>Show less</button>}
        </div>
      </div>

      <div className="youtube-shorts-history">
        <div className="youtube-shorts-history-heading"><b>Complete YouTube Shorts queue & history</b><small>{posts.length} of {counts.total} records shown</small></div>
        {posts.length ? posts.map(post => <article key={post.id}>
          <div className="youtube-shorts-item-main">
            <strong>{post.listing?.title || 'Property listing'}</strong>
            <small>{post.listing?.city || 'Location not available'} · Queue added: {indiaTime(post.created_at)}</small>
            <small>Channel partner: {post.listing?.partners?.name || 'Direct listing'}</small>
            <small>Attempts: {post.attempt_count || 0} · Last status update: {indiaTime(post.updated_at)}</small>
            {post.status === 'processing' && <small>Started: {indiaTime(post.processing_started_at)}</small>}
            {post.next_attempt_at && ['pending','failed'].includes(post.status) && <small>Scheduled / next retry: {indiaTime(post.next_attempt_at)}</small>}
            {post.status === 'published' && <small>Published: {indiaTime(post.published_at)}</small>}
            {post.status === 'failed' && <small>Last error recorded: {indiaTime(post.updated_at)}</small>}
          </div>
          <span className={'youtube-shorts-status status-' + post.status}>{statusLabel(post.status, post.attempt_count)}</span>
          {post.video_url && <a href={post.video_url} target="_blank" rel="noreferrer" aria-label="Open published Short"><ExternalLink size={15}/></a>}
          {post.last_error && <small className="youtube-shorts-error">Error recorded: {indiaTime(post.updated_at)} · {post.last_error}</small>}
        </article>) : <p className="muted">No YouTube Shorts have been queued yet. The next automation run will scan approved listings automatically.</p>}
        <div className="youtube-shorts-history-actions">
          {hasMore && <button className="btn btn-outline youtube-shorts-more" type="button" disabled={loadingMore} onClick={loadMore}><ChevronDown size={14}/>{loadingMore ? 'Loading…' : 'Show more history'}</button>}
          {posts.length > 3 && <button className="btn btn-outline youtube-shorts-more" type="button" disabled={loadingMore} onClick={() => { setPosts(current => current.slice(0, 3)); setHasMore(true) }}>Show less</button>}
        </div>
      </div>
      <small className="youtube-shorts-footnote"><Clock3 size={13}/> The YouTube queue is checked hourly through GitHub Actions. Each property's seven-day cooldown is enforced independently, including manual workflow runs. Existing Facebook and Instagram workflows are independent.</small>
    </>}
    <style>{`
      .youtube-shorts-panel{margin-top:16px;padding:15px;border:1px solid #e4ece8;border-radius:12px;background:#fff}
      .youtube-connection-card{margin:14px 0;padding:15px;border:1px solid #e4ece8;border-radius:11px;background:#fbfdfc}
      .youtube-connection-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .youtube-connection-heading>div{display:grid;gap:5px;min-width:0;flex:1}
      .youtube-connection-heading b{font-size:14px;color:#20364b}
      .youtube-connection-heading small,.youtube-connection-secrets{font-size:11px;line-height:1.55;color:#718078}
      .youtube-connection-result{display:flex;align-items:flex-start;gap:12px;margin-top:13px;padding:12px;border:1px solid #e8eeeb;border-radius:9px;background:#fff}
      .youtube-connection-status{flex:0 0 auto;font-size:10px;font-weight:800;letter-spacing:.04em;padding:6px 9px;border-radius:20px;background:#f1f3f2;color:#69756e}
      .youtube-connection-status.is-live{background:#eaf7ee;color:#217343}
      .youtube-connection-status.is-warning{background:#fff5e6;color:#936018}
      .youtube-connection-result>div{min-width:0;flex:1}
      .youtube-connection-result strong{font-size:13px;color:#20364b}
      .youtube-connection-result p{margin:3px 0 0;font-size:12px;line-height:1.5;color:#65756b}
      .youtube-connection-result small{display:block;margin-top:6px;font-size:10px;color:#718078}
      .youtube-connection-secrets{display:block;margin-top:11px}
      .youtube-connection-error{margin:9px 0 0;color:#b42318;font-size:12px}

      .youtube-shorts-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .youtube-shorts-heading>div{display:grid;gap:5px}.youtube-shorts-heading b{display:flex;align-items:center;gap:7px;color:#20364b;font-size:14px}.youtube-shorts-heading small,.youtube-shorts-note,.youtube-shorts-footnote{font-size:11px;line-height:1.55;color:#718078}
      .youtube-shorts-control-row{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-top:14px;padding:13px;border:1px solid #e8eeeb;border-radius:10px;background:#fbfdfc}
      .youtube-shorts-state{display:grid;gap:5px;max-width:620px}.youtube-shorts-state strong{font-size:13px;letter-spacing:.03em}.youtube-shorts-state small{font-size:11px;line-height:1.5;color:#718078}
      .youtube-shorts-schedule{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}.youtube-shorts-schedule>div{display:grid;gap:5px;padding:11px;border:1px solid #e8eeeb;border-radius:9px;background:#fbfdfc;min-width:0}.youtube-shorts-schedule small{font-size:9px;color:#718078;font-weight:700}.youtube-shorts-schedule strong{font-size:12px;color:#20364b;overflow-wrap:anywhere}
      .youtube-shorts-privacy{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:13px;font-size:12px;color:#40564b}.youtube-shorts-privacy strong{color:#18794e}
      .youtube-shorts-note{margin:10px 0 0}.youtube-shorts-success{color:#18794e;font-size:12px}
      .youtube-shorts-stats{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin-top:14px}
      .youtube-shorts-stats span{display:grid;gap:3px;padding:11px;border:1px solid #e8eeeb;border-radius:9px;background:#fbfdfc;min-width:0}.youtube-shorts-stats b{font-size:20px;color:#20364b}.youtube-shorts-stats small{font-size:10px;color:#718078}
      .youtube-shorts-run{display:grid;gap:5px;margin-top:13px;padding:12px;border:1px solid #e8eeeb;border-radius:9px;background:#fbfdfc}.youtube-shorts-run>b{font-size:12px;color:#20364b}.youtube-shorts-run>small,.youtube-shorts-run>p{font-size:10px;color:#718078;margin:0;line-height:1.5}.youtube-shorts-run-status{font-size:11px;font-weight:700}.run-success{color:#18794e}.run-failed{color:#b42318}.run-running{color:#8a5a12}.run-never_run{color:#718078}
      .youtube-shorts-history{display:grid;gap:8px;margin-top:15px}.youtube-shorts-rotation{margin-top:15px}.youtube-shorts-history-heading{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}.youtube-shorts-history-heading b{font-size:13px;color:#20364b}.youtube-shorts-history-heading small{font-size:10px;color:#718078}
      .youtube-shorts-history article{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:10px;padding:10px;border:1px solid #edf1ef;border-radius:8px}.youtube-shorts-history article.youtube-property-row{grid-template-columns:minmax(0,1fr) auto;align-items:start}.youtube-property-row .youtube-shorts-item-main{gap:5px}.youtube-property-row .youtube-shorts-item-main small{overflow-wrap:anywhere}.youtube-property-row .youtube-shorts-item-main small b{font-weight:700}.youtube-shorts-item-main{display:grid;gap:4px;min-width:0}.youtube-shorts-history article strong{font-size:12px;color:#40564b;overflow-wrap:anywhere}.youtube-shorts-history article small{font-size:10px;color:#718078;line-height:1.45}.youtube-shorts-history article>a{display:grid;place-items:center;color:#2764a5}.youtube-shorts-history article>.youtube-shorts-error{grid-column:1/-1;color:#b42318;overflow-wrap:anywhere}
      .youtube-shorts-status{font-size:10px;font-weight:700;white-space:nowrap}.youtube-shorts-status.status-published{color:#18794e}.youtube-shorts-status.status-failed,.youtube-shorts-status.status-review_required,.youtube-shorts-status.status-rejected{color:#b42318}.youtube-shorts-status.status-pending,.youtube-shorts-status.status-processing{color:#8a5a12}
      .youtube-shorts-history-actions{display:flex;justify-content:center;gap:8px;flex-wrap:wrap}.youtube-shorts-more{justify-self:center;margin-top:5px}.youtube-shorts-footnote{display:flex;align-items:center;gap:5px;margin-top:12px}
      @media(max-width:760px){.youtube-shorts-stats{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @media(max-width:560px){.youtube-shorts-schedule{grid-template-columns:1fr}.youtube-shorts-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.youtube-shorts-history article{grid-template-columns:minmax(0,1fr) auto}.youtube-shorts-history article>a{grid-column:2}.youtube-shorts-privacy{align-items:flex-start;flex-direction:column}}
    `}
    </style>
  </section>
}
