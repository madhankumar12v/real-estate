import { Link, NavLink } from 'react-router-dom'
import { MapPin, Activity, Youtube, PlusCircle, LayoutDashboard, LogIn, LogOut, Menu, X, Heart, Users, Handshake, Banknote, House, Briefcase, Share2, BookOpen, ChevronDown, MessageCircle, Info } from 'lucide-react'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Header({user, profile, onSignOut}) {
 const [open,setOpen]=useState(false)
 const [language,setLanguage]=useState(()=>{try{return localStorage.getItem('mrsa_site_language')||'en'}catch{return 'en'}})
 useEffect(()=>{
  const initGoogleTranslate=()=>{
   if(!window.google?.translate?.TranslateElement)return
   if(document.getElementById('google_translate_element')?.dataset.initialized==='1')return
   new window.google.translate.TranslateElement({pageLanguage:'en',includedLanguages:'en,ta',autoDisplay:false,layout:window.google.translate.TranslateElement.InlineLayout.SIMPLE},'google_translate_element')
   const widget=document.getElementById('google_translate_element')
   if(widget)widget.dataset.initialized='1'
  }
  window.googleTranslateElementInit=initGoogleTranslate
  if(window.google?.translate?.TranslateElement)initGoogleTranslate()
  else if(!document.querySelector('script[data-mrsa-google-translate]')){
   const script=document.createElement('script')
   script.src='https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit'
   script.async=true
   script.dataset.mrsaGoogleTranslate='1'
   document.body.appendChild(script)
  }
 },[])
 const changeLanguage=nextLanguage=>{
  setLanguage(nextLanguage)
  try{localStorage.setItem('mrsa_site_language',nextLanguage)}catch{}
  document.cookie=nextLanguage==='en'?'googtrans=;path=/;max-age=0;SameSite=Lax':'googtrans=/en/'+nextLanguage+';path=/;max-age=31536000;SameSite=Lax'
  window.location.reload()
 }
 const closeMenu=()=>setOpen(false)
 const isAdmin=profile?.role==='admin'
 const isAgent=['admin','agent'].includes(profile?.role)
 const isPartner=['admin','partner'].includes(profile?.role)
 const [announcementVisible,setAnnouncementVisible]=useState(()=>{try{return window.sessionStorage.getItem('mrsa_promo_dismissed')!=='1'}catch{return true}});
 const [verifiedOffer,setVerifiedOffer]=useState(null)
 useEffect(()=>{
  let active=true
  if(!supabase)return()=>{active=false}
  supabase.from('listings').select('id,title,price_per_sqft,area_sqft,property_type,availability_status').eq('status','approved').eq('availability_status','Available').ilike('property_type','plot%').limit(500).then(({data,error})=>{
   if(!active||error)return
   const offers=(data||[]).map(item=>({...item,totalPrice:Number(item.price_per_sqft)*Number(item.area_sqft)})).filter(item=>Number.isFinite(item.totalPrice)&&item.totalPrice>0)
   offers.sort((x,y)=>x.totalPrice-y.totalPrice)
   setVerifiedOffer(offers[0]||null)
  })
  return()=>{active=false}
 },[])
 return <>{announcementVisible&&<aside className="promo-announcement" aria-label="Property offers">
  <div className="promo-announcement-inner">
   <div className="promo-marquee">
    <div className="promo-marquee-track">
     <p className="promo-marquee-copy">{verifiedOffer?<><a href={'/property/'+encodeURIComponent(verifiedOffer.id)}>🔥 Plots from ₹{Math.round(verifiedOffer.totalPrice).toLocaleString('en-IN')} · View this property</a></>:<>🏡 Explore available property opportunities</>} <span>|</span> 🏡 Limited-period property offers <span>|</span> 💰 EMI assistance available* <span>|</span> 📞 <a href="tel:8838037689">Call: 88380 37689</a> <span>|</span> 💬 <a href="https://wa.me/918838037689?text=Hello%20MrSa%20Properties%2C%20I%20would%20like%20to%20know%20about%20available%20plots." target="_blank" rel="noopener noreferrer">WhatsApp Enquiry →</a> <span>|</span> <a href="https://whatsapp.com/channel/0029VbAHssg1Hsq3SeGz9Q04" target="_blank" rel="noopener noreferrer" aria-label="Follow MrSa Properties Updates WhatsApp Channel">Follow our WhatsApp Channel →</a></p>
     <p className="promo-marquee-copy" aria-hidden="true">{verifiedOffer?<>🔥 Plots from ₹{Math.round(verifiedOffer.totalPrice).toLocaleString('en-IN')}</>:<>🏡 Explore available property opportunities</>} <span>|</span> 🏡 Limited-period property offers <span>|</span> 💰 EMI assistance available* <span>|</span> 📞 Call: 88380 37689 <span>|</span> 💬 WhatsApp Enquiry → <span>|</span> Follow our WhatsApp Channel →</p>
    </div>
   </div>
   <button className="promo-dismiss" type="button" aria-label="Dismiss promotion" onClick={()=>{setAnnouncementVisible(false);try{window.sessionStorage.setItem('mrsa_promo_dismissed','1')}catch{}}}>×</button>
  </div>
  <small>*Starting price uses the selected approved, available plot’s recorded area multiplied by its recorded rate per sq.ft. It is based on that listing’s actual entered area—not the 1,000 sq.ft. illustrative example shown on property cards. Confirm current price and availability with the team. EMI subject to lender approval.</small>
 </aside>}<header className="topbar">
  <Link className="brand" to="/" onClick={closeMenu}>
   <img className="brand-logo" src="/mrsa-logo.png" alt="MrSa Properties" />
   <span className="brand-copy"><b>MrSa Properties</b><small>Your local property guide</small></span>
  </Link>
  <button className="mobile-float-toggle" type="button" aria-label="Toggle navigation" aria-expanded={open} aria-controls="site-navigation" onClick={()=>setOpen(!open)}>
   {open ? <X size={21}/> : <Menu size={21}/>}
  </button>
  <nav id="site-navigation" className={open?'nav-open':''}>
   <NavLink to="/properties" onClick={closeMenu}><House size={16}/> Properties</NavLink>
   <NavLink to="/locality-prices" onClick={closeMenu}><MapPin size={16}/> Locality Prices</NavLink>
   <NavLink to="/saved" onClick={closeMenu}><Heart size={16}/> Saved</NavLink>
   <NavLink to="/blog" onClick={closeMenu}><BookOpen size={16}/> Guides</NavLink>
   <details className="nav-dropdown nav-more-dropdown">
    <summary><Menu size={16}/> More <ChevronDown size={14}/></summary>
    <div className="nav-dropdown-menu">
     <NavLink to="/about" onClick={closeMenu}><Info size={16}/> About Us</NavLink>
     <NavLink to="/contact-us" onClick={closeMenu}><MessageCircle size={16}/> Contact Us</NavLink>
     <NavLink to="/videos" onClick={closeMenu}><Youtube size={16}/> Videos</NavLink>
     <NavLink to="/loan-assistance" onClick={closeMenu}><Banknote size={16}/> Loan Assistance</NavLink>
     <NavLink to="/channel-partners" onClick={closeMenu}><Handshake size={16}/> Channel Partners</NavLink>
     <NavLink to="/agent-network" onClick={closeMenu}><Users size={16}/> Property Advisor</NavLink>
     <NavLink to="/careers" onClick={closeMenu}><Briefcase size={16}/> Careers</NavLink>
    </div>
   </details>
   {user&&<NavLink className="nav-post-link" to="/post" onClick={closeMenu}><PlusCircle size={16}/> Post property</NavLink>}
   {user&&isAdmin&&<>
    <NavLink className="nav-mobile-dashboard-link" to="/admin" onClick={closeMenu}><LayoutDashboard size={16}/> Admin Dashboard</NavLink>
    <div className="nav-mobile-admin-grid">
     <NavLink className="nav-mobile-admin-item" to="/crm" onClick={closeMenu}><Users size={16}/> Enquiries</NavLink>
     <NavLink className="nav-mobile-admin-item" to="/admin/loan-enquiries" onClick={closeMenu}><Banknote size={16}/> Loan leads</NavLink>
     <NavLink className="nav-mobile-admin-item" to="/admin/blog" onClick={closeMenu}><BookOpen size={16}/> Blog Manager</NavLink>
     <NavLink className="nav-mobile-admin-item" to="/admin/social" onClick={closeMenu}><Share2 size={16}/> Social Media</NavLink>
     <NavLink className="nav-mobile-admin-item" to="/admin/traffic-sources" onClick={closeMenu}><Activity size={16}/> Traffic &amp; Enquiries</NavLink>
     <NavLink className="nav-mobile-admin-item" to="/admin/agent-applications" onClick={closeMenu}><Handshake size={16}/> Property Advisor Applications</NavLink>
    </div>
   </>}
   {user&&(isAdmin||profile?.role==='agent'||profile?.role==='partner')&&<details className={`nav-dropdown nav-admin-dropdown ${isAdmin?'nav-admin-dropdown-desktop':''}`}>
    <summary><LayoutDashboard size={16}/> {isAdmin?'Admin':profile?.role==='partner'?'Partner':'Dashboard'} <ChevronDown size={14}/></summary>
    <div className="nav-dropdown-menu">
     {profile?.role!=='partner'&&<NavLink to={isAdmin?'/admin':'/dashboard'} onClick={closeMenu}><LayoutDashboard size={16}/> Dashboard</NavLink>}
     {isAgent&&<NavLink to="/crm" onClick={closeMenu}><Users size={16}/> Enquiries</NavLink>}
     {isAdmin&&<>
      <NavLink to="/admin/loan-enquiries" onClick={closeMenu}><Banknote size={16}/> Loan leads</NavLink>
      <NavLink to="/admin/blog" onClick={closeMenu}><BookOpen size={16}/> Blog Manager</NavLink>
      <NavLink to="/admin/social" onClick={closeMenu}><Share2 size={16}/> Social Media</NavLink>
      <NavLink to="/admin/traffic-sources" onClick={closeMenu}><Activity size={16}/> Traffic &amp; Enquiries</NavLink>
      <NavLink to="/admin/agent-applications" onClick={closeMenu}><Handshake size={16}/> Property Advisor Applications</NavLink>
     </>}
     {isPartner&&<NavLink to="/partners" onClick={closeMenu}><Handshake size={16}/> Partner Portal</NavLink>}
    </div>
   </details>}
  </nav>
  <div className="nav-actions">
   <label className="language-switcher-label" aria-label="Choose website language"><span>Language</span><select className="language-switcher" value={language} onChange={event=>changeLanguage(event.target.value)} aria-label="Website language"><option value="en">English</option><option value="ta">தமிழ்</option></select></label>
   {user?<><span className="userlabel">{user.email}</span><button className="btn btn-ghost" onClick={onSignOut}><LogOut size={16}/> Logout</button></>:<Link className="btn btn-primary" to="/login"><LogIn size={16}/> Login / Register</Link>}
  </div>
  <div id="google_translate_element" aria-hidden="true" />
 </header></>
}
