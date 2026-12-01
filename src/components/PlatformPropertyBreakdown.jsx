import { useEffect, useMemo, useState } from 'react'
import { Facebook, Instagram, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase'

export default function PlatformPropertyBreakdown({ platform }) {
  const isFacebook = platform === 'facebook'
  const Icon = isFacebook ? Facebook : Instagram
  const label = isFacebook ? 'Facebook' : 'Instagram'
  const [history, setHistory] = useState([])
  const [queue, setQueue] = useState([])
  const [approvedListings, setApprovedListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [visibleCount, setVisibleCount] = useState(3)

  const load = async () => {
    setLoading(true); setError('')
    try {
      const { data } = await supabase.auth.getSession()
      const headers = { Authorization: 'Bearer ' + (data.session?.access_token || '') }
      const [historyResponse, queueResponse] = await Promise.all([
        fetch('/api/social-automation/property-history', { headers }),
        fetch('/api/' + platform + '/posts', { headers })
      ])
      const [historyData, queueData] = await Promise.all([
        historyResponse.json().catch(() => ({})),
        queueResponse.json().catch(() => ({}))
      ])
      if (!historyResponse.ok) throw new Error(historyData.error || 'Could not load publishing history.')
      if (!queueResponse.ok) throw new Error(queueData.error || 'Could not load the publishing queue.')
      setHistory(historyData[platform] || [])
      setQueue(queueData.posts || [])
      setApprovedListings(historyData.approvedListings || [])
    } catch (err) {
      setError(err.message || 'Could not load property publishing details.')
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [platform])

  const rows = useMemo(() => {
    const grouped = new Map(approvedListings.map(listing => [listing.id, {
      id: listing.id,
      title: listing.title || 'Property listing',
      city: listing.city || listing.locality || listing.district || '',
      createdAt: listing.created_at || null,
      posts: []
    }]))
    for (const post of [...history, ...queue]) {
      const key = post.listing_id || post.listing?.id
      if (!key) continue
      if (!grouped.has(key)) grouped.set(key, {
        id: key, title: post.listing?.title || 'Property listing',
        city: post.listing?.city || post.listing?.district || '',
        createdAt: post.listing?.created_at || null,
        posts: []
      })
      const row = grouped.get(key)
      if (!row.posts.some(item => item.id === post.id)) row.posts.push(post)
      if (post.listing?.title) row.title = post.listing.title
      if (post.listing?.city || post.listing?.district) row.city = post.listing.city || post.listing.district
      if (post.listing?.created_at && !row.createdAt) row.createdAt = post.listing.created_at
    }
    return [...grouped.values()].sort((a, b) => {
      const dateDifference = new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      return dateDifference || a.title.localeCompare(b.title)
    })
  }, [approvedListings, history, queue])

  const successful = posts => posts.filter(post => post.status === 'published' || post.permalink)
  const latestPublished = posts => successful(posts).filter(post => post.published_at)
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))[0] || null
  const latestQueue = posts => [...posts]
    .sort((a, b) => new Date(b.updated_at || b.created_at || b.published_at || 0) - new Date(a.updated_at || a.created_at || a.published_at || 0))[0] || null
  const dateTime = value => value ? new Date(value).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short'
  }) + ' IST' : 'Not posted yet'
  const nextEligible = post => {
    if (!post?.published_at) return 'Eligible now'
    const eligible = new Date(post.published_at).getTime() + 7 * 86400000
    return eligible <= Date.now() ? 'Eligible now' : dateTime(new Date(eligible).toISOString())
  }
  const queueLabel = post => {
    if (!post) return 'No active queue item'
    return ({
      published: 'Published successfully',
      publishing: 'Publishing now',
      approved: 'Waiting for the next publishing run',
      queued: 'Waiting for the next publishing run',
      waiting: 'Waiting for the next publishing run',
      retry_scheduled: 'Retry scheduled',
      draft: 'Draft · not approved',
      failed: post.next_attempt_at && new Date(post.next_attempt_at).getTime() > Date.now() ? 'Retry scheduled' : 'Failed · review needed',
      review_required: 'Verify in Meta · locked'
    })[post.status] || 'No active queue item'
  }
  const totalPublished = rows.reduce((sum, row) => sum + successful(row.posts).length, 0)

  return <section className="instagram-publishing-panel mrsa-overview-dashboard mrsa-platform-property-breakdown">
    <div className="mrsa-overview-heading">
      <div><span className="eyebrow">PROPERTY PERFORMANCE</span><h2 style={{margin:'7px 0 4px'}}><Icon size={20} style={{verticalAlign:'-4px',marginRight:7}}/>{label} · Property-wise breakdown</h2><p className="muted" style={{margin:0}}>Published count, 7-day eligibility and actual {label} queue state. “Eligible now” does not mean a post is already queued.</p></div>
      <button className="btn btn-outline" onClick={load} disabled={loading}><RefreshCw size={15}/>{loading ? 'Refreshing…' : 'Refresh data'}</button>
    </div>
    {error && <div className="instagram-publishing-error" role="alert" style={{marginTop:14}}>{error}</div>}
    <div className="mrsa-property-breakdown-list">
      {loading ? <div className="mrsa-overview-empty">Loading {label} property publishing data…</div> :
        rows.length ? rows.slice(0, visibleCount).map(row => {
          const published = successful(row.posts)
          const latest = latestPublished(row.posts)
          const active = latestQueue(row.posts)
          return <article className="mrsa-property-breakdown-card" key={row.id}>
            <div className="mrsa-property-breakdown-heading">
              <div><b>{row.title}</b><small>{row.city || 'Tamil Nadu'}</small></div>
              <div className="mrsa-property-total"><strong>{published.length}</strong><small>Successful posts</small></div>
            </div>
            <div className="mrsa-property-platform-grid" style={{gridTemplateColumns:'1fr'}}>
              <div className="mrsa-property-platform">
                <div className="mrsa-property-platform-title"><b><Icon size={15}/>{label}</b><strong className={'mrsa-count ' + (isFacebook ? 'mrsa-count-facebook' : 'mrsa-count-instagram')}>{published.length} published</strong></div>
                <small>Last posted: {dateTime(latest?.published_at)}</small>
                <small>Next eligible: {nextEligible(latest)}</small>
                <small>Queue: {queueLabel(active)}</small>
                {active?.status === 'published' && <small>Details: Latest queue record was published successfully</small>}
                {active?.last_error && <small className="mrsa-property-error">Details: {active.last_error}</small>}
                {active?.attempt_count > 0 && <small>Attempts: {active.attempt_count}</small>}
                {active?.next_attempt_at && <small>Scheduled / next attempt: {dateTime(active.next_attempt_at)}</small>}
                {active?.last_attempt_at && <small>Last attempt: {dateTime(active.last_attempt_at)}</small>}
                {active?.last_error && <small className="mrsa-property-error">Error recorded: {dateTime(active.updated_at || active.last_attempt_at)}</small>}
              </div>
            </div>
          </article>
        }) : <div className="mrsa-overview-empty">No {label} property posts or queue records found.</div>}
    </div>
    <div className="mrsa-property-breakdown-actions">
      {visibleCount < rows.length && <button className="btn btn-outline" type="button" onClick={() => setVisibleCount(value => Math.min(value + 3, rows.length))}>Show more properties</button>}
      {visibleCount > 3 && <button className="btn btn-outline" type="button" onClick={() => setVisibleCount(3)}>Show less</button>}
    </div>
    <div className="mrsa-property-grand-total"><b>{label} grand total</b><span>{rows.length} properties tracked</span><strong>{totalPublished} successfully published posts</strong></div>
    <p className="instagram-post-meta" style={{marginTop:10}}>Only successfully published posts are counted. Drafts, pending approvals and failed posts are excluded.</p>
    <style>{`
      .mrsa-platform-property-breakdown{margin-top:24px;padding:clamp(16px,2.5vw,26px);border:1px solid #e5ece8;border-radius:18px;background:#fff}
      .mrsa-platform-property-breakdown .mrsa-property-breakdown-list{display:grid;gap:12px;margin-top:18px}
      .mrsa-platform-property-breakdown .mrsa-property-breakdown-card{display:grid;gap:12px;min-width:0;padding:15px;border:1px solid #e7eeea;border-radius:12px;background:#fff}
      .mrsa-platform-property-breakdown .mrsa-property-breakdown-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;min-width:0}
      .mrsa-platform-property-breakdown .mrsa-property-breakdown-heading>div:first-child{display:grid;gap:4px;min-width:0}
      .mrsa-platform-property-breakdown .mrsa-property-breakdown-heading b{color:#20364b;font-size:13px;overflow-wrap:anywhere}
      .mrsa-platform-property-breakdown .mrsa-property-breakdown-heading small,.mrsa-platform-property-breakdown .mrsa-property-platform small{color:#829089;font-size:11px;line-height:1.55;overflow-wrap:anywhere}
      .mrsa-platform-property-breakdown .mrsa-property-total{display:grid;justify-items:end;gap:2px}
      .mrsa-platform-property-breakdown .mrsa-property-total strong{color:#20364b;font-size:23px;font-variant-numeric:tabular-nums}
      .mrsa-platform-property-breakdown .mrsa-property-platform-grid{display:grid;grid-template-columns:1fr}
      .mrsa-platform-property-breakdown .mrsa-property-platform{display:grid;gap:6px;padding:0;border:0}
      .mrsa-platform-property-breakdown .mrsa-property-platform-title{display:flex;align-items:center;justify-content:space-between;gap:10px}
      .mrsa-platform-property-breakdown .mrsa-property-platform-title>b{display:flex;align-items:center;gap:7px;color:#20364b;font-size:12px}
      .mrsa-platform-property-breakdown .mrsa-count{font-size:11px}
      .mrsa-platform-property-breakdown .mrsa-count-facebook{color:#1877f2}.mrsa-platform-property-breakdown .mrsa-count-instagram{color:#b43d83}
      .mrsa-platform-property-breakdown .mrsa-property-error{color:#b45335!important}
      .mrsa-platform-property-breakdown .mrsa-property-breakdown-actions{display:flex;gap:8px;justify-content:center;margin-top:14px}
      .mrsa-platform-property-breakdown .mrsa-property-grand-total{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:18px;padding:14px;border-radius:10px;background:#f5f8f6;color:#607168;font-size:12px}
      .mrsa-platform-property-breakdown .mrsa-property-grand-total strong{margin-left:auto;color:#20364b}
      .mrsa-platform-property-breakdown .mrsa-overview-empty{text-align:center;padding:28px;color:#77867f}
      @media(max-width:560px){.mrsa-platform-property-breakdown .mrsa-property-grand-total strong{margin-left:0;width:100%}.mrsa-platform-property-breakdown .mrsa-property-breakdown-heading b{font-size:12px}}
    `}</style>
  </section>
}
