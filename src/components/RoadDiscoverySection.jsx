import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, IndianRupee, Building2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { money } from '../lib/helpers'
import { fetchPlotAvailability, isListingAvailable } from '../lib/plotAvailability'
import './RoadDiscoverySection.css'

const areaValue = property => property.locality || property.city || 'Location not specified'
const cityValue = property => property.city || ''
const numericRate = property => {
  const value = Number(property.price_per_sqft)
  return Number.isFinite(value) && value > 0 ? value : null
}
const numericSize = property => {
  const value = Number(property.plot_size_sqft ?? property.area_sqft ?? property.plot_area_sqft ?? property.size_sqft)
  return Number.isFinite(value) && value > 0 ? value : null
}
const formatRate = value => '₹' + Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' / sq.ft.'

export default function LocalityPriceDirectory() {
  const [properties, setProperties] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (!supabase) {
      setLoadError('Property database is not configured.')
      setLoading(false)
      return
    }
    let active = true
    const load = async () => {
      const { data, error } = await supabase
        .from('listings')
        .select('*, images:listing_images(url)')
        .eq('status', 'approved')
        .order('created_at', { ascending: false })
        .limit(1000)
      if (!active) return
      if (error) {
        console.error('Locality price directory could not load listings:', error)
        setLoadError('We could not load the latest property listings. Please try again shortly.')
        setLoading(false)
        return
      }
      const rows = data || []
      const inventory = await fetchPlotAvailability(rows)
      if (!active) return
      const available = rows
        .filter(property => isListingAvailable(property, inventory))
        .map(property => ({
          ...property,
          images: property.images?.map(image => image.url) || [],
          plotAvailability: inventory[property.id] || null
        }))
      setProperties(available)
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [])

  const localities = useMemo(() => {
    const groups = new Map()
    properties.forEach(property => {
      const locality = String(areaValue(property)).trim()
      const city = String(cityValue(property)).trim()
      const key = (locality + '|' + city).toLocaleLowerCase()
      if (!groups.has(key)) groups.set(key, { name: locality, city, properties: [] })
      groups.get(key).properties.push(property)
    })
    return [...groups.values()]
      .map(group => {
        const rates = group.properties.map(numericRate).filter(value => value !== null)
        return {
          ...group,
          rates,
          minRate: rates.length ? Math.min(...rates) : null,
          maxRate: rates.length ? Math.max(...rates) : null
        }
      })
      .sort((a, b) => a.name.localeCompare(b.name) || a.city.localeCompare(b.city))
  }, [properties])

  useEffect(() => {
    document.title = 'Explore Properties by Locality & Price per Sq.Ft. | MrSa Properties'
    const description = 'Compare currently available, admin-approved property listings by locality, with live listing counts and asking prices per square foot across Vellore and nearby towns.'
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'description'
      document.head.appendChild(meta)
    }
    meta.content = description
    let canonical = document.querySelector('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.appendChild(canonical)
    }
    canonical.href = window.location.origin + '/locality-prices'
  }, [])

  return (
    <section className="section page-section locality-price-directory" aria-labelledby="locality-price-title">
      <nav className="locality-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Explore by Locality</span>
      </nav>
      <div className="locality-price-intro">
        <span className="eyebrow"><MapPin size={14}/> MRSA PROPERTIES · YOUR LOCAL PROPERTY GUIDE</span>
        <h1 id="locality-price-title">Explore Properties by Locality</h1>
        <p>Compare available properties across Vellore and nearby towns. See how many approved listings are available in each locality and compare the asking price per sq.ft. where the rate has been provided.</p>
      </div>

      <div className="locality-price-summary" aria-live="polite">
        <span><strong>{loading ? '—' : properties.length.toLocaleString('en-IN')}</strong> available approved properties</span>
        <span><strong>{loading ? '—' : localities.length.toLocaleString('en-IN')}</strong> localities with listings</span>
      </div>

      {loading ? (
        <div className="road-discovery-loading">Loading locality-wise property prices…</div>
      ) : loadError ? (
        <div className="road-discovery-empty" role="alert">{loadError}</div>
      ) : localities.length === 0 ? (
        <div className="road-discovery-empty">No currently available approved property listings were found.</div>
      ) : (
        <div className="locality-price-groups">
          {localities.map(group => (
            <article className="locality-price-group" key={group.name + '|' + group.city}>
              <div className="locality-price-group-heading">
                <div className="locality-price-place">
                  <span className="locality-price-icon"><MapPin size={17}/></span>
                  <div><h2>{group.name}</h2>{group.city && group.city.toLocaleLowerCase() !== group.name.toLocaleLowerCase() && <p>{group.city}</p>}</div>
                </div>
                <span className="locality-price-count">{group.properties.length} {group.properties.length === 1 ? 'property' : 'properties'}</span>
              </div>
              <div className="locality-price-range">
                <span>Price per sq.ft.</span>
                <strong>{group.minRate === null ? 'Price not listed' : group.minRate === group.maxRate ? formatRate(group.minRate) : '₹' + group.minRate.toLocaleString('en-IN') + ' – ₹' + group.maxRate.toLocaleString('en-IN') + ' / sq.ft.'}</strong>
                <small>{group.rates.length} of {group.properties.length} listings have a published per-sq.ft. rate</small>
              </div>
              <div className="locality-price-list">
                {group.properties.map(property => {
                  const rate = numericRate(property)
                  const size = numericSize(property)
                  return (
                    <Link className="locality-price-property" to={'/property/' + encodeURIComponent(property.id)} key={property.id}>
                      <span className="locality-price-property-main">
                        <strong>{property.title || 'Property for sale'}</strong>
                        <small><Building2 size={12}/> {property.property_type || 'Property'}{size ? ' · ' + size.toLocaleString('en-IN') + ' sq.ft.' : ''}</small>
                      </span>
                      <span className="locality-price-property-rate">
                        <strong>{rate === null ? 'Price on request' : formatRate(rate)}</strong>
                        <small>{property.price != null ? money(property.price) : 'Total price not listed'}</small>
                      </span>
                      <ArrowRight className="locality-price-arrow" size={16}/>
                    </Link>
                  )
                })}
              </div>
              <Link className="locality-price-view-all" to={'/properties?city=' + encodeURIComponent(group.city || group.name) + '&locality=' + encodeURIComponent(group.name === group.city ? '' : group.name)}>
                View properties in {group.name} <ArrowRight size={14}/>
              </Link>
            </article>
          ))}
        </div>
      )}

      <p className="road-discovery-disclaimer">Prices shown are asking prices supplied in individual listings, not verified market valuations or completed transaction prices. Rates are displayed only when a listing contains a valid price per sq.ft. Confirm the latest price, size, availability, access and documents directly before making a decision.</p>
    </section>
  )
}
