import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Save, Send, FileText, RefreshCw, Bold, Italic, Underline, Heading2, Heading3, List, ListOrdered, Link as LinkIcon, Undo2, Redo2, Eye } from 'lucide-react'
import { sanitizeBlogHtml } from '../lib/blogHtml'

const blank = { title:'', slug:'', category:'Buying Guides', tamil_title:'', excerpt:'', content:'', seo_title:'', seo_description:'' }
const makeSlug = value => value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100)
const articleWordCount = value => String(value||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/\s+/g,' ').trim().split(' ').filter(Boolean).length
const articlePublishIssues = article => {
 const words=articleWordCount(article.content)
 const excerpt=String(article.excerpt||'').trim()
 const description=String(article.seo_description||excerpt).trim()
 const title=String(article.title||'').trim()
 const issues=[]
 if(title.length<15)issues.push('Use a clear, descriptive title of at least 15 characters.')
 if(words<180)issues.push(`Add more useful detail: ${words}/180 words so far.`)
 if(excerpt.length<50)issues.push('Write a useful summary of at least 50 characters.')
 if(description.length<100)issues.push('Add an SEO description of at least 100 characters (or expand the summary).')
 return issues
}

export default function AdminBlogPage() {
 const [articles,setArticles]=useState([])
 const [form,setForm]=useState(blank)
 const [editingId,setEditingId]=useState(null)
 const [existingPublishedAt,setExistingPublishedAt]=useState(null)
 const [message,setMessage]=useState('')
 const [busy,setBusy]=useState(false)
 const [filter,setFilter]=useState('all')
 const editorRef=useRef(null)
 const [showPreview,setShowPreview]=useState(false)
 useEffect(()=>{if(editorRef.current&&!showPreview)editorRef.current.innerHTML=sanitizeBlogHtml(form.content)},[editingId,showPreview])
 const load=async()=>{
  const {data,error}=await supabase.from('blog_articles').select('*').order('created_at',{ascending:false})
  if(error){setMessage('Blog database is not ready. Run supabase/blog_articles.sql in the Supabase SQL Editor. '+error.message);return}
  setArticles(data||[])
 }
 useEffect(()=>{load()},[])
 const change=(key,value)=>setForm(current=>({...current,[key]:value}))
 const startEdit=article=>{setEditingId(article.id);setExistingPublishedAt(article.published_at||null);setForm({title:article.title||'',slug:article.slug||'',category:article.category||'Buying Guides',tamil_title:article.tamil_title||'',excerpt:article.excerpt||'',content:article.content||'',seo_title:article.seo_title||'',seo_description:article.seo_description||''});setMessage('Editing: '+article.title);window.scrollTo({top:0,behavior:'smooth'})}
 const reset=()=>{setEditingId(null);setExistingPublishedAt(null);setForm(blank);setShowPreview(false);if(editorRef.current)editorRef.current.innerHTML='';setMessage('')}
 const format=(command,value=null)=>{editorRef.current?.focus();document.execCommand(command,false,value);if(editorRef.current)change('content',editorRef.current.innerHTML)}
 const insertLink=()=>{const url=window.prompt('Enter a URL (https://…)');if(!url)return;const safe=/^(https?:\/\/|mailto:)/i.test(url.trim())?url.trim():null;if(!safe){setMessage('Please enter a valid https:// or mailto: link.');return}format('createLink',safe)}
 const save=async publish=>{
  if(!form.title.trim()||!form.content.trim()){setMessage('Please enter an article title and full article content.');return}
  setBusy(true);setMessage('')
  const slug=makeSlug(form.slug||form.title)
  if(!slug){setMessage('Please enter a valid English URL slug.');setBusy(false);return}
  const cleanContent=sanitizeBlogHtml(form.content).trim()
  const payload={title:form.title.trim(),slug,category:form.category,tamil_title:form.tamil_title.trim()||null,excerpt:form.excerpt.trim()||null,content:cleanContent,seo_title:form.seo_title.trim()||form.title.trim(),seo_description:form.seo_description.trim()||form.excerpt.trim()||null,status:publish?'published':'draft',published_at:publish?(existingPublishedAt||new Date().toISOString()):null}
  if(publish&&!existingPublishedAt){const issues=articlePublishIssues(payload);if(issues.length){setMessage('Please improve this guide before publishing: '+issues.join(' '));setBusy(false);return}}
  const result=editingId?await supabase.from('blog_articles').update(payload).eq('id',editingId):await supabase.from('blog_articles').insert(payload)
  if(result.error)setMessage('Could not save article: '+result.error.message)
  else{reset();setMessage(publish?'Article published.':'Draft saved.');await load()}
  setBusy(false)
 }
 const changeStatus=async(article,status)=>{
  if(status==='published'&&!article.published_at){const issues=articlePublishIssues(article);if(issues.length){setMessage('Please improve this guide before publishing: '+issues.join(' '));return}}
  const {error}=await supabase.from('blog_articles').update({status,published_at:status==='published'?(article.published_at||new Date().toISOString()):null}).eq('id',article.id)
  setMessage(error?.message||(status==='published'?'Article published.':'Article moved to drafts.'));if(!error)load()
 }
 const visible=articles.filter(article=>filter==='all'||article.status===filter)
 return <section className="section page-section admin-blog-page">
  <span className="eyebrow">CONTENT & SEO</span><h1>Daily Blog Manager</h1>
  <p className="muted">Create one useful property guide at a time. Save drafts, review the content, then publish when it is ready. Publishing updates the public Property Guides page and automatically shares each newly published article once to Facebook and Instagram. Editing an already-published article will not create another social post.</p>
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
   
   <div className="blog-editor-field"><span className="blog-editor-label">Full article content</span>
    <div className="blog-editor-toolbar" role="toolbar" aria-label="Article formatting">
     <button type="button" title="Bold" aria-label="Bold" onMouseDown={e=>e.preventDefault()} onClick={()=>format('bold')}><Bold size={17}/></button>
     <button type="button" title="Italic" aria-label="Italic" onMouseDown={e=>e.preventDefault()} onClick={()=>format('italic')}><Italic size={17}/></button>
     <button type="button" title="Underline" aria-label="Underline" onMouseDown={e=>e.preventDefault()} onClick={()=>format('underline')}><Underline size={17}/></button>
     <span className="blog-editor-divider"/>
     <button type="button" title="Heading 2" aria-label="Heading 2" onMouseDown={e=>e.preventDefault()} onClick={()=>format('formatBlock','H2')}><Heading2 size={17}/></button>
     <button type="button" title="Heading 3" aria-label="Heading 3" onMouseDown={e=>e.preventDefault()} onClick={()=>format('formatBlock','H3')}><Heading3 size={17}/></button>
     <button type="button" title="Bulleted list" aria-label="Bulleted list" onMouseDown={e=>e.preventDefault()} onClick={()=>format('insertUnorderedList')}><List size={17}/></button>
     <button type="button" title="Numbered list" aria-label="Numbered list" onMouseDown={e=>e.preventDefault()} onClick={()=>format('insertOrderedList')}><ListOrdered size={17}/></button>
     <button type="button" title="Insert link" aria-label="Insert link" onMouseDown={e=>e.preventDefault()} onClick={insertLink}><LinkIcon size={16}/></button>
     <span className="blog-editor-divider"/>
     <button type="button" title="Undo" aria-label="Undo" onMouseDown={e=>e.preventDefault()} onClick={()=>format('undo')}><Undo2 size={17}/></button>
     <button type="button" title="Redo" aria-label="Redo" onMouseDown={e=>e.preventDefault()} onClick={()=>format('redo')}><Redo2 size={17}/></button>
     <button type="button" className={showPreview?'active':''} onClick={()=>setShowPreview(v=>!v)}><Eye size={16}/>{showPreview?'Edit':'Preview'}</button>
    </div>
    {showPreview?<div className="blog-editor-preview" dangerouslySetInnerHTML={{__html:sanitizeBlogHtml(form.content)||'<p>Your article preview will appear here.</p>'}}/>:<div ref={editorRef} className="blog-rich-editor" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Full article content" data-placeholder="Write your article in Tamil or English. Select text and use the toolbar to format it." onInput={e=>change('content',e.currentTarget.innerHTML)} onPaste={e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))}}/>}
    <small>Formatting is saved with the article. Select text before applying bold, italic, underline or a link.</small>
    <small className={articleWordCount(form.content)>=180?'success-text':'muted'}>Content quality: {articleWordCount(form.content)} words · New guides need at least 180 words before publishing.</small>
   </div>
   <div className="two-fields">
    <label>SEO title<input maxLength={70} value={form.seo_title} onChange={e=>change('seo_title',e.target.value)} placeholder="Search result title (recommended under 60 characters)"/></label>
    <label>SEO description<textarea rows="2" maxLength={170} value={form.seo_description} onChange={e=>change('seo_description',e.target.value)} placeholder="Search result summary (recommended around 150 characters)."/></label>
   </div>
   <div className="admin-blog-actions"><button type="button" className="btn btn-outline" disabled={busy} onClick={()=>save(false)}><Save size={16}/> Save draft</button><button type="button" className="btn btn-primary" disabled={busy} onClick={()=>save(true)}><Send size={16}/> {busy?'Saving…':'Publish article'}</button>{editingId&&<button type="button" className="btn btn-ghost" onClick={reset}>Cancel edit</button>}</div>
   <small>New guides also need a descriptive title, a 50+ character summary and a 100+ character SEO description. Existing published guides are not automatically changed.</small>
   <small>Only published articles are visible to website visitors. Drafts remain in the admin area.</small>
  </form>
  <div className="blog-toolbar admin-blog-toolbar"><div><h2>Saved articles ({articles.length})</h2><p className="muted">Review drafts and previously published guides.</p></div><button className="btn btn-outline" onClick={load}><RefreshCw size={15}/> Refresh</button></div>
  <div className="admin-tools"><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All articles</option><option value="draft">Drafts</option><option value="published">Published</option></select></div>
  <div className="dashboard-list">{visible.map(article=><div className="dashboard-row admin-blog-row" key={article.id}><div className="row-grow"><b>{article.title}</b><p className="muted">/blog/{article.slug} · {article.category}</p><span className={'status '+(article.status==='published'?'status-approved':'status-pending')}>{article.status}</span></div><button className="btn btn-outline" onClick={()=>startEdit(article)}><FileText size={15}/> Edit</button>{article.status==='published'?<button className="btn btn-ghost" onClick={()=>changeStatus(article,'draft')}>Unpublish</button>:<button className="btn btn-primary" onClick={()=>changeStatus(article,'published')}><Send size={15}/> Publish</button>}</div>)}{!visible.length&&<div className="empty"><p>No articles in this view yet.</p></div>}</div>
 </section>
}
