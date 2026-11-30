import {useCallback,useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowLeft,RefreshCw,Instagram,ExternalLink,CheckCircle2,UserRound,MessageCircle} from 'lucide-react'
import {supabase} from '../lib/supabase'
const time=v=>v?new Date(v).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST':'—'
export default function InstagramCommentLeadsPage(){
 const [leads,setLeads]=useState([]),[sync,setSync]=useState(null),[busy,setBusy]=useState(false),[syncing,setSyncing]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[phones,setPhones]=useState({}),[filter,setFilter]=useState('open')
 const api=async(path,body)=>{const {data,error}=await supabase.auth.getSession();if(error)throw error;const token=data.session?.access_token;if(!token)throw new Error('Please sign in again.');const r=await fetch(path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Request failed.');return d}
 const load=useCallback(async()=>{setBusy(true);setError('');try{const d=await api('/api/instagram/leads');setLeads(d.leads||[]);setSync(d.sync||null)}catch(e){setError(e.message)}finally{setBusy(false)}},[])
 useEffect(()=>{load()},[load])
 const runSync=async()=>{setSyncing(true);setError('');setNotice('');try{const d=await api('/api/instagram/leads/sync',{});setNotice('Sync complete: '+d.scanned+' comments scanned; '+d.matched+' potential enquiries detected; '+(Number.isFinite(d.saved)?d.saved+' confirmed saved to the dashboard database.':'database save confirmation unavailable.'));await load()}catch(e){setError(e.message);await load()}finally{setSyncing(false)}}
 const status=async(lead,value)=>{try{await api('/api/instagram/leads/status',{comment_id:lead.comment_id,status:value});await load()}catch(e){setError(e.message)}}
 const convert=async lead=>{try{await api('/api/instagram/leads/convert',{comment_id:lead.comment_id,buyer_phone:phones[lead.comment_id]||''});setNotice('Converted to CRM enquiry with source Instagram.');await load()}catch(e){setError(e.message)}}
 const visible=leads.filter(x=>filter==='all'||(filter==='open'?!['converted','not_interested'].includes(x.lead_status):x.lead_status===filter))
 return <section className="section page-section">
  <div className="section-heading" style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
   <div><span className="eyebrow">MRSA PROPERTIES · CRM</span><h1><Instagram size={24}/> Instagram Comment Leads</h1><p className="muted">Potential property enquiries only. Replies are manual; ordinary comments are excluded.</p></div>
   <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><Link className="btn btn-outline" to="/admin/instagram"><ArrowLeft size={15}/> Instagram Manager</Link><button className="btn btn-primary" onClick={runSync} disabled={syncing}><RefreshCw size={15}/>{syncing?'Syncing…':'Sync comments'}</button></div>
  </div>
  <div className="stats-grid" style={{marginBottom:16}}>
   <div className="stat-card"><strong>{leads.length}</strong><span>Potential enquiries</span></div><div className="stat-card"><strong>{leads.filter(x=>x.lead_status==='new').length}</strong><span>New</span></div><div className="stat-card"><strong>{leads.filter(x=>x.lead_status==='contacted').length}</strong><span>Contacted</span></div><div className="stat-card"><strong>{leads.filter(x=>x.lead_status==='converted').length}</strong><span>Converted to CRM</span></div>
  </div>
  <div className="card" style={{padding:16,marginBottom:16}}><b>Automatic sync</b><p className="muted">Last sync: {time(sync?.last_sync_at)} · {sync?.last_sync_status||'Not synced'}</p><small>{sync?.last_sync_message||'Worker background sync runs every 15 minutes and checks the newest 20 Instagram media posts and comments from the last 30 days.'}</small></div>
  {error&&<p className="form-error">{error}</p>}{notice&&<p className="form-success">{notice}</p>}
  <div style={{display:'flex',gap:10,alignItems:'center',marginBottom:12,flexWrap:'wrap'}}><b>Enquiry comments</b><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="open">Open leads</option><option value="all">All leads</option><option value="new">New</option><option value="contacted">Contacted</option><option value="interested">Interested</option><option value="not_interested">Not interested</option><option value="converted">Converted</option></select><button className="btn btn-outline" onClick={load} disabled={busy}><RefreshCw size={14}/> Refresh</button></div>
  {!visible.length&&!busy&&<div className="card" style={{padding:24,textAlign:'center'}}><MessageCircle size={25}/><p>No matching comments. Run a sync to check recent Instagram comments.</p></div>}
  <div style={{display:'grid',gap:12}}>{visible.map(lead=><article className="card" key={lead.comment_id} style={{padding:16}}>
   <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><div><b><UserRound size={15}/> {lead.author_name||'Instagram user'}</b><p className="muted">{time(lead.comment_published_at)} · {lead.lead_status}</p></div>{lead.comment_url&&<a className="btn btn-outline" href={lead.comment_url} target="_blank" rel="noreferrer"><ExternalLink size={14}/> Open post</a>}</div>
   {lead.media_caption&&<p className="muted" style={{marginBottom:6}}>Post: {lead.media_caption}</p>}<p style={{whiteSpace:'pre-wrap'}}>{lead.comment_text}</p>
   <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}>{lead.lead_status!=='converted'&&<><input type="tel" inputMode="numeric" placeholder="Customer mobile number (required)" value={phones[lead.comment_id]||''} onChange={e=>setPhones(p=>({...p,[lead.comment_id]:e.target.value}))} style={{flex:'1 1 220px'}}/><button className="btn btn-primary" onClick={()=>convert(lead)}><CheckCircle2 size={14}/> Convert to CRM</button><select value={lead.lead_status||'new'} onChange={e=>status(lead,e.target.value)}><option value="new">New</option><option value="contacted">Contacted</option><option value="interested">Interested</option><option value="not_interested">Not interested</option></select></>}{lead.crm_enquiry_id&&<small>CRM ID: {lead.crm_enquiry_id}</small>}</div>
  </article>)}</div>
 </section>
}
