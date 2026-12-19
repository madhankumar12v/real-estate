import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, FilePlus2, RefreshCw, ExternalLink } from 'lucide-react'
import { supabase } from '../lib/supabase'

export default function DailyBlogPublishingPanel() {
  const [articles, setArticles] = useState([])
  const [counts, setCounts] = useState({ drafts: 0, published: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    const { data, error: queryError } = await supabase
      .from('blog_articles')
      .select('id,title,slug,category,status,created_at,published_at')
      .order('created_at', { ascending: false })
      .limit(6)

    if (queryError) {
      setError('Could not load blog articles. Check that the blog_articles table is available and your admin session is active.')
      setLoading(false)
      return
    }

    const rows = data || []
    setArticles(rows)
    setCounts({
      drafts: rows.filter(article => article.status === 'draft').length,
      published: rows.filter(article => article.status === 'published').length
    })
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  return <section className="daily-blog-publishing" aria-label="Daily blog publishing">
    <div className="daily-blog-heading">
      <div>
        <span className="daily-blog-eyebrow"><BookOpen size={14}/> PROPERTY GUIDES · BLOG</span>
        <h2>Daily Blog Publishing</h2>
        <p>Prepare useful local property guides, review each draft and publish only when you approve it.</p>
      </div>
      <div className="daily-blog-actions">
        <button type="button" className="btn btn-outline" onClick={load} disabled={loading}><RefreshCw size={14}/>{loading ? 'Refreshing…' : 'Refresh'}</button>
        <Link className="btn btn-primary" to="/admin/blog"><FilePlus2 size={15}/> Create / review article</Link>
      </div>
    </div>

    <div className="daily-blog-summary">
      <article><b>{counts.drafts}</b><span>Drafts in latest 6</span></article>
      <article><b>{counts.published}</b><span>Published in latest 6</span></article>
      <article><b>Manual approval</b><span>Nothing publishes automatically</span></article>
    </div>

    {error && <p className="daily-blog-error" role="alert">{error}</p>}
    <div className="daily-blog-list">
      <div className="daily-blog-list-heading"><b>Recent Property Guides</b><Link to="/blog" target="_blank" rel="noreferrer">View public guides <ExternalLink size={12}/></Link></div>
      {articles.map(article => <div className="daily-blog-row" key={article.id}>
        <div><b>{article.title}</b><small>{article.category} · {article.status === 'published' ? 'Published' : 'Draft'}</small></div>
        {article.status === 'published' ? <Link to={'/blog/' + article.slug} target="_blank" rel="noreferrer">View article</Link> : <Link to="/admin/blog">Review draft</Link>}
      </div>)}
      {!articles.length && <p className="daily-blog-empty">{loading ? 'Loading blog records…' : 'No blog articles found yet. Create your first guide in Daily Blog Manager.'}</p>}
    </div>
    <p className="daily-blog-note">Your existing articles and drafts are preserved. Use Daily Blog Manager to write or edit content, save drafts, preview them and publish after review. This panel does not change article records or publish anything by itself.</p>

    <style>{`
      .daily-blog-publishing{margin:16px 0;padding:16px;border:1px solid #e6ece8;border-radius:12px;background:#fff}
      .daily-blog-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap}
      .daily-blog-eyebrow{display:inline-flex;align-items:center;gap:6px;color:#47745c;font-size:10px;font-weight:700;letter-spacing:.06em}
      .daily-blog-heading h2{margin:5px 0;color:#20364b;font-size:18px}
      .daily-blog-heading p{margin:0;color:#718078;font-size:11px;line-height:1.5}
      .daily-blog-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .daily-blog-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:14px 0}
      .daily-blog-summary article{display:grid;gap:4px;padding:11px;border:1px solid #edf1ef;border-radius:9px;background:#fbfdfc}
      .daily-blog-summary article b{color:#20364b;font-size:17px}
      .daily-blog-summary article span{color:#718078;font-size:10px}
      .daily-blog-list{border:1px solid #edf1ef;border-radius:9px;overflow:hidden}
      .daily-blog-list-heading{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;background:#f7faf8;color:#20364b;font-size:11px}
      .daily-blog-list-heading a,.daily-blog-row>a{display:inline-flex;align-items:center;gap:4px;color:#2764a5;font-size:10px;text-decoration:none}
      .daily-blog-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 12px;border-top:1px solid #edf1ef}
      .daily-blog-row>div{min-width:0;display:grid;gap:4px}
      .daily-blog-row>div>b{color:#20364b;font-size:11px;overflow-wrap:anywhere}
      .daily-blog-row small{color:#718078;font-size:9px}
      .daily-blog-empty{padding:10px 12px;color:#718078;font-size:11px}
      .daily-blog-error{padding:9px 11px;border-radius:8px;background:#fff6f5;color:#b42318;font-size:11px}
      .daily-blog-note{margin:10px 0 0;color:#718078;font-size:10px;line-height:1.5}
      @media(max-width:520px){.daily-blog-summary{grid-template-columns:1fr 1fr}.daily-blog-summary article:last-child{grid-column:1/-1}.daily-blog-actions{width:100%}.daily-blog-actions .btn{flex:1;justify-content:center}}
    `}</style>
  </section>
}
