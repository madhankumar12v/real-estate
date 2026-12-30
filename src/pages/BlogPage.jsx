import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, MapPin, Search } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { sanitizeBlogHtml, sentenceCaseHeading } from '../lib/blogHtml'
import '../blog-guide-typography.css'

const formatDate=value=>value?new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'}):'MrSa Properties'
const toArticle=row=>({...row,title:sentenceCaseHeading(row.title),date:formatDate(row.published_at||row.created_at),readTime:`${Math.max(1,Math.ceil(String(row.content||'').split(/\s+/).filter(Boolean).length/200))} min read`,sections:null})
export default function BlogPage(){
 const {slug}=useParams()
 const categories=[
  {name:'Buying Guides',tamil:'மனை வாங்கும் வழிகாட்டிகள்',desc:'Plan your purchase with confidence.',icon:'⌂'},
  {name:'Legal & Documents',tamil:'EC, பட்டா, பத்திரம்',desc:'Understand checks and key documents.',icon:'▤'},
  {name:'Selling Guides',tamil:'சொத்து விற்பனை',desc:'Prepare and present your property.',icon:'↗'},
  {name:'Local Guides',tamil:'வேலூர் பகுதி வழிகாட்டிகள்',desc:'Explore Vellore and nearby areas.',icon:'⌖'},
  {name:'Home Loans',tamil:'வீட்டுக் கடன் தகவல்கள்',desc:'Learn about home-loan basics.',icon:'₹'},
  {name:'Property Knowledge',tamil:'சொத்து பற்றிய அடிப்படைகள்',desc:'Build your property knowledge.',icon:'▧'}
 ]
 const [activeCategory,setActiveCategory]=useState('All')
 const [query,setQuery]=useState('')
 const [visibleCount,setVisibleCount]=useState(6)
 const [published,setPublished]=useState([])
 useEffect(()=>{if(!supabase)return;let active=true;supabase.from('blog_articles').select('id,slug,category,title,tamil_title,excerpt,content,seo_title,seo_description,published_at,updated_at,created_at').eq('status','published').order('published_at',{ascending:false}).then(({data,error})=>{if(active&&!error)setPublished((data||[]).map(toArticle))});return()=>{active=false}},[])
 const articles=published
 const article=slug?articles.find(item=>item.slug===slug):null
 useEffect(()=>{
  const title=article?(article.seo_title||article.title)+' | MrSa Properties':slug?'Property Guide | MrSa Properties':'Property Guides in Vellore | Tamil Nadu Real Estate Articles | MrSa Properties'
  const description=article?(article.seo_description||article.excerpt||'Practical property information from MrSa Properties.'):'Read practical Tamil and English property guides for Vellore and Tamil Nadu. Learn about plot buying, Patta, Chitta, EC, approvals, home loans and selling property.'
  const canonical='https://mrsa.mrsaproperties.workers.dev'+(slug?'/blog/'+encodeURIComponent(slug):'/blog')
  document.title=title
  const setMeta=(selector,attribute,value)=>{
   let node=document.head.querySelector(selector)
   if(!node){node=document.createElement('meta');node.setAttribute(attribute,selector.includes('property=')?selector.match(/property="([^"]+)"/)?.[1]:selector.match(/name="([^"]+)"/)?.[1]);document.head.appendChild(node)}
   node.setAttribute('content',value)
  }
  setMeta('meta[name="description"]','name',description)
  setMeta('meta[property="og:site_name"]','property','MrSa Properties')
  setMeta('meta[property="og:url"]','property',canonical)
  setMeta('meta[property="og:title"]','property',title)
  setMeta('meta[property="og:description"]','property',description)
  setMeta('meta[property="og:type"]','property',article?'article':'website')
  setMeta('meta[name="twitter:card"]','name','summary_large_image')
  setMeta('meta[name="twitter:title"]','name',title)
  setMeta('meta[name="twitter:description"]','name',description)
  let canonicalNode=document.head.querySelector('link[rel="canonical"]')
  if(!canonicalNode){canonicalNode=document.createElement('link');canonicalNode.rel='canonical';document.head.appendChild(canonicalNode)}
  canonicalNode.href=canonical
  const schema=article?{
   '@context':'https://schema.org','@type':'Article','headline':article.title,
   'description':description,'articleSection':article.category||'Property Guides',
   'inLanguage':/[\\u0B80-\\u0BFF]/.test((article.tamil_title||'')+' '+article.title)?'ta-IN':'en-IN',
   'datePublished':article.published_at||undefined,'dateModified':article.updated_at||article.published_at||undefined,
   'mainEntityOfPage':{'@type':'WebPage','@id':canonical},
   'publisher':{'@id':'https://mrsa.mrsaproperties.workers.dev/#organization'}
  }:slug?null:{
   '@context':'https://schema.org','@type':'CollectionPage','@id':canonical+'#webpage',
   'url':canonical,'name':title,'description':description,'inLanguage':['en-IN','ta-IN'],
   'publisher':{'@id':'https://mrsa.mrsaproperties.workers.dev/#organization'},
   'mainEntity':{'@type':'ItemList','numberOfItems':articles.length,'itemListElement':articles.map((item,index)=>({'@type':'ListItem','position':index+1,'url':canonical+'/'+encodeURIComponent(item.slug),'name':item.title}))}
  }
  if(schema){
   let schemaNode=document.getElementById('mrsa-blog-jsonld')
   if(!schemaNode){schemaNode=document.createElement('script');schemaNode.id='mrsa-blog-jsonld';schemaNode.type='application/ld+json';document.head.appendChild(schemaNode)}
   schemaNode.textContent=JSON.stringify(schema).replace(/</g,'\\u003c')
  }
  return ()=>{document.getElementById('mrsa-blog-jsonld')?.remove()}
 },[slug,article?.slug,articles.length])
 if(slug&&!article)return <section className="section page-section"><h1>Guide not found</h1><p className="muted">This guide may have moved or is not available.</p><Link className="btn btn-primary" to="/blog">Browse Property Guides</Link></section>
 if(article)return <section className="section page-section blog-detail">
  <Link className="text-link" to="/blog"><ArrowLeft size={16}/> All Property Guides</Link>
  <div className="blog-detail-heading"><span className="eyebrow">{article.category}</span><h1>{article.title}</h1>{(article.tamil||article.tamil_title)&&<p className="blog-tamil-title">{article.tamil||article.tamil_title}</p>}<div className="blog-meta"><span><CalendarDays size={15}/> {article.date}</span><span>{article.readTime}</span></div></div>
  <div className="blog-article-body"><p className="blog-lead">{article.excerpt}</p>
   {article.sections?article.sections.map(([heading,body])=><section key={heading}><h2>{heading}</h2><p>{body}</p></section>):<div className="blog-rich-content" dangerouslySetInnerHTML={{__html:sanitizeBlogHtml(article.content||'')}}/>}
   <div className="blog-notice"><b>Important:</b> This guide is for general information only, not legal advice or a guarantee about any property. Verify documents, approvals and current availability independently with qualified professionals and relevant authorities.</div>
   <div className="blog-cta"><div><h2>Ready to explore properties?</h2><p>Search current listings and confirm details before arranging a visit.</p></div><Link className="btn btn-primary" to="/properties">Explore Properties <ArrowRight size={16}/></Link></div>
   <div className="blog-brand-signature" aria-label="MrSa Properties brand signature"><b>MrSa Properties</b><span>Your Local Property Guide</span><p>Build assets • Grow wealth • Create your future</p></div>
  </div>
 </section>
 const matches=articles.filter(item=>(activeCategory==='All'||item.category===activeCategory)&&(!query.trim()||[item.title,item.tamil,item.tamil_title,item.excerpt,item.content,item.category].filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase())))
 const latest=matches
 const recent=articles.slice(0,4)
 return <section className="section page-section blog-page">
  <div className="blog-breadcrumb"><Link to="/">Home</Link><span>/</span><span>Property Guides</span></div>
  <div className="blog-hero blog-hero-new">
   <div><span className="eyebrow"><BookOpen size={15}/> MrSa insights</span><h1>Real Estate Guides</h1><p>Practical property knowledge for every step — from choosing a plot to checking documents and selling your property.</p><p className="blog-tamil-title">மனை வாங்குதல், ஆவணங்கள் சரிபார்த்தல், சொத்து விற்பனை மற்றும் வேலூர் பகுதி வழிகாட்டிகள்.</p></div>
   <div className="blog-hero-mark"><BookOpen size={44}/><span>Learn · Verify · Decide</span></div>
  </div>
  <section className="blog-locality-links" aria-labelledby="blog-locality-links-title">
   <div><span className="eyebrow">LOCAL PROPERTY SEARCH</span><h2 id="blog-locality-links-title">Explore property guides and listings by area</h2><p className="muted">Start with the area you are considering, then compare current listings and review the buyer checklist.</p></div>
   <nav aria-label="Property listings by locality">
    <Link to="/properties-in/vellore"><MapPin size={15}/> Properties in Vellore</Link>
    <Link to="/properties-in/katpadi"><MapPin size={15}/> Properties in Katpadi</Link>
    <Link to="/buyer-safety"><BookOpen size={15}/> Buyer safety and document checklist</Link>
   </nav>
  </section>
  <div className="blog-content-layout">
   <main className="blog-main-column">
    <div className="blog-toolbar blog-list-toolbar"><div><h2>{activeCategory==='All'?'Latest articles':activeCategory}</h2><p className="muted">{matches.length} {matches.length===1?'guide':'guides'} available</p></div><div className="blog-filter-tabs"><button className={activeCategory==='All'?'active':''} onClick={()=>{setActiveCategory('All');setVisibleCount(6)}}>All guides</button>{categories.map(c=><button key={c.name} className={activeCategory===c.name?'active':''} onClick={()=>{setActiveCategory(c.name);setVisibleCount(6)}}>{c.name}</button>)}</div></div>
    <div className="blog-search-mobile"><Search size={17}/><input value={query} onChange={e=>{setQuery(e.target.value);setVisibleCount(6)}} placeholder="Search property guides…"/></div>
    <div className="blog-article-list">{latest.slice(0,visibleCount).map(item=><article className="blog-list-card" key={item.slug}><div className="blog-list-date"><CalendarDays size={16}/><span>{item.date}</span><i>{item.readTime}</i></div><span className="blog-list-category">{item.category}</span><h3><Link to={`/blog/${item.slug}`}>{item.title}</Link></h3>{(item.tamil||item.tamil_title)&&<p className="blog-tamil-title">{item.tamil||item.tamil_title}</p>}<p>{item.excerpt}</p><Link className="blog-read-link" to={`/blog/${item.slug}`}>Read article <ArrowRight size={15}/></Link></article>)}
     {!latest.length&&<div className="blog-empty-state"><BookOpen size={28}/><b>No guides found</b><p>Try another category or search term.</p><button className="btn btn-outline" onClick={()=>{setActiveCategory('All');setQuery('')}}>Show all guides</button></div>}
    </div>
    {latest.length>visibleCount&&<button className="btn btn-outline blog-load-more" onClick={()=>setVisibleCount(v=>v+6)}>Load more articles <ArrowRight size={15}/></button>}
   </main>
   <aside className="blog-sidebar"><div className="blog-sidebar-search"><h3>Search guides</h3><label><Search size={17}/><input value={query} onChange={e=>{setQuery(e.target.value);setVisibleCount(6)}} placeholder="Search blogs…"/></label></div><div className="blog-sidebar-recent"><h3>Recent guides</h3>{recent.map(item=><Link key={item.slug} to={`/blog/${item.slug}`}><span>{item.category}</span><b>{item.title}</b><small>{item.readTime}</small></Link>)}</div><div className="blog-sidebar-note"><b>Need help finding a property?</b><p>Tell us your preferred location and budget. Explore current listings across Vellore and nearby towns.</p><Link to="/properties">Browse properties <ArrowRight size={14}/></Link></div></aside>
  </div>
  <div className="blog-bottom-cta"><div><h2>Looking for a property?</h2><p>Explore listings across Vellore and surrounding towns.</p></div><Link className="btn btn-primary" to="/properties">Find a Property <MapPin size={16}/></Link></div>
 </section>
}
