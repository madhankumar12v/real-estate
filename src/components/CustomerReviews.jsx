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
  const [loading,setLoading]=useState(true)
  const [rating,setRating]=useState(5)
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const load=async()=>{const {data,error}=await supabase.from('customer_reviews').select('id,display_name,customer_type,rating,review_text,created_at').eq('status','approved').order('created_at',{ascending:false}).limit(6);if(!error)setReviews(data||[]);setLoading(false)}
  useEffect(()=>{load()},[])
  const submit=async e=>{
    e.preventDefault();if(busy)return
    const form=e.currentTarget;const d=new FormData(form)
    if(String(d.get('website')||'').trim())return
    const display_name=String(d.get('display_name')||'').trim()
    const customer_type=String(d.get('customer_type')||'Other')
    const review_text=String(d.get('review_text')||'').trim()
    if(display_name.length<2||review_text.length<15){setNotice('Please enter your name and a review of at least 15 characters.');return}
    setBusy(true);setNotice('')
    const {error}=await supabase.from('customer_reviews').insert({display_name,customer_type,rating,review_text,status:'pending'})
    setBusy(false)
    if(error){setNotice('We could not submit your review. Please try again later.');return}
    form.reset();setRating(5);setNotice('Thank you. Your feedback has been submitted for review and will appear after approval.')
  }
  return <section className="section customer-reviews-section" aria-labelledby="customer-reviews-title">
    <div className="section-heading"><div><span className="eyebrow">Customer experiences</span><h2 id="customer-reviews-title">What People Say About MrSa Properties</h2><p className="muted">Read genuine feedback from people who have interacted with our team.</p></div></div>
    {loading?<p className="muted">Loading customer feedback…</p>:reviews.length?<div className="customer-review-grid">{reviews.map(review=><article className="customer-review-card" key={review.id}><Stars value={review.rating}/><p>“{review.review_text}”</p><div className="customer-review-author"><strong>{review.display_name}</strong><span>{review.customer_type}</span></div></article>)}</div>:<div className="customer-reviews-empty"><ShieldCheck size={22}/><p>Customer feedback will appear here after it has been submitted and approved. We do not publish sample or unverified testimonials.</p></div>}
    <div className="customer-reviews-actions"><a className="btn btn-outline" href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer">Read our Google Reviews <ExternalLink size={16}/></a><span className="muted">Your Google feedback is shared directly with Google.</span></div>
    <form className="customer-review-form" onSubmit={submit}>
      <div><span className="eyebrow">Share your experience</span><h3>Tell us about your experience</h3><p className="muted">Website feedback is free. Reviews are moderated before publication.</p></div>
      <div className="customer-review-form-grid">
        <label>Your name<input name="display_name" required minLength="2" maxLength="60" placeholder="First name or display name"/></label>
        <label>Your connection<select name="customer_type" defaultValue="Buyer">{TYPES.map(type=><option key={type}>{type}</option>)}</select></label>
        <label className="customer-review-full">Your rating<Stars value={rating} interactive onChange={setRating}/></label>
        <label className="customer-review-full">Your review<textarea name="review_text" required minLength="15" maxLength="1200" rows="4" placeholder="Share an honest description of your experience…"/></label>
        <label className="customer-review-honeypot" aria-hidden="true">Website<input name="website" tabIndex="-1" autoComplete="off"/></label>
      </div>
      <button className="btn btn-primary" disabled={busy}><Send size={16}/>{busy?'Submitting…':'Submit a Review'}</button>
      {notice&&<p className="notice" role="status">{notice}</p>}
      <small>Only publish feedback you personally consent to share. Do not include phone numbers, financial details or private documents.</small>
    </form>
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
