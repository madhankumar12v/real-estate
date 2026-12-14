import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, MapPin } from 'lucide-react'
import { supabase } from '../lib/supabase'

const starterArticles = [
 {slug:'before-buying-a-plot-checklist',category:'Buying Guides',title:'Before Buying a Plot: A Practical Checklist',tamil:'மனை வாங்குவதற்கு முன் சரிபார்க்க வேண்டிய முக்கிய விஷயங்கள்',excerpt:'A clear starting point for checking ownership, documents, approvals, boundaries and site access before you make a decision.',date:'14 December 2026',readTime:'4 min read',sections:[['1. Confirm ownership','Ask for the parent documents and current title documents. Check that the person offering the property has the legal authority to sell it.'],['2. Review the Encumbrance Certificate','Obtain an up-to-date EC for the relevant survey details and period. An EC is an important check, but it is not a substitute for a full title review.'],['3. Check layout approvals','Verify the applicable layout approval and conditions with the relevant authority. Do not rely only on a brochure or verbal assurance.'],['4. Match the site details','Compare the survey number, plot number, dimensions and boundaries with the documents. Visit the actual site and confirm road access.'],['5. Get independent legal advice','Have a qualified property lawyer review the title and documents before paying an advance or signing an agreement.']]},
 {slug:'understanding-encumbrance-certificate-tamil-nadu',category:'Property Knowledge',title:'Understanding an Encumbrance Certificate (EC)',tamil:'வில்லங்கச் சான்றிதழ் (EC) என்றால் என்ன?',excerpt:'Learn what an EC can help you check, what it does not prove, and why the survey details and search period matter.',date:'14 December 2026',readTime:'3 min read',sections:[['What is an EC?','An Encumbrance Certificate is a record of registered transactions and encumbrances reflected in the registration records for the property details and period searched.'],['Check the search details','Make sure the property identifiers, survey numbers, sub-division details and search period are appropriate for the property being considered.'],['Understand its limits','An EC may not show every possible claim, dispute or unregistered arrangement. A clear EC alone does not establish perfect title.'],['Get a professional review','Ask a qualified property lawyer to review the EC together with parent documents, current title documents and other relevant records.']]},
 {slug:'property-search-in-vellore-region',category:'Local Guides',title:'Planning a Property Search Around Vellore',tamil:'வேலூர் மற்றும் சுற்றியுள்ள பகுதிகளில் சொத்து தேடுவது எப்படி?',excerpt:'Organise your search by preferred town, locality, budget and property type before comparing available listings.',date:'14 December 2026',readTime:'3 min read',sections:[['Start with your preferred area','List the towns and localities that work for your commute, family needs and daily travel. MrSa focuses on Vellore and surrounding towns including Katpadi, Gudiyatham, Anaicut, Ranipet, Arcot, Sholinghur, Ambur and Vaniyambadi.'],['Set a realistic budget','Decide your approximate purchase budget and keep separate provision for registration, legal review and other transaction expenses.'],['Choose the property type and size','Be clear whether you need a plot, land, commercial space or a home, and note the approximate size you require.'],['Compare verified details','Check the listing date and current availability with the relevant contact. Visit the property and independently verify all important details before proceeding.']]},
 {slug:'how-owners-can-submit-property',category:'Selling Guides',title:'How Property Owners Can Submit a Listing',tamil:'சொத்து உரிமையாளர்கள் எப்படி பதிவு செய்யலாம்?',excerpt:'Prepare accurate property information and genuine photographs before submitting a property for review.',date:'14 December 2026',readTime:'2 min read',sections:[['Prepare accurate details','Keep the property title, property type, town, locality, plot dimensions and asking price details ready. Only provide details you can substantiate.'],['Use genuine photographs','Share clear, recent photographs of the actual property and make sure you have permission to use them.'],['Submit for review','Submit the property through the MrSa website. Every submission is subject to admin review and approval before it appears publicly.'],['Keep availability updated','Inform the MrSa team if the property is reserved, sold or otherwise unavailable so the public information can be kept accurate.']]}
]
const formatDate=value=>value?new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'}):'MrSa Properties'
const toArticle=row=>({...row,date:formatDate(row.published_at||row.created_at),readTime:`${Math.max(1,Math.ceil(String(row.content||'').split(/\s+/).filter(Boolean).length/200))} min read`,sections:null})
export default function BlogPage(){
 const {slug}=useParams()
 const [published,setPublished]=useState([])
 useEffect(()=>{if(!supabase)return;let active=true;supabase.from('blog_articles').select('id,slug,category,title,tamil_title,excerpt,content,seo_title,seo_description,published_at,created_at').eq('status','published').order('published_at',{ascending:false}).then(({data,error})=>{if(active&&!error)setPublished((data||[]).map(toArticle))});return()=>{active=false}},[])
 const articles=[...published,...starterArticles.filter(item=>!published.some(row=>row.slug===item.slug))]
 const article=slug?articles.find(item=>item.slug===slug):null
 useEffect(()=>{const title=article?(article.seo_title||article.title)+' | MrSa Properties':'Property Guides & Real Estate Insights in Vellore | MrSa Properties';const description=article?(article.seo_description||article.excerpt||'Practical property information from MrSa Properties.'):'Practical property buying, selling, legal document and local real estate guides for Vellore and nearby areas.';document.title=title;let meta=document.querySelector('meta[name="description"]');if(!meta){meta=document.createElement('meta');meta.name='description';document.head.appendChild(meta)}meta.content=description;return()=>{document.title='MrSa Properties'}},[article?.slug])
 if(slug&&!article)return <section className="section page-section"><h1>Guide not found</h1><p className="muted">This guide may have moved or is not available.</p><Link className="btn btn-primary" to="/blog">Browse Property Guides</Link></section>
 if(article)return <section className="section page-section blog-detail">
  <Link className="text-link" to="/blog"><ArrowLeft size={16}/> All Property Guides</Link>
  <div className="blog-detail-heading"><span className="eyebrow">{article.category}</span><h1>{article.title}</h1>{(article.tamil||article.tamil_title)&&<p className="blog-tamil-title">{article.tamil||article.tamil_title}</p>}<div className="blog-meta"><span><CalendarDays size={15}/> {article.date}</span><span>{article.readTime}</span></div></div>
  <div className="blog-article-body"><p className="blog-lead">{article.excerpt}</p>
   {article.sections?article.sections.map(([heading,body])=><section key={heading}><h2>{heading}</h2><p>{body}</p></section>):String(article.content||'').split(/\n\s*\n/).filter(Boolean).map((paragraph,index)=>{const heading=paragraph.match(/^#{1,3}\s+(.+)/);return heading?<h2 key={index}>{heading[1]}</h2>:<p key={index}>{paragraph.replace(/^[-*]\s+/,'')}</p>})}
   <div className="blog-notice"><b>Important:</b> This guide is for general information only, not legal advice or a guarantee about any property. Verify documents, approvals and current availability independently with qualified professionals and relevant authorities.</div>
   <div className="blog-cta"><div><h2>Ready to explore properties?</h2><p>Search current listings and confirm details before arranging a visit.</p></div><Link className="btn btn-primary" to="/properties">Explore Properties <ArrowRight size={16}/></Link></div>
  </div>
 </section>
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
 const featured=articles[0]
 const matches=articles.filter(item=>(activeCategory==='All'||item.category===activeCategory)&&(!query.trim()||[item.title,item.tamil,item.tamil_title,item.excerpt,item.category].filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase())))
 const latest=matches.filter(item=>item.slug!==featured?.slug)
 const recent=articles.slice(0,4)
 return <section className="section page-section blog-page">
  <div className="blog-breadcrumb"><Link to="/">Home</Link><span>/</span><span>Property Guides</span></div>
  <div className="blog-hero blog-hero-new">
   <div><span className="eyebrow"><BookOpen size={15}/> MRSA INSIGHTS</span><h1>Real Estate Guides</h1><p>Practical property knowledge for every step — from choosing a plot to checking documents and selling your property.</p><p className="blog-tamil-title">மனை வாங்குதல், ஆவணங்கள் சரிபார்த்தல், சொத்து விற்பனை மற்றும் வேலூர் பகுதி வழிகாட்டிகள்.</p></div>
   <div className="blog-hero-mark"><BookOpen size={44}/><span>Learn · Verify · Decide</span></div>
  </div>
  {featured&&<section className="blog-featured">
   <div className="blog-featured-copy"><span className="blog-featured-label">FEATURED GUIDE · {featured.category}</span><div className="blog-meta"><span><CalendarDays size={14}/> {featured.date}</span><span>{featured.readTime}</span></div><h2>{featured.title}</h2>{(featured.tamil||featured.tamil_title)&&<p className="blog-tamil-title">{featured.tamil||featured.tamil_title}</p>}<p>{featured.excerpt}</p><Link className="btn btn-primary" to={`/blog/${featured.slug}`}>Read featured guide <ArrowRight size={16}/></Link></div>
   <div className="blog-featured-art"><BookOpen size={62}/><span>MRSA PROPERTY KNOWLEDGE</span></div>
  </section>}
  <div className="blog-section-heading"><div><span className="eyebrow">EXPLORE TOPICS</span><h2>Browse by category</h2><p className="muted">Choose a topic to find the guides that matter to you.</p></div></div>
  <div className="blog-category-grid">{categories.map(category=><button type="button" key={category.name} className={`blog-category-card ${activeCategory===category.name?'is-active':''}`} onClick={()=>{setActiveCategory(activeCategory===category.name?'All':category.name);setVisibleCount(6)}}><span className="blog-category-icon">{category.icon}</span><b>{category.name}</b><span className="blog-category-tamil">{category.tamil}</span><small>{category.desc}</small><span className="blog-category-count">{articles.filter(item=>item.category===category.name).length} {articles.filter(item=>item.category===category.name).length===1?'guide':'guides'} <ArrowRight size={13}/></span></button>)}</div>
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
}
