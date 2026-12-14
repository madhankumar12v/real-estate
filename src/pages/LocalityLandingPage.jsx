import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { supabase } from '../lib/supabase'
import PropertyCard from '../components/PropertyCard'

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
  vaniyambadi: 'Vaniyambadi'
}

export function LocalityLinks() {
  const [available, setAvailable] = useState([])
  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.from('listings').select('city,locality').eq('status','approved').then(({data,error}) => {
      if (!active || error) return
      const rows = data || []
      setAvailable(Object.entries(LOCATIONS).filter(([,name]) =>
        rows.some(row => [row.city,row.locality].some(value => String(value || '').toLocaleLowerCase('en-IN').includes(name.toLocaleLowerCase('en-IN'))))
      ))
    })
    return () => { active = false }
  }, [])
  if (!available.length) return null
  return <section className="section locality-links-section">
    <div className="section-heading"><div><span className="eyebrow">EXPLORE BY LOCATION</span><h2>Properties across our service areas</h2><p className="muted">Browse approved property listings in towns where we currently have opportunities.</p></div></div>
    <nav className="locality-location-list" aria-label="Explore properties by location">{available.map(([slug,name]) => <Link className="locality-location-link" key={slug} to={'/properties-in/'+slug}><MapPin size={16} aria-hidden="true"/><span>{name}</span></Link>)}</nav>
  </section>
}

export default function LocalityLandingPage() {
  const { locationSlug } = useParams()
  const locationName = LOCATIONS[locationSlug]
  const [properties,setProperties] = useState([])
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  useEffect(() => {
    let active = true
    if (!locationName || !supabase) {
      setLoading(false)
      setError(locationName ? 'Property listings are temporarily unavailable.' : 'Location not found.')
      return () => { active = false }
    }
    const pattern = locationName.replace(/[,%()]/g,'')
    supabase.from('listings').select('*, images:listing_images(url)').eq('status','approved')
      .or('city.ilike.%'+pattern+'%,locality.ilike.%'+pattern+'%')
      .order('created_at',{ascending:false}).limit(24)
      .then(({data, error:queryError}) => {
        if (!active) return
        if (queryError) setError('We could not load property listings right now. Please try again shortly.')
        else setProperties((data || []).map(item => ({...item,images:item.images?.map(image => image.url) || []})))
        setLoading(false)
      })
    return () => { active = false }
  }, [locationName])
  useEffect(() => {
    if (!locationName) return
    document.title = 'Properties for Sale in '+locationName+' | MrSa Properties'
    const meta = document.querySelector('meta[name="description"]')
    if (meta) meta.content = 'Explore approved plots, land, homes and other properties for sale in '+locationName+'. View current listings and enquire with MrSa Properties.'
  }, [locationName])
  if (!locationName) return <section className="section page-section"><h1>Location not found</h1><Link className="btn btn-primary" to="/properties">Browse properties</Link></section>
  return <section className="section page-section locality-landing-page">
    <span className="eyebrow">MRSA PROPERTIES · LOCAL PROPERTY GUIDE</span>
    <h1>Properties for Sale in {locationName}</h1>
    <p className="muted">Explore admin-reviewed property opportunities in {locationName}, Tamil Nadu. Browse available listings, compare property details and contact us to discuss a suitable option.</p>
    <p className="muted">MrSa Properties focuses on property purchases, including plots, land, homes and commercial opportunities. Please independently verify ownership, approvals, documents and current availability before making a decision.</p>
    {loading ? <div className="loading">Loading properties in {locationName}…</div> : error ? <div className="empty"><p>{error}</p><Link className="btn btn-primary" to="/properties">Browse all properties</Link></div> : properties.length ? <><div className="section-heading"><div><h2>Current approved listings in {locationName}</h2><p className="muted">{properties.length} {properties.length === 1 ? 'property' : 'properties'} shown</p></div></div><div className="property-grid">{properties.map(property => <PropertyCard key={property.id} p={property}/>)}</div></> : <div className="empty"><h2>No current listings in {locationName}</h2><p>Browse all available properties or contact us with your preferred area and budget.</p><Link className="btn btn-primary" to="/properties">Browse all properties</Link></div>}
    <div className="blog-cta"><div><h2>Looking for a property in {locationName}?</h2><p>Send us your preferred area and budget. We can help you check suitable available listings.</p></div><Link className="btn btn-primary" to="/contact">Contact MrSa Properties</Link></div>
  </section>
}
