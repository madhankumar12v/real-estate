import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Facebook, Instagram, Youtube, BookOpen, ArrowRight, ShieldCheck, RefreshCw } from 'lucide-react'
import SocialAutomationPage from './SocialAutomationPage'
import { supabase } from '../lib/supabase'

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
      if(!supabase) throw new Error('Supabase is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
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
