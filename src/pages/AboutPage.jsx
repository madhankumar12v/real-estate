import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, ShieldCheck, Search, MessageCircle, FileCheck, Users, Home, Phone } from 'lucide-react'

const serviceAreas = ['Vellore', 'Katpadi', 'Gudiyatham', 'Ranipet', 'Arcot', 'Anaicut', 'Walajah', 'Sholinghur', 'Ambur', 'Arni']

export default function AboutPage() {
  useEffect(() => {
    const previousTitle = document.title
    document.title = 'About MrSa Properties | Your Local Property Guide in Vellore'
    let description = document.querySelector('meta[name="description"]')
    const created = !description
    if (!description) {
      description = document.createElement('meta')
      description.setAttribute('name', 'description')
      document.head.appendChild(description)
    }
    const previousDescription = description.getAttribute('content')
    description.setAttribute('content', 'Get to know MrSa Properties, your local property guide for discovering plots, land, homes and commercial property opportunities in Vellore and nearby towns.')
    return () => {
      document.title = previousTitle
      if (created) description.remove()
      else if (previousDescription !== null) description.setAttribute('content', previousDescription)
    }
  }, [])

  return (
    <main className="about-page">
      <section className="about-hero">
        <div className="about-hero-copy">
          <span className="eyebrow">Your Local Property Guide</span>
          <h1>About MrSa Properties</h1>
          <p className="about-lead">Helping people discover property opportunities and take informed next steps across Vellore and nearby towns.</p>
          <div className="about-actions">
            <Link className="btn btn-primary" to="/properties">Explore Properties <ArrowRight size={16}/></Link>
            <a className="btn btn-ghost" href="https://wa.me/918838037689?text=Hello%20MrSa%20Properties%2C%20I%20would%20like%20property%20guidance."><MessageCircle size={16}/> Talk to our team</a>
          </div>
        </div>
        <div className="about-hero-mark" aria-hidden="true"><Home size={54}/><span>Build assets</span><span>Grow wealth</span><span>Create your future</span></div>
      </section>

      <section className="about-intro about-section">
        <span className="eyebrow">Who we are</span>
        <h2>A local guide for your property journey</h2>
        <p>MrSa Properties is a property discovery and guidance platform focused on purchase opportunities such as plots, land, homes and commercial spaces. We help buyers explore available listings and connect with the owner or listed representative. We also provide a place for property owners and selected property partners to submit opportunities for review.</p>
        <p>Our aim is to make the first steps clearer: understand the location, review the property information, ask questions and arrange a visit before making a decision.</p>
      </section>

      <section className="about-values-grid about-section">
        <article className="about-value-card"><span><Search size={22}/></span><h3>Our mission</h3><p>Make property discovery easier with clear information, local context and straightforward enquiry options.</p></article>
        <article className="about-value-card"><span><MapPin size={22}/></span><h3>Our local focus</h3><p>Help people explore property opportunities in Vellore and surrounding towns with local-area context.</p></article>
        <article className="about-value-card"><span><ShieldCheck size={22}/></span><h3>Our approach</h3><p>Review submitted listings before publication and encourage buyers to independently verify every important record.</p></article>
      </section>

      <section className="about-section">
        <div className="about-section-heading"><span className="eyebrow">What we help with</span><h2>Property services and resources</h2><p>Explore the services that match your next step.</p></div>
        <div className="about-service-grid">
          <article><Search size={21}/><h3>Find a property</h3><p>Browse available plots, land, residential and commercial opportunities.</p><Link to="/properties">Browse properties <ArrowRight size={14}/></Link></article>
          <article><Home size={21}/><h3>List a property</h3><p>Property owners can submit details and photos for the team to review before publication.</p><Link to="/register">Submit a property <ArrowRight size={14}/></Link></article>
          <article><FileCheck size={21}/><h3>Buyer guidance</h3><p>Use practical property guides and buyer-safety information when checking a property.</p><Link to="/buyer-safety">View buyer safety <ArrowRight size={14}/></Link></article>
          <article><Users size={21}/><h3>Property network</h3><p>Learn about the separate Property Advisor and Channel Partner opportunities.</p><Link to="/agent-network">Property Advisor <ArrowRight size={14}/></Link></article>
        </div>
      </section>

      <section className="about-section about-process">
        <div className="about-section-heading"><span className="eyebrow">How it works</span><h2>Four simple steps</h2></div>
        <ol>
          <li><b>Explore</b><span>Search by town, locality and property type.</span></li>
          <li><b>Review</b><span>Read the listing details and ask for any information you need.</span></li>
          <li><b>Connect</b><span>Send an enquiry to the owner or listed representative and arrange a visit.</span></li>
          <li><b>Verify before deciding</b><span>Have ownership, title, approvals, measurements and other records independently checked.</span></li>
        </ol>
      </section>

      <section className="about-section about-locations">
        <div><span className="eyebrow">Where we focus</span><h2>Local property opportunities</h2><p>Our current local focus includes Vellore and nearby towns. Availability varies by listing and can change.</p></div>
        <div className="about-location-list">{serviceAreas.map(area => <span key={area}><MapPin size={14}/>{area}</span>)}</div>
      </section>

      <section className="about-trust-note">
        <ShieldCheck size={24}/>
        <div><h2>Clear information. Informed decisions.</h2><p>Listings are reviewed before publication, but this review is not a legal certification or guarantee of ownership, title, approvals, boundaries or availability. Property details may be supplied by owners or representatives. Buyers should verify all records with the relevant authorities and a qualified property lawyer or surveyor before paying an advance or signing an agreement. Loan eligibility and approval are decided only by the lender.</p></div>
      </section>

      <section className="about-contact">
        <div><span className="eyebrow">Start your property journey</span><h2>Tell us what you are looking for.</h2><p>Share your requirement and our team can guide you to the relevant property information.</p></div>
        <div className="about-contact-actions"><a className="btn btn-primary" href="https://wa.me/918838037689?text=Hello%20MrSa%20Properties%2C%20I%20need%20property%20guidance."><MessageCircle size={16}/> WhatsApp 88380 37689</a><a className="about-phone-link" href="tel:8838037689"><Phone size={16}/> Call 88380 37689</a><Link className="about-text-link" to="/contact">Contact details <ArrowRight size={15}/></Link></div>
      </section>
    </main>
  )
}
