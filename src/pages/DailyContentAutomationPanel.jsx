import { useEffect, useState } from 'react'
import { RefreshCw, Facebook, Instagram, ExternalLink, Clock3 } from 'lucide-react'
import { supabase } from '../lib/supabase'

const timeIndia = value => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST' : '—'
const label = status => ({ queued: 'Queued', publishing: 'Publishing', published: 'Published', failed: 'Failed', rejected: 'Rejected', review_required: 'Needs verification' }[status] || status || 'Unknown')

export default function DailyContentAutomationPanel() {
  const [rows, setRows] = useState([])
  const [counts, setCounts] = useState({ published: 0, queued: 0, failed: 0, rejected: 0, review: 0 })
  const [connections, setConnections] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = async () => {
    setLoading(true); setError('')
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token || ''
      const response = await fetch('/api/social-automation/status', { headers: { Authorization: 'Bearer ' + token } })
      const status = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(status.error || 'Could not check publishing configuration.')
      setConnections(status)
      const { data, error: queryError } = await supabase.from('daily_content_posts')
        .select('id,publish_date,title,topic_key,listing_id,scheduled_at,facebook_status,instagram_status,facebook_attempt_count,instagram_attempt_count,facebook_last_attempt_at,instagram_last_attempt_at,facebook_published_at,instagram_published_at,facebook_permalink,instagram_permalink,facebook_last_error,instagram_last_error,created_at,updated_at,listing:listings(title,city)')
        .order('publish_date', { ascending: false }).limit(90)
      if (queryError) throw queryError
      setRows(data || [])
      const [fbP,igP,fbQ,igQ,fbF,igF,fbR,igR,fbV,igV] = await Promise.all([
        supabase.from('daily_content_posts').select('id',{count:'exact',head:true}).eq('facebook_status','published'),
        supabase.from('daily_content_posts').select('id',{count:'exact',head:true}).eq('instagram_status','published'),
        supabase.from('daily_content_posts').select('id',{count:'exact',head:true}).in('facebook_status',['queued','publishing']),
        supabase.from('daily_content_posts').select('id',{count:'exact',head:true}).in('instagram_status',['queued','publishing']),
        supabase.from('daily_content_posts').select('id',{count:'exact',head:true}).eq('facebook_status','failed'),
        supabase.from('daily_content_posts').select('id',{count:'exact',head:true}).eq('instagram_status','failed'),
        supabase.from('daily_content_posts').select('id',{count:'exact',head:true}).eq('facebook_status','rejected'),
        supabase.from('daily_content_posts').select('id',{count:'exact',head:true}).eq('instagram_status','rejected'),
        supabase.from('daily_content_posts').select('id',{count:'exact',head:true}).eq('facebook_status','review_required'),
        supabase.from('daily_content_posts').select('id',{count:'exact',head:true}).eq('instagram_status','review_required')
      ])
      for (const result of [fbP,igP,fbQ,igQ,fbF,igF,fbR,igR,fbV,igV]) if (result.error) throw result.error
      setCounts({ published:(fbP.count||0)+(igP.count||0), queued:(fbQ.count||0)+(igQ.count||0), failed:(fbF.count||0)+(igF.count||0), rejected:(fbR.count||0)+(igR.count||0), review:(fbV.count||0)+(igV.count||0) })
    } catch (err) { setError(err?.message || 'Could not load daily content publishing data.') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])
  const statusCell = (platform, row) => {
    const status = row[platform + '_status']
    const errorText = row[platform + '_last_error']
    const attemptedAt = row[platform + '_last_attempt_at']
    const publishedAt = row[platform + '_published_at']
    const permalink = row[platform + '_permalink']
    return <div className="daily-content-platform-cell">
      <b className={'daily-content-status-text status-' + status}>{label(status)}</b>
      <small>Published: {timeIndia(publishedAt)}</small>
      <small>Last attempt: {timeIndia(attemptedAt)}</small>
      {permalink && <a href={permalink} target="_blank" rel="noreferrer">View post <ExternalLink size={11}/></a>}
      {errorText && <small className="daily-content-error">Error · {timeIndia(row.updated_at)}: {errorText}</small>}
    </div>
  }
  return <section className="daily-content-automation" aria-label="Daily content publishing monitor">
    <div className="daily-content-monitor-heading"><div><b>Daily Content publishing monitor</b><small>One organic content item per India calendar day · Facebook + Instagram</small></div><button className="btn btn-outline" type="button" onClick={load} disabled={loading}><RefreshCw size={14}/>{loading ? 'Refreshing…' : 'Refresh'}</button></div>
    {error && <p className="daily-content-error" role="alert">{error}</p>}
    <div className="daily-content-connections">
      <span><Facebook size={14}/> Facebook credentials: <b>{connections?.facebookConfigured ? 'Configured' : 'Missing'}</b></span>
      <span><Instagram size={14}/> Instagram credentials: <b>{connections?.instagramConfigured ? 'Configured' : 'Missing'}</b></span>
      <span><Clock3 size={14}/> Scheduler: <b>15-minute Worker cycle</b></span>
    </div>
    <div className="daily-content-metrics">
      <article><b>{counts.published}</b><small>Published dispatches</small></article><article><b>{counts.queued}</b><small>Queue</small></article><article><b>{counts.failed}</b><small>Failed</small></article><article><b>{counts.rejected}</b><small>Rejected</small></article><article><b>{counts.review}</b><small>Needs verification</small></article>
    </div>
    <div className="daily-content-rules"><b>Automation conditions</b><p>Creates one daily post using an admin-approved property with a public HTTPS photo. The post uses a rotating buyer-education / local-awareness topic, includes the relevant MrSa property-page URL, and dispatches to Facebook and Instagram independently. No separate social-post approval is required. Existing property posts and YouTube Shorts remain separate.</p><p>Instagram does not make URLs in captions clickable; the property URL is included as text for reference. Facebook links are clickable.</p></div>
    <div className="daily-content-history"><div className="daily-content-history-head"><b>Daily content queue &amp; publishing history</b><small>{rows.length} latest daily records</small></div>
      {rows.length ? <div className="daily-content-table-wrap"><table><thead><tr><th>Content / property</th><th>Publish date</th><th>Facebook</th><th>Instagram</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td><b>{row.title}</b><small>{row.listing?.title || 'Approved listing'} · {row.listing?.city || 'Vellore region'}</small><small>Queued: {timeIndia(row.created_at)} · Scheduled: {timeIndia(row.scheduled_at)}</small></td><td>{row.publish_date}</td><td>{statusCell('facebook', row)}</td><td>{statusCell('instagram', row)}</td></tr>)}</tbody></table></div> : <p className="muted">{loading ? 'Loading daily content records…' : 'No daily content has been generated yet. The next scheduled Worker cycle will create today’s post if an approved listing with a public HTTPS photo is available.'}</p>}
    </div>
    <style>{\`
      .daily-content-automation{margin:15px 0;padding:15px;border:1px solid #e8eeeb;border-radius:11px;background:#fff}
      .daily-content-monitor-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .daily-content-monitor-heading>div{display:grid;gap:4px}.daily-content-monitor-heading b{font-size:13px;color:#20364b}.daily-content-monitor-heading small{font-size:10px;color:#718078}
      .daily-content-connections{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}.daily-content-connections span{display:flex;align-items:center;gap:5px;padding:7px 9px;border:1px solid #edf1ef;border-radius:8px;color:#65766f;font-size:10px}.daily-content-connections b{color:#20364b}
      .daily-content-metrics{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-top:12px}.daily-content-metrics article{display:grid;gap:4px;padding:11px;border:1px solid #edf1ef;border-radius:9px;background:#fbfdfc}.daily-content-metrics article b{font-size:21px;color:#20364b}.daily-content-metrics article small{font-size:10px;color:#718078}
      .daily-content-rules{margin-top:12px;padding:12px;border-radius:9px;background:#f5faf7;color:#50645a;font-size:10px;line-height:1.6}.daily-content-rules p{margin:6px 0 0}
      .daily-content-history{margin-top:15px}.daily-content-history-head{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:9px}.daily-content-history-head b{font-size:12px;color:#20364b}.daily-content-history-head small{font-size:10px;color:#718078}
      .daily-content-table-wrap{overflow-x:auto;border:1px solid #e8eeeb;border-radius:9px}.daily-content-table-wrap table{width:100%;min-width:760px;border-collapse:collapse;text-align:left}.daily-content-table-wrap th{padding:10px;background:#f5f8f6;color:#718078;font-size:10px}.daily-content-table-wrap td{padding:10px;border-top:1px solid #edf1ef;vertical-align:top;font-size:11px}.daily-content-table-wrap td:first-child b,.daily-content-table-wrap td:first-child small{display:block}.daily-content-table-wrap td:first-child b{color:#20364b}.daily-content-table-wrap td:first-child small{margin-top:4px;color:#718078;font-size:9px;line-height:1.45}
      .daily-content-platform-cell{display:grid;gap:4px;min-width:155px}.daily-content-platform-cell small{font-size:9px;color:#718078;line-height:1.45}.daily-content-platform-cell a{display:inline-flex;align-items:center;gap:4px;font-size:10px;color:#2764a5}.daily-content-status-text{font-size:10px}.daily-content-status-text.status-published{color:#18794e}.daily-content-status-text.status-failed,.daily-content-status-text.status-review_required{color:#b42318}.daily-content-status-text.status-queued,.daily-content-status-text.status-publishing{color:#8a5a12}.daily-content-error{color:#b42318!important;overflow-wrap:anywhere}
      @media(max-width:760px){.daily-content-metrics{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @media(max-width:520px){.daily-content-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
    \`}</style>
  </section>
}
