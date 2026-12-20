import { useEffect, useState } from 'react'
import { Star, ExternalLink, Send, ShieldCheck, CheckCircle, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'

const GOOGLE_REVIEW_URL = 'https://share.google/LQs62bpbHYI2zouj7'
const TYPES = ['Buyer', 'Seller', 'Property Owner', 'Agent', 'Other']

function Stars({ value, interactive=false, onChange }) {
  return <div className={interactive ? 'customer-review-stars customer-review-stars-input' : 'customer-review-stars'} aria-label={`${value} out of 5 stars`}>
    {[1,2,3,4,5].map(n => interactive
      ? <button key={n} type="button" aria-label={`${n} star`} aria-pressed={value===n} onClick={()=>onChange(n)}><Star size={22} fill={n<=value?'currentColor':'none'}/></button>
      : <Star key={n} size={16} fill={n<=value?'currentColor':'none'}/>)}
  </div>
}

const TRUST_HIGHLIGHTS = [
  { title: 'Clear property information', text: 'Explore property opportunities with straightforward details and transparent updates.' },
  { title: 'Local market guidance', text: 'Get helpful direction across Vellore and nearby property markets.' },
  { title: 'A smoother search', text: 'Discover plots, homes and commercial properties in one convenient place.' },
  { title: 'Support you can reach', text: 'Connect with the MrSa team whenever you need help with your property journey.' },
]

export function CustomerReviewsSection() {
  const [reviews,setReviews]=useState([])
  const [active,setActive]=useState(0)
  const [loading,setLoading]=useState(true)
  useEffect(()=>{
    let alive=true
    supabase.from('customer_reviews').select('id,display_name,customer_type,rating,review_text,created_at').eq('status','approved').order('created_at',{ascending:false}).limit(20).then(({data,error})=>{if(!alive)return;if(!error)setReviews(data||[]);setLoading(false)})
    return()=>{alive=false}
  },[])
  const slides = reviews.length ? reviews : TRUST_HIGHLIGHTS
  useEffect(()=>{
    if(slides.length<2)return
    const timer=window.setInterval(()=>setActive(current=>(current+1)%slides.length),5000)
    return()=>window.clearInterval(timer)
  },[slides.length])
  useEffect(()=>{setActive(0)},[reviews.length])
  const move=direction=>setActive(current=>(current+direction+slides.length)%slides.length)
  const current=slides[active]
  const hasReview=reviews.length>0
  return <section className="section customer-reviews-section" aria-labelledby="customer-reviews-title">
    <div className="customer-testimonial-wrap">
      <div className="customer-testimonial-heading"><span className="eyebrow">{hasReview?'Customer experiences':'The MrSa experience'}</span><h2 id="customer-reviews-title">{hasReview?'What People Say About MrSa Properties':'A Better Property Experience Starts Here'}</h2></div>
      {loading?<p className="muted">Loading…</p>:current?<article className="customer-testimonial-card customer-testimonial-compact" aria-live="polite" aria-atomic="true" key={hasReview?current.id:current.title}>
        {hasReview?<><Stars value={current.rating}/><blockquote>“{current.review_text}”</blockquote><div className="customer-testimonial-author"><strong>{current.display_name}</strong><span>{current.customer_type}</span></div></>:<><div className="customer-testimonial-quote" aria-hidden="true">“</div><strong className="customer-highlight-title">{current.title}</strong><p className="customer-highlight-text">{current.text}</p><span className="customer-highlight-label">MrSa Properties · Your Local Property Guide</span></>}
      </article>:null}
      {!loading&&slides.length>1&&<div className="customer-testimonial-controls"><button type="button" className="btn btn-outline" aria-label="Previous item" onClick={()=>move(-1)}>←</button><span>{active+1} / {slides.length}</span><button type="button" className="btn btn-outline" aria-label="Next item" onClick={()=>move(1)}>→</button></div>}
      <div className="customer-reviews-actions"><a className="btn btn-outline" href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer">Read our Google Reviews <ExternalLink size={16}/></a></div>
    </div>
  </section>
}

export default function AdminCustomerReviewsPage(){
 const [rows,setRows]=useState([]),[busy,setBusy]=useState(true),[notice,setNotice]=useState('')
 const load=async()=>{setBusy(true);const {data,error}=await supabase.from('customer_reviews').select('*').order('created_at',{ascending:false});if(error)setNotice(error.message);else setRows(data||[]);setBusy(false)}
 useEffect(()=>{load()},[])
 const update=async(id,status)=>{const {error}=await supabase.from('customer_reviews').update({status}).eq('id',id);if(error){setNotice(error.message);return}setNotice(status==='approved'?'Review approved.':'Review hidden.');load()}
 const remove=async id=>{if(!window.confirm('Permanently delete this review?'))return;const {error}=await supabase.from('customer_reviews').delete().eq('id',id);if(error){setNotice(error.message);return}setNotice('Review deleted.');load()}
 return <section className="section page-section admin-customer-reviews"><div className="section-heading"><div><span className="eyebrow">Admin moderation</span><h1>Customer Reviews</h1><p className="muted">Approve genuine feedback before it appears on the homepage.</p></div></div>{notice&&<p className="notice" role="status">{notice}</p>}{busy?<p>Loading reviews…</p>:rows.length?rows.map(row=><article className="admin-review-row" key={row.id}><div><div className="admin-review-meta"><strong>{row.display_name}</strong><span>{row.customer_type}</span><span>{row.status}</span><span>{new Date(row.created_at).toLocaleDateString('en-IN')}</span></div><Stars value={row.rating}/><p>{row.review_text}</p></div><div className="admin-review-actions">{row.status!=='approved'&&<button className="btn btn-primary" onClick={()=>update(row.id,'approved')}><CheckCircle size={15}/> Approve</button>}{row.status==='approved'&&<button className="btn btn-outline" onClick={()=>update(row.id,'hidden')}>Hide</button>}{row.status==='hidden'&&<button className="btn btn-outline" onClick={()=>update(row.id,'pending')}>Return to pending</button>}<button className="btn btn-ghost" onClick={()=>remove(row.id)}><Trash2 size={15}/> Delete</button></div></article>):<div className="empty"><ShieldCheck size={28}/><h3>No reviews submitted yet</h3><p>New customer feedback will appear here for moderation.</p></div>}</section>
}
