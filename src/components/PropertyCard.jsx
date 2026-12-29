import { useEffect, useState } from 'react'
import { MapPin, ArrowUpRight, Heart, Share2, CalendarDays, Images, ShieldCheck, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { placeholder, money } from '../lib/helpers'
import { getFavorites, toggleFavorite } from '../lib/favorites'

export default function PropertyCard({p}) {
  const [saved,setSaved]=useState(false)
  const [plotAvailability,setPlotAvailability]=useState(null)
  useEffect(()=>{setSaved(getFavorites().includes(p.id))},[p.id])
  useEffect(()=>{setPlotAvailability(p.plotAvailability||null)},[p.id,p.plotAvailability])
  const share=()=>{const url=new URL(`/property/${p.id}`,window.location.origin).toString();if(navigator.share)navigator.share({title:p.title,url}).catch(()=>{});else if(navigator.clipboard?.writeText)navigator.clipboard.writeText(url).then(()=>window.alert('Property link copied.')).catch(()=>window.prompt('Copy property link',url));else window.prompt('Copy property link',url)}
  const rate=Number(p.price_per_sqft)
  const hasRate=p.price_per_sqft!==null&&p.price_per_sqft!==undefined&&p.price_per_sqft!==''&&Number.isFinite(rate)&&rate>0
  const actualArea=Number(p.area_sqft)
  const hasActualArea=p.area_sqft!==null&&p.area_sqft!==undefined&&p.area_sqft!==''&&Number.isFinite(actualArea)&&actualArea>0
  const sourceKey=p.listing_source || (p.partner_id ? 'channel_partner' : '')
  const sourceLabels={mrsa_direct:'MrSa direct',owner_direct:'Property owner',builder_direct:'Builder / developer',channel_partner:'Channel partner'}
  const sourceLabel=sourceLabels[sourceKey] || 'Source not specified'
  const sourceExplanation=sourceKey==='channel_partner'?'Shared by a MrSa network partner. Confirm seller authority and documents before proceeding.':sourceKey==='mrsa_direct'?'Shared directly by MrSa Properties. Verify all property documents independently.':sourceKey==='owner_direct'?'Submitted by the property owner. Verify ownership and documents independently.':sourceKey==='builder_direct'?'Shared by the builder or developer. Verify project approvals and documents independently.':'The listing source has not been specified. Ask our team for details.'
  const displayTitle=String(p.title||'Property listing').replace(/\s*-\s*/g,' - ').replace(/,\s*/g,', ').replace(/\s{2,}/g,' ').trim()
  const propertyUrl=new URL('/property/'+p.id,window.location.origin).toString()
  const whatsappShareUrl='https://wa.me/?text='+encodeURIComponent('Property: '+displayTitle+'\nLocation: '+[p.locality,p.city].filter(Boolean).join(', ')+'\nView details: '+propertyUrl)
  const posted=p.created_at?new Date(p.created_at):null
  const isNew=posted && (Date.now()-posted.getTime())<14*24*60*60*1000
  const plotStatus=p.property_type==='Plot'
    ? !plotAvailability || Number(plotAvailability.total_count)===0
      ? 'Availability not updated'
      : Number(plotAvailability.available_count)>0
        ? 'Available'
        : Number(plotAvailability.reserved_count)>0
          ? 'Reservation in progress'
          : 'Sold out'
    : null
  const plotStatusClass=plotStatus==='Sold out'?'plot-card-status-sold':plotStatus==='Available'?'plot-card-status-available':plotStatus==='Reservation in progress'?'plot-card-status-reserved':'plot-card-status-pending'
  const normalizedAvailability=String(p.availability_status||'').toLowerCase()
  const propertyStatus=plotStatus||(normalizedAvailability==='sold'||normalizedAvailability==='sold_out'?'Sold out':normalizedAvailability==='reserved'||normalizedAvailability==='reservation_in_progress'?'Reservation in progress':normalizedAvailability==='available'?'Available':'Availability not updated')
  const propertyStatusClass=propertyStatus==='Sold out'?'plot-card-status-sold':propertyStatus==='Available'?'plot-card-status-available':propertyStatus==='Reservation in progress'?'plot-card-status-reserved':'plot-card-status-pending'
  return <article className="property-card"><div className="card-image-wrap"><Link to={`/property/${p.id}`} className="card-image"><img src={p.images?.[0] || placeholder} alt={p.title} loading="lazy" decoding="async"/><span className="status-pill">{p.property_type}</span>{isNew&&<span className="new-pill" aria-label="New listing">New listing</span>}{(p.images?.length||0)>1&&<span className="card-photo-count" aria-label={`${p.images.length} property photos`} style={{position:"absolute",top:14,right:14,display:"inline-flex",alignItems:"center",gap:5,padding:"6px 9px",borderRadius:6,background:"rgba(255,255,255,.94)",color:"#20364b",fontSize:11,fontWeight:700,boxShadow:"0 2px 8px rgba(0,0,0,.12)"}}><Images size={13}/>{p.images.length}</span>}</Link><button className={saved?'favorite-btn saved':'favorite-btn'} aria-label={saved?'Remove saved property':'Save property'} aria-pressed={saved} onClick={()=>setSaved(toggleFavorite(p.id))}><Heart size={18} fill={saved?'currentColor':'none'}/></button></div>
    <div className="card-body"><div className="property-card-review-label"><span><ShieldCheck size={13}/> Reviewed before publication</span>{posted&&<span className="property-card-listed-date">Listed {posted.toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</span>}</div><div className={`property-card-source ${sourceKey ? 'is-classified' : 'is-unclassified'}`} title={sourceExplanation}><span>Listing source</span><strong>{sourceLabel}</strong><small>{sourceExplanation}</small></div><Link to={`/property/${p.id}`}><h3>{displayTitle}</h3></Link><p className="muted"><MapPin size={15}/>{p.locality ? `${p.locality}, ` : ''}{p.city}</p>
    <div className="card-total-price"><span>{p.price!==null&&p.price!==undefined&&p.price!==''&&Number(p.price)>0?'Listed price':hasRate&&hasActualArea?'Estimated total price':'Listed price'}</span><strong>{p.price!==null&&p.price!==undefined&&p.price!==''&&Number(p.price)>0?money(p.price):hasRate&&hasActualArea?money(rate*actualArea):'Price on request'}</strong>{!(p.price!==null&&p.price!==undefined&&p.price!==''&&Number(p.price)>0)&&hasRate&&hasActualArea&&<small>Calculated using the listed area × rate. Confirm the final asking price with our team.</small>}</div>
    {hasActualArea&&<div className="card-area"><span>Plot area</span><strong>{actualArea.toLocaleString('en-IN',{maximumFractionDigits:2})} sq.ft. {p.property_type==='Plot'?'(≈ '+(actualArea/435.6).toFixed(2)+' cents)':''}</strong></div>}
    {hasRate&&<div className="card-price-per-sqft"><span>Rate</span><strong>₹{rate.toLocaleString('en-IN',{maximumFractionDigits:2})} / sq.ft.</strong></div>}
    {p.facing&&<div className="card-area"><span>Facing</span><strong>{p.facing}</strong></div>}
    <div className="card-meta"><span className={`plot-card-status ${propertyStatusClass}`}>{propertyStatus}</span>{posted&&<span><CalendarDays size={14}/>{posted.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span>}<button className="share-btn" onClick={share} aria-label="Share property"><Share2 size={15}/></button><a className="share-btn property-whatsapp-share" href={whatsappShareUrl} target="_blank" rel="noopener noreferrer" aria-label={`Share ${displayTitle} on WhatsApp`}><MessageCircle size={15}/></a>{propertyStatus==='Available'?<Link to={`/enquire/${p.id}`} className="card-enquiry-link">Enquire / Site visit</Link>:propertyStatus==='Sold out'?<Link to={`/properties?city=${encodeURIComponent(p.city||'')}&type=${encodeURIComponent(p.property_type||'')}`} className="card-enquiry-link">View similar properties</Link>:<Link to={`/enquire/${p.id}`} className="card-enquiry-link">Check availability</Link>}<Link to={`/property/${p.id}`} className="view-link">View <ArrowUpRight size={15}/></Link></div></div>
  </article>
}
