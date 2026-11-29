import { useEffect, useState } from 'react'
import { CheckCircle2, Clock3, ExternalLink, Pause, Play, RefreshCw, Youtube } from 'lucide-react'
import { supabase } from '../lib/supabase'

const statusLabel = status => ({
  pending: 'Waiting', processing: 'Creating video', published: 'Published',
  failed: 'Failed', review_required: 'Needs review'
}[status] || status || 'Unknown')

export default function YouTubeShortsAutomationPanel({ user }) {
  const [settings, setSettings] = useState(null)
  const [posts, setPosts] = useState([])
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const load = async () => {
    setBusy(true)
    setError('')
    try {
      const [settingResult, postsResult] = await Promise.all([
        supabase.from('youtube_automation_settings').select('id,enabled,privacy_status,updated_at').eq('id', 1).maybeSingle(),
        supabase.from('youtube_shorts').select('id,listing_id,status,video_url,last_error,created_at,published_at,listing:listings(title,city)').order('created_at', { ascending: false }).limit(12)
      ])
      if (settingResult.error) throw settingResult.error
      if (postsResult.error) throw postsResult.error
      setSettings(settingResult.data)
      setPosts(postsResult.data || [])
    } catch (err) {
      setError(err?.message || 'Could not load YouTube automation. Apply the YouTube Shorts SQL migration first.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => { load() }, [])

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
        .select('id,enabled,privacy_status,updated_at')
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

  const counts = posts.reduce((acc, post) => {
    acc[post.status] = (acc[post.status] || 0) + 1
    return acc
  }, {})

  return <section className="youtube-shorts-panel" aria-label="Automatic YouTube Shorts">
    <div className="youtube-shorts-heading">
      <div><b><Youtube size={17}/> Automatic image-to-Shorts</b><small>Approved property photos are turned into vertical 9:16 videos and queued automatically.</small></div>
      <button className="btn btn-outline" type="button" onClick={load} disabled={busy}><RefreshCw size={14}/>{busy ? 'Refreshing…' : 'Refresh'}</button>
    </div>

    {error && <p className="social-token-error" role="alert">{error}</p>}
    {message && <p className="youtube-shorts-success" role="status">{message}</p>}

    {settings && <>
      <div className="youtube-shorts-control-row">
        <div className="youtube-shorts-state">
          <strong style={{ color: settings.enabled ? '#18794e' : '#8a5a12' }}>{settings.enabled ? 'AUTOMATION ON' : 'AUTOMATION PAUSED'}</strong>
          <small>One new property Short is processed daily at 10:30 AM IST. Only admin-approved listings with at least two public photos qualify.</small>
        </div>
        <button className={settings.enabled ? 'btn btn-outline' : 'btn btn-primary'} type="button" disabled={saving} onClick={() => updateSettings({ enabled: !settings.enabled })}>
          {settings.enabled ? <><Pause size={15}/> Pause automation</> : <><Play size={15}/> Enable automation</>}
        </button>
      </div>

      <label className="youtube-shorts-privacy">
        Video visibility
        <select value={settings.privacy_status || 'private'} disabled={saving} onChange={event => updateSettings({ privacy_status: event.target.value })}>
          <option value="private">Private – initial testing</option>
          <option value="unlisted">Unlisted – link only</option>
          <option value="public">Public – publish automatically</option>
        </select>
      </label>
      <p className="youtube-shorts-note">Videos use a branded photo slideshow, gentle zoom motion, original synthesized background audio, English titles and Tamil-friendly descriptions. No paid AI video service or stock music is used.</p>

      <div className="youtube-shorts-stats">
        <span><b>{counts.pending || 0}</b><small>Waiting</small></span>
        <span><b>{counts.processing || 0}</b><small>Processing</small></span>
        <span><b>{counts.published || 0}</b><small>Published</small></span>
        <span><b>{(counts.failed || 0) + (counts.review_required || 0)}</b><small>Needs attention</small></span>
      </div>

      <div className="youtube-shorts-history">
        <b>Recent YouTube Shorts</b>
        {posts.length ? posts.map(post => <article key={post.id}>
          <div><strong>{post.listing?.title || 'Property listing'}</strong><small>{post.listing?.city || 'Location not available'} · {new Date(post.created_at).toLocaleDateString('en-IN')}</small></div>
          <span className={'youtube-shorts-status status-' + post.status}>{statusLabel(post.status)}</span>
          {post.video_url && <a href={post.video_url} target="_blank" rel="noreferrer" aria-label="Open published Short"><ExternalLink size={15}/></a>}
          {post.last_error && <small className="youtube-shorts-error">{post.last_error}</small>}
        </article>) : <p className="muted">No YouTube Shorts have been queued yet. The daily workflow will scan approved listings after setup.</p>}
      </div>
      <small className="youtube-shorts-footnote"><Clock3 size={13}/> Publishing runs through GitHub Actions. Configure the required repository secrets and enable this switch after applying the SQL migration.</small>
    </>}
    <style>{`
      .youtube-shorts-panel{margin-top:16px;padding:15px;border:1px solid #e4ece8;border-radius:12px;background:#fff}
      .youtube-shorts-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .youtube-shorts-heading>div{display:grid;gap:5px}.youtube-shorts-heading b{display:flex;align-items:center;gap:7px;color:#20364b;font-size:14px}.youtube-shorts-heading small,.youtube-shorts-note,.youtube-shorts-footnote{font-size:11px;line-height:1.55;color:#718078}
      .youtube-shorts-control-row{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-top:14px;padding:13px;border:1px solid #e8eeeb;border-radius:10px;background:#fbfdfc}
      .youtube-shorts-state{display:grid;gap:5px;max-width:540px}.youtube-shorts-state strong{font-size:13px;letter-spacing:.03em}.youtube-shorts-state small{font-size:11px;line-height:1.5;color:#718078}
      .youtube-shorts-privacy{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:13px;font-size:12px;font-weight:650;color:#40564b}.youtube-shorts-privacy select{min-width:210px;padding:9px 11px;border:1px solid #dce6e1;border-radius:8px;background:#fff;color:#20364b}
      .youtube-shorts-note{margin:10px 0 0}
      .youtube-shorts-success{color:#18794e;font-size:12px}
      .youtube-shorts-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:14px}
      .youtube-shorts-stats span{display:grid;gap:3px;padding:11px;border:1px solid #e8eeeb;border-radius:9px;background:#fbfdfc}.youtube-shorts-stats b{font-size:20px;color:#20364b}.youtube-shorts-stats small{font-size:10px;color:#718078}
      .youtube-shorts-history{display:grid;gap:8px;margin-top:15px}.youtube-shorts-history> b{font-size:13px;color:#20364b}.youtube-shorts-history article{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:10px;padding:10px;border:1px solid #edf1ef;border-radius:8px}.youtube-shorts-history article>div{display:grid;gap:4px;min-width:0}.youtube-shorts-history article strong{font-size:12px;color:#40564b;overflow-wrap:anywhere}.youtube-shorts-history article small{font-size:10px;color:#718078}.youtube-shorts-history article>a{display:grid;place-items:center;color:#2764a5}.youtube-shorts-history article>.youtube-shorts-error{grid-column:1/-1;color:#b42318}
      .youtube-shorts-status{font-size:10px;font-weight:700;white-space:nowrap}.youtube-shorts-status.status-published{color:#18794e}.youtube-shorts-status.status-failed,.youtube-shorts-status.status-review_required{color:#b42318}.youtube-shorts-status.status-pending,.youtube-shorts-status.status-processing{color:#8a5a12}
      .youtube-shorts-footnote{display:flex;align-items:center;gap:5px;margin-top:12px}
      @media(max-width:560px){.youtube-shorts-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.youtube-shorts-history article{grid-template-columns:minmax(0,1fr) auto}.youtube-shorts-history article>a{grid-column:2}.youtube-shorts-privacy{align-items:flex-start;flex-direction:column}.youtube-shorts-privacy select{width:100%}}
    `}
    </style>
  </section>
}
