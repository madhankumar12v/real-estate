import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  RefreshCw, MessageCircle, Users, Clock3, CheckCircle2, TrendingUp,
  Download, Search, CalendarClock, AlertCircle, BarChart3, Target, UserPlus, X, FileUp
} from 'lucide-react'
import '../crm-4.css'

const stages = ['New', 'Wrong Enquiry', 'Not_interested', 'Follow-up', 'Hot', 'Cold', 'Loan_needed', 'Booking', 'RNR', 'Closed']
const normaliseStage = value => ({ new: 'New', contacted: 'New', interested: 'Hot', not_interested: 'Not_interested', open: 'Open (legacy)', hot: 'Hot', cold: 'Cold', loan_needed: 'Loan_needed', booking: 'Booking', rnr: 'RNR', closed: 'Closed' }[String(value || '').trim()] || value || 'New')
const stageLabel = value => ({ open: 'Open (legacy)', 'Wrong Enquiry': 'Wrong Enquiry', Not_interested: 'Not_interested', 'Follow-up': 'Follow-up', Loan_needed: 'Loan_needed' }[value] || String(value || 'New'))
const toLocalInput = value => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}
const startOfDay = date => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const normaliseIndianPhone = value => {
  const raw = String(value || '').trim()
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  if (raw.startsWith('+')) return digits
  if (digits.length === 10) return '91' + digits
  if (digits.length === 11 && digits.startsWith('0')) return '91' + digits.slice(1)
  if (digits.length === 12 && digits.startsWith('91')) return digits
  return digits
}
const phoneKey = value => { const digits = String(value || '').replace(/\D/g, ''); return digits.length >= 10 ? digits.slice(-10) : '' }
const csvCell = value => '"' + String(value ?? '').replaceAll('"', '""') + '"'
const downloadReport = (rows, agents, periodLabel) => {
  const agentName = id => agents.find(agent => agent.id === id)?.full_name || 'Unassigned'
  const counts = stages.map(stage => [stageLabel(stage), rows.filter(row => normaliseStage(row.status) === stage).length])
  const sections = [
    ['MrSa Properties CRM Performance Report', periodLabel],
    [],
    ['KPI', 'Count'],
    ['Total enquiries', rows.length],
    ...counts,
    ['Overdue follow-ups', rows.filter(row => row.follow_up_at && new Date(row.follow_up_at) < new Date() && !['Closed', 'Not_interested'].includes(normaliseStage(row.status))).length],
    [],
    ['Enquiry source', 'Count'],
    ...Object.entries(rows.reduce((acc, row) => { const key = row.source || 'Unknown'; acc[key] = (acc[key] || 0) + 1; return acc }, {})),
    [],
    ['Property inventory source', 'Enquiries'],
    ...Object.entries(rows.reduce((acc, row) => { const key = ({ mrsa_direct: 'MrSa direct', owner_direct: 'Property owner', builder_direct: 'Builder / developer', channel_partner: 'Channel partner' })[row.listings?.listing_source] || (row.listing_id ? 'Legacy / unclassified' : 'General enquiry'); acc[key] = (acc[key] || 0) + 1; return acc }, {})),
    [],
    ['City / Town', 'Count'],
    ...Object.entries(rows.reduce((acc, row) => { const key = row.city_town || row.listings?.city || 'Not specified'; acc[key] = (acc[key] || 0) + 1; return acc }, {})),
    [],
    ['Property type', 'Count'],
    ...Object.entries(rows.reduce((acc, row) => { const key = row.listings?.property_type || 'General enquiry'; acc[key] = (acc[key] || 0) + 1; return acc }, {})),
    [],
    ['Agent', 'Total', 'Closed', 'Interested', 'Open'],
    ...[...new Set(rows.map(row => row.assigned_to || 'unassigned'))].map(id => {
      const mine = rows.filter(row => (row.assigned_to || 'unassigned') === id)
      return [id === 'unassigned' ? 'Unassigned' : agentName(id), mine.length, mine.filter(row => normaliseStage(row.status) === 'Closed').length, mine.filter(row => normaliseStage(row.status) === 'Hot').length, mine.filter(row => !['Closed', 'Not_interested'].includes(normaliseStage(row.status))).length]
    })
  ]
  const content = '\uFEFF' + sections.map(line => line.map(csvCell).join(',')).join('\r\n')
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'mrsa-crm-report-' + new Date().toISOString().slice(0, 10) + '.csv'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export default function CRMPage({ user, profile }) {
  const [rows, setRows] = useState([])
  const [agents, setAgents] = useState([])
  const [period, setPeriod] = useState('30d')
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(true)
  const [savingId, setSavingId] = useState('')
  const [showManualForm, setShowManualForm] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [importPreview, setImportPreview] = useState([])
  const [importNotice, setImportNotice] = useState('')
  const [importing, setImporting] = useState(false)
  const [manualSaving, setManualSaving] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [selectedIds, setSelectedIds] = useState([])
  const [bulkStage, setBulkStage] = useState('')
  const [bulkAgent, setBulkAgent] = useState('keep')
  const [bulkSaving, setBulkSaving] = useState(false)
  const [notesDrafts, setNotesDrafts] = useState({})
  const [manualDraft, setManualDraft] = useState({ buyer_name: '', buyer_phone: '', city_town: '', interest: 'Plots / Land', budget_range: '', heard_about: 'Manual / Walk-in', message: '', assigned_to: '' })
  const admin = profile?.role === 'admin'

  const load = async () => {
    setBusy(true)
    setMessage('')
    try {
      let all = []
      let from = 0
      const pageSize = 500
      while (true) {
        let request = supabase.from('enquiries')
          .select('id,listing_id,buyer_name,buyer_phone,city_town,budget_range,interest,heard_about,message,source,status,assigned_to,created_at,updated_at,follow_up_at,listings(title,city,property_type,listing_source)')
          .order('created_at', { ascending: false })
          .range(from, from + pageSize - 1)
        if (!admin) request = request.eq('assigned_to', user.id)
        const result = await request
        if (result.error) throw result.error
        all = all.concat(result.data || [])
        if (!result.data || result.data.length < pageSize) break
        from += pageSize
      }
      setRows(all)
      if (admin) {
        const agentResult = await supabase.from('profiles').select('id,full_name').eq('role', 'agent').order('full_name')
        if (agentResult.error) throw agentResult.error
        setAgents(agentResult.data || [])
      } else {
        setAgents([{ id: user.id, full_name: profile?.full_name || 'My leads' }])
      }
    } catch (error) {
      setMessage(error.message || 'Unable to load CRM records.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => { load() }, [user?.id, admin])

  const now = new Date()
  const periodStart = period === 'all' ? null : new Date(now.getTime() - (period === '7d' ? 7 : period === '30d' ? 30 : 90) * 86400000)
  const periodRows = useMemo(() => rows.filter(row => !periodStart || new Date(row.created_at) >= periodStart), [rows, period, periodStart?.getTime()])
  const stats = useMemo(() => {
    const total = periodRows.length
    const count = stage => periodRows.filter(row => normaliseStage(row.status) === stage).length
    const closed = count('Closed')
    const active = periodRows.filter(row => !['closed', 'not_interested'].includes(normaliseStage(row.status))).length
    const previousStart = periodStart ? new Date(periodStart.getTime() - (period === '7d' ? 7 : period === '30d' ? 30 : 90) * 86400000) : null
    const previous = previousStart ? rows.filter(row => {
      const date = new Date(row.created_at)
      return date >= previousStart && date < periodStart
    }).length : null
    return { total, open: count('Open (legacy)'), hot: count('Hot'), cold: count('Cold'), loan_needed: count('Loan_needed'), booking: count('Booking'), rnr: count('RNR'), closed, notInterested: count('Not_interested'), 'New': count('New'), 'Wrong Enquiry': count('Wrong Enquiry'), 'Follow-up': count('Follow-up'), active, conversion: total ? (closed / total) * 100 : 0, previous, change: previous === null ? null : total - previous }
  }, [periodRows, rows, period, periodStart?.getTime()])

  const overdue = rows.filter(row => row.follow_up_at && new Date(row.follow_up_at) < now && !['closed', 'not_interested'].includes(normaliseStage(row.status)))
  const upcoming = rows.filter(row => row.follow_up_at && new Date(row.follow_up_at) >= now && new Date(row.follow_up_at) <= new Date(now.getTime() + 7 * 86400000) && !['Closed', 'Not_interested', 'closed', 'not_interested'].includes(normaliseStage(row.status))).sort((a, b) => new Date(a.follow_up_at) - new Date(b.follow_up_at))
  const sourceBreakdown = Object.entries(periodRows.reduce((acc, row) => { const key = row.source || 'Unknown'; acc[key] = (acc[key] || 0) + 1; return acc }, {})).sort((a, b) => b[1] - a[1])
  const inventorySourceBreakdown = Object.entries(periodRows.reduce((acc, row) => { const key = ({ mrsa_direct: 'MrSa direct', owner_direct: 'Property owner', builder_direct: 'Builder / developer', channel_partner: 'Channel partner' })[row.listings?.listing_source] || (row.listing_id ? 'Legacy / unclassified' : 'General enquiry'); acc[key] = (acc[key] || 0) + 1; return acc }, {})).sort((a, b) => b[1] - a[1])
  const referralBreakdown = Object.entries(periodRows.reduce((acc, row) => { const key = row.heard_about || 'Not specified'; acc[key] = (acc[key] || 0) + 1; return acc }, {})).sort((a, b) => b[1] - a[1])
  const cityTownBreakdown = Object.entries(periodRows.reduce((acc, row) => { const key = row.city_town || row.listings?.city || 'Not specified'; acc[key] = (acc[key] || 0) + 1; return acc }, {})).sort((a, b) => b[1] - a[1]).slice(0, 6)
  const typeBreakdown = Object.entries(periodRows.reduce((acc, row) => { const key = row.listings?.property_type || 'General enquiry'; acc[key] = (acc[key] || 0) + 1; return acc }, {})).sort((a, b) => b[1] - a[1]).slice(0, 6)
  const agentBreakdown = [...new Set(periodRows.map(row => row.assigned_to || 'unassigned'))].map(id => {
    const mine = periodRows.filter(row => (row.assigned_to || 'unassigned') === id)
    return { id, name: id === 'unassigned' ? 'Unassigned' : agents.find(agent => agent.id === id)?.full_name || 'Agent', total: mine.length, closed: mine.filter(row => row.status === 'closed').length, interested: mine.filter(row => normaliseStage(row.status) === 'Hot').length, open: mine.filter(row => !['closed', 'not_interested'].includes(normaliseStage(row.status))).length }
  }).sort((a, b) => b.total - a.total)

  const duplicateCounts = useMemo(() => rows.reduce((counts, row) => { const key = phoneKey(row.buyer_phone); if (key) counts[key] = (counts[key] || 0) + 1; return counts }, {}), [rows])

  const visible = periodRows.filter(row => (filter === 'all' || normaliseStage(row.status) === filter) && [row.buyer_name, row.buyer_phone, row.city_town, row.budget_range, row.interest, row.heard_about, row.listings?.title, row.listings?.city, ].join(' ').toLowerCase().includes(query.toLowerCase()))

  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize))
  const pageRows = visible.slice((page - 1) * pageSize, page * pageSize)
  const pageIds = pageRows.map(row => row.id)
  const selectedOnPage = pageIds.filter(id => selectedIds.includes(id)).length
  useEffect(() => { setPage(1); setSelectedIds([]) }, [period, filter, query, pageSize])
  useEffect(() => { if (page > pageCount) setPage(pageCount) }, [page, pageCount])
  const togglePageSelection = checked => setSelectedIds(current => checked
    ? [...new Set([...current, ...pageIds])]
    : current.filter(id => !pageIds.includes(id)))
  const applyBulkUpdate = async () => {
    if (!selectedIds.length || (!bulkStage && bulkAgent === 'keep')) return
    const patch = { updated_at: new Date().toISOString() }
    if (bulkStage) patch.status = bulkStage
    if (admin && bulkAgent !== 'keep') patch.assigned_to = bulkAgent === 'unassigned' ? null : bulkAgent
    setBulkSaving(true)
    setMessage('')
    const { error } = await supabase.from('enquiries').update(patch).in('id', selectedIds)
    if (error) setMessage('Bulk update failed: ' + error.message)
    else setMessage(selectedIds.length + ' enquiry record(s) updated successfully.')
    setBulkSaving(false)
    setSelectedIds([])
    setBulkStage('')
    setBulkAgent('keep')
    await load()
  }

  const importAliases = {
    buyer_name: ['customer name','buyer name','name','full name'], buyer_phone: ['mobile number','mobile','phone number','phone','contact number'],
    city_town: ['city / town','city town','city','town','location'], interest: ['interested in','interest','requirement','property type'],
    budget_range: ['budget','budget range'], heard_about: ['source','enquiry source','referral source','how did you hear about us'],
    message: ['notes','message','remarks','comments'], status: ['status','stage','lead status'], follow_up_at: ['follow-up date','follow up date','followup date']
  }
  const importHeader = value => String(value || '').trim().toLowerCase().replace(/[_-]+/g,' ').replace(/\s+/g,' ')
  const importValue = (row, field) => { const key = Object.keys(row).find(k => importAliases[field].includes(importHeader(k))); return key ? row[key] : '' }
  const handleImportFile = async file => {
    setImportNotice(''); setImportPreview([]);
    if (!file) return;
    try {
      const XLSX = await import('xlsx');
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
      const seen = new Set();
      const prepared = raw.map((r, i) => {
        const name = String(importValue(r,'buyer_name') || '').trim();
        const digits = String(importValue(r,'buyer_phone') || '').replace(/\D/g,'');
        const mobile = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits;
        const key = mobile.length === 10 ? mobile : '';
        const duplicate = key && (seen.has(key) || rows.some(old => phoneKey(old.buyer_phone) === key));
        if (key) seen.add(key);
        const statusText = String(importValue(r,'status') || '').trim();
        const statusKey = importHeader(statusText);
        const status = ({'new':'New','wrong enquiry':'Wrong Enquiry','not interested':'Not_interested','not_interested':'Not_interested','follow up':'Follow-up','follow-up':'Follow-up','hot':'Hot','cold':'Cold','loan needed':'Loan_needed','loan_needed':'Loan_needed','booking':'Booking','rnr':'RNR','closed':'Closed','open':'New','contacted':'New','interested':'Hot'})[statusKey] || 'New';
        const sourceText = importHeader(importValue(r,'heard_about'));
        const source = ({website:'website',property:'property',whatsapp:'whatsapp',phone:'phone','phone call':'phone','99acres':'99acres','99 acres':'99acres',olx:'olx','housing.com':'housing_com','housing com':'housing_com',housing:'housing_com'})[sourceText] || 'other';
        const followText = importValue(r,'follow_up_at'); const followDate = followText ? new Date(followText) : null;
        return { _line:i+2, _error:!name?'Missing customer name':!/^([6-9]\d{9})$/.test(mobile)?'Invalid Indian mobile number':duplicate?'Duplicate mobile number':'',
          buyer_name:name, buyer_phone:key?'+91'+mobile:'', city_town:String(importValue(r,'city_town')||'').trim()||null,
          interest:String(importValue(r,'interest')||'').trim()||null, budget_range:String(importValue(r,'budget_range')||'').trim()||null,
          heard_about:String(importValue(r,'heard_about')||'').trim()||null, message:String(importValue(r,'message')||'').trim()||null,
          source, status, assigned_to:null, follow_up_at:followDate && !Number.isNaN(followDate.getTime()) ? followDate.toISOString() : null };
      }).filter(r => r.buyer_name || r.buyer_phone || r.city_town || r.message);
      setImportPreview(prepared);
      if (!prepared.length) setImportNotice('No customer rows found. Check the header row and data.');
    } catch (error) { setImportNotice('Could not read this file: ' + (error.message || 'Unsupported file.')); }
  }
  const confirmImport = async () => {
    const valid = importPreview.filter(r => !r._error);
    if (!valid.length) { setImportNotice('No valid rows to import.'); return; }
    setImporting(true); setImportNotice(''); let count = 0;
    try {
      for (let i=0; i<valid.length; i+=50) {
        const batch = valid.slice(i,i+50).map(({_line,_error,...record}) => record);
        const { error } = await supabase.from('enquiries').insert(batch);
        if (error) throw new Error('Batch failed after '+count+' saved rows: '+error.message);
        count += batch.length;
      }
      setImportNotice('Imported '+count+' new enquiries. Skipped '+(importPreview.length-count)+' invalid or duplicate rows.');
      setImportPreview([]); setPeriod('all'); await load();
    } catch (error) { setImportNotice(error.message || 'Import failed.'); }
    finally { setImporting(false); }
  }
  const downloadImportTemplate = () => {
    const csv = '\\uFEFFCustomer Name,Mobile Number,City / Town,Interested In,Budget,Source,Status,Follow-up Date,Notes\\r\\nExample Customer,9876543210,Vellore,Plots / Land,Below ₹5L,Website,new,,Sample note';
    const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));
    const a = document.createElement('a'); a.href=url; a.download='mrsa-crm-import-template.csv'; a.click(); URL.revokeObjectURL(url);
  }
  const exportEnquiries = () => {
    const headers = ['Customer Name','Mobile Number','City / Town','Interested In','Budget','Source','Status','Assigned Agent','Follow-up Date','Notes'];
    const values = rows.map(r => [r.buyer_name,r.buyer_phone,r.city_town,r.interest,r.budget_range,r.source,normaliseStage(r.status),agents.find(a=>a.id===r.assigned_to)?.full_name||'Unassigned',r.follow_up_at,r.message]);
    const csv = '\\uFEFF'+[headers,...values].map(line=>line.map(csvCell).join(',')).join('\\r\\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'})); const a=document.createElement('a'); a.href=url; a.download='mrsa-crm-enquiries.csv'; a.click(); URL.revokeObjectURL(url);
  }

  const exportExcelEnquiries = async () => {
    const XLSX = await import('xlsx');
    const data = rows.map(r => ({'Customer Name':r.buyer_name,'Mobile Number':r.buyer_phone,'City / Town':r.city_town||'','Interested In':r.interest||'','Budget':r.budget_range||'','Source':r.source||'','Status':normaliseStage(r.status),'Assigned Agent':agents.find(a=>a.id===r.assigned_to)?.full_name||'Unassigned','Follow-up Date':r.follow_up_at||'','Notes':r.message||''}));
    const wb = XLSX.utils.book_new(); const ws = XLSX.utils.json_to_sheet(data); XLSX.utils.book_append_sheet(wb,ws,'CRM Enquiries'); XLSX.writeFile(wb,'mrsa-crm-enquiries.xlsx');
  }
  const downloadExcelTemplate = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new(); const ws = XLSX.utils.aoa_to_sheet([['Customer Name','Mobile Number','City / Town','Interested In','Budget','Source','Status','Follow-up Date','Notes'],['Example Customer','9876543210','Vellore','Plots / Land','Below ₹5L','Website','new','','Sample note']]);
    XLSX.utils.book_append_sheet(wb,ws,'Import Template'); XLSX.writeFile(wb,'mrsa-crm-import-template.xlsx');
  }

  const manualPhoneDigits = manualDraft.buyer_phone.replace(/\D/g, '')
  const duplicatePhoneRows = manualPhoneDigits.length >= 10
    ? rows.filter(row => String(row.buyer_phone || '').replace(/\D/g, '').slice(-10) === manualPhoneDigits.slice(-10))
    : []
  const submitManualEnquiry = async event => {
    event.preventDefault()
    if (!admin) return
    const name = manualDraft.buyer_name.trim()
    const digits = manualPhoneDigits
    const tenDigits = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits
    if (!name) { setMessage('Please enter the customer name.'); return }
    if (!/^[6-9]\d{9}$/.test(tenDigits)) { setMessage('Enter a valid 10-digit Indian mobile number.'); return }
    if (duplicatePhoneRows.length && !window.confirm('This mobile number already exists on ' + duplicatePhoneRows.length + ' CRM record(s). Add another enquiry anyway?')) return
    setManualSaving(true)
    setMessage('')
    const sourceByChannel = {
      'Manual / Walk-in': 'manual',
      'Phone call': 'phone',
      'WhatsApp': 'whatsapp',
      'Referral': 'referral',
      'Channel Partner': 'channel_partner',
      'Facebook': 'facebook',
      'Instagram': 'instagram',
      'YouTube': 'youtube',
      '99acres': '99acres',
      'OLX': 'olx',
      'Housing.com': 'housing_com',
      'Website': 'website',
      'Other': 'other'
    }
    const payload = {
      buyer_name: name,
      buyer_phone: '+91' + tenDigits,
      city_town: manualDraft.city_town.trim() || null,
      interest: manualDraft.interest || null,
      budget_range: manualDraft.budget_range || null,
      heard_about: manualDraft.heard_about || 'Manual / Walk-in',
      message: manualDraft.message.trim() || null,
      source: sourceByChannel[manualDraft.heard_about] || 'manual',
      status: 'New',
      assigned_to: manualDraft.assigned_to || null
    }
    try {
      // Do not request a returned row here: Supabase INSERT can be permitted by RLS
      // while SELECT on the inserted row is restricted. The old .select().single()
      // caused valid inserts to be reported as failures under those policies.
      const { error } = await supabase.from('enquiries').insert(payload)
      if (error) throw error
      setManualDraft({ buyer_name: '', buyer_phone: '', city_town: '', interest: 'Plots / Land', budget_range: '', heard_about: 'Manual / Walk-in', message: '', assigned_to: '' })
      setShowManualForm(false)
      setPeriod('all')
      await load()
      setMessage('Manual enquiry saved successfully.')
    } catch (error) {
      setMessage('Unable to save enquiry: ' + (error?.message || 'Please check your connection and database permissions.'))
    } finally {
      setManualSaving(false)
    }
  }

  const saveNotes = async (id) => {
    const next = String(notesDrafts[id] ?? rows.find(row => row.id === id)?.message ?? '').trim()
    const current = rows.find(row => row.id === id)?.message || ''
    if (next === current) return
    await update(id, { message: next || null })
  }

  const update = async (id, patch) => {
    setSavingId(id)
    const result = await supabase.from('enquiries').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
    if (result.error) setMessage(result.error.message)
    else setMessage('Enquiry updated successfully.')
    setSavingId('')
    await load()
  }

  const periodLabel = period === 'all' ? 'All available records' : 'Last ' + (period === '7d' ? '7' : period === '30d' ? '30' : '90') + ' days'
  const maxBar = Math.max(1, ...[...cityTownBreakdown, ...typeBreakdown, ...sourceBreakdown, ...inventorySourceBreakdown].map(item => item[1]))
  const renderBars = items => items.length ? <div className="crm4-bars">{items.map(([label, value]) => <div className="crm4-bar-row" key={label}><span title={label}>{label}</span><div className="crm4-track"><i style={{ width: (value / maxBar * 100) + '%' }}/></div><b>{value}</b></div>)}</div> : <p className="crm4-empty-note">No records for this period.</p>

  return <section className="section page-section crm4">
    <div className="crm4-heading">
      <div><span className="eyebrow">MRSA SALES WORKSPACE · 4.1</span><h1>Enquiry CRM</h1><p className="muted">A clearer view of leads, agent activity and follow-up priorities.</p></div>
      <div className="crm4-toolbar">
        <select aria-label="Report period" value={period} onChange={event => setPeriod(event.target.value)}><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="all">All records</option></select>
        {admin && <button className="btn btn-primary" onClick={() => setShowManualForm(value => !value)}><UserPlus size={15}/> Add Enquiry</button>}
        {admin && <button className="btn btn-outline" onClick={() => setShowImport(value => !value)}><FileUp size={15}/> Import Excel / CSV</button>}
        {admin && <button className="btn btn-outline" onClick={exportEnquiries} disabled={!rows.length}><Download size={15}/> Export CSV</button>}
        {admin && <button className="btn btn-outline" onClick={exportExcelEnquiries} disabled={!rows.length}><Download size={15}/> Export Excel</button>}
        <button className="btn btn-outline" onClick={load} disabled={busy}><RefreshCw size={15}/> Refresh</button>
        <button className="btn btn-primary" onClick={() => downloadReport(periodRows, agents, periodLabel)} disabled={!periodRows.length}><Download size={15}/> Export report</button>
      </div>
    </div>
    {message && <p className="notice" role="status">{message}</p>}
    {showImport && admin && <section className="crm4-import-panel"><div className="crm4-section-title"><div><h2>Import Excel / CSV</h2><p>Upload a file, review duplicates and validation, then confirm import.</p></div><button type="button" className="btn btn-outline" onClick={() => setShowImport(false)}>Close</button></div><div className="crm4-import-actions"><input type="file" accept=".xlsx,.xls,.csv" onChange={e => handleImportFile(e.target.files?.[0])}/><button type="button" className="btn btn-outline" onClick={downloadImportTemplate}>CSV template</button><button type="button" className="btn btn-outline" onClick={downloadExcelTemplate}>Excel template</button></div>{importNotice && <p className="notice" role="status">{importNotice}</p>}{importPreview.length>0 && <><p className="crm4-import-meta">{importPreview.filter(r=>!r._error).length} ready · {importPreview.filter(r=>r._error).length} skipped / invalid</p><div className="crm4-import-table-wrap"><table className="crm4-import-table"><thead><tr><th>Row</th><th>Name</th><th>Mobile</th><th>City</th><th>Validation</th></tr></thead><tbody>{importPreview.slice(0,40).map(r=><tr key={r._line}><td>{r._line}</td><td>{r.buyer_name||'—'}</td><td>{r.buyer_phone||'—'}</td><td>{r.city_town||'—'}</td><td>{r._error||'Ready'}</td></tr>)}</tbody></table></div><button type="button" className="btn btn-primary" disabled={importing||!importPreview.some(r=>!r._error)} onClick={confirmImport}>{importing?'Importing…':'Import valid rows'}</button></>}</section>}
    {showManualForm && admin && <form className="crm4-manual-form" onSubmit={submitManualEnquiry}>
      <div className="crm4-section-title"><div><h2><UserPlus size={17}/> Add manual enquiry</h2><p>Record a phone, walk-in or offline customer enquiry directly in CRM.</p></div><button type="button" className="btn btn-outline" onClick={() => setShowManualForm(false)} aria-label="Close form"><X size={15}/> Close</button></div>
      <div className="crm4-manual-grid">
        <label>Customer name *<input required value={manualDraft.buyer_name} onChange={event => setManualDraft({ ...manualDraft, buyer_name: event.target.value })} placeholder="Customer full name"/></label>
        <label>Mobile number *<input required type="tel" inputMode="numeric" value={manualDraft.buyer_phone} onChange={event => setManualDraft({ ...manualDraft, buyer_phone: event.target.value })} placeholder="10-digit mobile number"/></label>
        <label>City / Town<input value={manualDraft.city_town} onChange={event => setManualDraft({ ...manualDraft, city_town: event.target.value })} placeholder="e.g. Vellore, Katpadi"/></label>
        <label>Interested in<select value={manualDraft.interest} onChange={event => setManualDraft({ ...manualDraft, interest: event.target.value })}><option>Plots / Land</option><option>Residential Property</option><option>Commercial Property</option><option>General enquiry</option><option>Other</option></select></label>
        <label>Budget<select value={manualDraft.budget_range} onChange={event => setManualDraft({ ...manualDraft, budget_range: event.target.value })}><option value="">Not specified</option><option>Below ₹5L</option><option>₹6–10L</option><option>₹10–15L</option><option>₹15–20L</option><option>₹20–30L</option><option>Above ₹30L</option></select></label>
        <label>Enquiry source<select value={manualDraft.heard_about} onChange={event => setManualDraft({ ...manualDraft, heard_about: event.target.value })}><option>Manual / Walk-in</option><option>Phone call</option><option>WhatsApp</option><option>Referral</option><option>Channel Partner</option><option>Facebook</option><option>Instagram</option><option>YouTube</option><option>99acres</option><option>OLX</option><option>Housing.com</option><option>Website</option><option>Other</option></select></label>
        <label>Assign agent<select value={manualDraft.assigned_to} onChange={event => setManualDraft({ ...manualDraft, assigned_to: event.target.value })}><option value="">Unassigned</option>{agents.map(agent => <option key={agent.id} value={agent.id}>{agent.full_name || 'Agent'}</option>)}</select></label>
        <label className="crm4-manual-notes">Notes / requirement<textarea rows="3" value={manualDraft.message} onChange={event => setManualDraft({ ...manualDraft, message: event.target.value })} placeholder="Customer requirement, preferred location, call details…"/></label>
      </div>
      {duplicatePhoneRows.length > 0 && <p className="crm4-duplicate-warning">This number already appears on {duplicatePhoneRows.length} CRM record(s). You can still add a separate enquiry after confirmation; existing records will not be changed.</p>}
      <div className="crm4-manual-footer"><small>New entries are saved as <b>New</b>; source reports use the selected channel.</small><button type="submit" className="btn btn-primary" disabled={manualSaving}>{manualSaving ? 'Saving…' : 'Save Enquiry'}</button></div>
    </form>}
    {busy ? <div className="crm4-loading">Loading your CRM performance…</div> : <>
      <div className="crm4-summary"><span>{periodLabel}</span><span>{admin ? 'Administrator view · all permitted enquiries' : 'Agent view · enquiries assigned to you'}</span></div>
      <div className="crm4-kpis">
        <article><span className="crm4-kpi-icon"><Users size={18}/></span><small>Total enquiries</small><strong>{stats.total}</strong><em>{stats.previous === null ? 'All available records' : (stats.change > 0 ? '+' : '') + stats.change + ' vs previous period'}</em></article>
        <article><span className="crm4-kpi-icon"><Target size={18}/></span><small>Open leads</small><strong>{stats.open}</strong><em>{stats.hot} hot · {stats.cold} cold</em></article>
        <article><span className="crm4-kpi-icon"><CheckCircle2 size={18}/></span><small>Closed enquiries</small><strong>{stats.closed}</strong><em>{stats.conversion.toFixed(1)}% conversion rate</em></article>
        <article><span className="crm4-kpi-icon"><Clock3 size={18}/></span><small>Overdue follow-ups</small><strong>{overdue.length}</strong><em>{upcoming.length} due in next 7 days</em></article>
      </div>
      <div className="crm4-status-panel">
        <div className="crm4-section-title"><div><h2>Lead pipeline</h2><p>Enquiry stages for {periodLabel.toLowerCase()}.</p></div><span><TrendingUp size={16}/> Conversion: closed ÷ total</span></div>
        <div className="crm4-pipeline">{stages.map(stage => <button key={stage} className={filter === stage ? 'selected' : ''} onClick={() => setFilter(filter === stage ? 'all' : stage)}><small>{stageLabel(stage)}</small><b>{stage === 'Not_interested' ? stats.notInterested : stats[stage] || 0}</b></button>)}</div>
        <div className="crm4-conversion"><div><span>Closed conversion</span><b>{stats.conversion.toFixed(1)}%</b></div><div className="crm4-track"><i style={{ width: Math.min(100, stats.conversion) + '%' }}/></div></div>
      </div>
      <div className="crm4-grid">
        <article className="crm4-panel"><div className="crm4-section-title"><div><h2>Property inventory source</h2><p>Which supply channel generated property enquiries.</p></div><Building2 size={18}/></div>{renderBars(inventorySourceBreakdown)}</article>
        <article className="crm4-panel"><div className="crm4-section-title"><div><h2>Enquiry sources</h2><p>Where your leads come from.</p></div><BarChart3 size={18}/></div>{renderBars(sourceBreakdown)}</article>
        <article className="crm4-panel"><div className="crm4-section-title"><div><h2>How customers heard about us</h2><p>Marketing channels selected in the enquiry form.</p></div><BarChart3 size={18}/></div>{renderBars(referralBreakdown)}</article>
        <article className="crm4-panel"><div className="crm4-section-title"><div><h2>City / Town demand</h2><p>Customer-selected location, then property location where available.</p></div><BarChart3 size={18}/></div>{renderBars(cityTownBreakdown)}</article>
        <article className="crm4-panel"><div className="crm4-section-title"><div><h2>Property interest</h2><p>Most enquired property categories.</p></div><BarChart3 size={18}/></div>{renderBars(typeBreakdown)}</article>
        <article className="crm4-panel"><div className="crm4-section-title"><div><h2>Agent performance</h2><p>Assigned leads and outcomes.</p></div><Users size={18}/></div>
          {agentBreakdown.length ? <div className="crm4-agent-list">{agentBreakdown.map(agent => <div className="crm4-agent" key={agent.id}><div><b>{agent.name}</b><small>{agent.total} leads · {agent.closed} closed · {agent.interested} interested</small></div><span>{agent.open} open</span></div>)}</div> : <p className="crm4-empty-note">No agent data for this period.</p>}
        </article>
      </div>
      <div className="crm4-grid crm4-follow-grid">
        <article className="crm4-panel"><div className="crm4-section-title"><div><h2><AlertCircle size={17}/> Overdue follow-ups</h2><p>Open leads with a past follow-up date.</p></div><strong className="crm4-count-warn">{overdue.length}</strong></div>
          {overdue.slice(0, 6).map(row => <div className="crm4-follow-row" key={row.id}><div><b>{row.buyer_name}</b><small>{row.listings?.title || 'General enquiry'} · {new Date(row.follow_up_at).toLocaleDateString('en-IN')}</small></div><button className="btn btn-outline" onClick={() => window.open('https://wa.me/' + normaliseIndianPhone(row.buyer_phone), '_blank', 'noopener,noreferrer')}><MessageCircle size={14}/> WhatsApp</button></div>)}
          {!overdue.length && <p className="crm4-empty-note">No overdue follow-ups. Good work!</p>}
        </article>
        <article className="crm4-panel"><div className="crm4-section-title"><div><h2><CalendarClock size={17}/> Upcoming follow-ups</h2><p>Due in the next seven days.</p></div><strong>{upcoming.length}</strong></div>
          {upcoming.slice(0, 6).map(row => <div className="crm4-follow-row" key={row.id}><div><b>{row.buyer_name}</b><small>{row.listings?.title || 'General enquiry'} · {new Date(row.follow_up_at).toLocaleString('en-IN')}</small></div><button className="btn btn-outline" onClick={() => window.open('https://wa.me/' + normaliseIndianPhone(row.buyer_phone), '_blank', 'noopener,noreferrer')}><MessageCircle size={14}/> WhatsApp</button></div>)}
          {!upcoming.length && <p className="crm4-empty-note">No upcoming follow-ups scheduled.</p>}
        </article>
      </div>
      <div className="crm4-leads">
        <div className="crm4-section-title"><div><h2>Enquiry workspace</h2><p>Search, filter, assign and manage large batches of customer leads.</p></div><span>{visible.length.toLocaleString("en-IN")} matching / {periodRows.length.toLocaleString("en-IN")} total</span></div>
        <div className="crm4-search"><label><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search buyer, phone, city / town, property or requirement"/></label><select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">All stages</option>{stages.map(stage => <option key={stage} value={stage}>{stageLabel(stage)}</option>)}</select></div>
        <div className="crm4-bulkbar">
          <label className="crm4-select-page"><input type="checkbox" checked={pageRows.length > 0 && selectedOnPage === pageRows.length} onChange={event => togglePageSelection(event.target.checked)}/> Select this page ({pageRows.length})</label>
          <span>{selectedIds.length} selected</span>
          <select value={bulkStage} onChange={event => setBulkStage(event.target.value)} aria-label="Bulk lead stage"><option value="">Change stage…</option>{stages.map(stage => <option key={stage} value={stage}>{stageLabel(stage)}</option>)}</select>
          {admin && <select value={bulkAgent} onChange={event => setBulkAgent(event.target.value)} aria-label="Bulk assign agent"><option value="keep">Keep current agent</option><option value="unassigned">Unassign</option>{agents.map(agent => <option key={agent.id} value={agent.id}>{agent.full_name || 'Agent'}</option>)}</select>}
          <button className="btn btn-primary" disabled={!selectedIds.length || (!bulkStage && bulkAgent === 'keep') || bulkSaving} onClick={applyBulkUpdate}>{bulkSaving ? 'Updating…' : 'Apply to selected'}</button>
        </div>
        <div className="crm4-pagination-top"><span>Showing {visible.length ? ((page - 1) * pageSize + 1).toLocaleString("en-IN") : 0}–{Math.min(page * pageSize, visible.length).toLocaleString("en-IN")} of {visible.length.toLocaleString("en-IN")}</span><label>Rows per page <select value={pageSize} onChange={event => setPageSize(Number(event.target.value))}><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option></select></label></div>
        <div className="crm4-record-list">{pageRows.map(row => <article className="crm4-record" key={row.id}>
          <div className="crm4-record-main"><label className="crm4-row-select"><input type="checkbox" checked={selectedIds.includes(row.id)} onChange={event => setSelectedIds(current => event.target.checked ? [...current, row.id] : current.filter(id => id !== row.id))}/> Select lead</label><b>{row.buyer_name}</b><small>{row.buyer_phone} · {new Date(row.created_at).toLocaleDateString('en-IN')}</small>{phoneKey(row.buyer_phone) && duplicateCounts[phoneKey(row.buyer_phone)] > 1 && <small className="crm4-duplicate-flag">Possible duplicate · {duplicateCounts[phoneKey(row.buyer_phone)]} records share this mobile</small>}<p>{row.listings?.title || 'General enquiry'}{row.listings?.city ? ' · ' + row.listings.city : ''}</p>{(row.city_town || row.interest || row.budget_range || row.heard_about) && <small className="crm4-message">{[row.city_town && `City / Town: ${row.city_town}`, row.interest && `Interested in: ${row.interest}`, row.budget_range && `Budget: ${row.budget_range}`, row.heard_about && `Heard about us: ${row.heard_about}`].filter(Boolean).join(' · ')}</small>}{row.follow_up_at && <small className={new Date(row.follow_up_at) < now && !['closed', 'not_interested'].includes(normaliseStage(row.status)) ? 'crm4-overdue-text' : 'crm4-muted'}>Follow-up: {new Date(row.follow_up_at).toLocaleString('en-IN')}</small>}{row.message && <div className="crm4-note-preview"><b>Customer notes</b><p>{row.message}</p></div>}</div>
          <div className="crm4-record-actions"><a className="btn btn-whatsapp" href={'https://wa.me/' + normaliseIndianPhone(row.buyer_phone) + '?text=' + encodeURIComponent('Hello ' + row.buyer_name + ', following up on your MrSa Properties enquiry.')} target="_blank" rel="noreferrer"><MessageCircle size={14}/> WhatsApp</a><label className="crm4-follow-input">Next follow-up<input type="datetime-local" value={toLocalInput(row.follow_up_at)} disabled={savingId === row.id} onChange={event => update(row.id, { follow_up_at: event.target.value ? new Date(event.target.value).toISOString() : null })}/></label><label>Lead stage<select value={normaliseStage(row.status)} disabled={savingId === row.id} onChange={event => update(row.id, { status: event.target.value })}>{normaliseStage(row.status) === 'Open (legacy)' && <option value="open">Open (legacy)</option>}{stages.map(stage => <option key={stage} value={stage}>{stageLabel(stage)}</option>)}</select></label>{admin && <label>Assign agent<select value={row.assigned_to || ''} disabled={savingId === row.id} onChange={event => update(row.id, { assigned_to: event.target.value || null })}><option value="">Unassigned</option>{agents.map(agent => <option key={agent.id} value={agent.id}>{agent.full_name || 'Agent'}</option>)}</select></label>}</div>
          <details className="crm4-record-notes"><summary>Notes · {row.message ? 'View / edit saved notes' : 'Add customer notes'}</summary><textarea rows="5" value={notesDrafts[row.id] ?? row.message ?? ''} placeholder="Add call notes, customer requirements or next steps…" onChange={event => setNotesDrafts(current => ({ ...current, [row.id]: event.target.value }))}/><div className="crm4-notes-footer"><small>Long notes are supported. Save after editing.</small><button type="button" className="btn btn-primary" disabled={savingId === row.id || (notesDrafts[row.id] ?? row.message ?? '') === (row.message || '')} onClick={() => saveNotes(row.id)}>{savingId === row.id ? 'Saving…' : 'Save notes'}</button></div></details>
        </article>)}</div>
        <div className="crm4-pagination"><button className="btn btn-outline" disabled={page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button><span>Page {page} of {pageCount}</span><button className="btn btn-outline" disabled={page >= pageCount} onClick={() => setPage(value => Math.min(pageCount, value + 1))}>Next</button></div>
        {!visible.length && <div className="crm4-empty"><Users size={28}/><h3>No enquiries found</h3><p>Try another filter or search term.</p></div>}
      </div>
    </>}
  </section>
}
