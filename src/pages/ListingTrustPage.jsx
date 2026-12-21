import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw, ShieldCheck, Search, Save, ArrowLeft } from 'lucide-react'
import { supabase } from '../lib/supabase'

const checkFields = [
  ['availability_confirmed_at', 'Availability confirmed with seller'],
  ['contact_checked', 'Contact details'],
  ['location_checked', 'Location'],
  ['photos_checked', 'Photos'],
  ['price_area_checked', 'Price and area'],
  ['documents_reviewed', 'Documents'],
  ['site_visit_completed', 'Site visit']
]
const sourceLabels = {
  mrsa_direct: 'MrSa direct', owner_direct: 'Property owner',
  builder_direct: 'Builder / developer', channel_partner: 'Channel partner'
}
const emptyBadge = { contact_checked:false, location_checked:false, photos_checked:false, price_area_checked:false, documents_reviewed:false, site_visit_completed:false }

export default function ListingTrustPage() {
  const [listings, setListings] = useState([])
  const [badges, setBadges] = useState({})
  const [statuses, setStatuses] = useState({})
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(true)
  const [saving, setSaving] = useState('')
  const [message, setMessage] = useState('')

  const load = async () => {
    setBusy(true); setMessage('')
    const { data, error } = await supabase.from('listings')
      .select('id,title,city,locality,status,listing_source,availability_status,created_at')
      .order('created_at', { ascending:false }).limit(500)
    if (error) { setMessage('Unable to load listings: ' + error.message); setBusy(false); return }
    const rows = data || []
    setListings(rows)
    const ids = rows.map(row => row.id)
    if (ids.length) {
      const [badgeResult, statusResult] = await Promise.all([
        supabase.from('listing_trust_badges').select('*').in('listing_id', ids),
        supabase.from('listing_verifications').select('listing_id,review_status,reviewed_at').in('listing_id', ids)
      ])
      if (badgeResult.error) setMessage('Trust badge table: ' + badgeResult.error.message)
      if (statusResult.error) setMessage(current => [current, 'Verification table: ' + statusResult.error.message].filter(Boolean).join(' · '))
      setBadges(Object.fromEntries((badgeResult.data || []).map(row => [row.listing_id, { ...emptyBadge, ...row }])))
      setStatuses(Object.fromEntries((statusResult.data || []).map(row => [row.listing_id, row.review_status])))
    } else { setBadges({}); setStatuses({}) }
    setBusy(false)
  }
  useEffect(() => { load() }, [])

  const visible = useMemo(() => listings.filter(row =>
    (row.title + ' ' + row.city + ' ' + (row.locality || '')).toLowerCase().includes(query.toLowerCase())
  ), [listings, query])

  const updateCheck = (id, key, value) => setBadges(current => ({
    ...current, [id]: { ...emptyBadge, ...(current[id] || {}), [key]: value }
  }))

  const save = async listing => {
    if (saving) return
    setSaving(listing.id); setMessage('')
    try {
      const current = { ...emptyBadge, ...(badges[listing.id] || {}), availability_confirmed_at: !!badges[listing.id]?.availability_confirmed_at }
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError
      const now = new Date().toISOString()
      const { error: badgeError } = await supabase.from('listing_trust_badges').upsert({
        listing_id: listing.id, ...Object.fromEntries(checkFields.filter(([key]) => key !== 'availability_confirmed_at').map(([key]) => [key, !!current[key]])),
        availability_confirmed_at: current.availability_confirmed_at ? now : null,
        public_reviewed_at: now, updated_at: now
      }, { onConflict:'listing_id' })
      if (badgeError) throw new Error('Could not save review checks: ' + badgeError.message)
      const reviewStatus = statuses[listing.id] || 'not_started'
      const { error: statusError } = await supabase.from('listing_verifications').upsert({
        listing_id: listing.id, review_status: reviewStatus,
        reviewed_by: authData?.user?.id || null, reviewed_at: now, updated_at: now
      }, { onConflict:'listing_id' })
      if (statusError) throw new Error('Checks saved, but verification status could not be saved: ' + statusError.message)
      setMessage('Trust review saved for ' + listing.title + '.')
      await load()
    } catch (error) {
      setMessage(error.message || 'Could not save review. Please try again.')
    } finally {
      setSaving('')
    }
  }

  return <section className="section page-section listing-trust-page">
    <div className="section-heading">
      <div><span className="eyebrow">MRSA PROPERTIES · BUYER CONFIDENCE</span><h1>Property Trust &amp; Verification</h1>
        <p className="muted">Record the checks completed by the MrSa team. Existing listings remain unchanged until you save a review.</p></div>
      <div className="listing-trust-toolbar"><Link className="btn btn-outline" to="/admin"><ArrowLeft size={15}/> Admin</Link><button className="btn btn-outline" onClick={load} disabled={busy}><RefreshCw size={15}/> Refresh</button></div>
    </div>
    <div className="listing-trust-safety-note"><ShieldCheck size={18}/><span>Only mark a check complete after it has actually been performed. A platform review does not certify legal ownership, title or approvals.</span></div>
    {message && <p className="notice" role="status">{message}</p>}
    <label className="listing-trust-search"><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search property title, city or locality"/></label>
    {busy ? <p className="muted">Loading property review records…</p> : <div className="listing-trust-list">
      {visible.map(listing => {
        const current = { ...emptyBadge, ...(badges[listing.id] || {}) }
        const completed = checkFields.filter(([key]) => current[key]).length
        return <article className="listing-trust-card" key={listing.id}>
          <div className="listing-trust-card-head"><div><h2>{listing.title}</h2><p>{listing.locality ? listing.locality + ', ' : ''}{listing.city} · {sourceLabels[listing.listing_source] || 'Source not classified'}</p></div><span className={'status status-' + listing.status}>{listing.status}</span></div>
          <div className="listing-trust-meta"><span>{completed}/{checkFields.length} checks recorded</span><span>Availability: {listing.availability_status || 'Not updated'}</span><span>Last seller confirmation: {badges[listing.id]?.availability_confirmed_at ? new Date(badges[listing.id].availability_confirmed_at).toLocaleDateString('en-IN') : 'Not recorded'}</span><span>Completeness: {[listing.title,listing.city,listing.locality].filter(Boolean).length}/3 core fields</span></div>
          <div className="listing-trust-check-grid">{checkFields.map(([key,label]) => <label key={key}><input type="checkbox" checked={key === 'availability_confirmed_at' ? !!current[key] : !!current[key]} onChange={event => updateCheck(listing.id,key,event.target.checked)}/>{label}</label>)}</div>
          <div className="listing-trust-card-actions"><label>Review stage<select value={statuses[listing.id] || 'not_started'} onChange={event => setStatuses(current => ({...current,[listing.id]:event.target.value}))}><option value="not_started">Not started</option><option value="in_review">In review</option><option value="details_reviewed">Details reviewed</option><option value="documents_reviewed">Documents reviewed</option><option value="site_visit_completed">Site visit completed</option><option value="needs_correction">Needs correction</option><option value="rejected">Rejected</option></select></label><button type="button" className="btn btn-primary" onClick={() => save(listing)} disabled={!!saving}><Save size={15}/>{saving===listing.id?'Saving…':'Save review'}</button></div>
        </article>
      })}
      {!visible.length && <div className="empty"><h3>No matching listings</h3><p>Try another search.</p></div>}
    </div>}
    <p className="tiny">This screen does not edit property listings, prices, availability, photos, partner attribution or enquiries. It only saves records in the existing listing trust and verification tables.</p>
  </section>
}
