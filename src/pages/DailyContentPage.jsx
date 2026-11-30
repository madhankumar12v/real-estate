import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, MapPin, ShieldCheck, Sparkles, MessageSquareText } from 'lucide-react'
import DailyContentAutomationPanel from './DailyContentAutomationPanel'

export default function DailyContentPage() {
  return <section className="section page-section">
    <div className="section-heading" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,flexWrap:'wrap'}}>
      <div><span className="eyebrow">MRSA PROPERTIES · CONTENT STUDIO</span><h1><BookOpen size={25} style={{verticalAlign:'-4px'}}/> Daily Content &amp; Vlog</h1><p className="muted">Daily useful content for organic reach, local discovery and website visits.</p></div>
      <Link className="btn btn-outline" to="/admin/social"><ArrowLeft size={16}/> Social Media Manager</Link>
    </div>
    <div className="daily-content-grid">
      <article><span><MapPin size={17}/></span><b>Local property insights</b><p>Vellore, Katpadi, Ranipet, Arcot and nearby area highlights.</p></article>
      <article><span><ShieldCheck size={17}/></span><b>Buyer education</b><p>Document checks, approvals, registration and safe buying tips.</p></article>
      <article><span><Sparkles size={17}/></span><b>Property &amp; brand stories</b><p>New approved listings, project highlights and MrSa explainers.</p></article>
      <article><span><MessageSquareText size={17}/></span><b>Engagement posts</b><p>Polls, questions, quizzes and genuine community discussions.</p></article>
    </div>
    <DailyContentAutomationPanel/>
  </section>
}