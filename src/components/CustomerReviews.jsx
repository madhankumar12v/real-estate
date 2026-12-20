import { useEffect, useState } from 'react'
import { Star, ExternalLink, ShieldCheck, CheckCircle, Trash2, Quote } from 'lucide-react'
import { supabase } from '../lib/supabase'

const GOOGLE_REVIEW_URL = 'https://share.google/LQs62bpbHYI2zouj7'
const REVIEW_PREVIEW_LENGTH = 180

const EXISTING_CUSTOMER_FEEDBACK = [
  {
    id: 'vijaya-sadiq',
    name: 'Vijaya Sadiq',
    summary: 'Appreciated the smooth service and positive property experience.',
  },
  {
    id: 'velu-lakshmi',
    name: 'Velu Lakshmi',
    summary: 'Received excellent guidance and helpful project suggestions.',
  },
  {
    id: 'faheem-basha',
    name: 'Faheem Basha',
    summary: 'Appreciated the marketing support in selling an apartment in Katpadi.',
  },
  {
    id: 'yuvaraj',
    name: 'Yuvaraj',
    summary: 'Known for being open and trustworthy, Madhan encourages buyers to verify property documents carefully—even when purchasing from someone else—and offers guidance on what to check.',
  },
]

function Stars({ value }) {
  const rating = Math.max(0, Math.min(5, Number(value) || 0))
  return <div className="customer-review-stars" aria-label={`${rating} out of 5 stars`}>
    {[1,2,3,4,5].map(n => <Star key={n} size={15} fill={n<=rating?'currentColor':'none'}/>)}
  </div>
}

function getInitials(name = '') {
  return String(name).trim().split(/\\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('') || 'M'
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
  const [expandedFeedback, setExpandedFeedback] = useState({})
  return <section className="section customer-reviews-section" aria-labelledby="customer-reviews-title">
    <div className="customer-testimonial-wrap">
      <div className="customer-testimonial-heading">
        <span className="eyebrow">Customer Reviews</span>
        <h2 id="customer-reviews-title">What Our Customers Say</h2>
        <p className="customer-reviews-intro">Real feedback from customers who have experienced our property guidance and services.</p>
      </div>
      <div className="customer-trust-grid customer-feedback-grid">
        {EXISTING_CUSTOMER_FEEDBACK.map(item => {
          const isExpanded = Boolean(expandedFeedback[item.id])
          const canExpand = item.summary.length > 110
          return <article className="customer-trust-card customer-google-review-card customer-feedback-card" key={item.id}>
            <div className="customer-google-review-top">
              <div className="customer-google-review-person">
                <span className="customer-google-avatar" aria-hidden="true">{getInitials(item.name)}</span>
                <div className="customer-google-review-identity">
                  <strong className="customer-trust-author">{item.name}</strong>
                  <span className="customer-trust-meta">Customer feedback summary</span>
                </div>
              </div>
            </div>
            <p className={`customer-trust-review customer-feedback-summary${isExpanded ? ' is-expanded' : ''}`}>{item.summary}</p>
            {canExpand && <button className="customer-google-read-more" type="button" onClick={() => setExpandedFeedback(current => ({ ...current, [item.id]: !isExpanded }))} aria-expanded={isExpanded}>
              View {isExpanded ? 'less' : 'more'}
            </button>}
          </article>
        })}
      </div>
      <p className="customer-reviews-note">These are paraphrased summaries of previously shared customer feedback, not verbatim quotations.</p>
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
