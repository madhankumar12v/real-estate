import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, Facebook, Instagram, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase'

const dateLabel = value => value ? new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST' : '—'
const statusLabel = value => String(value || 'unknown').replaceAll('_',' ')

export default function BlogSocialDashboardPage() {
  const [posts,setPosts] = useState([])
  const [articles,setArticles] = useState([])
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  const [syncing,setSyncing] = useState(false)
  const [syncMessage,setSyncMessage] = useState('')
  const [refreshMessage,setRefreshMessage] = useState('')
  const loadHistory = useCallback(async () => {
    setLoading(true); setError(''); setRefreshMessage('')
    try {
      const {data,error:sessionError} = await supabase.auth.getSession()
      if(sessionError) throw sessionError
      if(!data.session?.access_token) throw new Error('Your login session has expired. Please sign in again.')
      const response = await fetch('/api/social-automation/blog-history',{headers:{Authorization:'Bearer '+data.session.access_token},cache:'no-store'})
      const result = await response.json().catch(()=>({}))
      if(!response.ok) throw new Error(result.error || 'Unable to load blog publishing history.')
      setPosts(Array.isArray(result.posts)?result.posts:[])
      setArticles(Array.isArray(result.articles)?result.articles:[])
      setRefreshMessage(`History refreshed successfully · ${new Date().toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata'})} IST`)
    } catch (err) { setError(err.message || 'Unable to load blog publishing history.'); setRefreshMessage('') }
    finally { setLoading(false) }
  },[])
  const syncPublishedGuides = useCallback(async () => {
    setSyncing(true); setSyncMessage(''); setError('')
    try {
      const {data,error:sessionError} = await supabase.auth.getSession()
      if(sessionError) throw sessionError
      if(!data.session?.access_token) throw new Error('Your login session has expired. Please sign in again.')
      const response = await fetch('/api/social-automation/sync-published-guides',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token}})
      const result = await response.json().catch(()=>({}))
      if(!response.ok) throw new Error(result.error || 'Unable to sync published guides.')
      setSyncMessage(result.queued>0
        ? `Sync complete: ${result.queued} missing Facebook/Instagram record(s) added from ${result.scanned} published guide(s). Nothing was published immediately.`
        : `Sync complete: all ${result.scanned} published guide(s) already have platform records. No duplicates added.`)
      await loadHistory()
    } catch (err) { setError(err.message || 'Unable to sync published guides.') }
    finally { setSyncing(false) }
  },[loadHistory])
  useEffect(() => { loadHistory() },[loadHistory])
  const published=posts.filter(post=>post.status==='published').length
  const scheduled=posts.filter(post=>post.status==='queued').length
  const processing=posts.filter(post=>post.status==='publishing').length
  const attention=posts.filter(post=>['failed','review_required'].includes(post.status)).length
  const expectedSocialSlots=articles.length*2
  const socialRecordKeys=new Set(posts.filter(post=>post.article_id&&['facebook','instagram'].includes(post.platform)).map(post=>post.article_id+'|'+post.platform))
  const socialRecordCount=socialRecordKeys.size
  const missingSocialRecords=Math.max(0,expectedSocialSlots-socialRecordCount)
  return <section className="section page-section blog-social-page">
    <header className="blog-social-heading">
      <Link className="text-link" to="/admin"><ArrowLeft size={15}/> Back to Admin Dashboard</Link>
      <span className="eyebrow">MRSA PROPERTIES · PROPERTY GUIDES</span>
      <h1>Blog Social Dashboard</h1>
      <p>Monitor social publishing records for published Property Guides. “Published” counts social posts, not website articles.</p>
    </header>
    <div className="blog-social-stats blog-social-overview-stats">
      <article><span>Published Guides</span><b>{articles.length}</b><small>Published on the MrSa website</small></article>
      <article><span>Social Records</span><b>{socialRecordCount}/{expectedSocialSlots}</b><small>Facebook + Instagram records</small></article>
      <article><span>Missing Platform Records</span><b>{missingSocialRecords}</b><small>Guides without a platform record</small></article>
    </div>
    <div className="blog-social-stats blog-social-status-stats">
      <article><span>Social posts published</span><b>{published}</b></article>
      <article><span>Scheduled</span><b>{scheduled}</b></article>
      <article><span>Processing</span><b>{processing}</b></article>
      <article><span>Needs attention</span><b>{attention}</b></article>
    </div>
    <section className="blog-social-panel blog-social-guides-panel">
      <div className="blog-social-panel-heading"><div><span className="eyebrow">PUBLISHED PROPERTY GUIDES</span><h2>All published guides ({articles.length})</h2><p>Every published website guide appears here, with its latest Facebook and Instagram status shown separately.</p></div></div>
      {loading && articles.length===0 ? <p className="blog-social-empty">Loading published guides…</p> : articles.length===0 && !error ? <div className="blog-social-empty"><BookOpen size={28}/><b>No published guides returned</b><span>Refresh the history to load published Property Guides.</span></div> : <div className="blog-social-guide-list">
        {articles.map(article=>{
          const articlePosts=posts.filter(post=>post.article_id===article.id);
          const latestFor=platform=>articlePosts.filter(post=>post.platform===platform).sort((a,b)=>Date.parse(b.created_at||0)-Date.parse(a.created_at||0))[0];
          const facebook=latestFor('facebook');
          const instagram=latestFor('instagram');
          const guideUrl='/blog/'+article.slug;
          return <article className="blog-social-guide-row" key={article.id}>
            <div className="blog-social-guide-title"><b>{article.title}</b><a href={guideUrl} target="_blank" rel="noreferrer">Open guide <ArrowRight size={13}/></a></div>
            <div className="blog-social-guide-platforms">
              {[{name:'Facebook',record:facebook,Icon:Facebook},{name:'Instagram',record:instagram,Icon:Instagram}].map(item=><div className="blog-social-guide-platform" key={item.name}>
                <span className="blog-social-guide-platform-name"><item.Icon size={15}/>{item.name}</span>
                <span className={'blog-social-badge state-'+String(item.record?.status||'not_queued').replace(/[^a-z_]/g,'')}>{item.record?statusLabel(item.record.status):'Not queued'}</span>
                {item.record?.published_at && <small>Published: {dateLabel(item.record.published_at)}</small>}
                {item.record?.last_error && <small className="blog-social-error">Issue: {item.record.last_error}</small>}
                {!item.record && <small>No social record found</small>}
              </div>)}
            </div>
          </article>
        })}
      </div>}
    </section>
    <section className="blog-social-panel">
      <div className="blog-social-panel-heading"><div><span className="eyebrow">FACEBOOK & INSTAGRAM</span><h2>Publishing history</h2><p>Every social publishing record for blog articles, including status and timestamps.</p></div>
        <div className="blog-social-actions">
          <button className="btn btn-outline" onClick={syncPublishedGuides} disabled={syncing||loading}><BookOpen size={15}/>{syncing?'Syncing…':'Sync Published Guides'}</button>
          <button type="button" className="btn btn-outline" onClick={() => { void loadHistory() }} disabled={loading||syncing} aria-label="Refresh publishing history"><RefreshCw size={15}/><span>{loading?'Refreshing…':'Refresh history'}</span></button>
        </div>
      </div>
      {syncMessage && <div className="blog-social-sync-message" role="status">{syncMessage}</div>}
      {refreshMessage && <div className="blog-social-refresh-message" role="status">{refreshMessage}</div>}
      {error && <div className="instagram-publishing-error" role="alert">{error}</div>}
      {loading && posts.length===0 ? <p className="blog-social-empty">Loading publishing history…</p> : posts.length===0 && !error ? <div className="blog-social-empty"><BookOpen size={28}/><b>No blog publishing records yet</b><span>Newly published Property Guides will appear here when added to the social publishing queue.</span></div> : <div className="blog-social-list">
        {posts.map(post=><article className="blog-social-row" key={post.id}>
          <div className="blog-social-row-icon">{post.platform==='facebook'?<Facebook size={20}/>:<Instagram size={20}/>}</div>
          <div className="blog-social-row-content">
            <b>{post.article?.title || 'Property Guide'}</b>
            <span className="blog-social-platform">{post.platform==='facebook'?'Facebook':'Instagram'}{post.article?.slug?' · /blog/'+post.article.slug:''}</span>
            <small>Added to queue: {dateLabel(post.created_at)}{post.published_at?' · Published: '+dateLabel(post.published_at):''}</small>
            {post.status==='queued' && <small className="blog-social-scheduled">Scheduled for next attempt: {dateLabel(post.next_attempt_at)}</small>}
            {post.status==='failed' && post.next_attempt_at && <small>Retry scheduled: {dateLabel(post.next_attempt_at)}</small>}
            {post.status==='publishing' && <small>Publishing is currently in progress.</small>}
            {post.last_attempt_at && post.status!=='published' && <small>Last attempt: {dateLabel(post.last_attempt_at)}</small>}
            {post.last_error && <small className="blog-social-error">Issue: {post.last_error}</small>}
          </div>
          <div className="blog-social-row-status"><span className={'blog-social-badge state-'+String(post.status||'unknown').replace(/[^a-z_]/g,'')}>{statusLabel(post.status)}</span>
            {post.permalink && <a href={post.permalink} target="_blank" rel="noreferrer">View social post <ArrowRight size={13}/></a>}
            {post.article_url && <a href={post.article_url} target="_blank" rel="noreferrer">Open article <ArrowRight size={13}/></a>}
          </div>
        </article>)}
      </div>}
    </section>
    <style>{`
      .blog-social-page{max-width:1120px;margin:0 auto}
      .blog-social-heading{display:grid;gap:10px;margin-bottom:22px}
      .blog-social-heading h1{margin:0;font-size:clamp(28px,4vw,38px);color:#243d30}
      .blog-social-heading p{margin:0;color:#718078}
      .blog-social-stats{display:grid;gap:12px;margin-bottom:12px}
      .blog-social-overview-stats{grid-template-columns:repeat(3,minmax(0,1fr))}
      .blog-social-status-stats{grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:18px}
      .blog-social-stats article{display:grid;gap:7px;padding:15px;border:1px solid #e4ebe6;border-radius:13px;background:#fff;min-width:0}
      .blog-social-stats span{font-size:12px;color:#748078}.blog-social-stats b{font-size:27px;color:#294b38}
      .blog-social-stats small{font-size:11px;color:#7b877f;line-height:1.4}
      .blog-social-panel{padding:20px;border:1px solid #e4ebe6;border-radius:15px;background:#fff;box-shadow:0 5px 18px rgba(25,55,39,.035)}
      .blog-social-panel-heading{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:15px}
      .blog-social-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .blog-social-sync-message{margin:0 0 14px;padding:11px 13px;border:1px solid #dcebe0;border-radius:10px;background:#f5faf6;color:#315f48;font-size:13px;line-height:1.5}
      .blog-social-refresh-message{margin:0 0 14px;color:#52715d;font-size:12px;line-height:1.5}
      .blog-social-panel-heading h2{margin:5px 0;font-size:21px;color:#263d30}
      .blog-social-panel-heading p{margin:0;font-size:13px;color:#718078}
      .blog-social-guides-panel{margin-bottom:16px}
      .blog-social-guide-list{display:grid;gap:9px}
      .blog-social-guide-row{display:grid;gap:10px;padding:13px;border:1px solid #e8eee9;border-radius:11px;min-width:0}
      .blog-social-guide-title{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
      .blog-social-guide-title>b{font-size:13px;line-height:1.45;color:#263d30;overflow-wrap:anywhere}
      .blog-social-guide-title>a{display:flex;align-items:center;gap:4px;flex:0 0 auto;color:#315f48;text-decoration:none;font-size:11px;font-weight:650}
      .blog-social-guide-platforms{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
      .blog-social-guide-platform{display:grid;justify-items:start;align-content:start;gap:6px;padding:10px;border-radius:9px;background:#f8faf8;min-width:0}
      .blog-social-guide-platform-name{display:flex;align-items:center;gap:6px;color:#52665a;font-size:11px;font-weight:700}
      .blog-social-guide-platform small{font-size:10px;color:#77837b;overflow-wrap:anywhere}
      .blog-social-badge.state-not_queued{background:#f1f3f2;color:#65736a}
      .blog-social-list{display:grid;gap:10px}
      .blog-social-row{display:flex;align-items:center;gap:13px;padding:14px;border:1px solid #e8eee9;border-radius:12px;min-width:0}
      .blog-social-row-icon{display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;border-radius:11px;background:#f0f5f2;color:#315f48}
      .blog-social-row-content{display:grid;gap:5px;flex:1;min-width:0}
      .blog-social-row-content>b{font-size:14px;color:#263d30;overflow-wrap:anywhere}
      .blog-social-platform,.blog-social-row-content small{font-size:11px;color:#77837b;overflow-wrap:anywhere}
      .blog-social-row-status{display:grid;justify-items:end;gap:8px;flex:0 0 auto}
      .blog-social-row-status>a{display:flex;align-items:center;gap:4px;color:#315f48;text-decoration:none;font-size:11px;font-weight:650}
      .blog-social-badge{padding:5px 9px;border-radius:20px;background:#f1f3f2;color:#65736a;font-size:10px;font-weight:750;text-transform:capitalize;white-space:nowrap}
      .blog-social-badge.state-published{background:#eaf7ee;color:#217343}
      .blog-social-badge.state-failed,.blog-social-badge.state-review_required{background:#fff2e8;color:#9b5b21}
      .blog-social-badge.state-queued,.blog-social-badge.state-publishing{background:#edf4ff;color:#315f9c}
      .blog-social-error{color:#a34e42!important}.blog-social-scheduled{color:#315f9c!important;font-weight:700}
      .blog-social-empty{display:grid;justify-items:center;gap:8px;padding:34px 15px;text-align:center;color:#78857d;font-size:13px}
      .blog-social-empty b{color:#3a5545}.blog-social-empty span{max-width:440px;line-height:1.5}
      @media(max-width:900px){.blog-social-status-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}\n      @media(max-width:700px){.blog-social-overview-stats{grid-template-columns:repeat(3,minmax(0,1fr))}.blog-social-overview-stats article{padding:11px 9px}.blog-social-overview-stats b{font-size:22px}.blog-social-guide-platforms{grid-template-columns:1fr 1fr}.blog-social-guide-title{flex-wrap:wrap}.blog-social-panel{padding:14px}.blog-social-row{align-items:flex-start;flex-wrap:wrap}.blog-social-row-content{flex-basis:calc(100% - 60px)}.blog-social-row-status{flex-direction:row;justify-items:start;flex-wrap:wrap;margin-left:55px}}
    `}</style>
  </section>
}
