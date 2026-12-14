import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Clapperboard, Clock3, Film, RefreshCw, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'

const PLATFORM_LABELS = { youtube: 'YouTube', facebook: 'Facebook', instagram: 'Instagram' }
const indiaDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const readable = value => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'

export default function TamilEducationVideoQueuePage() {
  const [scripts, setScripts] = useState([])
  const [jobs, setJobs] = useState([])
  const [settings, setSettings] = useState(null)
  const [scriptId, setScriptId] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    if (!supabase) { setNotice('Supabase is not configured.'); setLoading(false); return }
    setLoading(true)
    const [scriptResult, jobResult, settingsResult] = await Promise.all([
      supabase.from('mrsa_education_scripts').select('id,title,script_tamil,status,created_at').eq('status', 'approved').order('created_at', { ascending: false }),
      supabase.from('mrsa_education_video_jobs').select('id,script_id,scheduled_for,status,voice_provider,voice_id,audio_url,video_url,last_error,created_at,mrsa_education_scripts(title),mrsa_education_video_publications(platform,status,permalink,last_error)').order('created_at', { ascending: false }).limit(30),
      supabase.from('mrsa_education_automation_settings').select('enabled,timezone,publish_time,daily_video_limit,voice_provider,voice_id,publish_youtube,publish_facebook,publish_instagram').eq('id', 1).maybeSingle()
    ])
    if (scriptResult.error) setNotice('Could not load approved scripts: ' + scriptResult.error.message)
    else { setScripts(scriptResult.data || []); if (!scriptId && scriptResult.data?.length) setScriptId(scriptResult.data[0].id) }
    if (jobResult.error) setNotice('Could not load video jobs: ' + jobResult.error.message)
    else setJobs(jobResult.data || [])
    if (settingsResult.error) setNotice('Could not load automation settings: ' + settingsResult.error.message)
    else setSettings(settingsResult.data)
    setLoading(false)
  }, [scriptId])

  useEffect(() => { load() }, [load])

  const createJob = async () => {
    if (!scriptId || !settings || busy) return
    setBusy(true); setNotice('')
    const { data, error } = await supabase.from('mrsa_education_video_jobs').insert({
      script_id: scriptId,
      scheduled_for: indiaDate(),
      status: 'queued',
      voice_provider: settings.voice_provider || 'mithi_tiny',
      voice_id: settings.voice_id || 'charvi'
    }).select('id').single()
    if (error) {
      setNotice(error.code === '23505' ? 'A video job already exists for today. The daily limit is one; no existing job was changed.' : error.message)
      setBusy(false); return
    }
    const publications = ['youtube', 'facebook', 'instagram'].map(platform => ({
      job_id: data.id, platform,
      status: settings['publish_' + platform] ? 'queued' : 'skipped'
    }))
    const publicationResult = await supabase.from('mrsa_education_video_publications').insert(publications)
    if (publicationResult.error) setNotice('Job created, but platform rows could not be created: ' + publicationResult.error.message)
    else setNotice('Video job added to the separate education queue. Audio, rendering and publishing are not active yet.')
    await load()
    setBusy(false)
  }

  const activeTargets = useMemo(() => ['youtube', 'facebook', 'instagram'].filter(platform => settings?.['publish_' + platform]), [settings])

  return <section className="section page-section">
    <div className="section-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <div><span className="eyebrow">MRSA PROPERTIES · SEPARATE EDUCATION PIPELINE</span><h1><Clapperboard size={25} style={{ verticalAlign: '-4px' }} /> Tamil Educational Video Queue</h1><p className="muted">Create and track education-only video jobs. Existing property Shorts and social queues are separate.</p></div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Link className="btn btn-outline" to="/admin/education-studio"><ArrowLeft size={16} /> Script Studio</Link><button className="btn btn-outline" onClick={load} disabled={loading}><RefreshCw size={15} /> Refresh</button></div>
    </div>
    <div className="edu-notice"><ShieldCheck size={18} /><div><b>Automation is OFF — safe setup mode</b><p>Adding a job does not generate audio, render an MP4 or publish to any platform. Daily scheduling stays disabled until the media worker and all platform tests are complete.</p></div></div>
    <div className="edu-layout" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(260px,340px)' }}>
      <div className="edu-editor">
        <div className="edu-stage-label"><Film size={16} /> CREATE EDUCATIONAL VIDEO JOB <span>One job per day</span></div>
        <label>Approved Tamil script<select value={scriptId} onChange={event => setScriptId(event.target.value)} disabled={!scripts.length}><option value="">Select an approved script</option>{scripts.map(script => <option key={script.id} value={script.id}>{script.title}</option>)}</select></label>
        <div className="edu-script-meta"><span>{scripts.length} approved scripts available</span><span><Clock3 size={14} /> {settings?.publish_time || '10:30'} · {settings?.timezone || 'Asia/Kolkata'}</span></div>
        <button className="btn btn-primary" onClick={createJob} disabled={busy || loading || !scriptId || !settings}>{busy ? 'Adding job…' : 'Add to video queue'}</button>
        {!scripts.length && !loading && <p className="muted">Approve a script in the Script Studio before creating a video job.</p>}
      </div>
      <aside className="edu-topics">
        <b>Pipeline settings</b>
        <p><span className="edu-approved">Automation OFF</span></p>
        <p className="muted">Voice: {settings?.voice_provider || 'mithi_tiny'} / {settings?.voice_id || 'charvi'}</p>
        <p className="muted">Format: 9:16 vertical · Target: 45 seconds</p>
        <p className="muted">Publishing targets enabled: {activeTargets.length ? activeTargets.map(p => PLATFORM_LABELS[p]).join(', ') : 'None'}</p>
        <p className="muted">No schedule or platform publishing is started from this page.</p>
      </aside>
    </div>
    {notice && <p className="edu-notice-text" role="status">{notice}</p>}
    <div className="edu-library">
      <div className="section-heading"><div><h2>Education video jobs</h2><p className="muted">Separate job history; no existing property video records are displayed or modified.</p></div><span className="edu-count">{jobs.length} jobs</span></div>
      {loading ? <p className="muted">Loading queue…</p> : !jobs.length ? <p className="muted">No video jobs yet. Approve a script and add the first job above.</p> : <div className="edu-saved-list">{jobs.map(job => <article key={job.id}>
        <div><b>{job.mrsa_education_scripts?.title || 'Tamil educational video'}</b><p><small>{job.scheduled_for} · {job.voice_provider}/{job.voice_id} · Added {readable(job.created_at)}</small></p>
          <div className="edu-script-meta"><span>Status: <b>{job.status}</b></span><span>{job.audio_url ? 'Audio ready' : 'Audio pending'} · {job.video_url ? 'MP4 ready' : 'MP4 pending'}</span></div>
          {job.last_error && <p className="edu-notice-text">{job.last_error}</p>}
          <div className="edu-script-meta">{(job.mrsa_education_video_publications || []).map(pub => <span key={pub.platform}>{PLATFORM_LABELS[pub.platform]}: {pub.status}{pub.permalink ? ' · published link available' : ''}{pub.last_error ? ' · ' + pub.last_error : ''}</span>)}</div>
        </div>
      </article>)}</div>}
    </div>
    <style>{`
      .edu-notice{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border:1px solid #dce9e0;border-radius:10px;background:#f7fbf8;color:#315f48;margin:16px 0}.edu-notice p{margin:3px 0 0;color:#61766a;font-size:12px}
      .edu-editor,.edu-topics{border:1px solid #e4ebe6;border-radius:12px;background:#fff;padding:14px}.edu-editor label{display:block;margin:12px 0;font-weight:600}.edu-editor select{display:block;width:100%;margin-top:6px;padding:10px;border:1px solid #dce5df;border-radius:8px;background:#fff;color:#26372d}.edu-stage-label{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#456452}.edu-stage-label span{margin-left:auto;color:#87968d;font-weight:500}.edu-script-meta{display:flex;gap:12px;flex-wrap:wrap;margin:10px 0;color:#718078;font-size:12px}.edu-notice-text{color:#8b5b20;font-size:13px}.edu-library{margin-top:22px}.edu-saved-list{display:grid;gap:9px}.edu-saved-list article{display:flex;justify-content:space-between;gap:14px;padding:13px;border:1px solid #e4ebe6;border-radius:10px;background:#fff}.edu-saved-list p{margin:5px 0;color:#66766d}.edu-saved-list small{color:#7c8981}.edu-approved{display:inline-block;padding:4px 8px;border-radius:20px;background:#eaf3ed;color:#315f48;font-size:11px;font-weight:700}
      @media(max-width:760px){.edu-layout{grid-template-columns:1fr!important}.edu-saved-list article{display:block}}
    `}</style>
  </section>
}
