import { useEffect, useState } from 'react'
import { ShieldCheck, Info } from 'lucide-react'
import { supabase } from '../lib/supabase'

const sourceLabels = {
  mrsa_direct: 'MrSa direct',
  owner_direct: 'Property owner',
  builder_direct: 'Builder / developer',
  channel_partner: 'Channel partner'
}
const checks = [
  ['contact_checked', 'Contact details checked'],
  ['location_checked', 'Location checked'],
  ['photos_checked', 'Photos checked'],
  ['price_area_checked', 'Price and area checked'],
  ['documents_reviewed', 'Documents reviewed'],
  ['site_visit_completed', 'Site visit completed']
]

export default function BuyerTrustPanel({ listing }) {
  const [badge, setBadge] = useState(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let active = true
    supabase.from('listing_trust_badges')
      .select('contact_checked,location_checked,photos_checked,price_area_checked,documents_reviewed,site_visit_completed,public_reviewed_at,availability_confirmed_at')
      .eq('listing_id', listing.id).maybeSingle()
      .then(({ data, error }) => {
        if (!active) return
        if (error) console.warn('Property trust details are not available:', error.message)
        setBadge(data || null)
        setLoaded(true)
      })
    return () => { active = false }
  }, [listing.id])

  const completed = checks.filter(([key]) => badge?.[key]).length
  const availabilityConfirmedAt = badge?.availability_confirmed_at ? new Date(badge.availability_confirmed_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null
  const reviewedAt = badge?.public_reviewed_at
    ? new Date(badge.public_reviewed_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : null
  const availabilityAgeDays = badge?.availability_confirmed_at
    ? Math.floor((Date.now() - new Date(badge.availability_confirmed_at).getTime()) / 86400000)
    : null
  const availabilityIsStale = availabilityAgeDays !== null && availabilityAgeDays > 30

  return <section className="property-trust-panel" aria-labelledby="property-trust-title">
    <div className="property-trust-heading">
      <span className="property-trust-icon"><ShieldCheck size={20}/></span>
      <div><h2 id="property-trust-title">Property information &amp; review</h2>
        <p>Transparent information to help you make your own checks.</p></div>
    </div>
    <div className="property-trust-source"><span>Listing source</span><strong>{sourceLabels[listing.listing_source] || 'Source not classified'}</strong></div>
    <div className="property-trust-source"><span>Availability last confirmed</span><strong>{availabilityConfirmedAt || 'Not confirmed yet'}</strong></div>
    {availabilityIsStale && <p className="property-trust-stale" role="status">Availability was last confirmed over 30 days ago. Please contact the owner or representative to reconfirm before visiting or making any payment.</p>}
    {!availabilityConfirmedAt && <p className="property-trust-stale" role="status">Current availability has not been confirmed in the review record. Please reconfirm directly before planning a site visit.</p>}
    {loaded && badge ? <>
      <div className="property-trust-progress"><strong>{completed} of {checks.length} checks recorded</strong><span>{reviewedAt ? 'Review updated ' + reviewedAt : 'Review date not recorded'}</span></div>
      <ul className="property-trust-checks">{checks.map(([key, label]) => <li key={key}><span className={badge[key] ? 'trust-check-done' : 'trust-check-pending'}>{badge[key] ? '✓' : '—'}</span>{label}<b>{badge[key] ? 'Checked' : 'Not checked'}</b></li>)}</ul>
    </> : <p className="property-trust-not-started">No property-specific checks have been recorded yet. Please verify the details independently.</p>}
    <p className="property-trust-disclaimer"><Info size={15}/> These are recorded review steps, not a legal certification, title guarantee or guarantee of ownership. Buyers should independently verify original records with the relevant authorities and a qualified property lawyer.</p>
  </section>
}
