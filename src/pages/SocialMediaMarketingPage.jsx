import { useState } from 'react'
import { Facebook, Instagram, Youtube, LayoutDashboard, History, ShieldCheck, Settings2, Wrench, ChevronDown, Clock3, RefreshCw, BookOpen, MapPin, MessageSquareText, Sparkles, CalendarDays } from 'lucide-react'
import { supabase } from '../lib/supabase'
import SocialAutomationPage from './SocialAutomationPage'
import YouTubeShortsAutomationPanel from './YouTubeShortsAutomationPanel'

export default function SocialMediaMarketingPage({ user }) {
  const [youtubeCheck,setYoutubeCheck]=useState(null)
  const [checkingYoutube,setCheckingYoutube]=useState(false)
  const [youtubeError,setYoutubeError]=useState('')
  const checkYoutube=async()=>{
    setCheckingYoutube(true);setYoutubeError('')
    try{
      const {data,error}=await supabase.auth.getSession()
      if(error)throw error
      if(!data.session?.access_token)throw new Error('Your admin session has expired. Please sign in again.')
      const response=await fetch('/api/youtube/check-connection',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token}})
      const result=await response.json().catch(()=>({}))
      if(!response.ok)throw new Error(result.error||'Could not check YouTube connection.')
      setYoutubeCheck(result)
    }catch(error){setYoutubeError(error.message||'Could not check YouTube connection.')}
    finally{setCheckingYoutube(false)}
  }
  const [connectionCheck,setConnectionCheck]=useState(null)
  const [checkingConnections,setCheckingConnections]=useState(false)
  const [connectionError,setConnectionError]=useState('')
  const checkConnections=async()=>{
    setCheckingConnections(true);setConnectionError('')
    try{
      const {data,error}=await supabase.auth.getSession()
      if(error)throw error
      if(!data.session?.access_token)throw new Error('Your admin session has expired. Please sign in again.')
      const response=await fetch('/api/social-automation/check-connections',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token}})
      const result=await response.json().catch(()=>({}))
      if(!response.ok)throw new Error(result.error||'Could not check Meta connections.')
      setConnectionCheck(result)
    }catch(error){setConnectionError(error.message||'Could not check Meta connections.')}
    finally{setCheckingConnections(false)}
  }
  const statusLabel=status=>({LIVE:'LIVE',EXPIRED:'EXPIRED',NOT_CONFIGURED:'NOT CONFIGURED',ACTION_REQUIRED:'ACTION REQUIRED',CHECK_FAILED:'CHECK FAILED',PUBLISH_PERMISSION_UNVERIFIED:'PERMISSIONS UNVERIFIED',VERIFIED:'VERIFIED',UNVERIFIED:'UNVERIFIED',NOT_CHECKED:'NOT CHECKED'}[status]||'NOT CHECKED')
  const statusColor=status=>status==='LIVE'?'#18794e':status==='EXPIRED'||status==='ACTION_REQUIRED'?'#b42318':'#8a5a12'
  const openChannel=(event,id)=>{event.preventDefault();const section=document.getElementById(id);if(section){section.open=true;section.scrollIntoView({behavior:'smooth',block:'start'})}}
  return <section className="section page-section social-marketing-page">
    <header className="social-marketing-header">
      <div>
        <span className="eyebrow">MRSA PROPERTIES · ADMIN WORKSPACE</span>
        <h1>Social Media Manager</h1>
        <p className="muted">Manage four organic-growth channels from one workspace: Facebook, Instagram, YouTube Shorts and daily SEO-focused content. Your website’s listing approval process remains unchanged.</p>
      </div>
      <div className="social-marketing-header-note"><ShieldCheck size={17}/><span>Website listing admin approval is required. Facebook and Instagram posts publish automatically without separate social media approval.</span></div>
    </header>

    <section className="social-token-check" aria-label="Meta token connection status">
      <div className="social-token-check-heading"><div><b>Meta connection &amp; token status</b><small>Checks the saved Cloudflare tokens directly against Meta. No token values are displayed.</small></div><button className="btn btn-outline" onClick={checkConnections} disabled={checkingConnections}><RefreshCw size={15}/>{checkingConnections?'Checking…':'Check Connection'}</button></div>
      {connectionError&&<p className="social-token-error" role="alert">{connectionError}</p>}
      <div className="social-token-grid">
        {['facebook','instagram'].map(platform=>{const result=connectionCheck?.[platform];return <article key={platform} className="social-token-card"><span>{platform==='facebook'?<Facebook size={17}/>:<Instagram size={17}/>} {platform==='facebook'?'Facebook Page':'Instagram account'}</span><strong style={{color:statusColor(result?.status)}}>{statusLabel(result?.status)}</strong><small>{result?.name||result?.message||(connectionCheck?'No result returned.':'Run a connection check to verify the saved token.')}</small></article>})}
      </div>
      {connectionCheck?.checkedAt&&<small className="social-token-checked">Last checked: {new Date(connectionCheck.checkedAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}</small>}
      {connectionCheck&&<div className="social-token-grid">{['facebook','instagram'].map(platform=>{const result=connectionCheck[platform];return <article key={platform+'-permissions'} className="social-token-card"><span>{platform==='facebook'?'Facebook':'Instagram'} publishing permission</span><strong style={{color:result?.publishing?.status==='VERIFIED'?'#18794e':result?.publishing?.status==='ACTION_REQUIRED'||result?.publishing?.status==='EXPIRED'?'#b42318':'#8a5a12'}}>{statusLabel(result?.publishing?.status)}</strong><small>{result?.publishing?.message||'Permission check not available.'}</small></article>})}</div>}
      <p className="social-token-footnote">LIVE now requires Meta to confirm both account access and the platform’s required publishing permissions. Permission verification uses Meta’s read-only token debugger; it does not publish a test post. Configure META_APP_ID and META_APP_SECRET in Cloudflare to enable permission-level checks. No token or app-secret values are displayed.</p>
    </section>

    <nav className="social-channel-grid" aria-label="Social media channels">
      <a className="social-channel-card facebook" href="#social-facebook" onClick={event=>openChannel(event,'social-facebook')}><span className="social-channel-icon"><Facebook size={22}/></span><span><b>Facebook</b><small>Property posts &amp; queue</small></span><span className="social-channel-arrow">→</span></a>
      <a className="social-channel-card instagram" href="#social-instagram" onClick={event=>openChannel(event,'social-instagram')}><span className="social-channel-icon"><Instagram size={22}/></span><span><b>Instagram</b><small>Images, reels &amp; queue</small></span><span className="social-channel-arrow">→</span></a>
      <a className="social-channel-card youtube" href="#social-youtube" onClick={event=>openChannel(event,'social-youtube')}><span className="social-channel-icon"><Youtube size={22}/></span><span><b>YouTube Shorts</b><small>Automatic property videos</small></span><span className="social-channel-arrow">→</span></a>
      <a className="social-channel-card content" href="#social-daily-content" onClick={event=>openChannel(event,'social-daily-content')}><span className="social-channel-icon"><BookOpen size={22}/></span><span><b>Daily Content &amp; Engagement</b><small>SEO, local reach &amp; useful posts</small></span><span className="social-channel-arrow">→</span></a>
    </nav>

    <div className="social-marketing-accordion">
      <details className="social-marketing-accordion-item" open>
        <summary>
          <span className="social-marketing-accordion-icon"><LayoutDashboard size={18}/></span>
          <span className="social-marketing-accordion-copy"><b>Overview</b><small>Publishing totals, queue status and today’s activity.</small></span>
          <ChevronDown className="social-marketing-chevron" size={19}/>
        </summary>
        <div className="social-marketing-accordion-body"><SocialAutomationPage user={user} overviewOnly /></div>
      </details>

      <details className="social-marketing-accordion-item">
        <summary>
          <span className="social-marketing-accordion-icon"><Settings2 size={18}/></span>
          <span className="social-marketing-accordion-copy"><b>Automation Settings</b><small>Master switch, publishing schedule and 7-day property cycle.</small></span>
          <ChevronDown className="social-marketing-chevron" size={19}/>
        </summary>
        <div className="social-marketing-accordion-body"><SocialAutomationPage user={user} settingsOnly /></div>
      </details>

      <details id="social-youtube" className="social-marketing-accordion-item">
        <summary>
          <span className="social-marketing-accordion-icon youtube"><Youtube size={18}/></span>
          <span className="social-marketing-accordion-copy"><b>YouTube Manager</b><small>Verify Google OAuth, refresh-token health and the connected channel.</small></span>
          <ChevronDown className="social-marketing-chevron" size={19}/>
        </summary>
        <div className="social-marketing-accordion-body">
          <div className="youtube-manager-card">
            <div className="youtube-manager-heading"><div><b>YouTube channel connection</b><small>Uses the saved Cloudflare secrets to request a short-lived access token and read your channel. No token values are shown or stored in the dashboard.</small></div><button className="btn btn-outline" onClick={checkYoutube} disabled={checkingYoutube}><RefreshCw size={15}/>{checkingYoutube?'Checking…':'Check YouTube Connection'}</button></div>
            {youtubeError&&<p className="social-token-error" role="alert">{youtubeError}</p>}
            <div className="youtube-manager-result"><strong style={{color:youtubeCheck?.status==='LIVE'?'#18794e':youtubeCheck?.status==='ACTION_REQUIRED'||youtubeCheck?.status==='CHANNEL_MISMATCH'?'#b42318':'#8a5a12'}}>{youtubeCheck?.status||'NOT CHECKED'}</strong><span>{youtubeCheck?.channel?.title||youtubeCheck?.message||'Run a check to verify the saved refresh token and channel access.'}</span></div>
            {youtubeCheck?.channel?.id&&<small className="social-token-checked">Channel ID: {youtubeCheck.channel.id}</small>}
            {youtubeCheck?.checkedAt&&<small className="social-token-checked">Last checked: {new Date(youtubeCheck.checkedAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}</small>}
            <p className="social-token-footnote">Required Cloudflare secrets: YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET and YOUTUBE_REFRESH_TOKEN. YOUTUBE_CHANNEL_ID is optional but recommended to detect connecting the wrong channel. This check does not upload or publish a video.</p>
            <YouTubeShortsAutomationPanel user={user} />
          </div>
        </div>
      </details>

      <details id="social-facebook" className="social-marketing-accordion-item">
        <summary>
          <span className="social-marketing-accordion-icon facebook"><Facebook size={18}/></span>
          <span className="social-marketing-accordion-copy"><b>Facebook Manager</b><small>Facebook property queue, publishing status and post history.</small></span>
          <ChevronDown className="social-marketing-chevron" size={19}/>
        </summary>
        <div className="social-marketing-accordion-body"><SocialAutomationPage user={user} platformFilter="facebook" /></div>
      </details>

      <details id="social-instagram" className="social-marketing-accordion-item">
        <summary>
          <span className="social-marketing-accordion-icon instagram"><Instagram size={18}/></span>
          <span className="social-marketing-accordion-copy"><b>Instagram Manager</b><small>Instagram property queue, publishing status and post history.</small></span>
          <ChevronDown className="social-marketing-chevron" size={19}/>
        </summary>
        <div className="social-marketing-accordion-body"><SocialAutomationPage user={user} platformFilter="instagram" /></div>
      </details>

            <details id="social-daily-content" className="social-marketing-accordion-item">
        <summary><span className="social-marketing-accordion-icon content"><BookOpen size={18}/></span><span className="social-marketing-accordion-copy"><b>Daily Content &amp; Engagement</b><small>Daily image and text content for organic reach, local discovery and website visits.</small></span><ChevronDown className="social-marketing-chevron" size={19}/></summary>
        <div className="social-marketing-accordion-body">
          <div className="daily-content-intro"><div><span className="eyebrow">ORGANIC CONTENT STUDIO</span><h2>Make MrSa useful every day</h2><p>Build trust with buyers through helpful, original posts—not only property advertisements.</p></div><span className="daily-content-status">Publishing not connected</span></div>
          <div className="daily-content-grid">
            <article><span><MapPin size={17}/></span><b>Local property insights</b><p>Vellore, Katpadi, Ranipet, Arcot and nearby area highlights, connectivity and locality guides.</p></article>
            <article><span><ShieldCheck size={17}/></span><b>Buyer education</b><p>Plot document checks, patta, approvals, registration, site visits and safe buying tips.</p></article>
            <article><span><Sparkles size={17}/></span><b>Property &amp; brand stories</b><p>New approved listings, project highlights, customer FAQs and MrSa service explainers.</p></article>
            <article><span><MessageSquareText size={17}/></span><b>Engagement posts</b><p>Polls, questions, quizzes, festival greetings and prompts that invite genuine discussion.</p></article>
          </div>
          <div className="daily-content-calendar"><h3><CalendarDays size={17}/> Suggested weekly content rotation</h3><div><b>Monday</b><span>Local area spotlight</span></div><div><b>Tuesday</b><span>Buyer education / document tip</span></div><div><b>Wednesday</b><span>Property feature or project highlight</span></div><div><b>Thursday</b><span>Real-estate FAQ or myth vs fact</span></div><div><b>Friday</b><span>Engagement question or poll</span></div><div><b>Saturday</b><span>Local market and investment insight</span></div><div><b>Sunday</b><span>Weekly recap and brand/community post</span></div></div>
          <section className="daily-content-monitor" aria-label="Daily content publishing monitor">
            <div className="daily-content-monitor-heading"><div><b>Daily Content publishing monitor</b><small>Destination setup and queue health</small></div><span>NOT CONFIGURED</span></div>
            <div className="daily-content-monitor-grid">
              <article><b>Facebook</b><strong>Not connected</strong><small>Daily content queue not created</small></article>
              <article><b>Instagram</b><strong>Not connected</strong><small>Daily content queue not created</small></article>
              <article><b>Published</b><strong>—</strong><small>No daily-content publish records</small></article>
              <article><b>Queue / Failed / Rejected</b><strong>—</strong><small>No daily-content status records</small></article>
            </div>
            <p>Daily Content is currently a planning workspace only. It will not publish until its own content-generation, media, queue, destination-dispatch and history workflow is added. Existing Facebook/Instagram property posts and YouTube Shorts continue independently.</p>
          </section>
          <div className="daily-content-note"><b>SEO approach:</b> Link useful posts to relevant MrSa website pages or articles, use natural Vellore-area keywords, write original captions and add descriptive image alt text on the website. Social posts can support discovery and referral traffic, but do not directly guarantee higher Google rankings.</div>
          <div className="daily-content-build-note"><b>Automation status:</b> This section establishes the content plan only. Daily content generation, image creation, platform-specific scheduling and publishing still need a dedicated workflow and storage; no posts will be published by this section yet.</div>
        </div>
      </details>

<details className="social-marketing-accordion-item">
        <summary>
          <span className="social-marketing-accordion-icon"><History size={18}/></span>
          <span className="social-marketing-accordion-copy"><b>Publishing History</b><small>Recently published posts and property-wise publishing records.</small></span>
          <ChevronDown className="social-marketing-chevron" size={19}/>
        </summary>
        <div className="social-marketing-accordion-body"><SocialAutomationPage user={user} historyOnly /></div>
      </details>

      <details className="social-marketing-accordion-item">
        <summary>
          <span className="social-marketing-accordion-icon"><Wrench size={18}/></span>
          <span className="social-marketing-accordion-copy"><b>Troubleshooting</b><small>Connection checks, common errors and safe recovery steps.</small></span>
          <ChevronDown className="social-marketing-chevron" size={19}/>
        </summary>
        <div className="social-marketing-accordion-body">
          <div className="social-troubleshooting-grid">
            <article><b><ShieldCheck size={16}/> Check Cloudflare secrets</b><p>Open Cloudflare Dashboard → Workers &amp; Pages → mrsa → Settings → Variables and Secrets. Confirm the Supabase service-role key, Facebook Page access token and Instagram access token are configured as secrets. Never paste secret values into chat or website code.</p></article>
            <article><b><Clock3 size={16}/> Posts are waiting in the queue</b><p>Automatic publishing runs in scheduled slots from 10:00 AM to 10:00 PM IST. Check that automation is active and that the listing is still approved on the website.</p></article>
            <article><b><Facebook size={16}/> Facebook or Instagram failed</b><p>Open the relevant platform section and inspect the post error. Resolve token, permission or image issues before retrying. Do not repeatedly retry a post marked “Verify in Meta”; first check whether Meta already published it.</p></article>
            <article><b><History size={16}/> Avoid duplicate posts</b><p>Use Publishing History to check the latest status and permalink. If a result is uncertain, verify it in the Meta account before attempting another publish.</p></article>
          </div>
        </div>
      </details>
    </div>

    <style>{`
      .social-marketing-header{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:22px}
      .social-marketing-header h1{margin:7px 0;font-size:clamp(30px,4vw,42px);color:#20364b}
      .social-marketing-header>div:first-child{max-width:760px}
      .social-marketing-header-note{display:flex;align-items:center;gap:8px;padding:11px 14px;border:1px solid #dcebe4;border-radius:10px;background:#f5faf7;color:#286b53;font-size:12px;font-weight:600;max-width:300px}
      .social-token-check{margin:0 0 18px;padding:16px;border:1px solid #e2ebe6;border-radius:14px;background:#fff}
      .social-token-check-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .social-token-check-heading>div{display:grid;gap:4px}.social-token-check-heading b{font-size:14px;color:#20364b}.social-token-check-heading small,.social-token-checked,.social-token-footnote{font-size:11px;color:#718078;line-height:1.55}
      .social-token-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:13px}
      .social-token-card{display:grid;gap:7px;padding:13px;border:1px solid #e8eeeb;border-radius:10px;background:#fbfdfc;min-width:0}
      .social-token-card>span{display:flex;align-items:center;gap:7px;color:#50645a;font-size:12px;font-weight:650}.social-token-card>strong{font-size:15px;letter-spacing:.03em}.social-token-card>small{font-size:11px;color:#718078;line-height:1.5;overflow-wrap:anywhere}
      .social-token-error{color:#b42318;font-size:12px}.social-token-checked{display:block;margin-top:10px}.social-token-footnote{margin:8px 0 0}
      .social-channel-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0 0 18px}
      .social-channel-card{display:flex;align-items:center;gap:11px;min-width:0;padding:15px;border:1px solid #e2ebe6;border-radius:13px;background:#fff;color:#20364b;text-decoration:none;transition:border-color .18s,transform .18s}.social-channel-card:hover{border-color:#a9c9b8;transform:translateY(-2px)}
      .social-channel-icon{display:grid;place-items:center;flex:0 0 40px;width:40px;height:40px;border-radius:11px;background:#edf4f0;color:#246a51}.social-channel-card.facebook .social-channel-icon{background:#edf4ff;color:#1877f2}.social-channel-card.instagram .social-channel-icon{background:#f8eef5;color:#a13d78}.social-channel-card.youtube .social-channel-icon{background:#fff0ef;color:#c5221f}.social-channel-card.content .social-channel-icon{background:#f1efff;color:#6654b8}
      .social-channel-card>span:nth-child(2){display:grid;gap:4px;min-width:0}.social-channel-card b{font-size:13px;line-height:1.3}.social-channel-card small{font-size:10px;line-height:1.4;color:#718078}.social-channel-arrow{margin-left:auto;color:#82938a;font-size:18px}.social-marketing-accordion-item[id]{scroll-margin-top:18px}.social-marketing-accordion-icon.content{background:#f1efff;color:#6654b8}
      .daily-content-monitor{margin:15px 0;padding:15px;border:1px solid #e8eeeb;border-radius:11px;background:#fff}
      .daily-content-monitor-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .daily-content-monitor-heading>div{display:grid;gap:4px}.daily-content-monitor-heading b{font-size:13px;color:#20364b}.daily-content-monitor-heading small{font-size:10px;color:#718078}
      .daily-content-monitor-heading>span{padding:5px 9px;border-radius:20px;background:#fff4e5;color:#8a5a12;font-size:10px;font-weight:750}
      .daily-content-monitor-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:12px}
      .daily-content-monitor-grid article{display:grid;gap:5px;padding:11px;border:1px solid #edf1ef;border-radius:9px;background:#fbfdfc;min-width:0}
      .daily-content-monitor-grid article b{font-size:10px;color:#718078}.daily-content-monitor-grid article strong{font-size:12px;color:#8a5a12}.daily-content-monitor-grid article small{font-size:9px;color:#89958f;line-height:1.4}
      .daily-content-monitor>p{margin:11px 0 0;color:#687a71;font-size:10px;line-height:1.6}
      .daily-content-intro{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:16px}.daily-content-intro h2{margin:6px 0;color:#20364b;font-size:22px}.daily-content-intro p{margin:0;color:#718078;font-size:12px;line-height:1.6}.daily-content-status{white-space:nowrap;padding:6px 10px;border-radius:20px;background:#f1efff;color:#6654b8;font-size:11px;font-weight:700}
      .daily-content-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}.daily-content-grid article{padding:15px;border:1px solid #e8eeeb;border-radius:11px;background:#fbfdfc}.daily-content-grid article>span{display:grid;place-items:center;width:32px;height:32px;margin-bottom:9px;border-radius:9px;background:#edf4f0;color:#286b53}.daily-content-grid article b{font-size:13px;color:#20364b}.daily-content-grid article p{margin:6px 0 0;color:#687a71;font-size:11px;line-height:1.65}
      .daily-content-calendar{margin-top:15px;padding:15px;border:1px solid #e8eeeb;border-radius:11px;background:#fff}.daily-content-calendar h3{display:flex;align-items:center;gap:8px;margin:0 0 10px;color:#20364b;font-size:14px}.daily-content-calendar>div{display:grid;grid-template-columns:105px 1fr;gap:10px;padding:8px 0;border-top:1px solid #edf1ef;font-size:12px}.daily-content-calendar>div b{color:#50645a}.daily-content-calendar>div span{color:#687a71}
      .daily-content-note,.daily-content-build-note{margin-top:12px;padding:13px;border-radius:10px;background:#f5faf7;color:#50645a;font-size:11px;line-height:1.65}.daily-content-build-note{background:#fff8ed;color:#805b20}
      .social-marketing-accordion{display:grid;gap:12px}
      .social-marketing-accordion-item{overflow:hidden;border:1px solid #e2ebe6;border-radius:15px;background:#fff;box-shadow:0 5px 18px #20364b08}
      .social-marketing-accordion-item>summary{display:flex;align-items:center;gap:14px;min-height:76px;padding:14px 18px;cursor:pointer;list-style:none}
      .social-marketing-accordion-item>summary::-webkit-details-marker{display:none}
      .social-marketing-accordion-item>summary:hover{background:#fbfdfc}
      .social-marketing-accordion-icon{display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;border-radius:12px;background:#edf4f0;color:#246a51}
      .social-marketing-accordion-icon.facebook{background:#edf4ff;color:#1877f2}
      .social-marketing-accordion-icon.instagram{background:#f8eef5;color:#a13d78}
      .social-marketing-accordion-icon.youtube{background:#fff0ef;color:#c5221f}
      .youtube-manager-card{padding:16px;border:1px solid #e8eeeb;border-radius:12px;background:#fbfdfc}
      .youtube-manager-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .youtube-manager-heading>div{display:grid;gap:5px;max-width:650px}.youtube-manager-heading b{font-size:14px;color:#20364b}.youtube-manager-heading small{font-size:11px;color:#718078;line-height:1.55}
      .youtube-manager-result{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:15px;padding:13px;border:1px solid #e8eeeb;border-radius:10px;background:#fff}.youtube-manager-result strong{font-size:14px;letter-spacing:.03em}.youtube-manager-result span{font-size:12px;color:#50645a;overflow-wrap:anywhere}
      .social-marketing-accordion-copy{display:grid;gap:4px;flex:1;min-width:0}
      .social-marketing-accordion-copy b{color:#20364b;font-size:15px}
      .social-marketing-accordion-copy small{color:#718096;font-size:12px;line-height:1.45}
      .social-marketing-chevron{flex:0 0 auto;color:#75867e;transition:transform .2s}
      .social-marketing-accordion-item[open]>summary{border-bottom:1px solid #edf1ef;background:#fbfdfc}
      .social-marketing-accordion-item[open] .social-marketing-chevron{transform:rotate(180deg)}
      .social-marketing-accordion-body{padding:18px}
      .social-marketing-accordion-body>.instagram-publishing-page{max-width:none;padding:0;margin:0}
      .social-marketing-accordion-body .instagram-publishing-heading{display:none}
      .social-marketing-accordion-body>.instagram-publishing-page>.admin-stats{margin-top:18px}
      .social-troubleshooting-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      .social-troubleshooting-grid article{padding:16px;border:1px solid #e8eeeb;border-radius:12px;background:#fbfdfc}
      .social-troubleshooting-grid article>b{display:flex;align-items:center;gap:8px;color:#20364b;font-size:13px}
      .social-troubleshooting-grid p{margin:9px 0 0;color:#687a71;font-size:12px;line-height:1.7}
      @media(max-width:900px){.social-channel-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:760px){.social-token-grid{grid-template-columns:1fr}.social-marketing-header{align-items:flex-start;flex-direction:column}.social-marketing-header-note{max-width:none}.social-troubleshooting-grid{grid-template-columns:1fr}.social-marketing-accordion-body{padding:13px}}
      @media(max-width:760px){.daily-content-monitor-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}\n      @media(max-width:560px){.social-channel-grid{grid-template-columns:1fr}.daily-content-grid{grid-template-columns:1fr}.daily-content-intro{flex-direction:column}.social-marketing-accordion-item>summary{gap:10px;padding:12px}.social-marketing-accordion-icon{flex-basis:38px;width:38px;height:38px}.social-marketing-accordion-copy b{font-size:14px}.social-marketing-accordion-copy small{font-size:11px}}
    `}</style>
  </section>
}
