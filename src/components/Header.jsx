import { Link, NavLink } from 'react-router-dom'
import { MapPin, Activity, Youtube, PlusCircle, LayoutDashboard, LogIn, LogOut, Menu, X, Heart, Users, Handshake, Banknote, House, Briefcase, Share2, BookOpen, ChevronDown, MessageCircle, Info } from 'lucide-react'
import { useState } from 'react'

export default function Header({user, profile, onSignOut}) {
 const [open,setOpen]=useState(false)
 const closeMenu=()=>setOpen(false)
 const isAdmin=profile?.role==='admin'
 const isAgent=['admin','agent'].includes(profile?.role)
 const isPartner=['admin','partner'].includes(profile?.role)
 const [announcementVisible,setAnnouncementVisible]=useState(()=>{try{return window.sessionStorage.getItem('mrsa_promo_dismissed')!=='1'}catch{return true}});
 return <>{announcementVisible&&<aside className="promo-announcement" aria-label="Property offers">
  <div className="promo-announcement-inner">
   <div className="promo-marquee">
    <div className="promo-marquee-track">
     <p className="promo-marquee-copy">🔥 Plots starting at ₹3 Lakhs! <span>|</span> 🏡 Limited-period property offers <span>|</span> 💰 EMI assistance available* <span>|</span> 📞 <a href="tel:8838037689">Call: 88380 37689</a> <span>|</span> 💬 <a href="https://wa.me/918838037689?text=Hello%20MrSa%20Properties%2C%20I%20would%20like%20to%20know%20about%20plots%20starting%20at%203%20lakhs." target="_blank" rel="noopener noreferrer">WhatsApp Enquiry →</a> <span>|</span> <a href="https://whatsapp.com/channel/0029VbAHssg1Hsq3SeGz9Q04" target="_blank" rel="noopener noreferrer" aria-label="Follow MrSa Properties Updates WhatsApp Channel">Follow our WhatsApp Channel →</a></p>
     <p className="promo-marquee-copy" aria-hidden="true">🔥 Plots starting at ₹3 Lakhs! <span>|</span> 🏡 Limited-period property offers <span>|</span> 💰 EMI assistance available* <span>|</span> 📞 Call: 88380 37689 <span>|</span> 💬 WhatsApp Enquiry → <span>|</span> Follow our WhatsApp Channel →</p>
    </div>
   </div>
   <button className="promo-dismiss" type="button" aria-label="Dismiss promotion" onClick={()=>{setAnnouncementVisible(false);try{window.sessionStorage.setItem('mrsa_promo_dismissed','1')}catch{}}}>×</button>
  </div>
  <small>*Prices and availability vary by property. EMI subject to lender approval.</small>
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
   {user?<><span className="userlabel">{user.email}</span><button className="btn btn-ghost" onClick={onSignOut}><LogOut size={16}/> Logout</button></>:<Link className="btn btn-primary" to="/login"><LogIn size={16}/> Login / Register</Link>}
  </div>
 </header></>
}
