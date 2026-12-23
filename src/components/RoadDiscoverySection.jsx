import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpDown, MapPin } from 'lucide-react'
import './RoadDiscoverySection.css'

const localityRates = [["Golden City – Ayiramangalam","Ayiramangalam","Arcot",399,""],["Sakthi Nagar – Athithangal","Athithangal","Arcot",499,""],["Golden Nagar","Othiyathur","Anaicut",690,""],["Sri Mahalakshmi Nagar","Puthur","Anaicut",850,"Only Road"],["Jothi Nagar – Putthur Village","Puthur","Anaicut",1175,""],["Sai Garden","Sathiyamangalam","Vellore",1250,"Only Road"],["Grand City – Pillanthipattu","KV Kuppam","Vellore",1290,""],["Eraivankadu Plots","Seduvalai","Vellore",1290,""],["Katpadi–Gudiyatham Highway","Veppanganeri","KV Kuppam",1300,""],["Varsha Grand Extension ENR Garden","KV Kuppam","Vellore",1350,""],["Green Avenue","Arumbakkam","Vellore",1350,""],["Nakshathra Garden","Chennakuppam","KV Kuppam",1400,""],["Prime Square Plots","Pennathur","Vellore",1475,"All facilities"],["Kuberalakshmi Nagar","Latheri","Vellore",1500,""],["Regal Residency","Latheri","Vellore",1500,""],["Gudiyatham – Sethukkarai Site","Sethukkarai","Gudiyatham",1600,""],["Dhamotharan Nagar","Karaikudi","Anaicut",1690,""],["Golden City","Ussoor","Anaicut",1790,""],["TGP Golden City – Ussoor","Ussoor","Vellore",1850,""],["Sri Ganapathy Sai Nagar","Puthur","Anaicut",1990,"Only Road"],["TGP Majestic Town","Thiruvalam","Katpadi",2000,""],["Shree Lakshmi Nagar","Venndranthangal","Katpadi",2090,""],["Aishwaryam Nagar","Kaniyambadi","Vellore",2250,""],["Dream Square Plots","Arapakkam","Vellore",2290,""],["Namma Signature City","Sethuvalai","Vellore",2750,"All Facilities"]]
const formatRate = value => '₹ ' + Number(value).toLocaleString('en-IN')

export default function LocalityPriceDirectory() {
  const navigate = useNavigate()
  const openMatchingListings = row => navigate(`/properties?city=${encodeURIComponent(row[2])}&locality=${encodeURIComponent(row[1])}`)
  const [sortOrder, setSortOrder] = useState('low')
  const [cityFilter, setCityFilter] = useState('All')
  const cities = useMemo(() => ['All', ...new Set(localityRates.map(row => row[2]))].sort((a, b) => a === 'All' ? -1 : b === 'All' ? 1 : a.localeCompare(b)), [])
  const visibleRows = useMemo(() => localityRates
    .filter(row => cityFilter === 'All' || row[2] === cityFilter)
    .slice()
    .sort((a, b) => sortOrder === 'low' ? a[3] - b[3] : b[3] - a[3]), [sortOrder, cityFilter])

  useEffect(() => {
    document.title = 'Locality-wise Property List & Price per Sq.Ft. | MrSa Properties'
    const description = 'Explore 25 property projects around Vellore, Arcot, Anaicut, Katpadi and Gudiyatham with locality, city, asking price per sq.ft. and listed facilities.'
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.appendChild(meta) }
    meta.content = description
    let canonical = document.querySelector('link[rel="canonical"]')
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical) }
    canonical.href = window.location.origin + '/locality-prices'
  }, [])

  return (
    <section className="section page-section locality-price-directory" aria-labelledby="locality-price-title">
      <nav className="locality-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Explore by Locality</span>
      </nav>
      <div className="locality-price-intro">
        <span className="eyebrow"><MapPin size={14}/> MRSA PROPERTIES · YOUR LOCAL PROPERTY GUIDE</span>
        <h1 id="locality-price-title">Locality-wise Property Price List</h1>
        <p>Browse all 25 project entries supplied to MrSa Properties across Vellore and nearby cities. Every supplied row remains visible here even when a matching approved live listing is not currently published.</p>
      </div>
      <div className="locality-table-toolbar">
        <span><strong>{visibleRows.length}</strong> projects in this directory <small>· {cities.length - 1} cities</small></span>
        <label className="locality-city-filter">City
          <select value={cityFilter} onChange={event => setCityFilter(event.target.value)}>
            {cities.map(city => <option key={city} value={city}>{city === 'All' ? 'All cities' : city}</option>)}
          </select>
        </label>
        <button type="button" className="locality-sort-button" onClick={() => setSortOrder(value => value === 'low' ? 'high' : 'low')}>
          <ArrowUpDown size={14}/> Price: {sortOrder === 'low' ? 'Low to high' : 'High to low'}
        </button>
      </div>
      <div className="locality-price-table-wrap">
        <table className="locality-price-table">
          <thead><tr><th scope="col">S.No</th><th scope="col">Property Name</th><th scope="col">Location</th><th scope="col">City</th><th scope="col">Price / Sq.ft.</th><th scope="col">Facilities</th></tr></thead>
          <tbody>
            {visibleRows.map((row, index) => (
              <tr key={row[0]} className="locality-price-clickable-row" role="link" tabIndex={0} aria-label={`View approved listings for ${row[0]} in ${row[1]}, ${row[2]}`} onClick={() => openMatchingListings(row)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openMatchingListings(row) } }}>
                <td data-label="S.No">{index + 1}</td>
                <th scope="row" data-label="Property Name">{row[0]}</th>
                <td data-label="Location">{row[1]}</td>
                <td data-label="City">{row[2]}</td>
                <td data-label="Price / Sq.ft."><strong className="locality-price-value">{formatRate(row[3])}</strong></td>
                <td data-label="Facilities">{row[4] || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="locality-price-note">This is the supplied project-price directory, separate from live approved property listings. All 25 supplied rows are retained regardless of live listing status. Rates and facilities are based on information supplied to MrSa Properties and may change; they are asking rates, not verified market valuations or completed transaction prices. Please confirm the latest price, availability, plot size, facilities, road access and documents before making a decision.</p>
    </section>
  )
}
