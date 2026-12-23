import { Link, NavLink } from 'react-router-dom'
import { Activity, Youtube, PlusCircle, LayoutDashboard, LogIn, LogOut, Menu, X, Heart, Users, Handshake, Banknote, House, Briefcase, Share2, BookOpen, ChevronDown, ChevronUp } from 'lucide-react'
import { useRef, useState } from 'react'

export default function Header({user, profile, onSignOut}) {
 const [open,setOpen]=useState(false)
 const [menuAtBottom,setMenuAtBottom]=useState(false)
 const navRef=useRef(null)
 const closeMenu=()=>{setOpen(false);setMenuAtBottom(false)}
 const handleMenuScroll=()=>{const el=navRef.current;if(el)setMenuAtBottom(el.scrollTop+el.clientHeight>=el.scrollHeight-24)}
 const toggleMenuScroll=()=>{const el=navRef.current;if(!el)return;const atBottom=el.scrollTop+el.clientHeight>=el.scrollHeight-24;el.scrollTop=atBottom?0:el.scrollHeight;setMenuAtBottom(!atBottom)}
 const isAdmin=profile?.role==='admin'
 const isAgent=['admin','agent'].includes(profile?.role)
 const isPartner=['admin','partner'].includes(profile?.role)
 return <header className="topbar">
  <Link className="brand" to="/" onClick={closeMenu}>
   <img className="brand-logo" src="/mrsa-logo.png" alt="MrSa Properties" />
   <span className="brand-copy"><b>MrSa Properties</b><small>Your local property guide</small></span>
  </Link>
  <button className="mobile-float-toggle" type="button" aria-label="Toggle navigation" aria-expanded={open} aria-controls="site-navigation" onClick={()=>setOpen(!open)}>
   {open ? <X size={21}/> : <Menu size={21}/>}
  </button>
  <nav ref={navRef} onScroll={handleMenuScroll} id="site-navigation" className={open?'nav-open':''}>
   <NavLink to="/properties" onClick={closeMenu}><House size={16}/> Properties</NavLink>
   <NavLink to="/saved" onClick={closeMenu}><Heart size={16}/> Saved</NavLink>
   <NavLink to="/videos" onClick={closeMenu}><Youtube size={16}/> Videos</NavLink>
   <NavLink to="/loan-assistance" onClick={closeMenu}><Banknote size={16}/> Loan Assistance</NavLink>
   <NavLink to="/blog" onClick={closeMenu}><BookOpen size={16}/> Property Guides</NavLink>
   <NavLink to="/careers" onClick={closeMenu}><Briefcase size={16}/> Careers</NavLink>
   <NavLink to="/channel-partners" onClick={closeMenu}><Handshake size={16}/> Channel Partners</NavLink>
   <NavLink to="/agent-network" onClick={closeMenu}><Users size={16}/> Property Advisor</NavLink>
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
  {open&&<button type="button" className="mobile-menu-scroll-control" onClick={toggleMenuScroll} aria-label={menuAtBottom?'Back to top of navigation':'Scroll down navigation'}>{menuAtBottom?<><ChevronUp size={17}/> Back to top</>:<>More menu items <ChevronDown size={17}/></>}</button>}
  <div className="nav-actions">
   {user?<><span className="userlabel">{user.email}</span><button className="btn btn-ghost" onClick={onSignOut}><LogOut size={16}/> Logout</button></>:<Link className="btn btn-primary" to="/login"><LogIn size={16}/> Login / Register</Link>}
  </div>
 </header>
}
