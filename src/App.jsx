import { lazy, Suspense, useEffect, useState } from 'react'
import { Routes, Route, Link, Navigate, useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom'
import { BookOpen, Search, MapPin, ShieldCheck, MessageCircle, Plus, ArrowUpRight, CheckCircle, XCircle, Trash2, Upload, Filter, Heart, Share2, RotateCcw, Building2, Activity, ChevronLeft, ChevronRight, Info, FileText, Scale, IndianRupee, ReceiptText, Headset, UserCheck, Eye, Star, Facebook, Instagram, Youtube, Phone, Map, List, SlidersHorizontal } from 'lucide-react'
import { supabase, configured } from './lib/supabase'
import { cityTowns, money, waLink, placeholder } from './lib/helpers'
import Header from './components/Header'
import PropertyCard from './components/PropertyCard'
import Protected from './components/Protected'
import VideosPage, { LatestVideosPreview } from './pages/VideosPage'
import PropertyAssistant from './components/PropertyAssistant'
import { CustomerReviewsSection } from './components/CustomerReviews'
const CRMPage = lazy(() => import('./pages/CRMPage'))
const PropertyEnquiryPage = lazy(() => import('./pages/PropertyEnquiryPage'))
const ActivityLogPage = lazy(() => import('./pages/ActivityLogPage'))
const AdminAnalyticsPage = lazy(() => import('./pages/AdminAnalyticsPage'))
const DatabaseHealthPage = lazy(() => import('./pages/DatabaseHealthPage'))
const WebsiteVisitorsPage = lazy(() => import('./pages/WebsiteVisitorsPage'))
const MarketingPage = lazy(() => import('./pages/MarketingPage'))
const InstagramPublishingPage = lazy(() => import('./pages/InstagramPublishingPage'))
const FacebookPublishingPage = lazy(() => import('./pages/FacebookPublishingPage'))
const SocialMediaMarketingPage = lazy(() => import('./pages/SocialMediaMarketingPage'))
const BlogSocialDashboardPage = lazy(() => import('./pages/BlogSocialDashboardPage'))
const YouTubeManagerPage = lazy(() => import('./pages/YouTubeManagerPage'))
const YouTubeCommentLeadsPage = lazy(() => import('./pages/YouTubeCommentLeadsPage'))
const FacebookCommentLeadsPage = lazy(() => import('./pages/FacebookCommentLeadsPage'))
const InstagramCommentLeadsPage = lazy(() => import('./pages/InstagramCommentLeadsPage'))
const DailyContentPage = lazy(() => import('./pages/DailyContentPage'))
const PartnersPage = lazy(() => import('./pages/PartnersPage'))
const AgentNetworkPage = lazy(() => import('./pages/AgentNetworkPage'))
const AdminCustomerReviewsPage = lazy(() => import('./components/CustomerReviews'))
const LoanAssistancePage = lazy(() => import('./pages/LoanAssistancePage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const BlogPage = lazy(() => import('./pages/BlogPage'))
const AdminBlogPage = lazy(() => import('./pages/AdminBlogPage'))
const AdminLoanEnquiriesPage = lazy(() => import('./pages/AdminLoanEnquiriesPage'))
const PlotInventoryPage = lazy(() => import('./pages/PlotInventoryPage'))
import PublicPlotInventory from './components/PublicPlotInventory'
import BuyerTrustPanel from './components/BuyerTrustPanel'
const ListingTrustPage = lazy(() => import('./pages/ListingTrustPage'))
const LegalPages = lazy(() => import('./pages/LegalPages'))
const LocalityLandingPage = lazy(() => import('./pages/LocalityLandingPage'))
import { LocalityLinks } from './pages/LocalityLandingPage'
import LocalityPriceDirectory from './components/RoadDiscoverySection'
import { getFavorites, toggleFavorite } from './lib/favorites'
import { getMarketingAttribution } from './lib/marketing'
import { fetchPlotAvailability, isListingAvailable } from './lib/plotAvailability'

function SetupNotice(){return <div className="setup"><h2>Connect your MrSa Properties website</h2><p>Copy <code>.env.example</code> to <code>.env</code>, add your Supabase URL and anon key, then run the SQL setup in <code>supabase/schema.sql</code>.</p></div>}
function usePublishedCityTowns(){
 const [towns,setTowns]=useState([])
 useEffect(()=>{
  let active=true
  if(!supabase)return()=>{active=false}
  supabase.from('listings').select('city,locality').eq('status','approved').limit(2000).then(({data,error})=>{
   if(!active||error)return
   const rows=data||[]
   setTowns(cityTowns.filter(name=>rows.some(row=>
    String(row.city||'').trim().toLowerCase()===name.toLowerCase()||
    String(row.locality||'').toLowerCase().includes(name.toLowerCase())
   )))
  })
  return()=>{active=false}
 },[])
 return towns
}
function ContactUsPage(){
 return <section className="section page-section contact-us-page">
  <div className="legal-page-heading"><span className="eyebrow">MRSA PROPERTIES · WE’RE HERE TO HELP</span><h1>Contact Us</h1><p className="muted">Looking to buy or sell a property, list your property, or need local property guidance? Get in touch with our team.</p></div>
  <div className="contact-lines"><a href="tel:+918838037689">📞 Call: 88380 37689</a><a href="mailto:mrsasolutions2@gmail.com">✉ Email: mrsasolutions2@gmail.com</a><a href="https://wa.me/918838037689?text=Hello%20MrSa%20Properties%2C%20I%20need%20property%20assistance." target="_blank" rel="noopener noreferrer">💬 WhatsApp: Chat with our team</a></div>
  <div className="legal-content"><section className="legal-section"><h2>How can we help?</h2><p><b>Property buyers:</b> Tell us your preferred location, property type and budget. We can help you explore available listings.</p><p><b>Property owners and sellers:</b> Contact us to learn how to submit your property for review and publication.</p><p><b>Channel partners and property advisors:</b> Reach out for information about working with the MrSa network.</p></section><section className="legal-section"><h2>Our service areas</h2><p>We share property opportunities across Vellore and nearby towns, including Katpadi, Gudiyatham, Ranipet, Arcot, Anaicut, Walajah, Sholinghur, Ambur, Arni and surrounding areas.</p></section><section className="legal-section"><h2>Send an enquiry</h2><p>Use our enquiry form to share your requirement. Your enquiry is saved in MrSa Properties before WhatsApp opens.</p><p><Link className="btn btn-primary" to="/#enquiry">Go to enquiry form →</Link></p></section><section className="legal-section"><h2>Website support and complaints</h2><p>For inaccurate listings, suspected fraud, privacy requests or website-related complaints, visit our <Link to="/contact">Contact &amp; Grievance Redressal</Link> page or email us with the relevant listing URL and details.</p></section></div>
 </section>
}
function HomePage(){
 const [featuredItems,setFeaturedItems]=useState([]); const [recentItems,setRecentItems]=useState([]); const [liveStats,setLiveStats]=useState(null); const [filters,setFilters]=useState({city:'',locality:'',type:''}); const [enquiryBusy,setEnquiryBusy]=useState(false); const [enquiryNotice,setEnquiryNotice]=useState(''); const nav=useNavigate(); const publishedCityTowns=usePublishedCityTowns();
 useEffect(()=>{if(!supabase)return;let active=true;const loadLiveStats=async()=>{const [{data:summary,error:summaryError},{data:plotListings,error:plotListingsError}]=await Promise.all([supabase.rpc('get_public_homepage_stats'),supabase.from('listings').select('id').eq('status','approved').eq('property_type','Plot')]);if(!active)return;if(summaryError)console.warn('Homepage property statistics unavailable:',summaryError.message);if(plotListingsError)console.warn('Homepage plot listing count unavailable:',plotListingsError.message);let plotStats={plot_listings:plotListings?.length??null,total_plot_units:null,available_plots:null,reserved_plots:null,sold_plots:null};if(!plotListingsError&&plotListings?.length){const ids=plotListings.map(item=>item.id);const {data:inventory,error:inventoryError}=await supabase.from('plot_availability').select('available_count,reserved_count,sold_count').in('listing_id',ids);if(!active)return;if(inventoryError){console.warn('Homepage plot inventory unavailable:',inventoryError.message)}else{const totals=(inventory||[]).reduce((sum,row)=>({available_plots:sum.available_plots+Number(row.available_count||0),reserved_plots:sum.reserved_plots+Number(row.reserved_count||0),sold_plots:sum.sold_plots+Number(row.sold_count||0)}),{available_plots:0,reserved_plots:0,sold_plots:0});plotStats={...plotStats,...totals,total_plot_units:totals.available_plots+totals.reserved_plots+totals.sold_plots}}}else if(!plotListingsError&&!plotListings?.length){plotStats={plot_listings:0,total_plot_units:0,available_plots:0,reserved_plots:0,sold_plots:0}}setLiveStats({...summary,...plotStats})};loadLiveStats();const timer=setInterval(loadLiveStats,60000);return()=>{active=false;clearInterval(timer)}},[]);
 useEffect(()=>{if(!supabase)return;let active=true;const loadHomeProperties=async()=>{const [featuredResult,recentResult]=await Promise.all([supabase.from('listings').select('*, images:listing_images(url)').eq('status','approved').eq('is_featured',true).order('created_at',{ascending:false}).limit(60),supabase.from('listings').select('*, images:listing_images(url)').eq('status','approved').order('created_at',{ascending:false}).limit(60)]);if(!active)return;const featured=featuredResult.data||[];const recent=recentResult.data||[];const inventory=await fetchPlotAvailability([...featured,...recent]);if(!active)return;const prepare=rows=>rows.map(p=>({...p,images:p.images?.map(i=>i.url)||[],plotAvailability:inventory[p.id]||null})).filter(p=>isListingAvailable(p,inventory));const recentPrepared=prepare(recent).slice(0,4);const recentIds=new Set(recentPrepared.map(p=>p.id));setRecentItems(recentPrepared);setFeaturedItems(prepare(featured).filter(p=>!recentIds.has(p.id)).slice(0,4));};loadHomeProperties();return()=>{active=false}},[]);
 const search=()=>nav(`/properties?city=${encodeURIComponent(filters.city)}&locality=${encodeURIComponent(filters.locality.trim())}&type=${encodeURIComponent(filters.type)}`);
 const categories=[['New Launch','New Launch','✨'],['Commercial','Commercial','🏢'],['Plots','Plot','📐'],['Land','Land','🌿'],['Villa / Apartment / House','Residential','🏡']];
 const faqs=[['Is MrSa Properties only for buying and selling?','Yes. MrSa Properties focuses on properties available for purchase. We do not list rental properties.'],['Can I post my property?','Yes. Create an account, submit your property details and photos, and our admin team will review it before publishing.'],['Are all listings verified?','Listings are reviewed before publication, but buyers should independently verify ownership, approvals, title documents and other legal records.'],['How do I enquire about a property?','Open a property listing and use the WhatsApp enquiry option, or send us a message through the enquiry section.'],['Is it free to browse properties?','Yes. You can browse available property listings without creating an account.'],['What is DTCP approval?','DTCP approval indicates that a layout or development has received planning approval from the Directorate of Town and Country Planning, where applicable. Ask for the approval copy and verify it with the relevant authority.'],['Which property documents should I check?','Ask a qualified property lawyer to review the parent deeds, current title, Patta, Encumbrance Certificate, survey and FMB records, approved layout plan, tax receipts and road access before paying an advance.'],['Who pays brokerage?','Brokerage, if any, depends on the written agreement between the parties and the service provider. Confirm the amount and who is responsible before proceeding.']];
 const submitEnquiry=async e=>{e.preventDefault();if(enquiryBusy)return;const form=e.currentTarget;const d=new FormData(form);const name=String(d.get('name')||'').trim();const phone=String(d.get('phone')||'').trim();const city=String(d.get('city_town')||'').trim();const budget=String(d.get('budget')||'').trim();const interest=String(d.get('interest')||'').trim();if(!interest){setEnquiryNotice('Please select your requirement.');return}const heardAbout=String(d.get('heard_about')||'Not specified').trim();const message=String(d.get('message')||'').trim();const digits=phone.replace(/\D/g,'');if(digits.length<7||digits.length>15){setEnquiryNotice('Please enter a valid mobile number (7–15 digits).');return}const enquiryMessage=`City / Town: ${city}\nInterested in: ${interest}\nBudget range: ${budget}\nHeard about MrSa Properties: ${heardAbout}\nMessage: ${message||'Not provided'}`;const whatsappMessage=`Hello MrSa Properties,\nName: ${name}\nMobile: ${phone}\n${enquiryMessage}`;const whatsappWindow=window.open('about:blank','_blank');setEnquiryBusy(true);setEnquiryNotice('');try{const {data:{user}}=await supabase.auth.getUser();const {error}=await supabase.from('enquiries').insert({listing_id:null,buyer_user_id:user?.id||null,buyer_name:name,buyer_phone:phone,buyer_email:null,city_town:city,budget_range:budget,interest,heard_about:heardAbout==='Not specified'?null:heardAbout,message:message||null,source:'website',...getMarketingAttribution()});if(error)throw error;setEnquiryNotice('Your enquiry has been saved. WhatsApp is opening…');form.reset();if(whatsappWindow){whatsappWindow.location.href=waLink('918838037689',whatsappMessage);whatsappWindow.opener=null;await window.mrsaTrackWhatsAppClick?.('home_enquiry_form')}else{setEnquiryNotice('Your enquiry has been saved. Please allow pop-ups or use the WhatsApp contact link to continue.');}}catch(error){if(whatsappWindow)whatsappWindow.close();setEnquiryNotice('Could not save your enquiry: '+(error.message||'Please try again.'))}finally{setEnquiryBusy(false)}};
 return <><section className="hero hero-light"><div className="hero-copy"><span className="eyebrow">Your Local Property Guide</span><h1>Find plots, land &amp; homes.<br/><em>Across Vellore.</em></h1><p>Explore available plots, land, homes and commercial properties across Vellore and nearby towns. Compare prices and arrange a site visit.</p>
 <div className="hero-quick-points" aria-label="What you can find"><span>📐 Plots &amp; land</span><span>🏡 Homes</span><span>🏢 Commercial</span><span>📍 Vellore region</span></div>
 <div className="search-panel search-panel-simple"><label><span>City / Town</span><select value={filters.city} onChange={e=>setFilters({...filters,city:e.target.value})}><option value="">All Cities / Towns</option>{publishedCityTowns.map(city=><option key={city}>{city}</option>)}</select></label><label><span>Locality / Area</span><input value={filters.locality} onChange={e=>setFilters({...filters,locality:e.target.value})} placeholder="e.g. Latheri, Katpadi" aria-label="Search locality or area"/></label><label><span>Property type</span><select value={filters.type} onChange={e=>setFilters({...filters,type:e.target.value})}><option value="">All property types</option><option value="Plot">Plots</option><option value="Land">Land</option><option value="Commercial">Commercial</option><option value="Villa">Villa</option><option value="Apartment">Apartment</option><option value="Independent House">Independent House</option></select></label><button className="btn btn-primary" onClick={search}>Search properties <Search size={16}/></button></div>
 <div className="hero-actions"><Link to="/properties" className="btn btn-primary hero-primary-action">Explore Properties <ArrowUpRight size={16}/></Link><Link to="/register" className="hero-seller-link">Are you a property owner? <span>List Your Property →</span></Link></div><div className="hero-trust"><span><ShieldCheck size={17}/> MrSa-reviewed listings</span><span><MapPin size={17}/> Local opportunities across Vellore region</span><span><CheckCircle size={17}/> Verify documents independently</span></div></div><div className="hero-art"><img src="/images/entrance.png" alt="MrSa Properties residential entrance" fetchPriority="high" decoding="async" onError={e=>{e.currentTarget.onerror=null;e.currentTarget.src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200"}}/></div></section>

  <section className="section latest-properties-section"><div className="section-heading"><div><span className="eyebrow">Latest opportunities</span><h2>Recently added properties</h2><p className="muted">Explore the latest approved property opportunities.</p></div><Link className="text-link" to="/properties">View all properties →</Link></div>{recentItems.length?<div className="property-grid">{recentItems.map(p=><PropertyCard key={p.id} p={p}/>)}</div>:<div className="empty"><HomeIcon/><h3>Your next opportunity starts here</h3><p>New property listings will appear here. You can also submit a property for review.</p><Link className="btn btn-primary" to="/post">List your property</Link></div>}</section>
 {featuredItems.length>0&&<section className="section featured-properties-section"><div className="section-heading"><div><span className="eyebrow">Handpicked for you</span><h2>Featured Properties</h2><p className="muted">Handpicked property opportunities selected by the MrSa team.</p></div><Link className="text-link" to="/properties">Explore all properties →</Link></div><div className="property-grid">{featuredItems.map(p=><PropertyCard key={p.id} p={p}/>)}</div></section>}

 <section className="live-property-stats-section" aria-label="Live property statistics">
  <div className="live-property-stats-inner">
   <div className="live-property-stats-heading"><span className="eyebrow">MrSa Properties at a glance</span><h2>Live property statistics</h2><p>Explore approved property opportunities and the latest plot availability across our network.</p></div>
   <div className="live-property-stats-content">
    <div className="live-property-stats-group">
     <h3>Property availability</h3>
     <div className="live-property-stats-grid live-property-stats-property-grid">
      <article className="live-property-stat"><span className="live-property-stat-icon">✓</span><div className="live-property-stat-copy"><small>Available properties</small><em>Available listings reviewed by MrSa</em></div><strong>{liveStats?.available_properties != null ? Number(liveStats.available_properties).toLocaleString('en-IN') : '—'}</strong></article>
      <article className="live-property-stat"><span className="live-property-stat-icon">✓</span><div className="live-property-stat-copy"><small>Total sold-out properties</small><em>Listings with no availability remaining</em></div><strong>{liveStats?.sold_out_properties != null ? Number(liveStats.sold_out_properties).toLocaleString('en-IN') : '—'}</strong></article>
      <article className="live-property-stat"><span className="live-property-stat-icon">⌖</span><div className="live-property-stat-copy"><small>Plot listings</small><em>Plot project listings</em></div><strong>{liveStats?.plot_listings != null ? Number(liveStats.plot_listings).toLocaleString('en-IN') : '—'}</strong></article>
     </div>
    </div>
    <div className="live-property-stats-group">
     <h3>Plot availability</h3>
     <div className="live-property-stats-grid live-property-stats-plot-grid">
      <article className="live-property-stat"><span className="live-property-stat-icon">▦</span><div className="live-property-stat-copy"><small>Total units</small><em>Available + reserved + sold units</em></div><strong>{liveStats?.total_plot_units != null ? Number(liveStats.total_plot_units).toLocaleString('en-IN') : '—'}</strong></article>
      <article className="live-property-stat"><span className="live-property-stat-icon">✓</span><div className="live-property-stat-copy"><small>Available plots</small><em>Available plot units</em></div><strong>{liveStats?.available_plots != null ? Number(liveStats.available_plots).toLocaleString('en-IN') : '—'}</strong></article>
      <article className="live-property-stat"><span className="live-property-stat-icon">◷</span><div className="live-property-stat-copy"><small>Reserved plots</small><em>Reservation in progress</em></div><strong>{liveStats?.reserved_plots != null ? Number(liveStats.reserved_plots).toLocaleString('en-IN') : '—'}</strong></article>
      <article className="live-property-stat"><span className="live-property-stat-icon">✓</span><div className="live-property-stat-copy"><small>Sold plots</small><em>Sold plot units</em></div><strong>{liveStats?.sold_plots != null ? Number(liveStats.sold_plots).toLocaleString('en-IN') : '—'}</strong></article>
     </div>
    </div>
   </div>
    <p className="live-property-stats-note">Property listings count projects. Plot availability counts individual units within those projects.</p>
  </div>
 </section>
 <section className="section category-section"><div className="section-heading"><div><span className="eyebrow">Explore property</span><h2>Find what you’re looking for</h2><p className="muted">Browse by property type and discover your next opportunity.</p></div></div><div className="category-grid">{categories.map(([label,type,emoji])=><Link className="category-tile" key={label} to={type==='Residential'?'/properties':type==='New Launch'?'/properties?tag=New%20Launch':`/properties?type=${encodeURIComponent(type)}`}><span>{emoji}</span><b>{label}</b><small>Explore listings <span>↗</span></small></Link>)}</div></section>
 <LocalityLinks/>

 <section className="homepage-quick-enquiry" aria-label="Quick property enquiry"><div><span className="eyebrow">Need help choosing?</span><h2>Tell us what you need.</h2><p>Share your requirement and we’ll help you find relevant listings and arrange a site visit.</p></div><Link className="btn btn-primary" to="/#enquiry">Send a quick enquiry <ArrowUpRight size={16}/></Link></section>

 <section className="section why-mrsa-section" aria-labelledby="why-mrsa-title">
  <div className="section-heading"><div><span className="eyebrow">The MrSa difference</span><h2 id="why-mrsa-title">Why MrSa Properties?</h2><p className="muted">A clearer way to discover property opportunities and take informed next steps.</p></div></div>
  <div className="why-mrsa-grid">
   <article className="why-mrsa-card"><span className="why-mrsa-icon"><ShieldCheck size={22}/></span><div><h3>Admin-Reviewed Listings</h3><p>We review submitted listing details before they appear on the website.</p></div></article>
   <article className="why-mrsa-card"><span className="why-mrsa-icon"><IndianRupee size={22}/></span><div><h3>Free Property Browsing and Enquiries</h3><p>Browse and enquire without a MrSa platform fee. Confirm any separate seller or third-party charges before proceeding.</p></div></article>
   <article className="why-mrsa-card"><span className="why-mrsa-icon"><MapPin size={22}/></span><div><h3>Local Property Opportunities</h3><p>Explore property listings across Vellore and nearby towns.</p></div></article>
   <article className="why-mrsa-card"><span className="why-mrsa-icon"><MessageCircle size={22}/></span><div><h3>Direct Enquiries</h3><p>Contact the property owner or listed representative to discuss details and arrange a visit.</p></div></article>
   <article className="why-mrsa-card"><span className="why-mrsa-icon"><FileText size={22}/></span><div><h3>10-Point Property Document Checklist</h3><p>Review title, Patta, EC, survey, FMB, approvals and access before making a decision.</p><Link className="why-mrsa-link" to="/buyer-safety">View the buyer checklist →</Link></div></article>
  </div>
  <p className="why-mrsa-note"><ShieldCheck size={15}/> A listing review is not a legal verification or guarantee. Ask a qualified property lawyer to check ownership, title, approvals and records before paying.</p>
  <Link className="about-home-link" to="/about">Learn more about MrSa Properties <ArrowUpRight size={16}/></Link>
 </section>
 <LatestVideosPreview/>
 <section className="section homepage-faq-section" aria-labelledby="homepage-faq-title">
  <div className="section-heading"><div><span className="eyebrow">Helpful answers</span><h2 id="homepage-faq-title">Buying or selling property? Start here.</h2><p className="muted">A few useful answers before you take your next step with MrSa Properties.</p></div><Link className="text-link" to="/buyer-safety">Buyer safety guide →</Link></div>
  <div className="homepage-faq-list">{faqs.map(([question,answer])=><details className="homepage-faq-item" key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
 </section>






 <section className="seller-conversion-section" aria-labelledby="seller-conversion-title"><div className="seller-conversion-copy"><span className="eyebrow">For property owners</span><h2 id="seller-conversion-title">Have a property to sell?</h2><p>Present your property to people exploring opportunities across Vellore and nearby towns. Submit your details and our team will review the listing before publication.</p><Link to="/register" className="btn btn-primary">List your property <Plus size={17}/></Link></div><div className="seller-conversion-steps"><article><span>01</span><div><b>Submit your details</b><p>Share the property location, price, details and photos.</p></div></article><article><span>02</span><div><b>Our team reviews it</b><p>We review the submitted information before publication.</p></div></article><article><span>03</span><div><b>Connect with interested buyers</b><p>Buyers can enquire with the owner or listed representative.</p></div></article></div></section>
 <CustomerReviewsSection/>
 <section className="enquiry-section" id="enquiry"><div className="enquiry-copy"><span className="eyebrow">Let’s talk property</span><h2>Tell us what you’re looking for.</h2><p>Buying, selling or need property guidance? Share your requirement and our team will connect with you on WhatsApp.</p><p className="muted">Share your requirement to buy, sell or get property guidance.</p><div className="contact-lines"><a href="tel:8838037689">📞 88380 37689</a><a href="mailto:mrsasolutions2@gmail.com">✉ mrsasolutions2@gmail.com</a></div></div><form className="enquiry-form" onSubmit={submitEnquiry}><h3>Send an enquiry</h3><div className="enquiry-fields-grid"><label>Name<input name="name" required autoComplete="name" placeholder="Enter your name"/></label><label>Mobile number<input name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="Enter your mobile number"/></label><label>Your requirement<select name="interest" required defaultValue=""><option value="" disabled>Select your requirement</option><option value="Buying a property">Buying a property</option><option value="Selling my property">Selling my property</option><option value="Plots / Land">Plots / Land</option><option value="Villa / Apartment / House">Villa / Apartment / House</option><option value="Commercial property">Commercial property</option><option value="Home loan assistance">Home loan assistance</option><option value="Site visit">Site visit</option><option value="General enquiry">General enquiry</option></select></label><label>City / Town (optional)<select name="city_town" defaultValue=""><option value="">Select city / town</option>{publishedCityTowns.map(city=><option key={city} value={city}>{city}</option>)}</select></label><label>Budget range (optional)<select name="budget" defaultValue=""><option value="">Select budget range</option><option>₹5 Lakhs &amp; below</option><option>₹6–10 Lakhs</option><option>₹10–15 Lakhs</option><option>₹15–20 Lakhs</option><option>₹20–30 Lakhs</option><option>Above ₹30 Lakhs</option><option>Not decided yet</option></select></label><label>How did you hear about us? (optional)<select name="heard_about" defaultValue=""><option value="">Select an option</option><option>Google</option><option>Facebook</option><option>Instagram</option><option>YouTube</option><option>WhatsApp</option><option>Friends / Relatives</option><option>Other</option></select></label><label className="enquiry-field-full">Message (optional)<textarea name="message" rows="2" placeholder="Tell us how we can help"/></label></div><button className="btn btn-primary full" disabled={enquiryBusy}>{enquiryBusy?'Saving enquiry…':'Submit Enquiry'} <MessageCircle size={17}/></button>{enquiryNotice&&<p className="notice" role="status">{enquiryNotice}</p>}<small>Your enquiry is saved securely in MrSa Properties before WhatsApp opens. By submitting, you agree to our <Link to="/privacy-policy">Privacy Policy</Link>.</small></form></section>
</>
}
function CareersPage(){
 const applyFor=(role)=>waLink('918838037689',`Hello MrSa Properties, I am interested in applying for the ${role} position. Please share the application details.`);
 const vacancies=[
  {title:'Digital Marketing',count:5,description:'Manage social media, create engaging content and promote property listings online.',tasks:['Social media management','Content creation and promotion','Online property marketing']},
  {title:'Sales & Property Consulting',count:10,description:'Help buyers discover suitable properties and support owners through the sales process.',tasks:['Handle buyer enquiries','Assist customers in finding properties','Coordinate with property owners and clients']},
  {title:'Operations & Customer Support',count:2,description:'Keep property enquiries, listings and customer communication organised.',tasks:['Manage customer enquiries','Coordinate property listings','Customer communication and follow-up']}
 ];
 return <section className="section page-section careers-page">
  <div className="careers-hero">
   <span className="eyebrow">Careers at MrSa</span>
   <h1>We’re hiring! Build your career with MrSa Properties.</h1>
   <p className="muted">Join our growing real estate team and help buyers and property owners across Vellore and surrounding areas.</p>
   <div className="careers-total"><strong>17</strong><span>current openings across 3 roles</span></div>
   <a className="btn btn-primary" href={applyFor('a job')} target="_blank" rel="noreferrer"><MessageCircle size={17}/> Apply on WhatsApp</a>
  </div>
  <div className="careers-content">
   <div><span className="eyebrow">Current job openings</span><h2>Find your opportunity</h2><p className="muted">Choose a role below and contact our team to apply.</p></div>
   <div className="careers-role-grid careers-vacancy-grid">
    {vacancies.map(role=><article key={role.title} className="careers-vacancy"><div className="careers-vacancy-heading"><b>{role.title}</b><span className="careers-count">{role.count} {role.count===1?'vacancy':'vacancies'}</span></div><p>{role.description}</p><ul>{role.tasks.map(task=><li key={task}>{task}</li>)}</ul><a className="btn btn-primary" href={applyFor(role.title)} target="_blank" rel="noreferrer">Apply for this role <MessageCircle size={15}/></a></article>)}
   </div>
  </div>

 </section>
}
function ChannelPartnersPage(){
 return <section className="section page-section careers-page">
  <section className="careers-partner-section">
   <div className="careers-partner-copy">
    <span className="eyebrow">Channel partner network</span>
    <h2>Build Your Network. Grow With MrSa.</h2>
    <p className="muted">Join our local property network, share genuine property sale opportunities and help buyers connect with property owners across Vellore and surrounding areas.</p>
    <div className="careers-partner-free"><b>Free to Join</b><span>No registration fee</span></div>
    <a className="btn btn-primary" href={waLink('918838037689','Hello MrSa Properties, I am interested in joining the MrSa Channel Partner Network. My name is: ____. My phone number: ____. My location: ____. My real estate experience: ____. Please contact me with the joining process.')} target="_blank" rel="noreferrer"><MessageCircle size={17}/> Join as Channel Partner</a>
    <p className="careers-partner-note">Property submissions are subject to verification and admin approval before they are published.</p>
   </div>
   <div className="careers-partner-details">
    <div>
     <b>Who can join?</b>
     <ul><li>Real estate agents and brokers</li><li>Property owners and local representatives</li><li>Independent property consultants</li><li>People with local property market knowledge</li></ul>
    </div>
    <div>
     <b>How you can contribute</b>
     <ul><li>Share genuine property sale opportunities</li><li>Connect property buyers and sellers</li><li>Refer available plots, land and properties</li><li>Build your local property network</li></ul>
    </div>
    <div className="careers-partner-process">
     <b>How to join</b>
     <ol><li>Send your name, phone number and location.</li><li>Our team will contact you and explain the process.</li><li>Complete onboarding and follow the property submission guidelines.</li><li>Start sharing genuine properties for review.</li></ol>
    </div>
   </div>
  </section>
 </section>
}
function HomeIcon(){return <MapPin size={30}/>}
function PropertiesPage(){
 const [params]=useSearchParams();
 const publishedCityTowns=usePublishedCityTowns();
 const [items,setItems]=useState([]);
 const [busy,setBusy]=useState(true);
 const [sort,setSort]=useState('price_low');
 const [f,setF]=useState({city:params.get('city')||'',locality:params.get('locality')||'',type:params.get('type')||'',availability:params.get('availability')||'',tag:params.get('tag')||'',keyword:params.get('q')||''});
 const [loadError,setLoadError]=useState('');
 const [viewMode,setViewMode]=useState('list');
 const load=async(filters=f)=>{
  setBusy(true);setLoadError('');
  const sortConfig={date_newest:{column:'created_at',ascending:false},date_oldest:{column:'created_at',ascending:true},price_low:{column:'price_per_sqft',ascending:true},price_high:{column:'price_per_sqft',ascending:false},area_low:{column:'area_sqft',ascending:true},area_high:{column:'area_sqft',ascending:false}}[sort]||{column:'created_at',ascending:false};
  let q=supabase.from('listings').select('*, listing_images(url)').eq('status','approved').order(sortConfig.column,{ascending:sortConfig.ascending,nullsFirst:false});
  if(filters.city)q=q.ilike('city',`%${filters.city.trim()}%`);
  if(filters.locality?.trim())q=q.ilike('locality',`%${filters.locality.trim()}%`);
  if(filters.type==='Plot')q=q.ilike('property_type','plot%');
  else if(filters.type)q=q.ilike('property_type',filters.type.trim());
  if(filters.tag==='New Launch')q=q.or('listing_tag.eq."New Launch",property_type.eq."New Launch"');
  const keyword=String(filters.keyword||'').trim().replace(/[,%()'"\\]/g,' ').replace(/\\s+/g,' ').trim();
  if(keyword){const term=`%${keyword}%`;q=q.or(`title.ilike.${term},locality.ilike.${term},city.ilike.${term},property_type.ilike.${term}`)}
  const {data,error}=await q;
  if(error){console.error('Unable to load properties:',error.message);setLoadError('Unable to apply filters. Please refresh and try again.')}
  else{
   const rows=data||[];
   const inventory=await fetchPlotAvailability(rows);
   const matchesAvailability=p=>{
    if(!filters.availability)return true;
    if(p.property_type==='Plot'){
     const a=inventory[p.id],total=Number(a?.total_count||0),available=Number(a?.available_count||0),reserved=Number(a?.reserved_count||0);
     if(filters.availability==='available')return available>0;
     if(filters.availability==='sold')return total>0&&available===0&&reserved===0;
     if(filters.availability==='reserved')return available===0&&reserved>0;
     return !a||total===0;
    }
    const status=String(p.availability_status||'').toLowerCase();
    if(filters.availability==='available')return !['sold','sold_out','reserved','reservation_in_progress'].includes(status);
    if(filters.availability==='sold')return ['sold','sold_out'].includes(status);
    if(filters.availability==='reserved')return ['reserved','reservation_in_progress'].includes(status);
    return !status||status==='unknown'||status==='not_updated';
   };
   const prepared=rows.filter(p=>matchesAvailability(p)).map(p=>({...p,images:p.listing_images?.map(i=>i.url)||[],plotAvailability:inventory[p.id]||null}));
   const availabilityRank=p=>{
    if(p.property_type==='Plot'){
     const a=p.plotAvailability;
     if(!a||Number(a.total_count||0)===0)return 2;
     if(Number(a.available_count||0)>0)return 0;
     if(Number(a.reserved_count||0)>0)return 1;
     return 3;
    }
    const status=String(p.availability_status||'available').toLowerCase();
    if(status==='available')return 0;
    if(status==='reserved'||status==='reservation_in_progress')return 1;
    if(status==='sold'||status==='sold_out')return 3;
    return 2;
   };
   const numeric=(value)=>value===null||value===undefined||value===''||!Number.isFinite(Number(value))?null:Number(value);
   prepared.sort((a,b)=>{
    if(sort==='date_newest'||sort==='date_oldest'){
     const diff=new Date(a.created_at||0).getTime()-new Date(b.created_at||0).getTime();
     return sort==='date_newest'?-diff:diff;
    }
    if(sort==='area_low'||sort==='area_high'){
     const av=numeric(a.area_sqft),bv=numeric(b.area_sqft);
     if(av===null&&bv===null)return availabilityRank(a)-availabilityRank(b);
     if(av===null)return 1;
     if(bv===null)return -1;
     return sort==='area_high'?bv-av:av-bv;
    }
    const groupDiff=availabilityRank(a)-availabilityRank(b);
    if(groupDiff!==0)return groupDiff;
    const ap=numeric(a.price_per_sqft),bp=numeric(b.price_per_sqft);
    if(ap===null&&bp===null)return 0;
    if(ap===null)return 1;
    if(bp===null)return -1;
    return sort==='price_high'?bp-ap:ap-bp;
   });
   setItems(prepared);
  }
  setBusy(false);
 };
 useEffect(()=>{const timer=setTimeout(()=>load({city:f.city,locality:f.locality,type:f.type,availability:f.availability,tag:f.tag,keyword:f.keyword}),250);return()=>clearTimeout(timer)},[sort,f.city,f.locality,f.type,f.availability,f.tag,f.keyword]);
 const clearFilters=()=>setF({city:'',locality:'',type:'',availability:'',tag:'',keyword:''});
 const activeFilters=[['city','Town',f.city],['locality','Area',f.locality],['type','Type',f.type],['availability','Availability',({available:'Available',reserved:'Reservation in progress',sold:'Sold out',not_updated:'Availability not updated'})[f.availability]||''],['keyword','Search',f.keyword],['tag','Tag',f.tag]].filter(([, ,value])=>Boolean(value));
 const setQuickFilter=(key,value)=>setF(current=>({...current,[key]:value}));
 const mapQuery=[f.locality,f.city||items[0]?.city].filter(Boolean).join(', ')||'Vellore, Tamil Nadu';
 const mapEmbedUrl=`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`;
 return <section className="section page-section property-discovery-page">
  <div className="section-heading"><div><span className="eyebrow">Property discovery</span><h1>Properties for sale</h1><p className="muted">Search approved properties by keyword, town, local area, type and availability across Vellore and nearby towns.</p>{f.tag==='New Launch'&&<p className="active-filter">Showing <b>New Launch</b> listings <button type="button" onClick={()=>setQuickFilter('tag','')}>Clear tag ×</button></p>}</div></div>
  <div className="property-quick-search" aria-label="Popular property searches"><span>Popular searches</span>{publishedCityTowns.slice(0,5).map(city=><button type="button" key={city} className={f.city===city?'is-active':''} onClick={()=>setQuickFilter('city',f.city===city?'':city)}>{city}</button>)}<button type="button" className={f.type==='Plot'?'is-active':''} onClick={()=>setQuickFilter('type',f.type==='Plot'?'':'Plot')}>Plots</button></div>
  <div className="filter-layout filter-layout-simple"><details className="mobile-filter-details" open><summary><SlidersHorizontal size={17}/> Filters</summary><aside className="filters filters-simple"><h3><Filter size={17}/> Find your property</h3>
   <label className="property-keyword-field">Search by keyword<input type="search" value={f.keyword} onChange={e=>setF({...f,keyword:e.target.value})} onKeyDown={e=>{if(e.key==='Enter')load({...f,keyword:e.currentTarget.value})}} placeholder="Property name, town or property type" aria-label="Search by property name, town or type"/></label>
   <label className="city-field-desktop">City / Town<select value={f.city} onChange={e=>setF({...f,city:e.target.value})}><option value="">All Cities / Towns</option>{publishedCityTowns.map(city=><option key={city}>{city}</option>)}</select></label><label className="city-field-mobile">City / Town<input list="property-city-options" value={f.city} onChange={e=>setF({...f,city:e.target.value})} placeholder="Type or choose a town"/><datalist id="property-city-options">{publishedCityTowns.map(city=><option key={city} value={city}/>)}</datalist></label>
   <label>Locality / Area<input type="search" list="property-locality-options" value={f.locality} onChange={e=>setF({...f,locality:e.target.value})} placeholder="Type a locality or area"/><datalist id="property-locality-options">{[...new Set(items.map(p=>p.locality).filter(Boolean))].map(locality=><option key={locality} value={locality}/>)}</datalist></label>
   <label>Property type<select value={f.type} onChange={e=>setF({...f,type:e.target.value})}><option value="">All property types</option><option value="Plot">Plots</option><option value="Land">Land</option><option value="Commercial">Commercial</option><option value="Villa">Villa</option><option value="Apartment">Apartment</option><option value="Independent House">Independent House</option></select></label>
   <label>Availability<select value={f.availability} onChange={e=>setF({...f,availability:e.target.value})}><option value="">All availability</option><option value="available">Available</option><option value="reserved">Reservation in progress</option><option value="sold">Sold out</option><option value="not_updated">Availability not updated</option></select></label>
   <div className="filter-actions"><button className="btn btn-primary" onClick={()=>load(f)}>Apply filters</button><button className="btn btn-ghost" onClick={clearFilters}><RotateCcw size={15}/> Clear all</button></div>
  </aside></details><div className="results">
   {activeFilters.length>0&&<div className="active-property-filters" aria-label="Active filters"><span>Filters:</span>{activeFilters.map(([key,label,value])=><button type="button" key={key} onClick={()=>setQuickFilter(key,'')}>{label}: {value} <b aria-hidden="true">×</b></button>)}<button type="button" className="clear-active-filters" onClick={clearFilters}>Clear all</button></div>}
   <div className="results-toolbar results-toolbar-simple"><p className="muted" style={{margin:0}} aria-live="polite">{busy?'Loading properties…':`${items.length} ${items.length===1?'property':'properties'} found`}</p><label>Sort by<select value={sort} onChange={e=>setSort(e.target.value)} aria-label="Sort properties"><option value="date_newest">Newest first</option><option value="date_oldest">Oldest first</option><option value="price_low">Price per sq.ft.: Low to high</option><option value="price_high">Price per sq.ft.: High to low</option><option value="area_low">Plot area: Small to large</option><option value="area_high">Plot area: Large to small</option></select></label></div>
   <div className="property-view-toggle" role="group" aria-label="Property display mode"><button type="button" className={viewMode==='list'?'is-active':''} aria-pressed={viewMode==='list'} onClick={()=>setViewMode('list')}><List size={15}/> List</button><button type="button" className={viewMode==='map'?'is-active':''} aria-pressed={viewMode==='map'} onClick={()=>setViewMode('map')}><Map size={15}/> Map</button></div>
   {loadError?<p className="notice" role="alert">{loadError}</p>:busy?<p role="status">Loading property listings…</p>:items.length?(viewMode==='list'?<div className="property-grid">{items.map(p=><PropertyCard key={p.id} p={p}/>)}</div>:<div className="map-view-layout"><div className="map-preview-wrap"><iframe title={`Map showing ${mapQuery}`} src={mapEmbedUrl} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen/><p>Area preview: {mapQuery}. Exact property boundaries and access should be confirmed independently.</p></div><div className="map-results-list">{items.map(p=>{const address=[p.locality,p.city].filter(Boolean).join(', ');return <article key={p.id}><div><b>{p.title}</b><span>{address}</span></div><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address||p.city||'Vellore')}`} target="_blank" rel="noreferrer">Directions ↗</a><Link to={`/property/${p.id}`}>View property</Link></article>})}</div></div>):<div className="empty"><Search size={30}/><h3>No matching properties</h3><p>Try another town, keyword or property type, or clear your filters.</p><button type="button" className="btn btn-primary" onClick={clearFilters}>Clear filters and browse all</button></div>}
  </div></div>
 </section>
}
function PropertyPage(){
 const {id}=useParams();const [p,setP]=useState(null);const [imgs,setImgs]=useState([]);const [docs,setDocs]=useState([]);const [relatedItems,setRelatedItems]=useState([]);const [active,setActive]=useState(0);const [saved,setSaved]=useState(false);const [loading,setLoading]=useState(true)
 useEffect(()=>{let active=true;supabase.from('listings').select('*').eq('id',id).eq('status','approved').single().then(async({data})=>{if(!active)return;setP(data);setLoading(false);if(data){setSaved(getFavorites().includes(data.id));document.title=`${data.title} | MrSa Properties`;const description=`${data.title} for sale in ${data.locality?data.locality+', ':''}${data.city}. View property details and enquire with MrSa Properties.`;const desc=document.querySelector('meta[name="description"]');if(desc)desc.setAttribute('content',description);const canonical=document.querySelector('link[rel="canonical"]');if(canonical)canonical.setAttribute('href',`${window.location.origin}/property/${data.id}`);const ogTitle=document.querySelector('meta[property="og:title"]');if(ogTitle)ogTitle.setAttribute('content',`${data.title} | MrSa Properties`);const ogDesc=document.querySelector('meta[property="og:description"]');if(ogDesc)ogDesc.setAttribute('content',description);const viewKey=`mrsa-viewed-${data.id}`;try{if(!sessionStorage.getItem(viewKey)){sessionStorage.setItem(viewKey,'1');const {error:viewError}=await supabase.from('listing_views').insert({listing_id:data.id});if(viewError)console.warn('Property view could not be recorded:',viewError.message)}}catch(viewError){console.warn('Property view tracking unavailable:',viewError)}const {data:im}=await supabase.from('listing_images').select('url').eq('listing_id',id).order('position');if(active)setImgs(im||[]);const {data:documentRows}=await supabase.from('listing_documents').select('id,file_name,file_path,position').eq('listing_id',id).order('position');if(active&&documentRows?.length){const signed=await Promise.all(documentRows.map(async doc=>{const {data:signedData}=await supabase.storage.from('property-documents').createSignedUrl(doc.file_path,3600);return signedData?.signedUrl?{...doc,url:signedData.signedUrl}:null}));setDocs(signed.filter(Boolean))}const {data:related}=await supabase.from('listings').select('*, listing_images(url)').eq('status','approved').eq('city',data.city).neq('id',data.id).order('created_at',{ascending:false}).limit(4);if(active&&related?.length){const relatedRows=related;const relatedInventory=await fetchPlotAvailability(relatedRows);setRelatedItems(relatedRows.map(item=>({...item,images:item.listing_images?.map(image=>image.url)||[],plotAvailability:relatedInventory[item.id]||null})))}}}).catch(error=>{console.error('Unable to load property:',error);if(active){setP(null);setLoading(false)}});return()=>{active=false;document.title='Properties for Sale in Vellore | MrSa Properties';const description=document.querySelector('meta[name="description"]');if(description)description.setAttribute('content','Buy and sell plots, land, villas, apartments, houses and commercial properties in Vellore, Katpadi, Gudiyatham, Ranipet, Arcot, Anaicut and Walajah with MrSa Properties.');const canonical=document.querySelector('link[rel="canonical"]');if(canonical)canonical.setAttribute('href',`${window.location.origin}/`);const ogTitle=document.querySelector('meta[property="og:title"]');if(ogTitle)ogTitle.setAttribute('content','Properties for Sale in Vellore | MrSa Properties');const ogDescription=document.querySelector('meta[property="og:description"]');if(ogDescription)ogDescription.setAttribute('content','Buy and sell plots, land, villas, apartments, houses and commercial properties in Vellore, Katpadi, Gudiyatham, Ranipet, Arcot, Anaicut and Walajah.')}},[id])
 if(loading)return <div className="section loading" role="status">Loading property details…</div>
 if(!p)return <section className="section page-section"><div className="empty"><Building2 size={30}/><h2>Property not found</h2><p>This listing may have been removed or is not currently approved.</p><Link className="btn btn-primary" to="/properties">Browse properties</Link></div></section>
 const listedPrice=Number(p.price);
 const areaSqft=Number(p.area_sqft);
 const ratePerSqft=Number(p.price_per_sqft);
 const hasListedPrice=p.price!==null&&p.price!==undefined&&p.price!==''&&Number.isFinite(listedPrice)&&listedPrice>0;
 const hasEstimatedTotal=!hasListedPrice&&p.area_sqft!==null&&p.area_sqft!==undefined&&p.area_sqft!==''&&Number.isFinite(areaSqft)&&areaSqft>0&&p.price_per_sqft!==null&&p.price_per_sqft!==undefined&&p.price_per_sqft!==''&&Number.isFinite(ratePerSqft)&&ratePerSqft>0;
 const displayedTotal=hasListedPrice?money(listedPrice):hasEstimatedTotal?money(areaSqft*ratePerSqft):'Price on request';
 return <section className="section page-section"><Link to="/properties" className="text-link">← Back to properties</Link><div className="detail-head"><div><span className="eyebrow">{p.property_type} FOR SALE</span><h1>{p.title}</h1><p className="muted"><MapPin size={16}/>{p.locality?`${p.locality}, `:''}{p.city}</p></div><div className="detail-actions"><button className="btn btn-outline" aria-pressed={saved} onClick={()=>setSaved(toggleFavorite(p.id))}><Heart size={16} fill={saved?'currentColor':'none'}/> {saved?'Saved':'Save'}</button><button className="btn btn-outline" onClick={()=>{const url=window.location.href;if(navigator.share)navigator.share({title:p.title,url}).catch(()=>{});else navigator.clipboard?.writeText(url)}}><Share2 size={16}/> Share</button></div></div><div className="gallery"><div className="gallery-main"><img src={imgs[active]?.url||placeholder} alt={p.title}/>{imgs.length>1&&<><button type="button" className="gallery-nav gallery-prev" aria-label="Previous property photo" onClick={()=>setActive(current=>(current-1+imgs.length)%imgs.length)}><ChevronLeft size={20}/></button><button type="button" className="gallery-nav gallery-next" aria-label="Next property photo" onClick={()=>setActive(current=>(current+1)%imgs.length)}><ChevronRight size={20}/></button><span className="gallery-count">{active+1} / {imgs.length}</span></>}</div><div className="gallery-thumbs">{imgs.map((im,i)=><button className={active===i?'selected':''} onClick={()=>setActive(i)} key={im.url}><img src={im.url}/></button>)}</div></div><div className="detail-columns"><div className="detail-content"><h2>Property overview</h2><div className="detail-price">{displayedTotal}</div>{hasEstimatedTotal&&<p className="detail-price-note">Estimated total price (area × rate). Confirm the final asking price with the seller, including any block or corner charges.</p>}{p.area_sqft!==null&&p.area_sqft!==undefined&&p.area_sqft!==''&&<p className="detail-area"><b>Actual area:</b> {Number(p.area_sqft).toLocaleString('en-IN',{maximumFractionDigits:2})} sq.ft. {p.property_type==='Plot'?'(≈ '+(Number(p.area_sqft)/435.6).toFixed(2)+' cents)':''}</p>}{p.price_per_sqft!==null&&p.price_per_sqft!==undefined&&p.price_per_sqft!==''&&Number(p.price_per_sqft)>0&&<div className="price-per-sqft"><span>Rate per sq.ft.</span><strong>₹{Number(p.price_per_sqft).toLocaleString('en-IN',{maximumFractionDigits:2})}</strong></div>}{p.property_type==='Plot'&&<PublicPlotInventory listingId={p.id}/>} <h3>Description</h3><p className="description">{p.description||'Contact the seller for more details.'}</p><h3>Location</h3><p>{p.locality?`${p.locality}, `:''}{p.city}</p></div><aside className="contact-card"><h3>Interested in this property?</h3><p className="muted">Contact the property owner or agent directly.</p><Link className="btn btn-whatsapp full" to={"/enquire/"+p.id}><MessageCircle/> Enquire on WhatsApp</Link><p className="tiny">Please verify property documents and ownership before making any payment.</p></aside></div>{docs.length>0&&<section className="property-documents"><h2><FileText size={20}/> Property documents</h2><p className="muted">PDF documents shared by the property owner.</p><div className="property-document-list">{docs.map(doc=><a key={doc.id} href={doc.url} target="_blank" rel="noreferrer"><FileText size={18}/><span>{doc.file_name}</span><span className="text-link">View PDF ↗</span></a>)}</div></section>}<BuyerTrustPanel listing={p}/>
 {relatedItems.length>0&&<section className="related-properties-section"><div className="section-heading"><div><span className="eyebrow">Explore similar opportunities</span><h2>Similar properties nearby</h2><p className="muted">More approved listings in {p.city}.</p></div><Link className="text-link" to={`/properties?city=${encodeURIComponent(p.city||'')}`}>View all →</Link></div><div className="property-grid">{relatedItems.map(item=><PropertyCard key={item.id} p={item}/>)}</div></section>}
 <section className="property-related-links" aria-labelledby="property-related-title">
  <div><span className="eyebrow">EXPLORE MORE WITH MRSA PROPERTIES</span><h2 id="property-related-title">Helpful property resources</h2><p className="muted">Explore related local listings and practical buying guidance before your next step.</p></div>
  <nav aria-label="Related property resources">
   {({vellore:'Vellore',katpadi:'Katpadi',gudiyatham:'Gudiyatham',ranipet:'Ranipet',arcot:'Arcot',anaicut:'Anaicut',walajah:'Walajah',sholinghur:'Sholinghur',ambur:'Ambur',vaniyambadi:'Vaniyambadi',arni:'Arni',chennai:'Chennai'})[String(p.city||'').trim().toLowerCase()]&&<Link to={'/properties-in/'+String(p.city).trim().toLowerCase()}>Explore properties in {p.city} <ArrowUpRight size={14}/></Link>}
   <Link to={'/properties?type='+encodeURIComponent(p.property_type||'')}>Browse more {p.property_type||'property'} listings <ArrowUpRight size={14}/></Link>
   <Link to="/buyer-safety">Read the property buyer safety checklist <ArrowUpRight size={14}/></Link>
   <Link to="/blog">Read Tamil and English property guides <ArrowUpRight size={14}/></Link>
   <Link to="/loan-assistance">Explore property loan assistance <ArrowUpRight size={14}/></Link>
  </nav>
 </section><div className="mobile-property-contact-bar" aria-label="Contact MrSa Properties"><a href="tel:+918838037689"><Phone size={17}/> Call MrSa</a><Link to={`/enquire/${p.id}`}><MessageCircle size={17}/> WhatsApp enquiry</Link></div></section>
}
function SavedPropertiesPage(){
 const [items,setItems]=useState([]);const [busy,setBusy]=useState(true)
 useEffect(()=>{let active=true;const load=async()=>{const ids=getFavorites();if(!ids.length){setItems([]);setBusy(false);return}const {data}=await supabase.from('listings').select('*, listing_images(url)').eq('status','approved').in('id',ids);if(!active)return;const rows=data||[];const inventory=await fetchPlotAvailability(rows);if(!active)return;setItems(rows.map(p=>({...p,images:p.listing_images?.map(i=>i.url)||[],plotAvailability:inventory[p.id]||null})));setBusy(false)};load();return()=>{active=false}},[])
 return <section className="section page-section"><div className="section-heading"><div><span className="eyebrow">Your shortlist</span><h1>Saved properties</h1><p className="muted">Your favourites are saved in this browser on this device.</p></div><Link className="text-link" to="/properties">Browse properties →</Link></div>{busy?<p>Loading saved properties…</p>:items.length?<div className="property-grid">{items.map(p=><PropertyCard key={p.id} p={p} plotAvailability={p.plotAvailability}/>)}</div>:<div className="empty"><Heart size={30}/><h3>No saved properties yet</h3><p>Tap the heart on a property card to keep it here.</p><Link className="btn btn-primary" to="/properties">Explore properties</Link></div>}</section>
}
function AuthPage({mode,onAuth}){
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState(''),[role,setRole]=useState('buyer'),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 const submit=async e=>{e.preventDefault();setBusy(true);setMsg('');const res=mode==='login'?await supabase.auth.signInWithPassword({email,password}):await supabase.auth.signUp({email,password,options:{data:{full_name:name,role}}});setMsg(res.error?.message|| (mode==='login'?'Welcome back.':'Registration successful. Check your email if confirmation is enabled.'));setBusy(false);if(!res.error&&mode==='login')onAuth()}
 return <div className="auth-wrap"><form className="auth-card" onSubmit={submit}><span className="eyebrow">MrSa Properties</span><h1>{mode==='login'?'Welcome back':'Create your account'}</h1><p className="muted">{mode==='login'?'Sign in to manage your property journey.':'Join buyers, property owners and agents.'}</p>{mode==='register'&&<><label>Full name<input required value={name} onChange={e=>setName(e.target.value)}/></label><label>Account type<select value={role} onChange={e=>setRole(e.target.value)}><option value="buyer">Buyer</option><option value="owner">Property owner</option><option value="agent">Real estate agent</option></select></label></>}<label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" minLength="8" required value={password} onChange={e=>setPassword(e.target.value)}/></label>{mode==='login'&&<div className="auth-forgot"><Link to="/forgot-password">Forgot password?</Link></div>}<button disabled={busy} className="btn btn-primary full">{busy?'Please wait…':mode==='login'?'Sign in':'Register'}</button>{msg&&<p className="notice">{msg}</p>}<p className="auth-switch">{mode==='login'?<>New here? <Link to="/register">Create account</Link></>:<>Already registered? <Link to="/login">Sign in</Link></>}</p></form></div>
}
function ForgotPasswordPage(){
 const [email,setEmail]=useState(''),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 const submit=async e=>{e.preventDefault();setBusy(true);setMsg('');const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/reset-password'});setMsg(error?error.message:'If an account exists for this email, a password reset link has been sent. Check your inbox and spam folder.');setBusy(false)}
 return <div className="auth-wrap"><form className="auth-card" onSubmit={submit}><span className="eyebrow">MrSa Properties</span><h1>Forgot password?</h1><p className="muted">Enter the email address registered with your account. We’ll send you a secure reset link.</p><label>Email address<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><button disabled={busy} className="btn btn-primary full">{busy?'Sending…':'Send reset link'}</button>{msg&&<p className="notice">{msg}</p>}<p className="auth-switch"><Link to="/login">← Back to sign in</Link></p></form></div>
}
function ResetPasswordPage(){
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false)
 const submit=async e=>{e.preventDefault();setMsg('');if(password.length<8){setMsg('Use at least 8 characters for your password.');return}if(password!==confirm){setMsg('The passwords do not match.');return}setBusy(true);const {error}=await supabase.auth.updateUser({password});setBusy(false);if(error)setMsg(error.message);else{setSaved(true);setMsg('Your password has been updated successfully. You can now sign in with your new password.')}}
 return <div className="auth-wrap"><form className="auth-card" onSubmit={submit}><span className="eyebrow">MrSa Properties</span><h1>Set a new password</h1><p className="muted">Choose a strong password with at least 8 characters.</p><label>New password<input type="password" required minLength="8" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><label>Confirm new password<input type="password" required minLength="8" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label><button disabled={busy||saved} className="btn btn-primary full">{busy?'Updating…':'Update password'}</button>{msg&&<p className="notice">{msg}</p>}{saved&&<Link className="btn btn-outline full" to="/login">Go to sign in</Link>}</form></div>
}

function extractCoordinatesFromMapsUrl(rawUrl){
 const raw=String(rawUrl||'').trim();
 if(!raw)return null;
 let candidates=[raw];
 try{candidates.push(decodeURIComponent(raw.replace(/&amp;/g,'&')))}catch{}
 const patterns=[
  /@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/i,
  /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/i,
  /[?&](?:q|query|ll|center)=(-?\d{1,2}\.\d+)[,%2C]+(-?\d{1,3}\.\d+)/i,
  /\b(-?\d{1,2}\.\d{4,})[, ]+(-?\d{1,3}\.\d{4,})\b/
 ];
 for(const candidate of candidates){
  for(const pattern of patterns){
   const match=candidate.match(pattern);
   if(!match)continue;
   const lat=Number(match[1]),lng=Number(match[2]);
   if(Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180&&(lat!==0||lng!==0))return {lat,lng};
  }
 }
 return null;
}

async function toJpegPropertyPhoto(file){
 if(file.type==='image/jpeg')return file;
 if(!['image/png','image/webp'].includes(file.type))throw new Error('Only JPG, PNG and WEBP property photos are supported.');
 if(typeof createImageBitmap!=='function')throw new Error('This browser cannot convert this photo. Please upload a JPG/JPEG image.');
 const bitmap=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas');
  canvas.width=bitmap.width;canvas.height=bitmap.height;
  const context=canvas.getContext('2d');
  if(!context)throw new Error('Could not prepare the property photo for Instagram.');
  context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(bitmap,0,0);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.9));
  if(!blob)throw new Error('Could not convert this property photo to JPEG.');
  const baseName=file.name.replace(/\.[^.]+$/,'')||'property-photo';
  return new File([blob],baseName+'.jpg',{type:'image/jpeg',lastModified:Date.now()});
 }finally{bitmap.close?.();}
}

function PostPage({user,profile}){
 const [form,setForm]=useState({title:'',property_type:'Apartment',listing_tag:'',city:'',locality:'',area_sqft:'',price_per_sqft:'',description:'',partner_id:'',road_category:'',road_name:'',highway_number:'',road_access_type:'',road_distance_m:'',maps_url:'',maps_lat:'',maps_lng:'',road_verification_status:'pending'});
 const [photos,setPhotos]=useState([]),[documents,setDocuments]=useState([]),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false),[partners,setPartners]=useState([]);
 useEffect(()=>{if(profile?.role==='partner')supabase.from('partners').select('id,name').eq('is_active',true).order('name').then(({data,error})=>{if(error)setMsg(error.message);setPartners(data||[])})},[profile?.role]);
 const change=e=>setForm({...form,[e.target.name]:e.target.value});
 const selectUploads=e=>{
  const selected=Array.from(e.target.files||[]);
  const imageFiles=selected.filter(file=>['image/jpeg','image/png','image/webp'].includes(file.type));
  const pdfFiles=selected.filter(file=>file.type==='application/pdf');
  const invalid=selected.filter(file=>!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type));
  const oversizedImages=imageFiles.filter(file=>file.size>5*1024*1024);
  const oversizedPdfs=pdfFiles.filter(file=>file.size>10*1024*1024);
  if(invalid.length||oversizedImages.length||oversizedPdfs.length||imageFiles.length>20||pdfFiles.length>5){
   setMsg('Upload up to 20 images (PNG, JPG, JPEG, WEBP; 5 MB each) and up to 5 PDF files (10 MB each).');
   setPhotos(imageFiles.filter(file=>file.size<=5*1024*1024).slice(0,20));
   setDocuments(pdfFiles.filter(file=>file.size<=10*1024*1024).slice(0,5));
   return;
  }
  setMsg('');setPhotos(imageFiles);setDocuments(pdfFiles);
 };
 const submit=async e=>{
  e.preventDefault();setBusy(true);setMsg('');
  const payload={...form,area_sqft:form.area_sqft===''?null:Number(form.area_sqft),price_per_sqft:form.price_per_sqft===''?null:Number(form.price_per_sqft),road_distance_m:form.road_distance_m===''?null:Number(form.road_distance_m),maps_lat:form.maps_lat===''?null:Number(form.maps_lat),maps_lng:form.maps_lng===''?null:Number(form.maps_lng),road_category:form.road_category||null,road_name:form.road_name.trim()||null,highway_number:form.highway_number.trim()||null,road_access_type:form.road_access_type||null,maps_url:form.maps_url.trim()||null,road_verification_status:'pending',partner_id:profile?.role==='partner'?(form.partner_id||null):null,listing_tag:form.listing_tag||null,user_id:user.id,status:'pending'};
  const {data,error}=await supabase.from('listings').insert(payload).select().single();
  if(error){setMsg(error.message);setBusy(false);return}
  const uploadErrors=[];let urls=[];
  for(let i=0;i<photos.length;i++){
   const originalFile=photos[i];let file;
   try{file=await toJpegPropertyPhoto(originalFile)}catch(error){uploadErrors.push(originalFile.name+': '+(error.message||'JPEG conversion failed.'));continue}
   const path=user.id+'/'+data.id+'/'+Date.now()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
   const up=await supabase.storage.from('property-images').upload(path,file,{upsert:false,contentType:file.type||'image/jpeg'});
   if(up.error){uploadErrors.push(`${file.name}: ${up.error.message}`);continue}
   const {data:pub}=supabase.storage.from('property-images').getPublicUrl(path);urls.push({listing_id:data.id,url:pub.publicUrl,position:i});
  }
  if(urls.length){const {error:imageError}=await supabase.from('listing_images').insert(urls);if(imageError)uploadErrors.push(`Photo records: ${imageError.message}`)}
  const documentRows=[];
  for(let i=0;i<documents.length;i++){
   const file=documents[i];const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const path=`${data.id}/${Date.now()}-${i}-${safeName}`;
   const up=await supabase.storage.from('property-documents').upload(path,file,{upsert:false,contentType:'application/pdf'});
   if(up.error){uploadErrors.push(`${file.name}: ${up.error.message}`);continue}
   const uploadedPath=up.data?.path||path;
   if(!uploadedPath){uploadErrors.push(`${file.name}: Supabase did not return a storage path.`);continue}
   documentRows.push({
    listing_id:data.id,
    storage_path:uploadedPath,
    file_path:uploadedPath,
    file_name:file.name,
    content_type:'application/pdf',
    mime_type:'application/pdf',
    size_bytes:file.size,
    position:i,
    uploaded_by:user.id,
    review_status:'received'
   });
  }
  if(documentRows.length){const {error:documentError}=await supabase.from('listing_documents').insert(documentRows);if(documentError)uploadErrors.push(`PDF records: ${documentError.message}`)}
  setMsg(uploadErrors.length?`Property submitted for admin approval, but some files could not be uploaded: ${uploadErrors.join('; ')}`:'Your property and files have been submitted for admin approval. Photos and PDFs will be visible to buyers after the listing is approved.');
  setForm({title:'',property_type:'Apartment',listing_tag:'',city:'',locality:'',area_sqft:'',price_per_sqft:'',description:'',partner_id:'',road_category:'',road_name:'',highway_number:'',road_access_type:'',road_distance_m:'',maps_url:'',maps_lat:'',maps_lng:'',road_verification_status:'pending'});setPhotos([]);setDocuments([]);e.target.reset();setBusy(false);
 };
 return <section className="section page-section narrow"><span className="eyebrow">List with MrSa Properties</span><h1>Post a property</h1><p className="muted">Every property is checked by our admin team before it appears publicly.</p><form className="form-card" onSubmit={submit}>
 {profile?.role==='partner'&&<label>Partner name<select name="partner_id" required value={form.partner_id} onChange={change}><option value="">Select partner</option>{partners.map(partner=><option key={partner.id} value={partner.id}>{partner.name}</option>)}</select><small>Choose the business partner represented by this submission.</small></label>}
 <label>Property title<input name="title" required value={form.title} onChange={change} placeholder="e.g. 2 BHK apartment near Anna Nagar"/></label>
 <div className="two-fields"><label>Property type<select name="property_type" value={form.property_type} onChange={change}>{['Commercial','Plot','Land','Villa','Apartment','Independent House'].map(x=><option key={x}>{x}</option>)}</select></label><label>City / Town<select name="city" required value={form.city} onChange={change}><option value="">Select city / town</option>{cityTowns.map(city=><option key={city} value={city}>{city}</option>)}</select></label><label>Locality / Area<input name="locality" required value={form.locality} onChange={change} placeholder="e.g. Latheri, Sethuvalai, Putthur Village"/></label><label>Area (sq.ft.)<input name="area_sqft" type="number" min="1" step="0.01" value={form.area_sqft} onChange={change} placeholder="e.g. 1200"/></label><label>Listing tag<select name="listing_tag" value={form.listing_tag} onChange={change}><option value="">Standard listing</option><option value="New Launch">New Launch</option></select></label></div>
 <label>Price per sq.ft. (optional)<input name="price_per_sqft" type="number" min="0" step="0.01" value={form.price_per_sqft} onChange={change} placeholder="e.g. 2500"/><small>Enter the rate for one square foot. Example: 2500.</small></label>
 <fieldset className="road-details-fieldset"><legend>Road &amp; Google Maps details <small>Optional — enter only details you have checked.</small></legend><div className="two-fields"><label>Road category<select name="road_category" value={form.road_category} onChange={change}><option value="">Not specified</option><option value="national_highway">National Highway (NH)</option><option value="state_highway">State Highway (SH)</option><option value="major_road">Major / Connecting Road</option><option value="local_road">Town / Locality Road</option><option value="project_road">Project Access Road</option></select></label><label>Road name<input name="road_name" value={form.road_name} onChange={change} placeholder="e.g. Katpadi–Gudiyatham Road"/></label><label>Highway number (if applicable)<input name="highway_number" value={form.highway_number} onChange={change} placeholder="e.g. NH 75 / SH 9"/></label><label>Property access<select name="road_access_type" value={form.road_access_type} onChange={change}><option value="">Not checked</option><option value="direct_frontage">Direct road frontage</option><option value="connected">Connected by access road</option><option value="nearby">Nearby (not direct frontage)</option></select></label><label>Distance to named road (metres)<input name="road_distance_m" type="number" min="0" step="1" value={form.road_distance_m} onChange={change} placeholder="e.g. 250"/></label><label>Google Maps link<input name="maps_url" type="url" value={form.maps_url} onChange={change} placeholder="https://maps.google.com/..."/></label><label>Map latitude<input name="maps_lat" type="number" min="-90" max="90" step="any" value={form.maps_lat} onChange={change} placeholder="Optional"/></label><label>Map longitude<input name="maps_lng" type="number" min="-180" max="180" step="any" value={form.maps_lng} onChange={change} placeholder="Optional"/></label></div><small>Do not mark a property as direct frontage unless the exact plot access has been checked on the map or on site.</small></fieldset><label>Description<textarea name="description" rows="5" value={form.description} onChange={change} placeholder="Describe the property, amenities and nearby landmarks."/></label>
 <label className="upload-box"><Upload/> Upload property photos and PDFs<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" multiple onChange={selectUploads}/><small>{photos.length?photos.map(file=>file.name).join(', '):'Choose PNG, JPG, JPEG or WEBP images'}{documents.length?(` · PDFs: ${documents.map(file=>file.name).join(', ')}`):' · You can also select PDF files'}</small><small>Up to 20 images (5 MB each) and 5 PDFs (10 MB each). PDFs appear to buyers after admin approval.</small></label>
 <button className="btn btn-primary full" disabled={busy}>{busy?'Submitting…':'Submit for approval'}</button>{msg&&<p className="notice">{msg}</p>}</form></section>
}
function Dashboard({user,profile}){
 const [items,setItems]=useState([]);const [msg,setMsg]=useState('')
 const load=async()=>{const {data}=await supabase.from('listings').select('*').eq('user_id',user.id).order('created_at',{ascending:false});setItems(data||[])}
 useEffect(()=>{load()},[])
 const remove=async id=>{if(!confirm('Delete this listing?'))return;const {error}=await supabase.from('listings').delete().eq('id',id);setMsg(error?.message||'Listing deleted.');load()}
 return <section className="section page-section"><div className="section-heading"><div><span className="eyebrow">My account</span><h1>{profile?.role==='agent'?'Agent dashboard':'My dashboard'}</h1><p className="muted">Manage your submitted property listings.</p></div><Link className="btn btn-primary" to="/post"><Plus/> Add property</Link></div>{msg&&<p className="notice">{msg}</p>}<div className="dashboard-list">{items.map(p=><div className="dashboard-row" key={p.id}><div><b>{p.title}</b><p className="muted">{p.city}</p></div><span className={`status status-${p.status}`}>{p.status}</span><button className="icon-btn danger" onClick={()=>remove(p.id)} title="Delete"><Trash2/></button></div>)}{!items.length&&<div className="empty"><h3>No properties yet</h3><p>Submit your first property listing.</p></div>}</div></section>
}
function AdminPage({user}){
 const [items,setItems]=useState([]),[documents,setDocuments]=useState([]),[listingImages,setListingImages]=useState([]),[msg,setMsg]=useState(''),[statusFilter,setStatusFilter]=useState('all'),[query,setQuery]=useState(''),[uploadingListing,setUploadingListing]=useState(''),[editingListing,setEditingListing]=useState(null),[editForm,setEditForm]=useState(null),[savingEdit,setSavingEdit]=useState(false),[deletingImage,setDeletingImage]=useState('');
 const load=async()=>{
  const {data,error}=await supabase.from('listings').select('*, partners(name)').order('created_at',{ascending:false});
  if(error){setMsg(error.message);return}
  setItems(data||[]);
  const {data:imageRows,error:imageError}=await supabase.from('listing_images').select('id,listing_id,url,position').order('position');
  if(imageError){setListingImages([]);setMsg('Unable to load property photo counts: '+imageError.message)}else setListingImages(imageRows||[]);
  const {data:rows,error:documentError}=await supabase.from('listing_documents').select('id,listing_id,file_name,file_path').order('position');
  if(documentError){setDocuments([]);return}
  const links=await Promise.all((rows||[]).map(async doc=>{const {data:signed}=await supabase.storage.from('property-documents').createSignedUrl(doc.file_path,3600);return signed?.signedUrl?{...doc,url:signed.signedUrl}:null}));
  setDocuments(links.filter(Boolean));
 };
 useEffect(()=>{load()},[]);
 const addPropertyPhotos=async(listing,event)=>{
  const selected=Array.from(event.target.files||[]);
  event.target.value='';
  if(!selected.length)return;
  const current=listingImages.filter(image=>image.listing_id===listing.id);
  const remaining=20-current.length;
  if(remaining<=0){setMsg('This property already has the maximum of 20 photos.');return}
  if(selected.length>remaining){setMsg(`This property has ${current.length} photos. You can add ${remaining} more (maximum 20 total).`);return}
  const invalid=selected.filter(file=>!['image/jpeg','image/png','image/webp'].includes(file.type));
  const oversized=selected.filter(file=>file.size>5*1024*1024);
  if(invalid.length||oversized.length){setMsg('Choose JPG, PNG or WEBP photos up to 5 MB each.');return}
  setUploadingListing(listing.id);setMsg('');
  const rows=[];const errors=[];
  for(let i=0;i<selected.length;i++){
   const original=selected[i];let file;
   try{file=await toJpegPropertyPhoto(original)}catch(error){errors.push(original.name+': '+(error.message||'Photo conversion failed.'));continue}
   const path=user.id+'/'+listing.id+'/'+Date.now()+'-'+i+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
   const uploaded=await supabase.storage.from('property-images').upload(path,file,{upsert:false,contentType:file.type||'image/jpeg'});
   if(uploaded.error){errors.push(original.name+': '+uploaded.error.message);continue}
   const {data:publicData}=supabase.storage.from('property-images').getPublicUrl(path);
   rows.push({listing_id:listing.id,url:publicData.publicUrl,position:current.reduce((max,image)=>Math.max(max,Number(image.position)||0),-1)+rows.length+1});
  }
  if(rows.length){const {error}=await supabase.from('listing_images').insert(rows);if(error)errors.push('Photo records: '+error.message)}
  setMsg(errors.length?'Some photos could not be added: '+errors.join('; '):`Added ${rows.length} photo(s) to ${listing.title}.`);
  setUploadingListing('');await load();
 };
 const startEdit=listing=>{setEditingListing(listing);setEditForm({title:listing.title||'',property_type:listing.property_type||'Plot',city:listing.city||'',locality:listing.locality||'',area_sqft:listing.area_sqft??'',listing_tag:listing.listing_tag||'',price_per_sqft:listing.price_per_sqft??'',description:listing.description||'',road_category:listing.road_category||'',road_name:listing.road_name||'',highway_number:listing.highway_number||'',road_access_type:listing.road_access_type||'',road_distance_m:listing.road_distance_m??'',maps_url:listing.maps_url||'',maps_lat:listing.maps_lat??'',maps_lng:listing.maps_lng??'',road_verification_status:listing.road_verification_status||'pending'});};
 const saveEdit=async event=>{event.preventDefault();if(!editingListing||!editForm||savingEdit)return;setSavingEdit(true);setMsg('');const payload={title:editForm.title.trim(),property_type:editForm.property_type,city:editForm.city,locality:editForm.locality.trim(),area_sqft:editForm.area_sqft===''?null:Number(editForm.area_sqft),listing_tag:editForm.listing_tag||null,price_per_sqft:editForm.price_per_sqft===''?null:Number(editForm.price_per_sqft),description:editForm.description.trim()||null,road_category:editForm.road_category||null,road_name:editForm.road_name.trim()||null,highway_number:editForm.highway_number.trim()||null,road_access_type:editForm.road_access_type||null,road_distance_m:editForm.road_distance_m===''?null:Number(editForm.road_distance_m),maps_url:editForm.maps_url.trim()||null,maps_lat:editForm.maps_lat===''?null:Number(editForm.maps_lat),maps_lng:editForm.maps_lng===''?null:Number(editForm.maps_lng),road_verification_status:editForm.road_verification_status||'pending'};if(!payload.title||!payload.city||!payload.locality){setMsg('Title, City / Town and Locality / Area are required.');setSavingEdit(false);return}const {error}=await supabase.from('listings').update(payload).eq('id',editingListing.id);setSavingEdit(false);if(error){setMsg('Could not update property: '+error.message);return}setMsg('Property details updated successfully.');setEditingListing(null);setEditForm(null);await load();};
 const deletePropertyPhoto=async photo=>{if(!photo?.id||deletingImage)return;if(!confirm('Delete this photo from the property gallery? This cannot be undone.'))return;setDeletingImage(photo.id);setMsg('');try{const {error}=await supabase.from('listing_images').delete().eq('id',photo.id);if(error)throw error;const marker='/storage/v1/object/public/property-images/';const url=String(photo.url||'');const markerIndex=url.indexOf(marker);let cleanupWarning='';if(markerIndex>=0){const objectPath=decodeURIComponent(url.slice(markerIndex+marker.length).split('?')[0]);const {error:storageError}=await supabase.storage.from('property-images').remove([objectPath]);if(storageError)cleanupWarning=' The gallery entry is removed, but its stored file could not be cleaned up: '+storageError.message;}setMsg('Photo deleted from the property gallery.'+cleanupWarning);await load();}catch(error){setMsg('Could not delete photo: '+(error.message||'Please try again.'));}finally{setDeletingImage('');}};
 const update=async(id,status)=>{const {error}=await supabase.from('listings').update({status}).eq('id',id);setMsg(error?.message||`Listing ${status}.`);load()};
 const updateAvailability=async(id,availability_status)=>{const {error}=await supabase.from('listings').update({availability_status}).eq('id',id);setMsg(error?.message||'Property availability updated.');load()};
 const updateListingSource=async(listing,value)=>{const listing_source=value||null;if(listing.partner_id&&listing_source&&listing_source!=='channel_partner'){setMsg('This listing is linked to a channel partner. Its source must remain Channel Partner.');return}const {error}=await supabase.from('listings').update({listing_source}).eq('id',listing.id);setMsg(error?.message||'Property source updated.');if(!error)await load()};
 const toggleFeatured=async listing=>{if(!listing.is_featured&&items.filter(item=>item.is_featured&&item.status==='approved').length>=4){setMsg('You can feature up to 4 approved properties on the homepage. Remove one first.');return}const next=!listing.is_featured;const {error}=await supabase.from('listings').update({is_featured:next}).eq('id',listing.id);setMsg(error?.message||(next?'Property added to Featured Properties.':'Property removed from Featured Properties.'));load()};
 const del=async id=>{if(!confirm('Permanently delete this property?'))return;const {error}=await supabase.from('listings').delete().eq('id',id);setMsg(error?.message||'Listing deleted.');load()};
 return <section className="section page-section"><span className="eyebrow">Platform control</span><h1>Admin dashboard</h1><p className="muted">Review new listings and moderate the marketplace.</p><div className="admin-analytics-link"><Link className="btn btn-outline" to="/admin/analytics"><Activity size={16}/> Open analytics dashboard</Link> <Link className="btn btn-outline" to="/admin/database-health"><Activity size={16}/> Database Health</Link> <Link className="btn btn-outline" to="/admin/website-visitors"><Eye size={16}/> Website Visitors</Link> <Link className="btn btn-outline" to="/admin/loan-enquiries"><MessageCircle size={16}/> Loan enquiries</Link> <Link className="btn btn-outline" to="/admin/plot-inventory"><Building2 size={16}/> Manage plot inventory</Link> <Link className="btn btn-outline" to="/admin/trust"><ShieldCheck size={16}/> Property Trust &amp; Verification</Link> <Link className="btn btn-outline" to="/admin/social"><Share2 size={16}/> Social Media Dashboard</Link> <Link className="btn btn-outline" to="/admin/blog-social"><BookOpen size={16}/> Blog Social Dashboard</Link></div>{msg&&<p className="notice">{msg}</p>}<div className="admin-stats"><div><b>{items.length}</b><span>Total listings</span></div><div><b>{items.filter(x=>x.status==='pending').length}</b><span>Pending review</span></div><div><b>{items.filter(x=>x.status==='approved').length}</b><span>Published</span></div></div><div className="admin-tools"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search property title, city or owner ID" aria-label="Search admin listings"/><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} aria-label="Filter listing status"><option value="all">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></div><div className="dashboard-list">{items.filter(p=>(statusFilter==='all'||p.status===statusFilter)&&(`${p.title} ${p.city} ${p.user_id}`).toLowerCase().includes(query.toLowerCase())).map(p=><div className="dashboard-row admin-row" key={p.id}><div className="row-grow"><b>{p.title}</b><p className="muted">{p.city}{p.partners?.name?' · Partner: '+p.partners.name:''}</p><label className="admin-availability-control">Inventory source <select aria-label={`Inventory source for ${p.title}`} value={p.listing_source||''} onChange={e=>updateListingSource(p,e.target.value)}><option value="">Not classified (legacy)</option><option value="mrsa_direct">MrSa direct</option><option value="owner_direct" disabled={!!p.partner_id}>Property owner</option><option value="builder_direct" disabled={!!p.partner_id}>Builder / developer</option><option value="channel_partner">Channel partner</option></select></label><span className={`status status-${p.status}`}>{p.status}</span><div className="admin-photo-manager"><span>{listingImages.filter(image=>image.listing_id===p.id).length}/20 photos</span><label className="btn btn-outline admin-photo-upload">{uploadingListing===p.id?'Uploading…':'Add photos'}<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={!!uploadingListing||listingImages.filter(image=>image.listing_id===p.id).length>=20} onChange={e=>addPropertyPhotos(p,e)}/></label></div><div className="admin-photo-grid">{listingImages.filter(image=>image.listing_id===p.id).map(image=><div className="admin-photo-item" key={image.id}><a href={image.url} target="_blank" rel="noreferrer"><img src={image.url} alt={p.title+' property photo'} loading="lazy"/></a><button type="button" className="admin-photo-delete" disabled={!!deletingImage} onClick={()=>deletePropertyPhoto(image)} aria-label="Delete property photo" title="Delete photo">{deletingImage===image.id?'…':<Trash2 size={14}/>}</button></div>)}</div>{p.status==='approved'&&<label className="admin-availability-control">Availability <select aria-label={`Availability for ${p.title}`} value={p.availability_status||'available'} onChange={e=>updateAvailability(p.id,e.target.value)}><option value="available">Available</option><option value="sold">Sold</option></select></label>}{p.status==='approved'&&<span className="featured-admin-label">{p.is_featured?'Featured on homepage':'Not featured'}</span>}{documents.filter(doc=>doc.listing_id===p.id).map(doc=><p key={doc.id} className="admin-document-link"><a href={doc.url} target="_blank" rel="noreferrer"><FileText size={15}/> Review PDF: {doc.file_name}</a></p>)}</div><button className="btn btn-outline admin-edit-button" type="button" onClick={()=>startEdit(p)}>Edit post</button>{p.status==='approved'&&<button className={`icon-btn ${p.is_featured?'success':''}`} title={p.is_featured?'Remove from Featured Properties':'Feature on homepage'} aria-label={p.is_featured?'Remove from Featured Properties':'Feature on homepage'} onClick={()=>toggleFeatured(p)}><Star fill={p.is_featured?'currentColor':'none'}/></button>}{p.status!=='approved'&&<button className="icon-btn success" title="Approve" onClick={()=>update(p.id,'approved')}><CheckCircle/></button>}{p.status!=='rejected'&&<button className="icon-btn warning" title="Reject" onClick={()=>update(p.id,'rejected')}><XCircle/></button>}<button className="icon-btn danger" title="Delete" onClick={()=>del(p.id)}><Trash2/></button></div>)}</div>{editingListing&&editForm&&<div className="admin-edit-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget){setEditingListing(null);setEditForm(null)}}}><section className="admin-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-edit-title"><div className="admin-edit-heading"><div><span className="eyebrow">Property editor</span><h2 id="admin-edit-title">Edit post</h2><p className="muted">{editingListing.title}</p></div><button type="button" className="icon-btn" onClick={()=>{setEditingListing(null);setEditForm(null)}} aria-label="Close editor">×</button></div><form onSubmit={saveEdit} className="admin-edit-form"><label>Property title<input required value={editForm.title} onChange={e=>setEditForm({...editForm,title:e.target.value})}/></label><div className="two-fields"><label>Property type<select value={editForm.property_type} onChange={e=>setEditForm({...editForm,property_type:e.target.value})}>{['Commercial','Plot','Land','Villa','Apartment','Independent House'].map(value=><option key={value}>{value}</option>)}</select></label><label>City / Town<select required value={editForm.city} onChange={e=>setEditForm({...editForm,city:e.target.value})}><option value="">Select city / town</option>{cityTowns.map(value=><option key={value} value={value}>{value}</option>)}</select></label><label>Locality / Area<input required value={editForm.locality} onChange={e=>setEditForm({...editForm,locality:e.target.value})}/></label><label>Area (sq.ft.)<input type="number" min="1" step="0.01" value={editForm.area_sqft} onChange={e=>setEditForm({...editForm,area_sqft:e.target.value})}/></label><label>Listing tag<select value={editForm.listing_tag} onChange={e=>setEditForm({...editForm,listing_tag:e.target.value})}><option value="">Standard listing</option><option value="New Launch">New Launch</option></select></label><label>Price per sq.ft.<input type="number" min="0" step="0.01" value={editForm.price_per_sqft} onChange={e=>setEditForm({...editForm,price_per_sqft:e.target.value})}/></label></div><fieldset className="road-details-fieldset"><legend>Road &amp; Google Maps details</legend><div className="two-fields"><label>Road category<select value={editForm.road_category} onChange={e=>setEditForm({...editForm,road_category:e.target.value})}><option value="">Not specified</option><option value="national_highway">National Highway (NH)</option><option value="state_highway">State Highway (SH)</option><option value="major_road">Major / Connecting Road</option><option value="local_road">Town / Locality Road</option><option value="project_road">Project Access Road</option></select></label><label>Road name<input value={editForm.road_name} onChange={e=>setEditForm({...editForm,road_name:e.target.value})}/></label><label>Highway number<input value={editForm.highway_number} onChange={e=>setEditForm({...editForm,highway_number:e.target.value})} placeholder="e.g. NH 75"/></label><label>Property access<select value={editForm.road_access_type} onChange={e=>setEditForm({...editForm,road_access_type:e.target.value})}><option value="">Not checked</option><option value="direct_frontage">Direct road frontage</option><option value="connected">Connected by access road</option><option value="nearby">Nearby (not direct frontage)</option></select></label><label>Distance to road (metres)<input type="number" min="0" step="1" value={editForm.road_distance_m} onChange={e=>setEditForm({...editForm,road_distance_m:e.target.value})}/></label><label>Google Maps link<input type="url" value={editForm.maps_url} onChange={e=>setEditForm({...editForm,maps_url:e.target.value})}/><small>Paste a full Google Maps URL. Short maps.app.goo.gl links must be opened and their coordinates copied from the map.</small></label><button type="button" className="btn btn-outline" onClick={()=>{const coords=extractCoordinatesFromMapsUrl(editForm.maps_url);if(!coords){setMsg("Coordinates could not be read from this link. Open it in Google Maps, right-click the exact plot location, copy the coordinates, and enter latitude and longitude below.");return}setEditForm({...editForm,maps_lat:String(coords.lat),maps_lng:String(coords.lng),road_verification_status:"pending"});setMsg("Coordinates extracted. Save changes to place this property pin; verify the exact plot location first.")}}>Extract coordinates from link</button><label>Map latitude<input type="number" min="-90" max="90" step="any" value={editForm.maps_lat} onChange={e=>setEditForm({...editForm,maps_lat:e.target.value})}/></label><label>Map longitude<input type="number" min="-180" max="180" step="any" value={editForm.maps_lng} onChange={e=>setEditForm({...editForm,maps_lng:e.target.value})}/></label><label>Road verification<select value={editForm.road_verification_status} onChange={e=>setEditForm({...editForm,road_verification_status:e.target.value})}><option value="pending">Pending verification</option><option value="verified">Verified by admin</option><option value="unverified">Not verified</option></select></label></div></fieldset><label>Description<textarea rows="5" value={editForm.description} onChange={e=>setEditForm({...editForm,description:e.target.value})}/></label><div className="admin-edit-actions"><button type="button" className="btn btn-outline" onClick={()=>{setEditingListing(null);setEditForm(null)}}>Cancel</button><button className="btn btn-primary" disabled={savingEdit}>{savingEdit?'Saving…':'Save changes'}</button></div></form></section></div>}</section>
}
export default function App(){
 const [user,setUser]=useState(null),[profile,setProfile]=useState(null),[ready,setReady]=useState(false)
 const navigate=useNavigate()
 const location=useLocation()
 useEffect(()=>{
  const pages={
   "/":{title:"Plots & Properties for Sale in Vellore | MrSa Properties",description:"Find plots and properties for sale in Vellore, Katpadi, Gudiyatham, Ranipet and nearby Tamil Nadu towns. Browse reviewed land, homes and commercial listings with MrSa Properties, Your Local Property Guide."},
   "/properties":{title:"Available Plots & Properties in Vellore | MrSa Properties",description:"Browse admin-approved plots, land, houses, villas, apartments and commercial properties for sale across Vellore and nearby Tamil Nadu towns. Compare locations and enquire with MrSa Properties."},
   "/videos":{title:"Property Videos | MrSa Properties",description:"Watch property walkthroughs, plot updates and real-estate videos from MrSa Properties, Your Local Property Guide, across Vellore and nearby towns."},
   "/loan-assistance":{title:"Property Loan Assistance in Vellore | MrSa Properties",description:"Explore property loan assistance and share your home or land finance requirement with MrSa Properties. Loan eligibility, terms and approval are decided by the lender."},
   "/careers":{title:"Careers in Real Estate in Vellore | MrSa Properties",description:"Explore career opportunities with MrSa Properties in property consulting, digital marketing, operations and customer support across the Vellore region."},
   "/disclaimer":{title:"Website Disclaimer | MrSa Properties",description:"Read the MrSa Properties website disclaimer covering property listing information, independent verification, third-party details and the limits of general property guidance."},
   "/privacy-policy":{title:"Privacy Policy | MrSa Properties",description:"Read how MrSa Properties handles website visitor information, property enquiries, account details and personal data when you use our property platform."},
   "/terms-and-conditions":{title:"Terms and Conditions | MrSa Properties",description:"Review the terms and conditions for browsing property listings, creating an account, submitting enquiries and using the MrSa Properties website."},
   "/pricing-policy":{title:"Pricing Policy | MrSa Properties",description:"Understand the MrSa Properties pricing policy and how property prices, listing details and any applicable third-party charges should be confirmed."},
   "/refund-policy":{title:"Refund Policy | MrSa Properties",description:"Read the MrSa Properties refund policy and the applicable terms for any eligible services or payments made through the platform."},
   "/contact":{title:"Contact MrSa Properties | Vellore Property Guidance",description:"Contact MrSa Properties for help exploring plots, land and homes across Vellore and nearby towns. Share your location, property type and budget to make an enquiry."},
   "/buyer-safety":{title:"Property Buyer Safety Checklist | MrSa Properties",description:"Use the MrSa Properties buyer safety checklist to understand title, Patta, Chitta, EC, survey, FMB, approvals and access checks before purchasing land or property."},
   "/locality-prices":{title:"Property Dashboard | Locality & City Listings | MrSa Properties",description:"Explore the MrSa Properties dashboard for approved property listings, locality and city information, and available plot prices across Vellore and nearby towns."},
   "/channel-partners":{title:"Real Estate Channel Partner Network | MrSa Properties",description:"Learn about the MrSa Properties channel partner network for builders, developers, landowners and property professionals working across Vellore and nearby towns."},
   "/agent-network":{title:"Become a MrSa Property Advisor | Vellore",description:"Join the MrSa Property Advisor network to connect local buyers and sellers, share approved property opportunities and support property enquiries across the Vellore region."}
  }
  const page=pages[location.pathname]
  if(!page)return
  const canonical=window.location.origin+(location.pathname==="/"?"/":location.pathname)
  document.title=page.title
  const setMeta=(selector,attribute,key,value)=>{
   let node=document.head.querySelector(selector)
   if(!node){node=document.createElement("meta");node.setAttribute(attribute,key);document.head.appendChild(node)}
   node.setAttribute("content",value)
  }
  setMeta('meta[name="description"]',"name","description",page.description)
  setMeta('meta[name="robots"]',"name","robots","index,follow")
  setMeta('meta[property="og:site_name"]',"property","og:site_name","MrSa Properties")
  setMeta('meta[property="og:url"]',"property","og:url",canonical)
  setMeta('meta[property="og:title"]',"property","og:title",page.title)
  setMeta('meta[property="og:description"]',"property","og:description",page.description)
  setMeta('meta[property="og:type"]',"property","og:type","website")
  setMeta('meta[name="twitter:card"]',"name","twitter:card","summary_large_image")
  setMeta('meta[name="twitter:title"]',"name","twitter:title",page.title)
  setMeta('meta[name="twitter:description"]',"name","twitter:description",page.description)
  let canonicalNode=document.head.querySelector('link[rel="canonical"]')
  if(!canonicalNode){canonicalNode=document.createElement("link");canonicalNode.rel="canonical";document.head.appendChild(canonicalNode)}
  canonicalNode.href=canonical
 },[location.pathname])
 const refresh=async(session)=>{setReady(false);const u=session?.user||null;setUser(u);if(u&&supabase){const {data}=await supabase.from('profiles').select('*').eq('id',u.id).single();setProfile(data||null)}else setProfile(null);setReady(true)}
 useEffect(()=>{if(!supabase){setReady(true);return}supabase.auth.getSession().then(({data})=>refresh(data.session));const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>{setTimeout(()=>refresh(s),0)});return()=>subscription.unsubscribe()},[])
 useEffect(()=>{
  // Wait until Supabase has restored the auth session. Otherwise the first public-page
  // render can be recorded before the signed-in owner identity is available.
  if(!supabase||!location.pathname||!ready)return;
  const signedInEmail=String(user?.email||'').trim().toLowerCase();
  const excludedOwnerEmails=['madhankumar18497@gmail.com','mrsasolutions2@gmail.com'];
  if(excludedOwnerEmails.includes(signedInEmail))return;
  // Exclude private account/admin areas so staff activity does not inflate public visitor figures.
  const privatePrefixes=['/admin','/crm','/dashboard','/partners','/post','/activity','/login','/register','/forgot-password','/reset-password','/saved'];
  if(privatePrefixes.some(prefix=>location.pathname===prefix||location.pathname.startsWith(prefix+'/')))return;
  const getId=(key,storage)=>{
   let value=storage.getItem(key);
   if(!value){value=window.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,char=>{const random=Math.random()*16|0;return(char==='x'?random:(random&3|8)).toString(16)});storage.setItem(key,value)}
   return value;
  };
  const classifySource=(raw)=>{
   const source=String(raw||'').toLowerCase().replace(/^www\./,'');
   if(!source)return 'Direct';
   if(/whatsapp|wa\.me/.test(source))return 'WhatsApp';
   if(/instagram/.test(source))return 'Instagram';
   if(/facebook|fb\.com/.test(source))return 'Facebook';
   if(/youtube|youtu\.be/.test(source))return 'YouTube';
   if(/linkedin/.test(source))return 'LinkedIn';
   if(/google|bing|yahoo|duckduckgo|search/.test(source))return 'Search';
   if(/tiktok|twitter|(^|\.)x\.com/.test(source))return 'Social';
   return 'Referral';
  };
  const getAttribution=()=>{
   const params=new URLSearchParams(window.location.search);
   const utmSource=params.get('utm_source');
   const utmMedium=params.get('utm_medium');
   const utmCampaign=params.get('utm_campaign');
   if(utmSource){
    const attribution={source:classifySource(utmSource),utm_source:utmSource.slice(0,120),utm_medium:(utmMedium||'').slice(0,120),utm_campaign:(utmCampaign||'').slice(0,160)};
    try{window.sessionStorage.setItem('mrsa_traffic_attribution',JSON.stringify(attribution))}catch{}
    return attribution;
   }
   try{
    const saved=window.sessionStorage.getItem('mrsa_traffic_attribution');
    if(saved)return JSON.parse(saved);
   }catch{}
   let referrerHost='';
   try{if(document.referrer)referrerHost=new URL(document.referrer).hostname.replace(/^www\./,'').slice(0,180)}catch{}
   return {source:classifySource(referrerHost),utm_source:'',utm_medium:'',utm_campaign:''};
  };
  const visitorId=getId('mrsa_visitor_id',window.localStorage);
  const sessionId=getId('mrsa_session_id',window.sessionStorage);
  const attribution=getAttribution();
  const recordWhatsAppClick=(target='whatsapp_link')=>{
   if(!supabase)return;
   return supabase.from('website_events').insert({visitor_id:visitorId,session_id:sessionId,event_type:'whatsapp_click',path:window.location.pathname.slice(0,300),target:String(target).slice(0,120),traffic_source:attribution.source,utm_source:attribution.utm_source||null,utm_medium:attribution.utm_medium||null,utm_campaign:attribution.utm_campaign||null}).then(({error})=>{if(error)console.warn('WhatsApp click tracking is not enabled yet:',error.message)});
  };
  window.mrsaTrackWhatsAppClick=recordWhatsAppClick;
  const recordCallClick=(target='phone_link')=>{
   if(!supabase)return;
   return supabase.from('website_events').insert({visitor_id:visitorId,session_id:sessionId,event_type:'call_click',path:window.location.pathname.slice(0,300),target:String(target).slice(0,120),traffic_source:attribution.source,utm_source:attribution.utm_source||null,utm_medium:attribution.utm_medium||null,utm_campaign:attribution.utm_campaign||null}).then(({error})=>{if(error)console.warn('Call click tracking is not enabled yet:',error.message)});
  };
  window.mrsaTrackCallClick=recordCallClick;
  const onDocumentClick=event=>{
   const link=event.target?.closest?.('a[href]');
   if(!link)return;
   if(String(link.getAttribute('href')||'').toLowerCase().startsWith('tel:'))recordCallClick(link.dataset.trackTarget||'website_call_link');
   try{const host=new URL(link.href,window.location.href).hostname.toLowerCase();if(/(^|\.)wa\.me$|whatsapp\.com$/.test(host))recordWhatsAppClick(link.dataset.trackTarget||'website_whatsapp_link')}catch{}
  };
  document.addEventListener('click',onDocumentClick,true);
  // Count only time while the visitor's browser tab is visible.
  const engagementStartedAt = new Date();
  let activeMilliseconds = 0;
  let visibleSince = document.visibilityState === 'visible' ? Date.now() : null;
  let engagementSaved = false;
  const stopVisiblePeriod = () => { if (visibleSince !== null) { activeMilliseconds += Math.max(0, Date.now() - visibleSince); visibleSince = null; } };
  const onVisibilityChange = () => { if (document.visibilityState === 'visible') { if (visibleSince === null) visibleSince = Date.now(); } else stopVisiblePeriod(); };
  const saveEngagement = () => {
   if (engagementSaved) return;
   stopVisiblePeriod();
   const seconds = Math.min(86400, Math.round(activeMilliseconds / 1000));
   engagementSaved = true;
   if (seconds < 2) return;
   supabase.from('website_engagements').insert({ visitor_id: visitorId, session_id: sessionId, path: location.pathname.slice(0, 300), engaged_seconds: seconds, engaged_at: engagementStartedAt.toISOString() }).then(({ error }) => { if (error) console.warn('Website engagement tracking is not enabled yet:', error.message); });
  };
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', saveEngagement);
  try{
   const referrerHost=document.referrer?new URL(document.referrer).hostname.replace(/^www\./,'').slice(0,180):null;
   const agent=navigator.userAgent||'';
   const deviceType=/ipad|tablet/i.test(agent)?'Tablet':/mobile|android|iphone/i.test(agent)?'Mobile':'Desktop';
   supabase.from('website_page_views').insert({visitor_id:visitorId,session_id:sessionId,path:location.pathname.slice(0,300),referrer_host:referrerHost,traffic_source:attribution.source,device_type:deviceType,utm_source:attribution.utm_source||null,utm_medium:attribution.utm_medium||null,utm_campaign:attribution.utm_campaign||null}).then(({error})=>{if(error)console.warn('Website visitor tracking is not enabled yet:',error.message)});
  }catch(error){console.warn('Website visitor tracking unavailable:',error)}
  return()=>{
   saveEngagement();
   document.removeEventListener('visibilitychange', onVisibilityChange);
   window.removeEventListener('pagehide', saveEngagement);
   document.removeEventListener('click',onDocumentClick,true);
   if(window.mrsaTrackWhatsAppClick===recordWhatsAppClick)delete window.mrsaTrackWhatsAppClick;
   if(window.mrsaTrackCallClick===recordCallClick)delete window.mrsaTrackCallClick;
  };
 },[location.pathname,ready,user?.email]);

 const logout=async()=>{await supabase.auth.signOut();navigate('/')}
 if(!configured)return <SetupNotice/>
 if(!ready)return <div className="loading">Loading MrSa Properties…</div>
 return <><Header user={user} profile={profile} onSignOut={logout}/><PropertyAssistant/><a className="mrsa-floating-whatsapp" href="https://wa.me/918838037689?text=Hello%20MrSa%20Properties%2C%20I%20would%20like%20property%20assistance." target="_blank" rel="noopener noreferrer" aria-label="Chat with MrSa Properties on WhatsApp" data-track-target="floating_whatsapp"><MessageCircle size={19}/><span>WhatsApp Enquiry</span></a><main><Suspense fallback={<div className="loading">Loading page…</div>}><Routes><Route path="/" element={<HomePage/>}/><Route path="/about" element={<AboutPage/>}/><Route path="/contact-us" element={<ContactUsPage/>}/><Route path="/properties" element={<PropertiesPage/>}/><Route path="/locality-prices" element={<LocalityPriceDirectory/>}/><Route path="/road-discovery" element={<Navigate to="/locality-prices" replace/>}/><Route path="/properties-in/:locationSlug" element={<LocalityLandingPage/>}/><Route path="/saved" element={<SavedPropertiesPage/>}/><Route path="/videos" element={<VideosPage/>}/><Route path="/careers" element={<CareersPage/>}/><Route path="/channel-partners" element={<ChannelPartnersPage/>}/><Route path="/agent-network" element={<AgentNetworkPage user={user} profile={profile}/>}/><Route path="/admin/agent-applications" element={<Protected user={user} profile={profile} ready={ready} admin><AgentNetworkPage user={user} profile={profile}/></Protected>}/><Route path="/admin/customer-reviews" element={<Protected user={user} profile={profile} ready={ready} admin><AdminCustomerReviewsPage/></Protected>}/><Route path="/loan-assistance" element={<LoanAssistancePage/>}/><Route path="/blog" element={<BlogPage/>}/><Route path="/blog/:slug" element={<BlogPage/>}/><Route path="/enquire/:id" element={<PropertyEnquiryPage/>}/><Route path="/property/:id" element={<PropertyPage/>}/><Route path="/login" element={<AuthPage mode="login" onAuth={()=>navigate('/dashboard')}/>}/><Route path="/forgot-password" element={<ForgotPasswordPage/>}/><Route path="/reset-password" element={<ResetPasswordPage/>}/><Route path="/register" element={<AuthPage mode="register" onAuth={()=>navigate('/login')}/>}/><Route path="/post" element={<Protected user={user}><PostPage user={user} profile={profile}/></Protected>}/><Route path="/dashboard" element={<Protected user={user}><Dashboard user={user} profile={profile}/></Protected>}/><Route path="/admin" element={<Protected user={user} profile={profile} ready={ready} admin><AdminPage user={user}/></Protected>}/><Route path="/admin/blog" element={<Protected user={user} profile={profile} ready={ready} admin><AdminBlogPage/></Protected>}/><Route path="/admin/plot-inventory" element={<Protected user={user} profile={profile} ready={ready} admin><PlotInventoryPage/></Protected>}/><Route path="/admin/trust" element={<Protected user={user} profile={profile} ready={ready} admin><ListingTrustPage/></Protected>}/><Route path="/admin/analytics" element={<Protected user={user} profile={profile} ready={ready} admin><AdminAnalyticsPage/></Protected>}/><Route path="/admin/database-health" element={<Protected user={user} profile={profile} ready={ready} admin><DatabaseHealthPage/></Protected>}/><Route path="/admin/website-visitors" element={<Protected user={user} profile={profile} ready={ready} admin><WebsiteVisitorsPage/></Protected>}/><Route path="/admin/traffic-sources" element={<Protected user={user} profile={profile} ready={ready} admin><MarketingPage/></Protected>}/><Route path="/admin/social/facebook" element={<Navigate to="/admin/facebook" replace/>}/><Route path="/admin/social/instagram" element={<Navigate to="/admin/instagram" replace/>}/><Route path="/admin/social/youtube" element={<Navigate to="/admin/youtube" replace/>}/><Route path="/admin/social/vlog" element={<Navigate to="/admin/vlog" replace/>}/><Route path="/admin/social" element={<Protected user={user} profile={profile} ready={ready} admin><SocialMediaMarketingPage user={user}/></Protected>}/><Route path="/admin/blog-social" element={<Protected user={user} profile={profile} ready={ready} admin><BlogSocialDashboardPage/></Protected>}/><Route path="/admin/facebook" element={<Protected user={user} profile={profile} ready={ready} admin><FacebookPublishingPage/></Protected>}/><Route path="/admin/instagram" element={<Protected user={user} profile={profile} ready={ready} admin><InstagramPublishingPage/></Protected>}/><Route path="/admin/youtube" element={<Protected user={user} profile={profile} ready={ready} admin><YouTubeManagerPage user={user}/></Protected>}/><Route path="/admin/youtube-leads" element={<Protected user={user} profile={profile} ready={ready} admin><YouTubeCommentLeadsPage/></Protected>}/><Route path="/admin/facebook-leads" element={<Protected user={user} profile={profile} ready={ready} admin><FacebookCommentLeadsPage/></Protected>}/><Route path="/admin/instagram-leads" element={<Protected user={user} profile={profile} ready={ready} admin><InstagramCommentLeadsPage/></Protected>}/><Route path="/admin/vlog" element={<Protected user={user} profile={profile} ready={ready} admin><DailyContentPage/></Protected>}/><Route path="/admin/daily-content" element={<Navigate to="/admin/vlog" replace/>}/><Route path="/admin/social-automation" element={<Navigate to="/admin/social" replace/>}/><Route path="/admin/loan-enquiries" element={<Protected user={user} profile={profile} ready={ready} admin><AdminLoanEnquiriesPage/></Protected>}/><Route path="/crm" element={<Protected user={user} profile={profile} staff><CRMPage user={user} profile={profile}/></Protected>}/><Route path="/activity" element={<Protected user={user} profile={profile} ready={ready} admin><ActivityLogPage/></Protected>}/><Route path="/disclaimer" element={<LegalPages/>}/><Route path="/privacy-policy" element={<LegalPages/>}/><Route path="/terms-and-conditions" element={<LegalPages/>}/><Route path="/pricing-policy" element={<LegalPages/>}/><Route path="/refund-policy" element={<LegalPages/>}/><Route path="/contact" element={<LegalPages/>}/><Route path="/buyer-safety" element={<LegalPages/>}/><Route path="/partners" element={<Protected user={user} profile={profile} partner><PartnersPage user={user} profile={profile}/></Protected>}/><Route path="*" element={<div className="section"><h1>Page not found</h1><Link to="/">Return home</Link></div>}/></Routes></Suspense></main><footer className="site-footer"><div className="footer-identity"><div className="footer-brand">MrSa Properties</div><p>Build assets • Grow wealth • Create your future</p></div><div className="footer-legal-notes"><p className="tiny">Property information is user-submitted. Verify title, approvals and legal documents independently before any transaction.</p><p className="tiny">A per-sq.ft. rate is indicative only; ask the seller to confirm the total price, exact plot area and current availability.</p></div><section className="footer-channel-promo" aria-label="Follow MrSa Properties on WhatsApp"><div><strong>MrSa Properties Updates</strong><p>Get new property listings, plot offers and site-visit updates directly on WhatsApp.</p></div><a href="https://whatsapp.com/channel/0029VbAHssg1Hsq3SeGz9Q04" target="_blank" rel="noopener noreferrer"><MessageCircle size={16}/> Follow our Channel <span aria-hidden="true">→</span></a></section><nav className="footer-social-links" aria-label="Social media"><a href="https://www.facebook.com/profile.php?id=61574513657975" target="_blank" rel="noopener noreferrer" aria-label="MrSa Properties on Facebook"><Facebook size={18} aria-hidden="true"/><span>Facebook</span></a><a href="https://www.instagram.com/mrsa_wealth_properties/" target="_blank" rel="noopener noreferrer" aria-label="MrSa Properties on Instagram"><Instagram size={18} aria-hidden="true"/><span>Instagram</span></a><a href="https://youtube.com/@mrsa_wealth_properties" target="_blank" rel="noopener noreferrer" aria-label="MrSa Wealth Properties on YouTube"><Youtube size={18} aria-hidden="true"/><span>YouTube</span></a><a href="https://wa.me/918838037689" target="_blank" rel="noopener noreferrer" aria-label="Chat with MrSa Properties on WhatsApp"><MessageCircle size={18} aria-hidden="true"/><span>WhatsApp</span></a></nav><nav className="footer-policy-links" aria-label="Legal and policy links"><Link to="/about"><Info size={15} aria-hidden="true"/>About Us</Link><Link to="/disclaimer"><Info size={15} aria-hidden="true"/>Disclaimer</Link><Link to="/privacy-policy"><ShieldCheck size={15} aria-hidden="true"/>Privacy Policy</Link><Link to="/terms-and-conditions"><Scale size={15} aria-hidden="true"/>Terms &amp; Conditions</Link><Link to="/pricing-policy"><IndianRupee size={15} aria-hidden="true"/>Pricing Policy</Link><Link to="/refund-policy"><ReceiptText size={15} aria-hidden="true"/>Refund Policy</Link><Link to="/contact"><Headset size={15} aria-hidden="true"/>Contact &amp; Grievance</Link><Link to="/buyer-safety"><UserCheck size={15} aria-hidden="true"/>Buyer Safety</Link></nav><span className="footer-copyright">© {new Date().getFullYear()} MrSa Properties</span></footer></>
}