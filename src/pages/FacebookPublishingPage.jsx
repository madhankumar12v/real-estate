import { Link } from 'react-router-dom'
import { Facebook, RefreshCw } from 'lucide-react'
import SocialAutomationPage from './SocialAutomationPage'
import PlatformPropertyBreakdown from '../components/PlatformPropertyBreakdown'

export default function FacebookPublishingPage(){
  return <section className="section page-section instagram-publishing-page">
    <div className="instagram-publishing-heading">
      <div>
        <span className="eyebrow">MRSA PROPERTIES · ADMIN</span>
        <h1><Facebook size={27} style={{verticalAlign:'-5px',marginRight:8}}/>Facebook automation</h1>
        <p className="muted">Facebook publishing is fully automated for website-approved properties. Posts follow the automatic 7-day property rotation; no manual post creation or separate social approval is needed.</p>
      </div>
      <div className="instagram-publishing-actions">
        <Link className="btn btn-outline" to="/admin">← Admin dashboard</Link>
      </div>
    </div>
    <SocialAutomationPage propertyManagerOnly />
    <div className="mrsa-platform-breakdowns"><PlatformPropertyBreakdown platform="facebook" /><PlatformPropertyBreakdown platform="instagram" /></div>
    <div className="instagram-setup-note">
      <b>Automatic publishing only</b><br/>
      This page is for monitoring property-wise Facebook and Instagram publishing activity. Manual Facebook post creation, individual queue actions and duplicate post-history panels have been removed. Existing database records are preserved and the automatic publishing workflow is unchanged.
    </div>
  </section>
}
