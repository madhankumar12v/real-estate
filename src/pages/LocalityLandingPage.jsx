import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MapPin, ArrowUpRight, ShieldCheck, FileText } from 'lucide-react'
import { supabase } from '../lib/supabase'
import PropertyCard from '../components/PropertyCard'
import { fetchPlotAvailability, isListingAvailable } from '../lib/plotAvailability'

const LOCATIONS = {
  vellore: 'Vellore',
  katpadi: 'Katpadi',
  gudiyatham: 'Gudiyatham',
  ranipet: 'Ranipet',
  arcot: 'Arcot',
  anaicut: 'Anaicut',
  walajah: 'Walajah',
  sholinghur: 'Sholinghur',
  ambur: 'Ambur',
  arni: 'Arni',
  chennai: 'Chennai',
  vaniyambadi: 'Vaniyambadi'
}

const PROPERTY_TYPES = [
  { label: 'Residential plots', type: 'Plot' },
  { label: 'Land', type: 'Land' },
  { label: 'Commercial property', type: 'Commercial' },
  { label: 'Villas', type: 'Villa' },
  { label: 'Apartments', type: 'Apartment' },
  { label: 'Independent houses', type: 'Independent House' }
]

function updateMeta(attribute, key, content) {
  let element = document.querySelector(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

export function LocalityLinks() {
  const [available,setAvailable] = useState([])
  useEffect(() => {
    let active = true
    if (!supabase) return () => { active = false }
    supabase.from('listings').select('city,locality').eq('status','approved').limit(2000).then(({data,error}) => {
      if (!active || error) return
      const rows = data || []
      const matches = Object.entries(LOCATIONS).filter(([,name]) => rows.some(row =>
        String(row.city || '').trim().toLowerCase() === name.toLowerCase() ||
        String(row.locality || '').toLowerCase().includes(name.toLowerCase())
      ))
      setAvailable(matches)
    })
    return () => { active = false }
  }, [])
  if (!available.length) return null
  return <section className="section locality-links-section">
    <div className="section-heading"><div><span className="eyebrow">EXPLORE BY LOCATION</span><h2>Properties across our service areas</h2><p className="muted">Only towns with admin-approved listings are shown.</p></div></div>
    <nav className="locality-location-list" aria-label="Explore properties by location">{available.map(([slug,name]) => <Link className="locality-location-link" key={slug} to={'/properties-in/'+slug}><MapPin size={16} aria-hidden="true"/><span>{name}</span></Link>)}</nav>
  </section>
}

export default function LocalityLandingPage() {
  const { locationSlug } = useParams()
  const locationName = LOCATIONS[locationSlug]
  const [properties,setProperties] = useState([])
  const [activeLocationSlugs,setActiveLocationSlugs] = useState([])
  const [availabilityCounts,setAvailabilityCounts] = useState({ available: 0, soldOut: 0 })
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')

  useEffect(() => {
    let active = true
    if (!supabase) return () => { active = false }
    supabase.from('listings').select('city,locality').eq('status','approved').limit(2000).then(({data,error}) => {
      if (!active || error) return
      const rows = data || []
      setActiveLocationSlugs(Object.entries(LOCATIONS).filter(([,name]) => rows.some(row =>
        String(row.city || '').trim().toLowerCase() === name.toLowerCase() ||
        String(row.locality || '').toLowerCase().includes(name.toLowerCase())
      )).map(([slug]) => slug))
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    if (!locationName || !supabase) {
      setLoading(false)
      setError(locationName ? 'Property listings are temporarily unavailable.' : 'Location not found.')
      return () => { active = false }
    }

    // Match the city field exactly and allow the locality field to contain the
    // town name (for example, "Kaniyambadi, Vellore").
    const pattern = locationName.replace(/[,%()]/g,'')
    supabase.from('listings').select('*, images:listing_images(url)').eq('status','approved')
      .or('city.ilike.'+pattern+',locality.ilike.%'+pattern+'%')
      .order('created_at',{ascending:false}).limit(1000)
      .then(async({data, error:queryError}) => {
        if (!active) return
        if (queryError) setError('We could not load property listings right now. Please try again shortly.')
        else {
          const rows=data||[]
          const inventory=await fetchPlotAvailability(rows)
          if(!active)return
          const availableRows=rows.filter(item=>isListingAvailable(item,inventory))
          const soldOutRows=rows.filter(item=>{
            if(item.property_type==='Plot'){
              const stock=inventory[item.id]
              return Boolean(stock && Number(stock.total_count)>0 && Number(stock.available_count)===0 && Number(stock.reserved_count||0)===0 && Number(stock.sold_count||0)>0)
            }
            return String(item.availability_status||'available').toLowerCase()==='sold'
          })
          setAvailabilityCounts({available:availableRows.length,soldOut:soldOutRows.length})
          setProperties(availableRows.map(item=>({...item,images:item.images?.map(image=>image.url)||[],plotAvailability:inventory[item.id]||null})).slice(0,24))
        }
        setLoading(false)
      })
    return () => { active = false }
  }, [locationName])

  useEffect(() => {
    if (!locationName) return
    const canonical = window.location.origin + '/properties-in/' + locationSlug
    const hasPlots = properties.some(property => String(property.property_type || '').toLowerCase().includes('plot'))
    const typeNames = [...new Set(properties.map(property => String(property.property_type || '').trim()).filter(Boolean))]
    const title = (hasPlots ? 'Plots for Sale in ' : 'Properties for Sale in ') + locationName + ' | MrSa Properties'
    const description = properties.length
      ? 'Find plots and properties for sale in ' + locationName + ', Tamil Nadu. Compare current ' + (typeNames.length ? typeNames.join(', ').toLowerCase() : 'property') + ' listings, locations and photos with MrSa Properties.'
      : 'Looking for plots or property for sale in ' + locationName + ', Tamil Nadu? Contact MrSa Properties with your preferred area, property type and budget for current listing information.'
    document.title = title
    updateMeta('name', 'description', description)
    updateMeta('name', 'robots', 'index,follow')
    updateMeta('property', 'og:site_name', 'MrSa Properties')
    updateMeta('property', 'og:url', canonical)
    updateMeta('property', 'og:title', title)
    updateMeta('property', 'og:description', description)
    updateMeta('name', 'twitter:title', title)
    updateMeta('name', 'twitter:description', description)
    let canonicalLink = document.querySelector('link[rel="canonical"]')
    if (!canonicalLink) {
      canonicalLink = document.createElement('link')
      canonicalLink.setAttribute('rel', 'canonical')
      document.head.appendChild(canonicalLink)
    }
    canonicalLink.setAttribute('href', canonical)
  }, [locationName, locationSlug, properties])

  if (!locationName) return <section className="section page-section"><h1>Location not found</h1><Link className="btn btn-primary" to="/properties">Browse properties</Link></section>

  const propertySearch = type => '/properties?city=' + encodeURIComponent(locationName) + (type ? '&type=' + encodeURIComponent(type) : '')
  const faqs = [
    ['How can I find plots for sale in ' + locationName + '?', 'Browse the current admin-reviewed listings on this page, compare the available details and contact the listed owner or representative to ask questions or arrange a site visit.'],
    ['Are properties listed on MrSa Properties legally verified?', 'Listings are reviewed before publication, but this is not a legal certification of ownership, title, approvals or encumbrances. Independently verify all records with the relevant authorities and a qualified property lawyer.'],
    ['Which documents should I check before buying land?', 'Ask for and independently verify the title chain, Patta, Chitta, Encumbrance Certificate, survey records, FMB sketch, applicable layout or building approvals and legal access. Requirements vary by property.'],
    ['Can I request a site visit?', 'Yes. Open a property listing and use its enquiry option to contact the owner or listed representative and discuss a suitable visit.']
  ]

  const propertyTypeSummary = PROPERTY_TYPES
    .map(item => ({ ...item, count: properties.filter(property => property.property_type === item.type).length }))
    .filter(item => item.count > 0)

  useEffect(() => {
    if (!locationName) return
    const canonical = window.location.origin + '/properties-in/' + locationSlug
    const schema = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': canonical + '#webpage',
          url: canonical,
          name: 'Plots & Properties for Sale in ' + locationName + ' | MrSa Properties',
          description: 'Explore currently available, admin-reviewed property listings in ' + locationName + ', Tamil Nadu, with MrSa Properties, Your Local Property Guide.',
          inLanguage: 'en-IN',
          isPartOf: { '@id': window.location.origin + '/#website' },
          mainEntity: {
            '@type': 'ItemList',
            name: 'Available properties in ' + locationName,
            numberOfItems: properties.length,
            itemListElement: properties.map((property, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: property.title || 'Property in ' + locationName,
              url: window.location.origin + '/property/' + encodeURIComponent(property.id)
            }))
          }
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: window.location.origin + '/' },
            { '@type': 'ListItem', position: 2, name: 'Properties', item: window.location.origin + '/properties' },
            { '@type': 'ListItem', position: 3, name: locationName, item: canonical }
          ]
        }
      ]
    }
    let node = document.getElementById('mrsa-locality-jsonld')
    if (!node) {
      node = document.createElement('script')
      node.id = 'mrsa-locality-jsonld'
      node.type = 'application/ld+json'
      document.head.appendChild(node)
    }
    node.textContent = JSON.stringify(schema).replace(/</g, '\\u003c')
    return () => node.remove()
  }, [locationName, locationSlug, properties])

  return <section className="section page-section locality-landing-page">
    <nav className="locality-breadcrumb" aria-label="Breadcrumb">
      <Link to="/">Home</Link><span aria-hidden="true">/</span><Link to="/properties">Properties</Link><span aria-hidden="true">/</span><span aria-current="page">{locationName}</span>
    </nav>

    <header className="locality-page-intro">
      <span className="eyebrow"><MapPin size={14} aria-hidden="true"/> MRSA PROPERTIES · YOUR LOCAL PROPERTY GUIDE</span>
      <h1>Plots & Properties for Sale in {locationName}</h1>
      <p>Looking for property opportunities in {locationName}, Tamil Nadu? Explore admin-reviewed residential plots, land, houses, villas, apartments and commercial listings from MrSa Properties. Review the available property details, photos and asking information, then contact the listed owner or representative to discuss your requirements.</p>
      <p className="locality-page-disclaimer">Our listing review is a publication check, not a certification of title, ownership, approvals or legal status. Buyers should independently verify documents, approvals, access and current availability before making a decision.</p>
      <div className="locality-trust-points">
        <span><ShieldCheck size={16}/> Listings reviewed before publication</span>
        <span><FileText size={16}/> Independent document checks encouraged</span>
      </div>
      <div className="locality-page-actions">
        <Link className="btn btn-primary" to={propertySearch('')}>Browse properties in {locationName} <ArrowUpRight size={16}/></Link>
        <Link className="btn btn-outline" to="/buyer-safety">Buyer safety guide</Link>
      </div>
    </header>

    <section className="locality-type-section" aria-labelledby="locality-types-title">
      <div className="section-heading"><div><span className="eyebrow">EXPLORE PROPERTY TYPES</span><h2 id="locality-types-title">Find a property in {locationName}</h2><p className="muted">Choose the property category that matches your requirement.</p></div></div>
      <div className="locality-type-grid">
        {PROPERTY_TYPES.map(item => <Link key={item.type} to={propertySearch(item.type)}>{item.label}<ArrowUpRight size={14}/></Link>)}
      </div>
      {!loading && !error && <div className="locality-inventory-summary" aria-label={'Listing availability counts in ' + locationName}>
        <p><strong>{availabilityCounts.available}</strong> available listings <span aria-hidden="true">·</span> <strong>{availabilityCounts.soldOut}</strong> sold-out listings</p>
      </div>}
      {!loading && !error && propertyTypeSummary.length > 0 && <div className="locality-inventory-summary" aria-label={'Available property categories in ' + locationName}>
        <p><strong>{properties.length}</strong> currently available {properties.length === 1 ? 'listing' : 'listings'} shown in this locality snapshot:</p>
        <ul>{propertyTypeSummary.map(item => <li key={item.type}><span>{item.label}</span><strong>{item.count}</strong></li>)}</ul>
      </div>}
    </section>

    <section className="locality-listings-section" aria-labelledby="locality-listings-title">
      {loading ? <div className="loading">Loading properties in {locationName}…</div> : error ? <div className="empty"><p>{error}</p><Link className="btn btn-primary" to="/properties">Browse all properties</Link></div> : properties.length ? <>
        <div className="section-heading"><div><span className="eyebrow">CURRENT OPPORTUNITIES</span><h2 id="locality-listings-title">Available properties in {locationName}</h2><p className="muted">Explore the latest listings currently shown as available. Confirm status and details with the owner or representative.</p></div><Link className="text-link" to={propertySearch('')}>View all properties →</Link></div>
        <div className="property-grid">{properties.map(property => <PropertyCard key={property.id} p={property} plotAvailability={property.plotAvailability}/>)}</div>
      </> : <div className="empty"><h2>No currently available listings in {locationName}</h2><p>Browse all property opportunities or tell our team your preferred area and budget.</p><Link className="btn btn-primary" to="/properties">Browse all properties</Link></div>}
    </section>

    <section className="locality-guidance-section" aria-labelledby="locality-search-guide-title">
      <div>
        <span className="eyebrow">LOCAL PROPERTY BUYING GUIDE</span>
        <h2 id="locality-search-guide-title">How to compare properties in {locationName}</h2>
        <p>When comparing a plot, land parcel or home in {locationName}, start with the exact locality and survey details rather than relying on a broad town name alone. Check the site location in person, confirm the road access and measure the usable area against the records shared by the seller.</p>
        <p>Compare the asking price with other properties that have similar location, property type, size and access. Ask what is included in the quoted price, whether any development or maintenance charges apply, and whether the availability shown online is still current.</p>
        <p>Before paying an advance, independently verify the title chain, Patta, Chitta, Encumbrance Certificate, survey and FMB records, applicable approvals and legal access with the relevant authorities and a qualified property lawyer. MrSa's publication review is not a legal certification.</p>
      </div>
      <div className="locality-resource-links">
        <Link to={propertySearch('Plot')}>View plots in {locationName} <ArrowUpRight size={14}/></Link>
        <Link to={propertySearch('Land')}>View land listings in {locationName} <ArrowUpRight size={14}/></Link>
        <Link to="/buyer-safety">Open the buyer document checklist <ArrowUpRight size={14}/></Link>
      </div>
    </section>

    <section className="locality-guidance-section" aria-labelledby="locality-guidance-title">
      <div><span className="eyebrow">BUY WITH CLARITY</span><h2 id="locality-guidance-title">Property guidance for {locationName} buyers</h2><p>Take time to compare the property location, land or built-up area, asking price, access and the documents relevant to the transaction. Request copies of records and verify them independently before paying an advance or signing an agreement.</p></div>
      <div className="locality-resource-links">
        <Link to="/buyer-safety">Read the 10-point buyer safety checklist <ArrowUpRight size={14}/></Link>
        <Link to="/blog">Explore property guides and document awareness <ArrowUpRight size={14}/></Link>
        <Link to="/loan-assistance">Learn about property loan assistance <ArrowUpRight size={14}/></Link>
      </div>
    </section>

    <section className="locality-related-areas" aria-labelledby="locality-related-areas-title">
      <div className="section-heading"><div><span className="eyebrow">EXPLORE MORE LOCATIONS</span><h2 id="locality-related-areas-title">More property areas served by MrSa</h2><p className="muted">Explore our other service areas across Vellore region and Tamil Nadu.</p></div></div>
      <nav className="locality-location-list" aria-label="Other MrSa property service areas">
        {Object.entries(LOCATIONS).filter(([slug]) => slug !== locationSlug && activeLocationSlugs.includes(slug)).map(([slug, name]) => <Link className="locality-location-link" key={slug} to={'/properties-in/' + slug}><MapPin size={16} aria-hidden="true"/><span>{name}</span></Link>)}
      </nav>
    </section>

    <section className="locality-faq-section" aria-labelledby="locality-faq-title">
      <div className="section-heading"><div><span className="eyebrow">HELPFUL ANSWERS</span><h2 id="locality-faq-title">Buying property in {locationName} – FAQs</h2></div></div>
      <div className="locality-faq-list">{faqs.map(([question,answer]) => <details className="locality-faq-item" key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
    </section>

    <div className="blog-cta locality-page-cta"><div><h2>Looking for a property in {locationName}?</h2><p>Share your preferred property type, area and budget. Our team can help you explore relevant available listings.</p></div><Link className="btn btn-primary" to="/contact">Contact MrSa Properties</Link></div>
  </section>
}
