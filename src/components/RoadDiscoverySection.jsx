import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpDown, MapPin } from 'lucide-react'
import { supabase, configured } from '../lib/supabase'
import './RoadDiscoverySection.css'

const formatRate = value => '₹ ' + Number(value).toLocaleString('en-IN')
const cityKey = value => String(value || '').trim()

export default function LocalityPriceDirectory() {
  const navigate = useNavigate()
  const [projects, setProjects] = useState([])
  const [listingRows, setListingRows] = useState([])
  const [countsLoading, setCountsLoading] = useState(true)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [sortOrder, setSortOrder] = useState('low')

  useEffect(() => {
    document.title = 'Locality-wise Property List & Price per Sq.Ft. | MrSa Properties'
    const description = 'Explore locality-wise property projects and asking prices across Vellore, Arcot, Anaicut, Katpadi and Gudiyatham.'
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
    const loadProjects = async () => {
      const { data, error } = await supabase
        .from('locality_projects')
        .select('id, project_name, location, city, price_per_sqft, facilities, sort_order')
        .eq('is_active', true)
        .order('city', { ascending: true })
        .order('sort_order', { ascending: true })
        .order('project_name', { ascending: true })

      if (!active) return
      if (error) {
        setLoadError('Unable to load locality projects right now. Please refresh the page or try again later.')
      } else {
        setLoadError('')
        setProjects(data || [])
      }
      setLoading(false)
    }

    loadProjects()
    const channel = supabase
      .channel('public-locality-projects-directory')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'locality_projects' }, loadProjects)
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [])

  const cityGroups = useMemo(() => {
    const groups = new Map()
    projects.forEach(project => {
      const city = cityKey(project.city) || 'Other locations'
      if (!groups.has(city)) groups.set(city, [])
      groups.get(city).push(project)
    })
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([city, rows]) => ({
        city,
        rows: rows.slice().sort((a, b) => sortOrder === 'low'
          ? Number(a.price_per_sqft || 0) - Number(b.price_per_sqft || 0)
          : Number(b.price_per_sqft || 0) - Number(a.price_per_sqft || 0))
      }))
  }, [projects, sortOrder])

  const localityCounts = useMemo(() => {
    const counts = new Map()
    projects.forEach(project => {
      const locality = cityKey(project.location) || 'Other locations'
      counts.set(locality, (counts.get(locality) || 0) + 1)
    })
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [projects])

  // Count only live, admin-approved records from the main listings table.
  const localityCounts = useMemo(() => {
    const counts = new Map()
    listingRows.forEach(listing => {
      const locality = cityKey(listing.locality) || 'Locality not specified'
      counts.set(locality, (counts.get(locality) || 0) + 1)
    })
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [listingRows])

  const cityCounts = useMemo(() => {
    const counts = new Map()
    listingRows.forEach(listing => {
      const city = cityKey(listing.city) || 'City not specified'
      counts.set(city, (counts.get(city) || 0) + 1)
    })
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [listingRows])

  useEffect(() => {
    if (!configured || !supabase) {
      setCountsLoading(false)
      return undefined
    }

    let active = true
    const loadApprovedListingCounts = async () => {
      const { data, error } = await supabase
        .from('listings')
        .select('id, locality, city')
        .eq('status', 'approved')

      if (!active) return
      if (error) {
        console.error('Unable to load approved listing counts:', error.message)
      } else {
        setListingRows(data || [])
      }
      setCountsLoading(false)
    }

    loadApprovedListingCounts()
    const channel = supabase
      .channel('approved-listings-locality-city-counts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'listings' }, loadApprovedListingCounts)
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [])

  const openMatchingListings = project => navigate(
    `/properties?city=${encodeURIComponent(project.city)}&locality=${encodeURIComponent(project.location)}`
  )

  return (
    <section className="section page-section locality-price-directory" aria-labelledby="locality-price-title">
      <nav className="locality-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Explore by Locality</span>
      </nav>
      <div className="locality-price-intro">
        <span className="eyebrow"><MapPin size={14}/> MRSA PROPERTIES · YOUR LOCAL PROPERTY GUIDE</span>
        <h1 id="locality-price-title">Locality-wise Property Price List</h1>
        <p>Explore project prices grouped into separate city tables. Directory records are managed in the MrSa Properties database and remain visible independently of live approved listings.</p>
      </div>
      <div className="locality-table-toolbar">
        <span><strong>{projects.length}</strong> projects <small>· {cityGroups.length} cities</small></span>
        <button type="button" className="locality-sort-button" onClick={() => setSortOrder(value => value === 'low' ? 'high' : 'low')}>
          <ArrowUpDown size={14}/> Price: {sortOrder === 'low' ? 'Low to high' : 'High to low'}
        </button>
      </div>

      {loading && <div className="locality-directory-status" role="status">Loading locality projects…</div>}
      {!loading && loadError && <div className="locality-directory-status locality-directory-error" role="alert">{loadError}</div>}
      {!loading && !loadError && projects.length === 0 && <div className="locality-directory-status">No locality projects are currently published.</div>}

      {!countsLoading && listingRows.length > 0 && (
        <section className="locality-count-summary" aria-labelledby="locality-count-summary-title">
          <div className="locality-count-summary-heading">
            <div><span className="locality-city-kicker">DIRECTORY OVERVIEW</span><h2 id="locality-count-summary-title">Property Count by Locality & City</h2></div>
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
            <span className="locality-price-count">{rows.length} {rows.length === 1 ? 'project' : 'projects'}</span>
          </div>
          <div className="locality-price-table-wrap">
            <table className="locality-price-table">
              <thead><tr><th scope="col">S.No</th><th scope="col">Property Name</th><th scope="col">Location</th><th scope="col">Price / Sq.ft.</th><th scope="col">Facilities</th></tr></thead>
              <tbody>
                {rows.map((project, index) => (
                  <tr key={project.id} className="locality-price-clickable-row" role="link" tabIndex={0}
                    aria-label={`View approved listings for ${project.project_name} in ${project.location}, ${project.city}`}
                    onClick={() => openMatchingListings(project)}
                    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openMatchingListings(project) } }}>
                    <td data-label="S.No">{index + 1}</td>
                    <th scope="row" data-label="Property Name">{project.project_name}</th>
                    <td data-label="Location">{project.location}</td>
                    <td data-label="Price / Sq.ft."><strong className="locality-price-value">{formatRate(project.price_per_sqft)}</strong></td>
                    <td data-label="Facilities">{project.facilities || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <p className="locality-price-note">Prices and facilities are supplied project information and may change. They are asking rates, not verified market valuations or completed transaction prices. Please confirm the latest price, availability, plot size, facilities, road access and documents before making a decision. Updating a record in the locality_projects database updates this directory without changing live listings or enquiries.</p>
    </section>
  )
}
