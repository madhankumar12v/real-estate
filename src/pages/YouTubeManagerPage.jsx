import { Link } from 'react-router-dom'
import { ArrowLeft, Youtube } from 'lucide-react'
import YouTubeShortsAutomationPanel from './YouTubeShortsAutomationPanel'

export default function YouTubeManagerPage({user}) {
  return <section className="section page-section">
    <div className="section-heading" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,flexWrap:'wrap'}}>
      <div><span className="eyebrow">MRSA PROPERTIES · YOUTUBE</span><h1><Youtube size={25} style={{verticalAlign:'-4px'}}/> YouTube Shorts Manager</h1><p className="muted">Automatic property video publishing, hourly rotation and per-property 15-day cooldown.</p></div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><Link className="btn btn-outline" to="/admin/youtube-leads">YouTube Comment Leads</Link><Link className="btn btn-outline" to="/admin/social"><ArrowLeft size={16}/> Social Media Manager</Link></div>
    </div>
    <YouTubeShortsAutomationPanel user={user}/>
  </section>
}