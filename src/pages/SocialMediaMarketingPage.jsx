import { Link } from 'react-router-dom'
import { Facebook, Instagram, Youtube, BookOpen, ArrowRight, ShieldCheck } from 'lucide-react'

export default function SocialMediaMarketingPage() {
  const channels = [
    { title: 'Facebook', description: 'Property posts, publishing queue and history.', href: '/admin/facebook', className: 'facebook', icon: <Facebook size={25}/> },
    { title: 'Instagram', description: 'Images, reels, publishing queue and history.', href: '/admin/instagram', className: 'instagram', icon: <Instagram size={25}/> },
    { title: 'YouTube Shorts', description: 'Automatic property videos and 7-day rotation.', href: '/admin/youtube', className: 'youtube', icon: <Youtube size={25}/> },
    { title: 'Daily Content & Vlog', description: 'Daily SEO-focused content and engagement.', href: '/admin/vlog', className: 'content', icon: <BookOpen size={25}/> }
  ]
  return <section className="section page-section social-hub-page">
    <header className="social-hub-heading">
      <span className="eyebrow">MRSA PROPERTIES · ADMIN WORKSPACE</span>
      <h1>Social Media Manager</h1>
      <p className="muted">Choose a channel to open its own dedicated management page.</p>
      <div className="social-hub-notice"><ShieldCheck size={18}/><span>Website listing admin approval remains mandatory. Facebook and Instagram automation continues without separate social-post approval.</span></div>
    </header>
    <nav className="social-hub-grid" aria-label="Social media management channels">
      {channels.map(channel=><Link key={channel.href} className={'social-hub-card '+channel.className} to={channel.href}>
        <span className="social-hub-icon">{channel.icon}</span>
        <span className="social-hub-copy"><b>{channel.title}</b><small>{channel.description}</small></span>
        <ArrowRight className="social-hub-arrow" size={20}/>
      </Link>)}
    </nav>
    <style>{`
      .social-hub-page{max-width:1120px;margin:0 auto}
      .social-hub-heading{max-width:780px;margin:0 auto 28px;text-align:center}
      .social-hub-heading h1{margin:8px 0;font-size:clamp(30px,4vw,42px)}
      .social-hub-heading>p{margin:0;color:#687b70}
      .social-hub-notice{display:flex;align-items:center;justify-content:center;gap:9px;margin:20px auto 0;padding:12px 15px;border:1px solid #dce9e1;border-radius:12px;background:#f6faf7;color:#385b48;font-size:12px;line-height:1.55;text-align:left}
      .social-hub-notice svg{flex:0 0 auto}
      .social-hub-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;max-width:900px;margin:0 auto}
      .social-hub-card{display:flex;align-items:center;gap:15px;min-height:116px;padding:20px;border:1px solid #e3eae5;border-radius:15px;background:#fff;color:#20364b;text-decoration:none;box-shadow:0 5px 18px rgba(25,55,39,.045);transition:transform .18s,border-color .18s,box-shadow .18s}
      .social-hub-card:hover{transform:translateY(-2px);border-color:#b9cfc0;box-shadow:0 9px 24px rgba(25,55,39,.09)}
      .social-hub-icon{display:grid;place-items:center;flex:0 0 52px;width:52px;height:52px;border-radius:13px;background:#f0f5f2;color:#315f48}
      .social-hub-card.facebook .social-hub-icon{background:#edf3ff;color:#2563b8}
      .social-hub-card.instagram .social-hub-icon{background:#fff0f5;color:#bd3978}
      .social-hub-card.youtube .social-hub-icon{background:#fff0ef;color:#c83232}
      .social-hub-copy{display:grid;gap:5px;min-width:0;flex:1}
      .social-hub-copy b{font-size:16px}
      .social-hub-copy small{font-size:12px;line-height:1.45;color:#718078}
      .social-hub-arrow{flex:0 0 auto;color:#82958a}
      @media(max-width:640px){.social-hub-grid{grid-template-columns:1fr;gap:11px}.social-hub-card{min-height:94px;padding:15px}.social-hub-notice{align-items:flex-start}}
    `}</style>
  </section>
}
