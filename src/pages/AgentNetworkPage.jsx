import { useEffect, useState } from 'react'
import { CheckCircle2, Clock3, Handshake, RefreshCw, ShieldCheck, XCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'

const emptyForm = { full_name: '', phone: '', email: '', city_town: '', applicant_type: 'Interested in real estate', experience: 'Beginner / New to real estate', preferred_areas: '', message: '', consent: false }

export default function AgentNetworkPage({ user, profile }) {
  const admin = profile?.role === 'admin'
  const [form, setForm] = useState(emptyForm)
  const [applications, setApplications] = useState([])
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState('pending')

  const load = async () => {
    if (!admin) return
    setLoading(true)
    const query = supabase.from('agent_applications').select('*').order('created_at', { ascending: false }).limit(300)
    const { data, error } = filter === 'all' ? await query : await query.eq('status', filter)
    if (error) setMessage(error.message)
    else setApplications(data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [admin, filter])

  const submit = async event => {
    event.preventDefault()
    if (busy) return
    const digits = form.phone.replace(/\D/g, '')
    if (digits.length < 10 || digits.length > 15) { setMessage('Please enter a valid mobile number.'); return }
    if (!form.consent) { setMessage('Please accept the application consent to continue.'); return }
    setBusy(true); setMessage('')
    const { data: authData } = await supabase.auth.getUser()
    const payload = {
      full_name: form.full_name.trim(), phone: form.phone.trim(), email: form.email.trim() || null,
      city_town: form.city_town.trim(), applicant_type: form.applicant_type, experience: form.experience,
      preferred_areas: form.preferred_areas.trim() || null, message: form.message.trim() || null,
      user_id: authData?.user?.id || null, consent: true, status: 'pending'
    }
    const { error } = await supabase.from('agent_applications').insert(payload)
    if (error) setMessage('We could not submit your application: ' + error.message)
    else { setForm(emptyForm); setMessage('Application submitted successfully. MrSa Properties will contact you after reviewing your details. There is no joining fee.') }
    setBusy(false)
  }

  const review = async (application, status) => {
    setBusy(true); setMessage('')
    const { data: authData } = await supabase.auth.getUser()
    const { error } = await supabase.from('agent_applications').update({
      status, reviewed_by: authData?.user?.id || null, reviewed_at: new Date().toISOString()
    }).eq('id', application.id)
    if (error) { setMessage(error.message); setBusy(false); return }
    if (status === 'approved' && application.user_id) {
      const { error: profileError } = await supabase.from('profiles').update({ role: 'agent' }).eq('id', application.user_id)
      if (profileError) setMessage('Application approved, but the linked account role could not be updated: ' + profileError.message)
      else setMessage('Application approved and linked account enabled as an agent.')
    } else {
      setMessage(status === 'approved' ? 'Application approved. Ask the applicant to create an account or share their registered email so the agent role can be linked.' : 'Application marked as not approved.')
    }
    await load(); setBusy(false)
  }

  if (admin) return <section className="section page-section agent-network-page">
    <div className="section-heading"><div><span className="eyebrow">MRSA PROPERTIES · PROPERTY ADVISOR</span><h1>Property Advisor Applications</h1><p className="muted">Review free registrations from people interested in becoming MrSa Property Advisors.</p></div><button className="btn btn-outline" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
    {message && <p className="notice" role="status">{message}</p>}
    <div className="admin-tools"><select value={filter} onChange={event => setFilter(event.target.value)} aria-label="Filter agent applications"><option value="pending">Pending applications</option><option value="approved">Approved</option><option value="rejected">Not approved</option><option value="all">All applications</option></select></div>
    {loading ? <p className="muted">Loading applications…</p> : <div className="agent-application-list">{applications.map(item => <article className="agent-application-card" key={item.id}>
      <div className="agent-application-heading"><div><b>{item.full_name}</b><small>{item.agent_code} · {new Date(item.created_at).toLocaleString('en-IN')}</small></div><span className={`status status-${item.status === 'approved' ? 'approved' : item.status === 'pending' ? 'pending' : 'rejected'}`}>{item.status}</span></div>
      <div className="agent-application-details"><span><b>Phone:</b> {item.phone}</span><span><b>Email:</b> {item.email || 'Not provided'}</span><span><b>Location:</b> {item.city_town}</span><span><b>Applicant:</b> {item.applicant_type}</span><span><b>Experience:</b> {item.experience}</span><span><b>Areas:</b> {item.preferred_areas || 'Not specified'}</span></div>
      {item.message && <p>{item.message}</p>}
      {item.user_id && <small>Linked account: {item.user_id}</small>}
      {item.status === 'pending' && <div className="agent-application-actions"><button className="btn btn-primary" disabled={busy} onClick={() => review(item, 'approved')}><CheckCircle2 size={15}/> Approve</button><button className="btn btn-outline" disabled={busy} onClick={() => review(item, 'rejected')}><XCircle size={15}/> Not approved</button></div>}
    </article>)}{!applications.length && <div className="empty"><Handshake size={28}/><h3>No applications in this view</h3><p>New registrations will appear here.</p></div>}</div>}
  </section>

  return <section className="section page-section agent-network-page">
    <div className="agent-network-hero"><span className="eyebrow">MRSA PROPERTIES · YOUR LOCAL PROPERTY GUIDE</span><h1>Become a MrSa Property Advisor</h1><p>Your Local Property Guidance Network</p><div className="agent-network-free"><b>Free to register</b><span>No joining fee. No paid membership.</span></div></div>
    <div className="agent-network-layout">
      <div className="agent-network-benefits"><h2>Who can join?</h2><p>Everyone is welcome to apply — whether you are experienced in real estate or just starting out.</p><ul><li>Real estate agents and brokers</li><li>Property owners and local representatives</li><li>Independent consultants and referral partners</li><li>Students and people interested in the property market</li></ul><h3>How it works</h3><ol><li>Submit your free application.</li><li>MrSa reviews your details and contacts you.</li><li>After approval and account linking, access the Property Advisor workspace.</li><li>Share genuine opportunities and follow MrSa property guidelines.</li></ol><p className="agent-network-note"><ShieldCheck size={16}/> Registration is an application to join the MrSa Property Advisor network. It is not a government RERA registration or a guarantee of employment, leads, sales or commission.</p></div>
      <form className="form-card agent-network-form" onSubmit={submit}>
        <h2>Property Advisor Registration</h2><p className="muted">Complete the details below. No Aadhaar, PAN or document upload is required at this stage.</p>
        {message && <p className="notice" role="status">{message}</p>}
        <label>Full name<input required maxLength="100" value={form.full_name} onChange={e => setForm({...form, full_name:e.target.value})} placeholder="Your full name"/></label>
        <div className="two-fields"><label>Mobile / WhatsApp number<input required type="tel" maxLength="20" value={form.phone} onChange={e => setForm({...form, phone:e.target.value})} placeholder="10-digit mobile number"/></label><label>Email (optional)<input type="email" maxLength="160" value={form.email} onChange={e => setForm({...form, email:e.target.value})} placeholder="you@example.com"/></label></div>
        <label>City / Town<input required maxLength="100" value={form.city_town} onChange={e => setForm({...form, city_town:e.target.value})} placeholder="e.g. Vellore, Katpadi, Chennai"/></label>
        <label>Which best describes you?<select value={form.applicant_type} onChange={e => setForm({...form, applicant_type:e.target.value})}><option>Interested in real estate</option><option>Property agent / broker</option><option>Property owner</option><option>Builder / developer representative</option><option>Independent consultant</option><option>Student / fresher</option><option>Other</option></select></label>
        <label>Real estate experience<select value={form.experience} onChange={e => setForm({...form, experience:e.target.value})}><option>Beginner / New to real estate</option><option>Less than 1 year</option><option>1–3 years</option><option>3–5 years</option><option>More than 5 years</option></select></label>
        <label>Preferred working areas (optional)<input maxLength="200" value={form.preferred_areas} onChange={e => setForm({...form, preferred_areas:e.target.value})} placeholder="e.g. Vellore, Gudiyatham, Ranipet"/></label>
        <label>Anything else? (optional)<textarea rows="3" maxLength="1000" value={form.message} onChange={e => setForm({...form, message:e.target.value})} placeholder="Tell us briefly about your interest."/></label>
        <label className="agent-network-consent"><input type="checkbox" checked={form.consent} onChange={e => setForm({...form, consent:e.target.checked})}/> I agree that MrSa Properties may contact me about this application and process my details for Property Advisor onboarding.</label>
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Register as Property Advisor'}</button>
        <small className="agent-network-note"><Clock3 size={14}/> Your application remains pending until reviewed by MrSa Properties.</small>
      </form>
    </div>
  </section>
}
