import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPinned, Route, Signpost } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { money } from '../lib/helpers'
import './RoadDiscoverySection.css'

function getRoadClassification(property) {
  const verified = property.road_verification_status === 'verified'
  const category = property.road_category
  const roadName = String(property.road_name || '').trim()
  const highwayNumber = String(property.highway_number || '').trim().toUpperCase()
  if (verified && category === 'national_highway' && highwayNumber) {
    return { group: 'National Highways', label: highwayNumber.startsWith('NH') ? highwayNumber : `NH ${highwayNumber}`, kind: 'nh' }
  }
  if (verified && category === 'state_highway' && highwayNumber) {
    return { group: 'State Highways', label: highwayNumber.startsWith('SH') ? highwayNumber : `SH ${highwayNumber}`, kind: 'sh' }
  }
  if (verified && roadName && ['major_road','local_road','project_road'].includes(category)) {
    return { group: 'Major & Connecting Roads', label: roadName, kind: 'road' }
  }
  const sourceText = [roadName, property.title, property.description].filter(Boolean).join(' ')
  const nh = sourceText.match(/(?:national\s+highway|\bNH)\s*[-–]?\s*(\d+[A-Z]?)/i)
  const sh = sourceText.match(/(?:state\s+highway|\bSH)\s*[-–]?\s*(\d+[A-Z]?)/i)
  const hint = highwayNumber || (nh ? `NH ${nh[1].toUpperCase()}` : sh ? `SH ${sh[1].toUpperCase()}` : roadName)
  return { group: 'Road Details to Verify', label: hint ? `Verify: ${hint}` : 'Road not specified in listing', kind: 'pending' }
}

const GROUPS = [
  { name: 'National Highways', description: 'Listings that explicitly mention a National Highway number.', icon: Route, tone: 'nh' },
  { name: 'State Highways', description: 'Listings that explicitly mention a State Highway number.', icon: Signpost, tone: 'sh' },
  { name: 'Major & Connecting Roads', description: 'Named main roads and connecting roads stated in listing details.', icon: MapPinned, tone: 'road' }
]


const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
let leafletPromise
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L)
  if (!leafletPromise) {
    leafletPromise = new Promise((resolve, reject) => {
      if (!document.querySelector('link[data-mrsa-leaflet]')) {
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = LEAFLET_CSS
        link.dataset.mrsaLeaflet = 'true'
        document.head.appendChild(link)
      }
      const existing = document.querySelector('script[data-mrsa-leaflet]')
      if (existing) {
        existing.addEventListener('load', () => resolve(window.L), { once: true })
        existing.addEventListener('error', reject, { once: true })
        return
      }
      const script = document.createElement('script')
      script.src = LEAFLET_JS
      script.async = true
      script.dataset.mrsaLeaflet = 'true'
      script.onload = () => resolve(window.L)
      script.onerror = () => reject(new Error('Map library could not be loaded.'))
      document.body.appendChild(script)
    })
  }
  return leafletPromise
}

function getPropertyCoordinates(property) {
  const rawLat = property.maps_lat ?? property.latitude ?? property.lat
  const rawLng = property.maps_lng ?? property.longitude ?? property.lng
  if (rawLat !== null && rawLat !== undefined && String(rawLat).trim() !== '' &&
      rawLng !== null && rawLng !== undefined && String(rawLng).trim() !== '') {
    const lat = Number(rawLat)
    const lng = Number(rawLng)
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0)) return [lat, lng]
  }
  const rawUrl = String(property.maps_url || property.google_maps_url || property.location_url || '')
  const candidates = [rawUrl]
  try { candidates.push(decodeURIComponent(rawUrl.replace(/&amp;/g, '&'))) } catch {}
  const patterns = [
    /@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/i,
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/i,
    /[?&](?:q|query|ll|center)=(-?\d{1,2}\.\d+)[,%2C]+(-?\d{1,3}\.\d+)/i,
    /\b(-?\d{1,2}\.\d{4,})[, ]+(-?\d{1,3}\.\d{4,})\b/
  ]
  for (const candidate of candidates) {
    for (const pattern of patterns) {
      const match = candidate.match(pattern)
      if (!match) continue
      const coords = [Number(match[1]), Number(match[2])]
      if (Number.isFinite(coords[0]) && Number.isFinite(coords[1]) && Math.abs(coords[0]) <= 90 && Math.abs(coords[1]) <= 180 && (coords[0] !== 0 || coords[1] !== 0)) return coords
    }
  }
  return null
}

function RoadPropertyMap({ properties }) {
  const mapElement = useRef(null)
  const mapInstance = useRef(null)
  const [mapError, setMapError] = useState('')
  const mappedProperties = useMemo(() => properties.map(property => ({ property, coords: getPropertyCoordinates(property) })).filter(item => item.coords && item.property.road_verification_status === 'verified'), [properties])

  useEffect(() => {
    let active = true
    let map
    loadLeaflet().then(L => {
      if (!active || !mapElement.current || mapInstance.current) return
      map = L.map(mapElement.current, { scrollWheelZoom: false }).setView([12.9165, 79.1325], 10)
      mapInstance.current = map
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
      }).addTo(map)
      const bounds = []
      mappedProperties.forEach(({ property, coords }) => {
        const verified = property.road_verification_status === 'verified'
        const marker = L.circleMarker(coords, {
          radius: 8,
          color: verified ? '#176b4b' : '#a66a13',
          weight: 2,
          fillColor: verified ? '#2e9b70' : '#e4a23b',
          fillOpacity: 0.95
        }).addTo(map)
        const popup = document.createElement('div')
        popup.className = 'road-map-popup'
        const title = document.createElement('strong')
        title.textContent = property.title || 'Property listing'
        const location = document.createElement('span')
        location.textContent = [property.locality, property.city].filter(Boolean).join(', ')
        const price = document.createElement('span')
        price.textContent = property.price_per_sqft != null ? '₹' + Number(property.price_per_sqft).toLocaleString('en-IN') + ' / sq.ft.' : ''
        const status = document.createElement('small')
        status.textContent = verified ? 'Road details verified' : 'Road details pending verification'
        const link = document.createElement('a')
        link.href = '/property/' + encodeURIComponent(property.id)
        link.textContent = 'View property'
        popup.append(title, location, price, status, link)
        marker.bindPopup(popup)
        bounds.push(coords)
      })
      if (bounds.length > 1) map.fitBounds(bounds, { padding: [28, 28], maxZoom: 13 })
      else if (bounds.length === 1) map.setView(bounds[0], 14)
      requestAnimationFrame(() => map.invalidateSize())
      setMapError('')
    }).catch(error => {
      if (active) setMapError(error.message || 'Map is temporarily unavailable.')
    })
    return () => {
      active = false
      if (mapInstance.current) {
        mapInstance.current.remove()
        mapInstance.current = null
      }
    }
  }, [mappedProperties])

  return (
    <div className="road-property-map-wrap">
      <div className="road-property-map-heading">
        <div><strong>Verified property locations</strong><span>Only exact locations reviewed by the MrSa team are shown.</span></div>
        <span className="road-map-pin-count">{mappedProperties.length} / {properties.length} mapped</span>
      </div>
      <div className="road-property-map" ref={mapElement} role="application" aria-label="Map of available approved MrSa plot listings" />
      {mapError && <p className="road-map-note" role="status">{mapError}</p>}
      {!mapError && mappedProperties.length === 0 && <p className="road-map-note">No exact plot coordinates were found in these listings. Open Admin dashboard → Edit post, paste the property's Google Maps link and use “Extract coordinates from link” where supported, or enter the exact latitude and longitude manually. Short links need to be opened in Google Maps and checked. Save each listing after verifying its exact plot pin. The map will not guess locations from town or locality names.</p>}
      <div className="road-map-legend"><span><i className="road-map-dot verified" /> Verified property location</span></div>
    </div>
  )
}

export default function RoadDiscoverySection() {
  const [properties, setProperties] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (!supabase) { setLoadError('Property database is not configured.'); setLoading(false); return }
    let active = true
    const load = async () => {
      // Select all existing columns so this section keeps working before the optional
      // road-intelligence migration is applied. Missing road fields simply classify
      // into the verification group instead of making the entire query fail.
      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .eq('status', 'approved')
        .ilike('property_type', 'plot%')
        .eq('availability_status', 'available')
        .order('created_at', { ascending: false })
        .limit(200)
      if (!active) return
      if (error) {
        console.error('Road discovery could not load approved listings:', error)
        setLoadError(error.message || 'Unable to load approved property listings.')
        setProperties([])
      } else {
        setLoadError('')
        setProperties(data || [])
      }
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [])

  const verifiedMappedCount = useMemo(() => properties.filter(property => property.road_verification_status === 'verified' && getPropertyCoordinates(property)).length, [properties])

  const grouped = useMemo(() => {
    const buckets = new Map()
    properties.forEach(property => {
      const classification = getRoadClassification(property)
      const key = `${classification.group}::${classification.label}`
      if (!buckets.has(key)) buckets.set(key, { ...classification, properties: [] })
      buckets.get(key).properties.push(property)
    })
    return GROUPS.map(group => ({
      ...group,
      roads: [...buckets.values()]
        .filter(item => item.group === group.name)
        .sort((a, b) => b.properties.length - a.properties.length || a.label.localeCompare(b.label))
    })).filter(group => group.roads.length)
  }, [properties])

  return (
    <section className="section road-discovery-section" aria-labelledby="road-discovery-title">
      <div className="section-heading road-discovery-heading">
        <div>
          <span className="eyebrow">Explore by connectivity</span>
          <h2 id="road-discovery-title">Discover Available Plots by Road</h2>
          <p className="muted">Explore currently available approved plots by National Highway, State Highway and major connecting roads.</p>
        </div>
        <Link className="text-link" to="/properties">View all properties <ArrowRight size={15}/></Link>
      </div>

      <div className="road-discovery-summary" aria-live="polite">
        <span><strong>{loading ? '—' : properties.length}</strong> available approved plots checked</span>
        <span>Road classification uses information explicitly present in listing records.</span>
      </div>

      {!loading && !loadError && verifiedMappedCount > 0 && <RoadPropertyMap properties={properties} />}
      {!loading && !loadError && properties.length > 0 && verifiedMappedCount === 0 && <div className="road-discovery-empty" role="status">Exact property locations are being verified. Map pins will appear here after the MrSa team confirms each plot location and road access. Browse all available plots in the meantime.</div>}\n\n      {loading ? (
        <div className="road-discovery-loading">Loading road-wise property inventory…</div>
      ) : loadError ? (
        <div className="road-discovery-empty" role="alert">Property listings could not be loaded: {loadError}. Please refresh or contact the site administrator.</div>
      ) : properties.length === 0 ? (
        <div className="road-discovery-empty">No currently available approved plot listings are available to classify right now.</div>
      ) : (
        <div className="road-discovery-groups">
          {GROUPS.map(group => {
            const populated = grouped.find(item => item.name === group.name)
            if (!populated) return null
            const Icon = group.icon
            const count = populated.roads.reduce((sum, road) => sum + road.properties.length, 0)
            return (
              <article className={`road-discovery-group road-tone-${group.tone}`} key={group.name}>
                <div className="road-discovery-group-head">
                  <span className="road-discovery-icon"><Icon size={19}/></span>
                  <div><h3>{group.name}</h3><p>{group.description}</p></div>
                  <strong className="road-discovery-count">{count}</strong>
                </div>
                <div className="road-discovery-list">
                  {populated.roads.map(road => (
                    <div className="road-discovery-item" key={road.label}>
                      <div className="road-discovery-item-title">
                        <strong>{road.label}</strong>
                        <span>{road.properties.length} {road.properties.length === 1 ? 'Property' : 'Properties'}</span>
                      </div>
                      <div className="road-discovery-projects">
                        {road.properties.slice(0, 4).map(property => (
                          <div key={property.id} className="road-discovery-project">
                            <Link to={`/property/${property.id}`} className="road-discovery-project-name">{property.title}</Link>
                            <span className="road-discovery-project-location">{[property.locality, property.city].filter(Boolean).join(', ')}</span>
                            {property.price_per_sqft != null && <span className="road-discovery-project-price">₹{Number(property.price_per_sqft).toLocaleString('en-IN')} / sq.ft.</span>}
                            {property.price != null && property.price_per_sqft == null && <span className="road-discovery-project-price">{money(property.price)}</span>}
                            {(property.plot_size_sqft ?? property.area_sqft ?? property.plot_area_sqft ?? property.size_sqft) != null && <span className="road-discovery-project-location">Plot size: {Number(property.plot_size_sqft ?? property.area_sqft ?? property.plot_area_sqft ?? property.size_sqft).toLocaleString('en-IN')} sq.ft.</span>}
                            <span className="road-discovery-project-location">Road details verified by MrSa</span>
                            {property.road_access_type && <span className="road-discovery-project-location">Access: {property.road_access_type === 'direct_frontage' ? 'Direct frontage' : property.road_access_type === 'connected' ? 'Connected road' : 'Nearby'}</span>}
                            {property.road_distance_m != null && <span className="road-discovery-project-location">{Number(property.road_distance_m).toLocaleString('en-IN')} m from named road</span>}
                            {(property.maps_url || property.google_maps_url || property.location_url) && <a className="road-discovery-map-link" href={property.maps_url || property.google_maps_url || property.location_url} target="_blank" rel="noreferrer" onClick={event => event.stopPropagation()}>Open verified map ↗</a>}
                          </div>
                        ))}
                        {road.properties.length > 4 && <span className="road-discovery-more">+{road.properties.length - 4} more properties</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            )
          })}
        </div>
      )}
      <p className="road-discovery-disclaimer">A highway or road name appearing in a project title or description does not prove direct frontage. Confirm the exact property pin, access route and frontage on Google Maps before publishing a verified road count.</p>
    </section>
  )
}
