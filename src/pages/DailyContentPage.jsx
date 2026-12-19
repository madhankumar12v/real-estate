import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, MapPin, ShieldCheck, Sparkles, MessageSquareText } from 'lucide-react'
import DailyContentAutomationPanel from './DailyContentAutomationPanel'\nimport DailyBlogPublishingPanel from './DailyBlogPublishingPanel'

export default function DailyContentPage() {
  return <section className="section page-section">
    <div className="section-heading" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,flexWrap:'wrap'}}>
      <div><span className="eyebrow">MRSA PROPERTIES · CONTENT STUDIO</span><h1><BookOpen size={25} style={{verticalAlign:'-4px'}}/> Daily Content &amp; Vlog</h1><p className="muted">Daily useful content for organic reach, local discovery and website visits.</p></div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><Link className="btn btn-outline" to="/admin/social"><ArrowLeft size={16}/> Social Media Manager</Link></div>
    </div>
    <div className="daily-content-grid">
      <article><span><MapPin size={17}/></span><b>Local property insights</b><p>Vellore, Katpadi, Ranipet, Arcot and nearby area highlights.</p></article>
      <article><span><ShieldCheck size={17}/></span><b>Buyer education</b><p>Document checks, approvals, registration and safe buying tips.</p></article>
      <article><span><Sparkles size={17}/></span><b>Property &amp; brand stories</b><p>New approved listings, project highlights and MrSa explainers.</p></article>
      <article><span><MessageSquareText size={17}/></span><b>Engagement posts</b><p>Polls, questions, quizzes and genuine community discussions.</p></article>
    </div>
    <DailyContentAutomationPanel/>\n    <DailyBlogPublishingPanel/>
    <style>{`
      .daily-content-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:18px 0}
      .daily-content-grid article{padding:14px;border:1px solid #e5ece7;border-radius:11px;background:#fff}
      .daily-content-grid article>span{display:grid;place-items:center;width:32px;height:32px;margin-bottom:8px;border-radius:9px;background:#f0f6f2;color:#315f48}
      .daily-content-grid article>b{display:block;color:#20364b;font-size:12px}
      .daily-content-grid article>p{margin:5px 0 0;color:#718078;font-size:11px;line-height:1.5}
      @media(max-width:850px){.daily-content-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:480px){.daily-content-grid{grid-template-columns:1fr}}
    `}</style>
  </section>
}