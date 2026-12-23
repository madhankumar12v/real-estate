import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPinned, Route, Signpost, Map as MapIcon } from 'lucide-react'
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
  { name: 'Major & Connecting Roads', description: 'Named main roads and connecting roads stated in listing details.', icon: MapPinned, tone: 'road' },
  { name: 'Road Details to Verify', description: 'Listings awaiting a confirmed road name or Google Maps pin check.', icon: MapIcon, tone: 'pending' }
]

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
          <h2 id="road-discovery-title">Discover Properties by Road</h2>
          <p className="muted">Explore approved properties by National Highway, State Highway and major connecting roads.</p>
        </div>
        <Link className="text-link" to="/properties">View all properties <ArrowRight size={15}/></Link>
      </div>

      <div className="road-discovery-summary" aria-live="polite">
        <span><strong>{loading ? '—' : properties.length}</strong> approved properties checked</span>
        <span>Road classification uses information explicitly present in listing records.</span>
      </div>

      {loading ? (
        <div className="road-discovery-loading">Loading road-wise property inventory…</div>
      ) : loadError ? (
        <div className="road-discovery-empty" role="alert">Property listings could not be loaded: {loadError}. Please refresh or contact the site administrator.</div>
      ) : properties.length === 0 ? (
        <div className="road-discovery-empty">No approved property listings are available to classify right now.</div>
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
                            {property.road_access_type && <span className="road-discovery-project-location">Access: {property.road_access_type === 'direct_frontage' ? 'Direct frontage' : property.road_access_type === 'connected' ? 'Connected road' : 'Nearby'}</span>}
                            {property.road_distance_m != null && <span className="road-discovery-project-location">{Number(property.road_distance_m).toLocaleString('en-IN')} m from named road</span>}
                            {property.maps_url && <a className="road-discovery-map-link" href={property.maps_url} target="_blank" rel="noreferrer" onClick={event => event.stopPropagation()}>Open Google Maps ↗</a>}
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
