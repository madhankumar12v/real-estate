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

export function CustomerReviewsSection() {
  const [reviews,setReviews]=useState([])
  const [active,setActive]=useState(0)
  const [loading,setLoading]=useState(true)
  useEffect(()=>{
    let alive=true
    supabase.from('customer_reviews').select('id,display_name,customer_type,rating,review_text,created_at').eq('status','approved').order('created_at',{ascending:false}).limit(20).then(({data,error})=>{if(!alive)return;if(!error)setReviews(data||[]);setLoading(false)})
    return()=>{alive=false}
  },[])
  useEffect(()=>{
    if(reviews.length<2)return
    const timer=window.setInterval(()=>setActive(current=>(current+1)%reviews.length),6000)
    return()=>window.clearInterval(timer)
  },[reviews.length])
  const move=direction=>setActive(current=>(current+direction+reviews.length)%reviews.length)
  const current=reviews[active]
  return <section className="section customer-reviews-section" aria-labelledby="customer-reviews-title">
    <div className="customer-testimonial-wrap">
      <div className="customer-testimonial-heading"><span className="eyebrow">Customer experiences</span><h2 id="customer-reviews-title">What People Say About MrSa Properties</h2><p className="muted">Genuine feedback shared by people who have interacted with our team.</p></div>
      {loading?<p className="muted">Loading customer testimonials…</p>:current?<article className="customer-testimonial-card" aria-live="polite" aria-atomic="true" key={current.id}>
        <div className="customer-testimonial-quote" aria-hidden="true">“</div>
        <Stars value={current.rating}/>
        <blockquote>{current.review_text}</blockquote>
        <div className="customer-testimonial-author"><strong>{current.display_name}</strong><span>{current.customer_type}</span></div>
      </article>:<div className="customer-reviews-empty"><ShieldCheck size={22}/><p>Customer testimonials will appear here once genuine feedback has been submitted and approved. We never display fabricated reviews.</p></div>}
      {reviews.length>1&&<div className="customer-testimonial-controls"><button type="button" className="btn btn-outline" aria-label="Previous testimonial" onClick={()=>move(-1)}>←</button><span>{active+1} / {reviews.length}</span><button type="button" className="btn btn-outline" aria-label="Next testimonial" onClick={()=>move(1)}>→</button></div>}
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
