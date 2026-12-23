import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpDown, MapPin } from 'lucide-react'
import { supabase, configured } from '../lib/supabase'
import './RoadDiscoverySection.css'

const formatRate = value => {
  const rate = Number(value)
  return value == null || value === '' || !Number.isFinite(rate) ? 'Price not updated' : '₹ ' + rate.toLocaleString('en-IN') + ' / sq.ft.'
}
const cleanLabel = (value, fallback) => String(value || '').trim() || fallback

export default function LocalityPriceDirectory() {
  const [listingRows, setListingRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [sortOrder, setSortOrder] = useState('low')

  useEffect(() => {
    document.title = 'Locality-wise Property List & Price per Sq.Ft. | MrSa Properties'
    const description = 'Explore approved property listings and prices by locality and city across Vellore, Arcot, Anaicut, Katpadi and Gudiyatham.'
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.appendChild(meta) }
    meta.content = description
    let canonical = document.querySelector('link[rel="canonical"]')
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical) }
    canonical.href = window.location.origin + '/locality-prices'
  }, [])

  useEffect(() => {
    if (!configured || !supabase) {
      setLoadError('The property database is not configured. Please try again later.')
      setLoading(false)
      return undefined
    }

    let active = true
    const loadApprovedListings = async () => {
      const { data, error } = await supabase
        .from('listings')
        .select('id, title, city, locality, property_type, area_sqft, price_per_sqft, description, availability_status, created_at')
        .eq('status', 'approved')
        .order('city', { ascending: true })
        .order('locality', { ascending: true })
        .order('title', { ascending: true })
        .range(0, 9999)

      if (!active) return
      if (error) {
        setLoadError('Unable to load approved property listings right now. Please refresh the page or try again later.')
      } else {
        setLoadError('')
        setListingRows(data || [])
      }
      setLoading(false)
    }

    loadApprovedListings()
    const channel = supabase
      .channel('approved-listings-locality-price-directory')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'listings' }, loadApprovedListings)
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [])

  const localityCounts = useMemo(() => {
    const counts = new Map()
    listingRows.forEach(listing => {
      const locality = cleanLabel(listing.locality, 'Locality not specified')
      counts.set(locality, (counts.get(locality) || 0) + 1)
    })
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [listingRows])

  const cityCounts = useMemo(() => {
    const counts = new Map()
    listingRows.forEach(listing => {
      const city = cleanLabel(listing.city, 'City not specified')
      counts.set(city, (counts.get(city) || 0) + 1)
    })
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [listingRows])

  const cityGroups = useMemo(() => {
    const groups = new Map()
    listingRows.forEach(listing => {
      const city = cleanLabel(listing.city, 'Other locations')
      if (!groups.has(city)) groups.set(city, [])
      groups.get(city).push(listing)
    })
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([city, rows]) => ({
        city,
        rows: rows.slice().sort((a, b) => {
          const aPrice = a.price_per_sqft == null ? null : Number(a.price_per_sqft)
          const bPrice = b.price_per_sqft == null ? null : Number(b.price_per_sqft)
          if (aPrice == null && bPrice == null) return String(a.title || '').localeCompare(String(b.title || ''))
          if (aPrice == null) return 1
          if (bPrice == null) return -1
          return sortOrder === 'low' ? aPrice - bPrice : bPrice - aPrice
        })
      }))
  }, [listingRows, sortOrder])

  return (
    <section className="section page-section locality-price-directory" aria-labelledby="locality-price-title">
      <nav className="locality-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Explore by Locality</span>
      </nav>
      <div className="locality-price-intro">
        <span className="eyebrow"><MapPin size={14}/> MRSA PROPERTIES · YOUR LOCAL PROPERTY GUIDE</span>
        <h1 id="locality-price-title">Locality-wise Property Price List</h1>
        <p>Explore admin-approved property listings grouped into separate city tables. Property details, prices and counts all come directly from the existing MrSa Properties listings database.</p>
      </div>
      <div className="locality-table-toolbar">
        <span><strong>{listingRows.length}</strong> approved listings <small>· {cityGroups.length} cities</small></span>
        <button type="button" className="locality-sort-button" onClick={() => setSortOrder(value => value === 'low' ? 'high' : 'low')}>
          <ArrowUpDown size={14}/> Price: {sortOrder === 'low' ? 'Low to high' : 'High to low'}
        </button>
      </div>

      {loading && <div className="locality-directory-status" role="status">Loading approved property listings…</div>}
      {!loading && loadError && <div className="locality-directory-status locality-directory-error" role="alert">{loadError}</div>}
      {!loading && !loadError && listingRows.length === 0 && <div className="locality-directory-status">No approved property listings are currently available.</div>}

      {!loading && !loadError && (
        <section className="locality-count-summary" aria-labelledby="locality-count-summary-title">
          <div className="locality-count-summary-heading">
            <div><span className="locality-city-kicker">LIVE LISTINGS OVERVIEW</span><h2 id="locality-count-summary-title">Property Count by Locality &amp; City</h2></div>
            <span className="locality-price-count">{listingRows.length} approved listings</span>
          </div>
          <div className="locality-count-tables">
            <div className="locality-count-table-card">
              <h3>Locality-wise Count</h3>
              <table className="locality-count-table">
                <thead><tr><th scope="col">Locality</th><th scope="col">Property Count</th></tr></thead>
                <tbody>
                  {localityCounts.map(([locality, count]) => (
                    <tr key={locality}><th scope="row">{locality}</th><td>{count}</td></tr>
                  ))}
                  <tr className="locality-count-total"><th scope="row">Grand Total</th><td>{listingRows.length}</td></tr>
                </tbody>
              </table>
            </div>
            <div className="locality-count-table-card">
              <h3>City-wise Count</h3>
              <table className="locality-count-table">
                <thead><tr><th scope="col">City</th><th scope="col">Property Count</th></tr></thead>
                <tbody>
                  {cityCounts.map(([city, count]) => (
                    <tr key={city}><th scope="row">{city}</th><td>{count}</td></tr>
                  ))}
                  <tr className="locality-count-total"><th scope="row">Grand Total</th><td>{listingRows.length}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {!loading && !loadError && cityGroups.map(({ city, rows }) => (
        <section className="locality-city-section" key={city} aria-labelledby={`locality-city-${city.replace(/[^a-z0-9]+/gi, '-')}`}>
          <div className="locality-city-heading">
            <div><span className="locality-city-kicker">EXPLORE BY CITY</span><h2 id={`locality-city-${city.replace(/[^a-z0-9]+/gi, '-')}`}>{city}</h2></div>
            <span className="locality-price-count">{rows.length} {rows.length === 1 ? 'listing' : 'listings'}</span>
          </div>
          <div className="locality-price-table-wrap">
            <table className="locality-price-table">
              <thead><tr><th scope="col">S.No</th><th scope="col">Property Name</th><th scope="col">Location</th><th scope="col">Property Type</th><th scope="col">Area (Sq.ft.)</th><th scope="col">Price / Sq.ft.</th></tr></thead>
              <tbody>
                {rows.map((listing, index) => (
                  <tr key={listing.id} className="locality-price-clickable-row" role="link" tabIndex={0}
                    aria-label={`View ${listing.title} in ${listing.locality || listing.city}`}
                    onClick={() => { window.location.href = `/property/${encodeURIComponent(listing.id)}` }}
                    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); window.location.href = `/property/${encodeURIComponent(listing.id)}` } }}>
                    <td data-label="S.No">{index + 1}</td>
                    <th scope="row" data-label="Property Name">{listing.title}</th>
                    <td data-label="Location">{cleanLabel(listing.locality, '—')}</td>
                    <td data-label="Property Type">{cleanLabel(listing.property_type, '—')}</td>
                    <td data-label="Area (Sq.ft.)">{listing.area_sqft ? Number(listing.area_sqft).toLocaleString('en-IN') : '—'}</td>
                    <td data-label="Price / Sq.ft."><strong className="locality-price-value">{formatRate(listing.price_per_sqft)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <p className="locality-price-note">Only admin-approved listings are shown. Listings without a per-square-foot price remain visible as “Price not updated”. Prices and availability may change; please confirm the latest details, plot size, facilities, road access and documents before making a decision. This directory and both count summaries refresh automatically when records in the main listings table change.</p>
    </section>
  )
}
