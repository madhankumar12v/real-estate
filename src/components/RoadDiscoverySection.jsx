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
  const [selectedPlace, setSelectedPlace] = useState(null)

  const availablePlots = useMemo(() => listingRows.filter(listing =>
    String(listing.property_type || '').trim().toLowerCase().includes('plot') &&
    String(listing.availability_status || '').trim().toLowerCase() === 'available'
  ), [listingRows])

  useEffect(() => {
    document.title = 'Property Price Dashboard | MrSa Properties'
    const description = 'Explore approved properties across Vellore and nearby cities. Compare prices per sq.ft., locations and property details in the MrSa Properties dashboard.'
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



  const countSummaries = useMemo(() => {
    const countBy = field => {
      const counts = new Map()
      availablePlots.forEach(listing => {
        const label = cleanLabel(listing[field], field === 'locality' ? 'Location not updated' : 'City not updated')
        counts.set(label, (counts.get(label) || 0) + 1)
      })
      return Array.from(counts, ([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    }
    return {
      localities: countBy('locality'),
      cities: countBy('city'),
      total: availablePlots.length
    }
  }, [availablePlots])

  const filteredPlots = useMemo(() => availablePlots.filter(listing => {
    if (!selectedPlace) return true
    return cleanLabel(listing[selectedPlace.field], selectedPlace.field === 'locality' ? 'Location not updated' : 'City not updated') === selectedPlace.label
  }), [availablePlots, selectedPlace])

  const sortedListings = useMemo(() => filteredPlots.slice().sort((a, b) => {
    const aPrice = a.price_per_sqft == null || a.price_per_sqft === '' ? null : Number(a.price_per_sqft)
    const bPrice = b.price_per_sqft == null || b.price_per_sqft === '' ? null : Number(b.price_per_sqft)
    if (aPrice == null && bPrice == null) return String(a.title || '').localeCompare(String(b.title || ''))
    if (aPrice == null) return 1
    if (bPrice == null) return -1
    return sortOrder === 'low' ? aPrice - bPrice : bPrice - aPrice
  }), [filteredPlots, sortOrder])

  return (
    <section className="section page-section locality-price-directory" aria-labelledby="locality-price-title">
      <nav className="locality-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Property Prices</span>
      </nav>
      <div className="locality-price-intro">
        <span className="eyebrow"><MapPin size={14}/> MRSA PROPERTIES · YOUR LOCAL PROPERTY GUIDE</span>
        <h1 id="locality-price-title">Property Price Dashboard</h1>
        <p>Explore approved properties across cities, compare prices per sq.ft., and find the right location. The list is sorted from lowest to highest price by default.</p>
      </div>
      {!loading && !loadError && availablePlots.length > 0 && (
        <section className="locality-count-summary" aria-labelledby="locality-count-summary-title">
          <div className="locality-count-summary-heading">
            <div>
              <span className="locality-city-kicker">LIVE APPROVED AVAILABLE PLOTS</span>
              <h2 id="locality-count-summary-title">Available Plot Count by Locality &amp; City</h2>
            </div>
          </div>
          <div className="locality-count-tables">
            <div className="locality-count-table-card">
              <h3>Available Plots by Locality</h3>
              <div className="locality-count-table-scroll" role="region" aria-label="Available plot counts by locality; scroll to view all localities" tabIndex={0}>
                <table className="locality-count-table">
                  <thead><tr><th scope="col">Locality</th><th scope="col">Available Plots</th></tr></thead>
                  <tbody>
                    {countSummaries.localities.map(item => (
                      <tr key={item.label} className={selectedPlace?.field === 'locality' && selectedPlace.label === item.label ? 'locality-count-selected' : ''}><th scope="row"><button type="button" className="locality-count-filter-button" aria-pressed={selectedPlace?.field === 'locality' && selectedPlace.label === item.label} onClick={() => setSelectedPlace(current => current?.field === 'locality' && current.label === item.label ? null : { field: 'locality', label: item.label })}>{item.label}</button></th><td>{item.count}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <table className="locality-count-table locality-count-total-table" aria-label="Locality grand total">
                <tbody><tr className="locality-count-total"><th scope="row">Grand Total</th><td>{countSummaries.total}</td></tr></tbody>
              </table>
            </div>
            <div className="locality-count-table-card">
              <h3>Available Plots by City</h3>
              <div className="locality-count-table-scroll" role="region" aria-label="Available plot counts by city; scroll to view all cities" tabIndex={0}>
                <table className="locality-count-table">
                  <thead><tr><th scope="col">City</th><th scope="col">Available Plots</th></tr></thead>
                  <tbody>
                    {countSummaries.cities.map(item => (
                      <tr key={item.label} className={selectedPlace?.field === 'city' && selectedPlace.label === item.label ? 'locality-count-selected' : ''}><th scope="row"><button type="button" className="locality-count-filter-button" aria-pressed={selectedPlace?.field === 'city' && selectedPlace.label === item.label} onClick={() => setSelectedPlace(current => current?.field === 'city' && current.label === item.label ? null : { field: 'city', label: item.label })}>{item.label}</button></th><td>{item.count}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <table className="locality-count-table locality-count-total-table" aria-label="City grand total">
                <tbody><tr className="locality-count-total"><th scope="row">Grand Total</th><td>{countSummaries.total}</td></tr></tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      <div className="locality-table-toolbar">
        <span><strong>Available Plots</strong> <small>· {selectedPlace ? `${selectedPlace.field === 'city' ? 'City' : 'Locality'}: ${selectedPlace.label}` : 'All cities and localities'}</small></span>
        {selectedPlace && <button type="button" className="locality-clear-filter" onClick={() => setSelectedPlace(null)}>Clear filter</button>}
        <button type="button" className="locality-sort-button" onClick={() => setSortOrder(value => value === 'low' ? 'high' : 'low')}>
          <ArrowUpDown size={14}/> Price: {sortOrder === 'low' ? 'Low to high' : 'High to low'}
        </button>
      </div>

      {loading && <div className="locality-directory-status" role="status">Loading approved property listings…</div>}
      {!loading && loadError && <div className="locality-directory-status locality-directory-error" role="alert">{loadError}</div>}
      {!loading && !loadError && availablePlots.length === 0 && <div className="locality-directory-status">No approved available plots are currently listed.</div>}



      {!loading && !loadError && listingRows.length > 0 && (
        <section className="locality-city-section" aria-labelledby="locality-all-cities-title">
          <div className="locality-city-heading">
            <div><span className="locality-city-kicker">AVAILABLE PLOTS · PRICE-SORTED LIST</span><h2 id="locality-all-cities-title">{selectedPlace ? `Available Plots — ${selectedPlace.label}` : 'All Available Plots'} · Price {sortOrder === 'low' ? 'Low to High' : 'High to Low'}</h2></div>
            
          </div>
          <div className="locality-price-table-wrap">
            <table className="locality-price-table">
              <thead><tr><th scope="col">S.No</th><th scope="col">Property Name</th><th scope="col">City</th><th scope="col">Location</th><th scope="col">Property Type</th><th scope="col">Area (Sq.ft.)</th><th scope="col">Price / Sq.ft.</th></tr></thead>
              <tbody>
                {sortedListings.map((listing, index) => (
                  <tr key={listing.id} className="locality-price-clickable-row" role="link" tabIndex={0}
                    aria-label={`View ${listing.title} in ${listing.locality || listing.city}`}
                    onClick={() => { window.location.href = `/property/${encodeURIComponent(listing.id)}` }}
                    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); window.location.href = `/property/${encodeURIComponent(listing.id)}` } }}>
                    <td data-label="S.No">{index + 1}</td>
                    <th scope="row" data-label="Property Name">{listing.title}</th>
                    <td data-label="City">{cleanLabel(listing.city, '—')}</td>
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
      )}

      <p className="locality-price-note">Only admin-approved plots with availability status “Available” are included. Reserved, sold-out, unavailable and non-plot listings are excluded. Select a locality or city count to filter the plot list; select it again or use Clear filter to reset. Prices and availability may change; please confirm the latest details, plot size, facilities, road access and documents before making a decision.</p>
    </section>
  )
}
