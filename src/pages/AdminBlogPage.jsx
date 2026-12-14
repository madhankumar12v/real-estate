import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Save, Send, FileText, RefreshCw } from 'lucide-react'

const blank = { title:'', slug:'', category:'Buying Guides', tamil_title:'', excerpt:'', content:'', seo_title:'', seo_description:'' }
const makeSlug = value => value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100)

export default function AdminBlogPage() {
 const [articles,setArticles]=useState([])
 const [form,setForm]=useState(blank)
 const [editingId,setEditingId]=useState(null)
 const [existingPublishedAt,setExistingPublishedAt]=useState(null)
 const [message,setMessage]=useState('')
 const [busy,setBusy]=useState(false)
 const [filter,setFilter]=useState('all')
 const load=async()=>{
  const {data,error}=await supabase.from('blog_articles').select('*').order('created_at',{ascending:false})
  if(error){setMessage('Blog database is not ready. Run supabase/blog_articles.sql in the Supabase SQL Editor. '+error.message);return}
  setArticles(data||[])
 }
 useEffect(()=>{load()},[])
 const change=(key,value)=>setForm(current=>({...current,[key]:value}))
 const startEdit=article=>{setEditingId(article.id);setExistingPublishedAt(article.published_at||null);setForm({title:article.title||'',slug:article.slug||'',category:article.category||'Buying Guides',tamil_title:article.tamil_title||'',excerpt:article.excerpt||'',content:article.content||'',seo_title:article.seo_title||'',seo_description:article.seo_description||''});setMessage('Editing: '+article.title);window.scrollTo({top:0,behavior:'smooth'})}
 const reset=()=>{setEditingId(null);setExistingPublishedAt(null);setForm(blank);setMessage('')}
 const save=async publish=>{
  if(!form.title.trim()||!form.content.trim()){setMessage('Please enter an article title and full article content.');return}
  setBusy(true);setMessage('')
  const slug=makeSlug(form.slug||form.title)
  if(!slug){setMessage('Please enter a valid English URL slug.');setBusy(false);return}
  const payload={title:form.title.trim(),slug,category:form.category,tamil_title:form.tamil_title.trim()||null,excerpt:form.excerpt.trim()||null,content:form.content.trim(),seo_title:form.seo_title.trim()||form.title.trim(),seo_description:form.seo_description.trim()||form.excerpt.trim()||null,status:publish?'published':'draft',published_at:publish?(existingPublishedAt||new Date().toISOString()):null}
  const result=editingId?await supabase.from('blog_articles').update(payload).eq('id',editingId):await supabase.from('blog_articles').insert(payload)
  if(result.error)setMessage('Could not save article: '+result.error.message)
  else{reset();setMessage(publish?'Article published.':'Draft saved.');await load()}
  setBusy(false)
 }
 const changeStatus=async(article,status)=>{
  const {error}=await supabase.from('blog_articles').update({status,published_at:status==='published'?(article.published_at||new Date().toISOString()):null}).eq('id',article.id)
  setMessage(error?.message||(status==='published'?'Article published.':'Article moved to drafts.'));if(!error)load()
 }
 const visible=articles.filter(article=>filter==='all'||article.status===filter)
 return <section className="section page-section admin-blog-page">
  <span className="eyebrow">CONTENT & SEO</span><h1>Daily Blog Manager</h1>
  <p className="muted">Create one useful property guide at a time. Save drafts, review the content, then publish when it is ready. Publishing updates the public Property Guides page.</p>
  {message&&<p className="notice" role="status">{message}</p>}
  <form className="form-card admin-blog-form" onSubmit={event=>event.preventDefault()}>
   <div className="section-heading"><div><h2>{editingId?'Edit article':'Write a new article'}</h2><p className="muted">Complete the article and SEO details before publishing.</p></div></div>
   <label>Article title<input value={form.title} onChange={e=>change('title',e.target.value)} placeholder="e.g. Documents to Check Before Buying a Plot"/></label>
   <div className="two-fields">
    <label>URL slug<input value={form.slug} onChange={e=>change('slug',e.target.value)} placeholder={makeSlug(form.title)||'article-url-slug'}/></label>
    <label>Category<select value={form.category} onChange={e=>change('category',e.target.value)}>{['Buying Guides','Selling Guides','Property Knowledge','Local Guides','Home Loans','Legal & Documents'].map(x=><option key={x}>{x}</option>)}</select></label>
   </div>
   <label>Tamil title (optional)<input value={form.tamil_title} onChange={e=>change('tamil_title',e.target.value)} placeholder="தமிழ் தலைப்பு"/></label>
   <label>Short summary / excerpt<textarea rows="2" value={form.excerpt} onChange={e=>change('excerpt',e.target.value)} placeholder="A concise summary for the article listing."/></label>
   <label>Full article content<textarea rows="12" value={form.content} onChange={e=>change('content',e.target.value)} placeholder="Write the complete article. Separate paragraphs with blank lines. Use clear headings and practical, accurate information."/></label>
   <div className="two-fields">
    <label>SEO title<input maxLength={70} value={form.seo_title} onChange={e=>change('seo_title',e.target.value)} placeholder="Search result title (recommended under 60 characters)"/></label>
    <label>SEO description<textarea rows="2" maxLength={170} value={form.seo_description} onChange={e=>change('seo_description',e.target.value)} placeholder="Search result summary (recommended around 150 characters)."/></label>
   </div>
   <div className="admin-blog-actions"><button type="button" className="btn btn-outline" disabled={busy} onClick={()=>save(false)}><Save size={16}/> Save draft</button><button type="button" className="btn btn-primary" disabled={busy} onClick={()=>save(true)}><Send size={16}/> {busy?'Saving…':'Publish article'}</button>{editingId&&<button type="button" className="btn btn-ghost" onClick={reset}>Cancel edit</button>}</div>
   <small>Only published articles are visible to website visitors. Drafts remain in the admin area.</small>
  </form>
  <div className="blog-toolbar admin-blog-toolbar"><div><h2>Saved articles ({articles.length})</h2><p className="muted">Review drafts and previously published guides.</p></div><button className="btn btn-outline" onClick={load}><RefreshCw size={15}/> Refresh</button></div>
  <div className="admin-tools"><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All articles</option><option value="draft">Drafts</option><option value="published">Published</option></select></div>
  <div className="dashboard-list">{visible.map(article=><div className="dashboard-row admin-blog-row" key={article.id}><div className="row-grow"><b>{article.title}</b><p className="muted">/blog/{article.slug} · {article.category}</p><span className={'status '+(article.status==='published'?'status-approved':'status-pending')}>{article.status}</span></div><button className="btn btn-outline" onClick={()=>startEdit(article)}><FileText size={15}/> Edit</button>{article.status==='published'?<button className="btn btn-ghost" onClick={()=>changeStatus(article,'draft')}>Unpublish</button>:<button className="btn btn-primary" onClick={()=>changeStatus(article,'published')}><Send size={15}/> Publish</button>}</div>)}{!visible.length&&<div className="empty"><p>No articles in this view yet.</p></div>}</div>
 </section>
}
