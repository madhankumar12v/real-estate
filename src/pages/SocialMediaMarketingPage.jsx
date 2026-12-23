import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Facebook, Instagram, Youtube, BookOpen, ArrowRight, ShieldCheck, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase'
import SocialAutomationPage from './SocialAutomationPage'

const statusLabel = status => ({
  LIVE: 'LIVE',
  ACTION_REQUIRED: 'ACTION REQUIRED',
  EXPIRED: 'EXPIRED',
  PUBLISH_PERMISSION_UNVERIFIED: 'ACCOUNT ACCESS LIVE · PERMISSIONS NOT VERIFIED',
  UNVERIFIED: 'NOT VERIFIED',
  CHECK_FAILED: 'CHECK FAILED',
  NOT_CHECKED: 'NOT CHECKED'
}[status] || status || 'NOT CHECKED')

export default function SocialMediaMarketingPage({user}) {
  const [checking,setChecking] = useState(false)
  const [connection,setConnection] = useState(null)
  const [connectionError,setConnectionError] = useState('')
  const [blogHistory,setBlogHistory] = useState([])
  const [blogHistoryLoading,setBlogHistoryLoading] = useState(true)
  const [blogHistoryError,setBlogHistoryError] = useState('')
  const loadBlogHistory = async () => {
    setBlogHistoryLoading(true); setBlogHistoryError('')
    try {
      const {data,error} = await supabase.auth.getSession()
      if(error) throw error
      if(!data.session?.access_token) throw new Error('Your session has expired. Please sign in again.')
      const response = await fetch('/api/social-automation/blog-history',{headers:{Authorization:'Bearer '+data.session.access_token}})
      const result = await response.json().catch(()=>({}))
      if(!response.ok) throw new Error(result.error || 'Could not load blog publishing history.')
      setBlogHistory(Array.isArray(result.posts)?result.posts:[])
    } catch(error) { setBlogHistoryError(error.message || 'Could not load blog publishing history.') }
    finally { setBlogHistoryLoading(false) }
  }
  useEffect(() => { loadBlogHistory() }, [])
  const channels = [
    { title: 'Facebook', description: 'Property posts, publishing queue and history.', href: '/admin/facebook', className: 'facebook', icon: <Facebook size={25}/> },
    { title: 'Instagram', description: 'Images, reels, publishing queue and history.', href: '/admin/instagram', className: 'instagram', icon: <Instagram size={25}/> },
    { title: 'YouTube Shorts', description: 'Automatic property videos and 7-day rotation.', href: '/admin/youtube', className: 'youtube', icon: <Youtube size={25}/> },
    { title: 'Daily Content & Vlog', description: 'Daily SEO-focused content and engagement.', href: '/admin/vlog', className: 'content', icon: <BookOpen size={25}/> }
  ]
  const checkConnections = async () => {
    setChecking(true)
    setConnectionError('')
    try {
      const {data,error} = await supabase.auth.getSession()
      if(error) throw error
      if(!data.session?.access_token) throw new Error('Your session has expired. Please sign in again.')
      const response = await fetch('/api/social-automation/check-connections',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token}})
      const result = await response.json().catch(()=>({}))
      if(!response.ok) throw new Error(result.error || 'Meta connection check failed.')
      setConnection(result)
    } catch(error) {
      setConnectionError(error.message || 'Could not check Meta connections.')
    } finally {
      setChecking(false)
    }
  }
  const connectionCard = (name,result,icon,accountName) => {
    const permissionStatus=result?.publishing?.status
    const permissionVerified=permissionStatus==='VERIFIED'
    const permissionLabel=permissionStatus==='VERIFIED'?'VERIFIED':permissionStatus==='ACTION_REQUIRED'?'ACTION REQUIRED':permissionStatus==='EXPIRED'?'EXPIRED':permissionStatus==='CHECK_FAILED'?'CHECK FAILED':permissionStatus==='NOT_CHECKED'?'NOT CHECKED':permissionStatus==='UNVERIFIED'?'NOT VERIFIED':'NOT AVAILABLE'
    const permissionMessage=result?.publishing?.message || (permissionVerified?'Meta confirmed the required publishing permissions.':permissionStatus==='NOT_CHECKED'?'Permission check was skipped because account access could not be verified.':'Permission check not available.')
    return <article className="social-meta-card">
      <div className="social-meta-card-heading">{icon}<b>{name} account</b><span className={'social-meta-status '+((result?.status==='LIVE')?'is-live':result?'is-warning':'')}>{statusLabel(result?.status)}</span></div>
      <strong className="social-meta-account-name">{result?.pageName || result?.username || result?.accountName || result?.name || accountName}</strong>
      <p>{result?.message || 'Run a connection check to verify the saved token.'}</p>
      <div className="social-permission-row"><b>{name} publishing permission</b><span className={'social-meta-status '+(permissionVerified?'is-live':'is-warning')}>{permissionLabel}</span></div>
      <small className="social-permission-message">{permissionMessage}</small>
    </article>
  }
  return <section className="section page-section social-hub-page">
    <header className="social-hub-heading">
      <span className="eyebrow">MRSA PROPERTIES · ADMIN WORKSPACE</span>
      <h1>Social Media Manager</h1>
      <p className="muted">Monitor your social publishing system and choose a channel to open its dedicated management page.</p>
      <div className="social-hub-notice"><ShieldCheck size={18}/><span>Website listing admin approval remains mandatory. Facebook and Instagram automation continues without separate social-post approval.</span></div>
    </header>

    <section className="social-dashboard-section social-channels-section">
      <div className="social-dashboard-section-heading"><div><span className="eyebrow">CHANNEL WORKSPACES</span><h2>Choose a channel</h2><p className="muted">Each channel opens its own dedicated management page.</p></div></div>
      <nav className="social-hub-grid" aria-label="Social media management channels">
        {channels.map(channel=><Link key={channel.href} className={'social-hub-card '+channel.className} to={channel.href}>
          <span className="social-hub-icon">{channel.icon}</span>
          <span className="social-hub-copy"><b>{channel.title}</b><small>{channel.description}</small></span>
          <ArrowRight className="social-hub-arrow" size={20}/>
        </Link>)}
      </nav>
    </section>

    <section className="social-dashboard-section">
      <div className="social-dashboard-section-heading">
        <div><span className="eyebrow">META CONNECTION & TOKEN STATUS</span><h2>Meta account verification</h2><p className="muted">Checks the saved Cloudflare tokens directly against Meta. No token values are displayed.</p></div>
        <button className="btn btn-outline" onClick={checkConnections} disabled={checking}><RefreshCw size={15}/>{checking?'Checking…':'Check Connection'}</button>
      </div>
      {connectionError && <div className="instagram-publishing-error" role="alert">{connectionError}</div>}
      <div className="social-meta-grid">
        {connectionCard('Facebook Page',connection?.facebook,<Facebook size={18}/>,'Mrsa Wealth Properties')}
        {connectionCard('Instagram',connection?.instagram,<Instagram size={18}/>,'@mrsa_wealth_properties')}
      </div>
      <p className="social-meta-footnote">LIVE requires Meta to confirm both account access and the platform’s required publishing permissions. Permission verification uses Meta’s read-only token debugger; it does not publish a test post. Configure META_APP_ID and META_APP_SECRET in Cloudflare to enable permission-level checks.</p>
      {connection?.checkedAt && <small className="social-last-checked">Last checked: {new Date(connection.checkedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})} IST</small>}
    </section>

    <section className="social-dashboard-section">
      <SocialAutomationPage user={user} overviewOnly />
    </section>

    <section className="social-dashboard-section">
      <SocialAutomationPage user={user} settingsOnly />
    </section>
    <section className="social-dashboard-section blog-social-history" aria-labelledby="blog-social-history-title">
      <div className="social-dashboard-section-heading">
        <div><span className="eyebrow">PROPERTY GUIDES · FACEBOOK & INSTAGRAM</span><h2 id="blog-social-history-title">Blog publishing history</h2><p className="muted">Track automatic social posts created when a Property Guide is published. Existing archive articles are kept as historical records and are not reposted.</p></div>
        <button className="btn btn-outline" onClick={loadBlogHistory} disabled={blogHistoryLoading}><RefreshCw size={15}/>{blogHistoryLoading?'Loading…':'Refresh history'}</button>
      </div>
      {blogHistoryError && <div className="instagram-publishing-error" role="alert">{blogHistoryError}</div>}
      <div className="blog-social-history-summary">
        <span><b>{blogHistory.length}</b> tracked records</span><span><b>{blogHistory.filter(post=>post.status==='published').length}</b> published</span><span><b>{blogHistory.filter(post=>post.status==='queued'||post.status==='publishing').length}</b> queued / processing</span><span><b>{blogHistory.filter(post=>post.status==='failed'||post.status==='review_required').length}</b> need attention</span>
      </div>
      {blogHistoryLoading && !blogHistory.length ? <p className="muted">Loading blog publishing history…</p> : blogHistory.length ? <div className="blog-social-history-list">
        {blogHistory.map(post=><article className="blog-social-history-row" key={post.id}>
          <div className="blog-social-history-main">
            <b>{post.article?.title || 'Property Guide'}</b><small>{post.platform==='facebook'?'Facebook':'Instagram'} · {post.article?.slug ? '/blog/'+post.article.slug : 'Property Guide'}</small>
            <small>Created: {post.created_at ? new Date(post.created_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST' : 'Date unavailable'}</small>
            {post.published_at && <small>Published: {new Date(post.published_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST'}</small>}
            {post.last_attempt_at && post.status!=='published' && <small>Last attempt: {new Date(post.last_attempt_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST'}</small>}
            {post.last_error && <small className="blog-social-history-error">Note: {post.last_error}</small>}
          </div>
          <div className="blog-social-history-actions"><span className={'blog-social-status status-'+String(post.status||'unknown').replace(/[^a-z_]/g,'')}>{String(post.status||'unknown').replaceAll('_',' ')}</span>
            {post.permalink && <a className="text-link" href={post.permalink} target="_blank" rel="noreferrer">View post <ArrowRight size={13}/></a>}
            {post.article_url && <a className="text-link" href={post.article_url} target="_blank" rel="noreferrer">Read guide <ArrowRight size={13}/></a>}
          </div>
        </article>)}
      </div> : !blogHistoryError ? <p className="muted">No blog social publishing records yet. Newly published guides will appear here after they are added to the publishing queue.</p> : null}
      <style>{'.blog-social-history-summary{display:flex;gap:9px;flex-wrap:wrap;margin:14px 0}.blog-social-history-summary span{padding:8px 11px;border:1px solid #e5ece7;border-radius:9px;background:#fbfdfb;color:#627168;font-size:12px}.blog-social-history-summary b{color:#243d2f}.blog-social-history-list{display:grid;gap:9px}.blog-social-history-row{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding:13px;border:1px solid #e5ece7;border-radius:11px;background:#fff}.blog-social-history-main{display:grid;gap:5px;min-width:0}.blog-social-history-main>b{color:#263d30;font-size:14px}.blog-social-history-main small{color:#748078;font-size:11px;line-height:1.5;overflow-wrap:anywhere}.blog-social-history-error{color:#a34e42!important}.blog-social-history-actions{display:grid;justify-items:end;gap:9px;flex:0 0 auto}.blog-social-status{padding:5px 9px;border-radius:20px;background:#f1f3f2;color:#65736a;font-size:10px;font-weight:750;text-transform:capitalize}.blog-social-status.status-published{background:#eaf7ee;color:#217343}.blog-social-status.status-failed,.blog-social-status.status-review_required{background:#fff2e8;color:#9b5b21}.blog-social-status.status-queued,.blog-social-status.status-publishing{background:#edf4ff;color:#315f9c}@media(max-width:600px){.blog-social-history-row{display:grid}.blog-social-history-actions{display:flex;align-items:center;justify-items:start;flex-wrap:wrap}}'}</style>
    </section>

    <style>{`
      .social-hub-page{max-width:1120px;margin:0 auto}
      .social-hub-heading{max-width:820px;margin:0 auto 25px;text-align:center}
      .social-hub-heading h1{margin:8px 0;font-size:clamp(30px,4vw,42px)}
      .social-hub-heading>p{margin:0;color:#687b70}
      .social-hub-notice{display:flex;align-items:center;justify-content:center;gap:9px;margin:18px auto 0;padding:12px 15px;border:1px solid #dce9e1;border-radius:12px;background:#f6faf7;color:#385b48;font-size:12px;line-height:1.55;text-align:left}
      .social-hub-notice svg{flex:0 0 auto}
      .social-dashboard-section{margin:22px 0;padding:20px;border:1px solid #e5ece7;border-radius:16px;background:#fff;box-shadow:0 5px 18px rgba(25,55,39,.035)}
      .social-dashboard-section>.instagram-publishing-page{padding:0;margin:0}
      .social-dashboard-section-heading{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:16px;flex-wrap:wrap}
      .social-dashboard-section-heading h2{margin:5px 0;font-size:21px}
      .social-dashboard-section-heading p{margin:0;font-size:13px}
      .social-meta-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      .social-meta-card{padding:15px;border:1px solid #e5ece7;border-radius:12px;background:#fbfdfb;min-width:0}
      .social-meta-card-heading{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
      .social-meta-card-heading>b{font-size:14px;flex:1}
      .social-meta-status{font-size:10px;font-weight:750;letter-spacing:.04em;padding:5px 8px;border-radius:20px;background:#f1f3f2;color:#69756e}
      .social-meta-status.is-live{background:#eaf7ee;color:#217343}
      .social-meta-status.is-warning{background:#fff5e6;color:#936018}
      .social-meta-account-name{display:block;margin-top:10px;color:#263d30;font-size:14px;overflow-wrap:anywhere}.social-permission-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;padding-top:12px;border-top:1px solid #e8eee9}.social-permission-row>b{font-size:12px;color:#43584a}.social-meta-card .social-permission-message{margin-top:7px}.social-meta-card p{margin:7px 0 0;color:#65756b;font-size:12px;line-height:1.5}
      .social-meta-card small{display:block;margin-top:7px;color:#758279;font-size:11px;line-height:1.5}
      .social-meta-footnote,.social-last-checked{display:block;margin:12px 0 0;color:#748078;font-size:11px;line-height:1.55}
      .social-dashboard-section .instagram-publishing-heading{display:none}
      .social-dashboard-section .instagram-publishing-panel{box-shadow:none}
      .social-dashboard-section .section{padding:0}
      .social-dashboard-section .mrsa-overview-dashboard{margin-top:0!important}
      .social-dashboard-section .instagram-publishing-page{max-width:none}
      .social-dashboard-section .mrsa-daily-report{margin-top:20px}
      .social-hub-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;max-width:900px;margin:0 auto}
      .social-hub-card{display:flex;align-items:center;gap:15px;min-height:100px;padding:18px;border:1px solid #e3eae5;border-radius:15px;background:#fff;color:#20364b;text-decoration:none;box-shadow:0 5px 18px rgba(25,55,39,.045);transition:transform .18s,border-color .18s,box-shadow .18s}
      .social-hub-card:hover{transform:translateY(-2px);border-color:#b9cfc0;box-shadow:0 9px 24px rgba(25,55,39,.09)}
      .social-hub-icon{display:grid;place-items:center;flex:0 0 50px;width:50px;height:50px;border-radius:13px;background:#f0f5f2;color:#315f48}
      .social-hub-card.facebook .social-hub-icon{background:#edf3ff;color:#2563b8}
      .social-hub-card.instagram .social-hub-icon{background:#fff0f5;color:#bd3978}
      .social-hub-card.youtube .social-hub-icon{background:#fff0ef;color:#c83232}
      .social-hub-copy{display:grid;gap:5px;min-width:0;flex:1}
      .social-hub-copy b{font-size:16px}
      .social-hub-copy small{font-size:12px;line-height:1.45;color:#718078}
      .social-hub-arrow{flex:0 0 auto;color:#82958a}
      .social-channels-section{padding-bottom:22px}
      @media(max-width:700px){.social-meta-grid,.social-hub-grid{grid-template-columns:1fr}.social-dashboard-section{padding:14px;margin:16px 0}.social-meta-card-heading{align-items:flex-start}.social-hub-card{min-height:88px;padding:14px}.social-dashboard-section .mrsa-overview-kpis{grid-template-columns:1fr 1fr}.social-dashboard-section .mrsa-status-grid{grid-template-columns:1fr 1fr}}
    `}</style>
  </section>
}
