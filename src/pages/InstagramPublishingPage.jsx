import { Instagram, ShieldCheck, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import SocialAutomationPage from './SocialAutomationPage'
import PlatformPropertyBreakdown from '../components/PlatformPropertyBreakdown'

export default function InstagramPublishingPage(){
  return <section className="section page-section instagram-publishing-page">
    <div className="instagram-publishing-heading">
      <div>
        <span className="eyebrow">MRSA PROPERTIES · ADMIN</span>
        <h1><Instagram size={27} style={{verticalAlign:'-5px',marginRight:8}}/>Instagram automation</h1>
        <p className="muted">Approved property listings are published automatically on the 7-day rotation. No separate social-media approval or manual post creation is needed.</p>
      </div>
    </div>
    <div style={{display:'flex',justifyContent:'flex-end',marginBottom:12}}>
      <Link className="btn btn-outline" to="/admin/instagram-leads"><MessageCircle size={15}/> Instagram Comment Leads</Link>
    </div>
    <SocialAutomationPage propertyManagerOnly />
    <PlatformPropertyBreakdown platform="instagram" />
    <div className="instagram-setup-note">
      <b><ShieldCheck size={14} style={{verticalAlign:'-3px'}}/> Publishing safeguards</b><br/>
      Only website admin-approved properties are eligible for automatic publishing. The automation checks the public photo and publishing eligibility before posting. Existing publishing history is retained; this page does not retry or delete old records.
    </div>
  </section>
}
