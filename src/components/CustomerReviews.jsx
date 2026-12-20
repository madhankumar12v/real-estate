import { useEffect, useState } from 'react'
import { Star, ExternalLink, ShieldCheck, CheckCircle, Trash2, Quote } from 'lucide-react'
import { supabase } from '../lib/supabase'

const GOOGLE_REVIEW_URL = 'https://share.google/LQs62bpbHYI2zouj7'
const REVIEW_PREVIEW_LENGTH = 180

const SERVICE_HIGHLIGHTS = [
  { title: 'A Smooth Property Journey', text: 'Clear communication and a straightforward process can make property decisions easier.' },
  { title: 'Guidance That Fits Your Needs', text: 'Useful guidance starts with understanding your requirements and suggesting suitable options.' },
  { title: 'Support for Property Sellers', text: 'Thoughtful property presentation and marketing support help sellers reach interested buyers.' },
  { title: 'Helpful On-Site Coordination', text: 'Responsive coordination and clear updates make property visits and next steps more convenient.' },
]

function Stars({ value }) {
  const rating = Math.max(0, Math.min(5, Number(value) || 0))
  return <div className="customer-review-stars" aria-label={`${rating} out of 5 stars`}>
    {[1,2,3,4,5].map(n => <Star key={n} size={15} fill={n<=rating?'currentColor':'none'}/>)}
  </div>
}

function getInitials(name = '') {
  return String(name).trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('') || 'M'
}

function GoogleReviewCard({ review }) {
  const [expanded, setExpanded] = useState(false)
  const reviewText = String(review.review_text || '').trim()
  const canExpand = reviewText.length > REVIEW_PREVIEW_LENGTH
  const visibleText = expanded || !canExpand ? reviewText : `${reviewText.slice(0, REVIEW_PREVIEW_LENGTH).trimEnd()}…`

  return <article className="customer-trust-card customer-google-review-card">
    <div className="customer-google-review-top">
      <div className="customer-google-review-person">
        <span className="customer-google-avatar" aria-hidden="true">{getInitials(review.display_name)}</span>
        <div className="customer-google-review-identity">
          <strong className="customer-trust-author">{review.display_name || 'MrSa customer'}</strong>
          <span className="customer-trust-meta">{review.customer_type || 'Customer'}</span>
          <span className="customer-google-verified" title="Approved for display by MrSa Properties">
            <ShieldCheck size={13}/> Approved customer feedback
          </span>
        </div>
      </div>
      <span className="customer-google-mark" aria-label="Google">G</span>
    </div>
    <div className="customer-google-review-rating"><Stars value={review.rating}/><span>{Number(review.rating) || 0}.0</span></div>
    <p className="customer-trust-review">{visibleText}</p>
    {canExpand && <button className="customer-google-read-more" type="button" onClick={() => setExpanded(value => !value)} aria-expanded={expanded}>
      Read {expanded ? 'less' : 'more'}
    </button>}
    <Quote className="customer-google-quote" size={31} aria-hidden="true"/>
  </article>
}

export function CustomerReviewsSection() {
  const [reviews,setReviews]=useState([])
  const [loading,setLoading]=useState(true)
  useEffect(()=>{
    let alive=true
    supabase.from('customer_reviews').select('id,display_name,customer_type,rating,review_text,created_at').eq('status','approved').order('created_at',{ascending:false}).limit(4).then(({data,error})=>{if(!alive)return;if(!error)setReviews(data||[]);setLoading(false)})
    return()=>{alive=false}
  },[])
  const items = reviews.length ? reviews : SERVICE_HIGHLIGHTS
  const hasReviews = reviews.length > 0
  return <section className="section customer-reviews-section" aria-labelledby="customer-reviews-title">
    <div className="customer-testimonial-wrap">
      <div className="customer-testimonial-heading">
        <span className="eyebrow">{hasReviews?'Customer experiences':'What Matters in Property Service'}</span>
        <h2 id="customer-reviews-title">{hasReviews?'Customer Experiences':'A Better Property Experience'}</h2>
        <p className="customer-reviews-intro">{hasReviews?'Genuine feedback shared by people who have connected with MrSa Properties.':'The service qualities buyers and sellers value when choosing a real estate partner.'}</p>
      </div>
      {!loading&&<div className="customer-trust-grid">
        {hasReviews
          ? items.map(item=><GoogleReviewCard key={item.id} review={item}/>)
          : items.map(item=><article className="customer-trust-card" key={item.title}><h3>{item.title}</h3><p>{item.text}</p></article>)}
      </div>}
      {loading&&<p className="muted">Loading…</p>}
      <div className="customer-reviews-actions"><a className="btn btn-outline" href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer">View MrSa on Google <ExternalLink size={15}/></a></div>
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
