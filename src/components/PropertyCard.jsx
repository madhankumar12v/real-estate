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
  const whatsappMessage=`Hello MrSa Properties, I am interested in this property.\nProperty: ${displayTitle}\nLocation: ${[p.locality,p.city].filter(Boolean).join(', ')}\nPlease share the details and site-visit options.\n${propertyUrl}`
  const whatsappUrl='https://wa.me/918838037689?text='+encodeURIComponent(whatsappMessage)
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
  const normalizedAvailability=String(p.availability_status||'').toLowerCase()
  const propertyStatus=plotStatus||(normalizedAvailability==='sold'||normalizedAvailability==='sold_out'?'Sold out':normalizedAvailability==='reserved'||normalizedAvailability==='reservation_in_progress'?'Reservation in progress':normalizedAvailability==='available'?'Available':'Availability not updated')
  const propertyStatusClass=propertyStatus==='Sold out'?'plot-card-status-sold':propertyStatus==='Available'?'plot-card-status-available':propertyStatus==='Reservation in progress'?'plot-card-status-reserved':'plot-card-status-pending'
  const hasListedPrice=p.price!==null&&p.price!==undefined&&p.price!==''&&Number(p.price)>0
  const displayPrice=hasListedPrice?money(p.price):hasRate&&hasActualArea?money(rate*actualArea):'Price on request'
  const priceLabel=hasListedPrice?'Listed price':hasRate&&hasActualArea?'Estimated total price':'Price on request'
  return <article className="property-card property-card-conversion">
    <div className="card-image-wrap">
      <Link to={`/property/${p.id}`} className="card-image" aria-label={`View ${displayTitle}`}>
        <img src={p.images?.[0] || placeholder} alt={displayTitle} loading="lazy" decoding="async"/>
        <span className="status-pill">{p.property_type}</span>
        {isNew&&<span className="new-pill" aria-label="New listing">New listing</span>}
        {(p.images?.length||0)>1&&<span className="card-photo-count"><Images size={13}/>{p.images.length} photos</span>}
      </Link>
      <button className={saved?'favorite-btn saved':'favorite-btn'} aria-label={saved?'Remove saved property':'Save property'} aria-pressed={saved} onClick={()=>setSaved(toggleFavorite(p.id))}><Heart size={18} fill={saved?'currentColor':'none'}/></button>
    </div>
    <div className="card-body">
      <div className="property-card-trustline"><span><ShieldCheck size={13}/> Reviewed before publication</span><span className={`plot-card-status ${propertyStatusClass}`}>{propertyStatus}</span></div>
      <Link to={`/property/${p.id}`} className="property-card-title-link"><h3>{displayTitle}</h3></Link>
      <p className="property-card-location"><MapPin size={15}/>{p.locality ? `${p.locality}, ` : ''}{p.city}</p>
      <div className="property-card-price-block">
        <span>{priceLabel}</span>
        <strong>{displayPrice}</strong>
        {!hasListedPrice&&hasRate&&hasActualArea&&<small>Estimated from area × rate. Confirm the final asking price with the seller.</small>}
      </div>
      <div className="property-card-facts">
        {hasActualArea&&<div><span>Plot area</span><strong>{actualArea.toLocaleString('en-IN',{maximumFractionDigits:2})} sq.ft. {p.property_type==='Plot'?<small>({(actualArea/435.6).toFixed(2)} cents)</small>:null}</strong></div>}
        {hasRate&&<div><span>Rate</span><strong>₹{rate.toLocaleString('en-IN',{maximumFractionDigits:2})} / sq.ft.</strong></div>}
        {p.facing&&<div><span>Facing</span><strong>{p.facing}</strong></div>}
      </div>
      <div className="property-card-source-compact" title={sourceExplanation}><span>Listing source</span><strong>{sourceLabel}</strong><span className="property-card-listed-date">{posted?<>Listed {posted.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</>:'Date not available'}</span></div>
      <div className="property-card-actions">
        {propertyStatus==='Available'||propertyStatus==='Reservation in progress'||propertyStatus==='Availability not updated'
          ? <a className="property-card-whatsapp-cta" href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={()=>window.mrsaTrackWhatsAppClick?.('property_card')}><MessageCircle size={16}/> WhatsApp Enquiry</a>
          : <Link to={`/properties?city=${encodeURIComponent(p.city||'')}&type=${encodeURIComponent(p.property_type||'')}`} className="property-card-whatsapp-cta property-card-similar-cta">View similar properties <ArrowUpRight size={16}/></Link>}
        <Link to={`/property/${p.id}`} className="property-card-view-cta">View details <ArrowUpRight size={15}/></Link>
        <button className="property-card-share-cta" onClick={share} aria-label="Share property"><Share2 size={15}/></button>
      </div>
      <p className="property-card-safety-note">Check ownership, title, approvals and documents independently before payment.</p>
    </div>
  </article>
}
