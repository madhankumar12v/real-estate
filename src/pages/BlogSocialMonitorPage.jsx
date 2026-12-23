import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw, BookOpen, Facebook, Instagram, ExternalLink, AlertCircle, CheckCircle2, Clock3, FileText } from 'lucide-react'
import { supabase } from '../lib/supabase'

const label = value => ({queued:'Queued',publishing:'Publishing',published:'Published',failed:'Failed',review_required:'Needs review',skipped_existing:'Historical · not reposted'}[value] || value || 'Unknown')
const date = value => value ? new Date(value).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}) : '—'

export default function BlogSocialMonitorPage(){
 const [rows,setRows]=useState([])
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [updatedAt,setUpdatedAt]=useState(null)
 const load=useCallback(async()=>{
  setLoading(true);setError('')
  try{
   const {data,error:sessionError}=await supabase.auth.getSession()
   if(sessionError)throw sessionError
   const token=data.session?.access_token
   if(!token)throw new Error('Your admin session has expired. Please sign in again.')
   const response=await fetch('/api/blog-social/history',{headers:{Authorization:'Bearer '+token}})
   const result=await response.json().catch(()=>({}))
   if(!response.ok)throw new Error(result.error||'Could not load blog publishing history.')
   setRows(Array.isArray(result.posts)?result.posts:[])
   setUpdatedAt(new Date())
  }catch(e){setError(e.message||'Unable to load publishing history.')}
  finally{setLoading(false)}
 },[])
 useEffect(()=>{load()},[load])
 const counts=useMemo(()=>({
  published:rows.filter(x=>x.status==='published').length,
  queued:rows.filter(x=>x.status==='queued'||x.status==='publishing').length,
  failed:rows.filter(x=>x.status==='failed'||x.status==='review_required').length,
  historical:rows.filter(x=>x.status==='skipped_existing').length
 }),[rows])
 const statusClass=status=>['published','queued','publishing','failed','review_required'].includes(status)?status:'historical'
 return <section className="section page-section blog-social-monitor">
  <div className="section-heading"><div><span className="eyebrow">MRSA PROPERTIES · CONTENT OPERATIONS</span><h1>Blog &amp; Social Publishing Monitor</h1><p className="muted">Track every Property Guide and its one-time Facebook and Instagram publishing records.</p></div><button className="btn btn-outline" type="button" onClick={load} disabled={loading}><RefreshCw size={15}/>{loading?'Refreshing…':'Refresh status'}</button></div>
  <div className="blog-monitor-summary">
   <article><BookOpen/><b>{rows.length}</b><span>Social publishing records</span></article>
   <article><CheckCircle2/><b>{counts.published}</b><span>Successfully published</span></article>
   <article><Clock3/><b>{counts.queued}</b><span>Queued / publishing</span></article>
   <article><AlertCircle/><b>{counts.failed}</b><span>Failed / needs review</span></article>
  </div>
  {error&&<p className="notice" role="alert">{error}</p>}
  <div className="blog-monitor-note"><b>One-time publishing protection</b><p>Each article has a separate Facebook and Instagram record. Existing articles from before automation was enabled are marked historical and are not reposted. Editing an already-published article does not create another social post.</p></div>
  <div className="blog-monitor-toolbar"><div><h2>Publishing history</h2><p className="muted">Showing up to the latest 500 platform records · Last refreshed: {date(updatedAt)}</p></div><Link className="btn btn-outline" to="/admin/blog"><FileText size={15}/> Blog Manager</Link></div>
  <div className="blog-monitor-table-wrap"><table className="blog-monitor-table"><thead><tr><th>Article</th><th>Platform</th><th>Status</th><th>Attempts</th><th>Last attempt</th><th>Published</th><th>Link</th></tr></thead><tbody>
   {rows.map(row=><tr key={row.id}><td><b>{row.article?.title||'Article record'}</b><small>{row.article?.category||'Property Guide'} · {row.article?.slug||row.article_id}</small>{row.last_error&&<small className="blog-monitor-error">{row.last_error}</small>}</td><td><span className="blog-monitor-platform">{row.platform==='facebook'?<Facebook size={15}/>:<Instagram size={15}/>} {row.platform==='facebook'?'Facebook':'Instagram'}</span></td><td><span className={'blog-monitor-status '+statusClass(row.status)}>{label(row.status)}</span></td><td>{row.attempt_count??0}</td><td>{date(row.last_attempt_at)}</td><td>{date(row.published_at)}</td><td>{row.permalink?<a href={row.permalink} target="_blank" rel="noreferrer">Social post <ExternalLink size={12}/></a>:row.article_url?<a href={row.article_url} target="_blank" rel="noreferrer">Article <ExternalLink size={12}/></a>:'—'}</td></tr>)}
   {!loading&&!rows.length&&<tr><td colSpan="7">No social publishing records found. Check that the blog social publishing SQL migration has been applied and the Worker automation is enabled.</td></tr>}
   {loading&&!rows.length&&<tr><td colSpan="7">Loading publishing history…</td></tr>}
  </tbody></table></div>
  <style>{`
   .blog-monitor-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:18px 0}
   .blog-monitor-summary article{display:grid;gap:7px;padding:14px;border:1px solid #e7ece9;border-radius:11px;background:#fff}
   .blog-monitor-summary article svg{width:18px;height:18px;color:#547c68}
   .blog-monitor-summary article b{font-size:23px;color:#20364b}
   .blog-monitor-summary article span,.blog-monitor-table small{font-size:11px;color:#718078}
   .blog-monitor-note{padding:13px 15px;border:1px solid #e7ece9;border-radius:10px;background:#f8fbf9;margin:16px 0}
   .blog-monitor-note p{margin:5px 0 0;color:#66766d;font-size:12px;line-height:1.55}
   .blog-monitor-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:22px 0 10px}
   .blog-monitor-toolbar h2{margin:0;font-size:18px}.blog-monitor-toolbar p{margin:4px 0 0;font-size:11px}
   .blog-monitor-table-wrap{overflow-x:auto;border:1px solid #e7ece9;border-radius:10px;background:#fff}
   .blog-monitor-table{width:100%;border-collapse:collapse;min-width:850px;text-align:left;font-size:12px}
   .blog-monitor-table th,.blog-monitor-table td{padding:11px 12px;border-bottom:1px solid #edf1ef;vertical-align:top}
   .blog-monitor-table th{background:#f7faf8;color:#53675d;font-size:10px;text-transform:uppercase;letter-spacing:.04em}
   .blog-monitor-table td:first-child{max-width:290px}.blog-monitor-table td:first-child b,.blog-monitor-table small{display:block;overflow-wrap:anywhere}
   .blog-monitor-table small{margin-top:4px}.blog-monitor-error{color:#b42318!important}
   .blog-monitor-platform{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
   .blog-monitor-status{display:inline-block;padding:4px 7px;border-radius:20px;background:#f1f3f2;color:#58665e;font-size:10px;white-space:nowrap}
   .blog-monitor-status.published{background:#eaf6ee;color:#247044}.blog-monitor-status.failed,.blog-monitor-status.review_required{background:#fff0ee;color:#b42318}.blog-monitor-status.queued,.blog-monitor-status.publishing{background:#fff7e8;color:#8a5b12}
   .blog-monitor-table a{display:inline-flex;align-items:center;gap:4px;color:#2764a5;text-decoration:none;white-space:nowrap}
   @media(max-width:680px){.blog-monitor-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.blog-monitor-toolbar{align-items:flex-start;flex-direction:column}.blog-monitor-toolbar .btn{width:100%;justify-content:center}}
  `}</style>
 </section>
}
