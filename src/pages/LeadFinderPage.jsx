import {useCallback,useEffect,useMemo,useState} from 'react'
import {Download,Facebook,FileUp,Filter,Link as LinkIcon,RefreshCw,Search,Upload,CheckCircle2,AlertCircle,MessageSquareText} from 'lucide-react'
import {supabase} from '../lib/supabase'

const PLACES=['Vellore','Katpadi','Gudiyatham','Ranipet','Arcot','Anaicut','Walajah','Sholinghur','Ambur','Vaniyambadi','Thorapadi','Pallikonda','Latheri','Sethukkarai','Anaicut','Melvisharam','Kaveripakkam']
const BUY_WORDS=['looking to buy','want to buy','need a plot','need plot','required plot','plot required','looking for plot','looking for land','want land','buying','purchase','buyer','தேவை','வேண்டும்','வாங்க வேண்டும்','வாங்க விரும்பு','மனை வேண்டும்','நிலம் வேண்டும்','பிளாட் வேண்டும்','வீடு வாங்க']
const SELL_WORDS=['for sale','selling my','available for sale','owner selling','விற்பனைக்கு','விற்க']
const BROKER_WORDS=['broker','agent required','channel partner','commission','brokerage','ரியல் எஸ்டேட் ஏஜென்ட்','ப்ரோக்கர்']
const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim()
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,'0')}
function analyse(text){
 const raw=String(text||'').trim(),s=norm(raw),keywords=[]
 const hasAny=arr=>arr.some(w=>s.includes(norm(w)))
 const buyer=hasAny(BUY_WORDS),seller=hasAny(SELL_WORDS),broker=hasAny(BROKER_WORDS)
 const intent=broker?'broker':seller&&!buyer?'seller':buyer?'buyer':'unclear'
 const location=PLACES.find(p=>s.includes(p.toLowerCase()))||''
 const budgetMatch=raw.match(/(?:₹|rs\.?|inr\s*)\s?[\d,.]+\s?(?:lakh|lakhs|lac|crore|cr)?|(?:under|below|budget|upto|up to)\s*₹?\s?[\d,.]+\s?(?:lakh|lakhs|lac|crore|cr)?|\b\d+(?:\.\d+)?\s*(?:lakh|lakhs|lac|crore|cr)\b/i)
 const sizeMatch=raw.match(/\b\d{2,4}\s*[x×*]\s*\d{2,4}\b|\b\d{3,5}\s*(?:sq\.?\s*ft|sqft|square feet)\b|\b\d+(?:\.\d+)?\s*(?:cent|cents)\b/i)
 const type=/plot|plots|land|மனை|நிலம்|பிளாட்/.test(s)?'Plot / Land':/house|home|villa|வீடு/.test(s)?'House / Villa':/flat|apartment/.test(s)?'Apartment':''
 if(buyer)keywords.push('Buyer intent')
 if(location)keywords.push('Location: '+location)
 if(budgetMatch)keywords.push('Budget mentioned')
 if(sizeMatch)keywords.push('Size mentioned')
 if(type)keywords.push(type)
 if(seller)keywords.push('Seller language')
 if(broker)keywords.push('Broker language')
 let score=intent==='buyer'?35:intent==='seller'?20:intent==='broker'?10:0
 if(location)score+=20
 if(budgetMatch)score+=15
 if(sizeMatch)score+=15
 if(type)score+=10
 if(/dtcp|rera|approved|patta|வீட்டு மனை|highway|road/.test(s))score+=5
 score=Math.min(100,score)
 const fingerprint=hash(s)
 return {post_text:raw,intent_type:intent,detected_location:location||null,detected_budget:budgetMatch?.[0]||null,detected_property_type:type||null,lead_score:score,detected_keywords:keywords,fingerprint}
}
const time=v=>v?new Date(v).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST':'—'
const cell=(row,keys)=>{for(const k of keys){const v=row[k];if(v!==undefined&&v!==null&&String(v).trim())return String(v).trim()}return ''}
export default function LeadFinderPage(){
 const [rows,setRows]=useState([]),[draft,setDraft]=useState(''),[platform,setPlatform]=useState('facebook'),[postUrl,setPostUrl]=useState(''),[author,setAuthor]=useState('')
 const [fileRows,setFileRows]=useState([]),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[message,setMessage]=useState(''),[error,setError]=useState(''),[query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[contactDrafts,setContactDrafts]=useState({})
 const load=useCallback(async()=>{setLoading(true);setError('');const {data,error}=await supabase.from('lead_finder_posts').select('*').order('created_at',{ascending:false}).limit(500);if(error){setError(error.message.includes('lead_finder_posts')?'Lead Finder database table is not installed yet. Apply the SQL migration included with this update, then refresh.':error.message)}else setRows(data||[]);setLoading(false)},[])
 useEffect(()=>{load()},[load])
 const preview=useMemo(()=>draft.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean).map(post=>analyse(post)),[draft])
 const addRecords=async(records)=>{
  if(!records.length)return
  setBusy(true);setError('');setMessage('')
  try{
   const {data:{user}}=await supabase.auth.getUser()
   const payload=records.filter(r=>r.post_text).map(r=>({...r,source_platform:['facebook','instagram','other'].includes(norm(r.source_platform))?norm(r.source_platform):platform,post_url:r.post_url||null,author_name:r.author_name||null,lead_status:'new',created_by:user?.id||null}))
   if(!payload.length)throw new Error('No valid post text was found.')
   const {error}=await supabase.from('lead_finder_posts').upsert(payload,{onConflict:'fingerprint',ignoreDuplicates:true})
   if(error)throw error
   setMessage('Import processed. Existing duplicate posts were safely skipped.')
   setDraft('');setPostUrl('');setAuthor('');setFileRows([])
   await load()
  }catch(e){setError(e.message||'Unable to save imported posts.')}finally{setBusy(false)}
 }
 const addPasted=()=>addRecords(preview.map(r=>({...r,source_platform:platform,post_url:postUrl.trim()||null,author_name:author.trim()||null})))
 const readFile=async file=>{
  if(!file)return
  setError('');setMessage('')
  try{
   const XLSX=await import('xlsx'),buffer=await file.arrayBuffer(),wb=XLSX.read(buffer,{type:'array'})
   const data=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''})
   const parsed=data.map(row=>{
    const textValue=cell(row,['post_text','Post Text','post','Post','message','Message','content','Content','text','Text'])
    if(!textValue)return null
    const a=analyse(textValue)
    return {...a,source_platform:norm(cell(row,['source_platform','platform','Platform','source','Source']))||platform,post_url:cell(row,['post_url','Post URL','url','URL','link','Link'])||null,author_name:cell(row,['author_name','Author','author','name','Name'])||null}
   }).filter(Boolean)
   setFileRows(parsed)
   setMessage(parsed.length+' post(s) ready for review. Nothing has been saved yet.')
  }catch(e){setError('Could not read this file. Please use a CSV or Excel workbook with a Post Text column.')}
 }
 const updateStatus=async(row,status)=>{const {error}=await supabase.from('lead_finder_posts').update({lead_status:status}).eq('id',row.id);if(error)setError(error.message);else{setMessage('Lead status updated.');await load()}}
 const convert=async row=>{
  const contact=contactDrafts[row.id]||{},name=String(contact.name||row.author_name||'').trim(),digits=String(contact.phone||'').replace(/\D/g,'')
  if(name.length<2||digits.length<10){setError('Enter the buyer name and a valid mobile number before adding this lead to CRM.');return}
  const phone=digits.slice(-10)
  setBusy(true);setError('');setMessage('')
  try{
   const source=['facebook','instagram','youtube','99acres','olx','housing_com','website','property','whatsapp','phone','other'].includes(row.source_platform)?row.source_platform:'other'
   const {error}=await supabase.from('enquiries').insert({buyer_name:name,buyer_phone:'+91'+phone,city_town:row.detected_location||null,interest:row.detected_property_type||'Property purchase',budget_range:row.detected_budget||null,message:'Imported from MrSa Lead Finder. Original post: '+row.post_text+(row.post_url?'\nPost URL: '+row.post_url:''),source,status:'new',assigned_to:null,buyer_user_id:null})
   if(error)throw error
   const {error:updateError}=await supabase.from('lead_finder_posts').update({lead_status:'converted'}).eq('id',row.id)
   if(updateError){setMessage('CRM enquiry created, but Lead Finder status did not update. Refresh before retrying to avoid a duplicate CRM entry.');await load();return}
   setMessage('Lead added to Enquiry CRM.');await load()
  }catch(e){setError(e.message||'Unable to add this lead to CRM.')}finally{setBusy(false)}
 }
 const visible=rows.filter(r=>(filter==='all'||r.lead_status===filter)&&(query===''||[r.post_text,r.author_name,r.detected_location,r.detected_budget,r.intent_type].join(' ').toLowerCase().includes(query.toLowerCase())))
 const exportRows=async()=>{
  const XLSX=await import('xlsx'),data=visible.map(r=>({'Post text':r.post_text,'Author':r.author_name||'','Platform':r.source_platform,'Intent':r.intent_type,'Score':r.lead_score,'Location':r.detected_location||'','Budget':r.detected_budget||'','Property type':r.detected_property_type||'','Post URL':r.post_url||'','Status':r.lead_status,'Imported':r.created_at}))
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(data),'Lead Finder');XLSX.writeFile(wb,'mrsa-lead-finder.xlsx')
 }
 return <section className="section page-section">
  <div className="section-heading" style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
   <div><span className="eyebrow">MRSA PROPERTIES · BUYER INTELLIGENCE</span><h1><Search size={25}/> MrSa Lead Finder</h1><p className="muted">Find public property-buyer posts, detect intent and review potential leads before CRM entry.</p></div>
   <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button className="btn btn-outline" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button><button className="btn btn-outline" onClick={exportRows} disabled={!visible.length}><Download size={15}/> Export Excel</button></div>
  </div>
  <div className="stats-grid" style={{marginBottom:16}}>
   <div className="stat-card"><strong>{rows.length}</strong><span>Imported posts</span></div><div className="stat-card"><strong>{rows.filter(r=>r.intent_type==='buyer').length}</strong><span>Buyer intent</span></div><div className="stat-card"><strong>{rows.filter(r=>r.lead_score>=65&&r.intent_type==='buyer').length}</strong><span>High-priority buyers</span></div><div className="stat-card"><strong>{rows.filter(r=>r.lead_status==='converted').length}</strong><span>Added to CRM</span></div>
  </div>
  <div className="card" style={{padding:18,marginBottom:16}}>
   <h2><MessageSquareText size={19}/> Add public posts</h2><p className="muted">Paste post text copied from public pages/groups where you are permitted to access and reuse it. Separate multiple posts with a blank line.</p>
   <div style={{display:'flex',gap:10,flexWrap:'wrap',marginBottom:10}}>
    <label>Source<select value={platform} onChange={e=>setPlatform(e.target.value)}><option value="facebook">Facebook</option><option value="instagram">Instagram</option><option value="other">Other public source</option></select></label>
    <label style={{flex:'1 1 220px'}}>Post URL (optional)<input value={postUrl} onChange={e=>setPostUrl(e.target.value)} placeholder="https://www.facebook.com/..."/></label>
    <label style={{flex:'1 1 180px'}}>Author (optional)<input value={author} onChange={e=>setAuthor(e.target.value)} placeholder="Public profile/page name"/></label>
   </div>
   <textarea rows={5} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={'Example: Looking to buy a DTCP approved plot around Vellore. Budget ₹10–15 lakhs.\n\nAnother public post…'} style={{width:'100%',resize:'vertical'}}/>
   <div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'center',flexWrap:'wrap',marginTop:10}}><small className="muted">{preview.length} post(s) detected · Analysis runs locally in your browser</small><button className="btn btn-primary" onClick={addPasted} disabled={!preview.length||busy}><Upload size={15}/>{busy?'Saving…':'Analyse & Save Posts'}</button></div>
   {preview.length>0&&<div style={{marginTop:12,display:'grid',gap:8}}>{preview.slice(0,5).map((p,i)=><div key={i} className="card" style={{padding:10}}><b>{p.intent_type.toUpperCase()} · {p.lead_score}/100</b><small>{p.detected_keywords.join(' · ')||'No strong buyer signals'}</small><p style={{margin:'5px 0 0'}}>{p.post_text}</p></div>)}</div>}
   <div style={{borderTop:'1px solid var(--line,#e5e7eb)',marginTop:16,paddingTop:14,display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}><label><FileUp size={15}/> Import CSV / Excel<input type="file" accept=".csv,.xlsx,.xls" onChange={e=>readFile(e.target.files?.[0])}/></label>{fileRows.length>0&&<><span className="muted">{fileRows.length} ready to import</span><button className="btn btn-outline" onClick={()=>addRecords(fileRows)} disabled={busy}>Save imported file</button></>}</div>
  </div>
  {error&&<p className="form-error" role="alert"><AlertCircle size={15}/> {error}</p>}{message&&<p className="form-success" role="status"><CheckCircle2 size={15}/> {message}</p>}
  <div style={{display:'flex',gap:10,flexWrap:'wrap',alignItems:'center',margin:'16px 0'}}><h2 style={{margin:0}}>Review leads</h2><div style={{flex:1}}/><label><Filter size={15}/> Status<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All</option><option value="new">New</option><option value="reviewed">Reviewed</option><option value="converted">Added to CRM</option><option value="irrelevant">Irrelevant</option></select></label><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search post, town or budget" aria-label="Search imported leads"/></div>
  {loading?<p className="muted">Loading saved posts…</p>:!visible.length?<div className="card" style={{padding:24,textAlign:'center'}}>No matching posts yet. Paste or import public post text above.</div>:<div style={{display:'grid',gap:12}}>{visible.map(row=><article className="card" key={row.id} style={{padding:16}}>
   <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><div><b>{row.intent_type==='buyer'?'Potential buyer':row.intent_type==='seller'?'Seller post':row.intent_type==='broker'?'Broker / agent':'Unclear intent'}</b><p className="muted" style={{margin:'4px 0'}}>{row.source_platform} · {time(row.created_at)} · {row.lead_status}</p></div><strong>{row.lead_score}/100</strong></div>
   <p style={{whiteSpace:'pre-wrap'}}>{row.post_text}</p>
   <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:10}}>{row.detected_location&&<span className="status">{row.detected_location}</span>}{row.detected_budget&&<span className="status">{row.detected_budget}</span>}{row.detected_property_type&&<span className="status">{row.detected_property_type}</span>}{(row.detected_keywords||[]).map(k=><span className="status" key={k}>{k}</span>)}</div>
   <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>{row.post_url&&<a className="btn btn-outline" href={row.post_url} target="_blank" rel="noreferrer"><LinkIcon size={14}/> Open source post</a>}{row.lead_status==='new'&&<button className="btn btn-outline" onClick={()=>updateStatus(row,'reviewed')}>Mark reviewed</button>}{row.lead_status!=='irrelevant'&&row.lead_status!=='converted'&&<button className="btn btn-outline" onClick={()=>updateStatus(row,'irrelevant')}>Not relevant</button>}</div>
   {row.lead_status!=='converted'&&row.intent_type==='buyer'&&<div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}}><input placeholder="Buyer name" value={contactDrafts[row.id]?.name??row.author_name??''} onChange={e=>setContactDrafts(p=>({...p,[row.id]:{...p[row.id],name:e.target.value}}))}/><input placeholder="Mobile number (required)" inputMode="numeric" value={contactDrafts[row.id]?.phone||''} onChange={e=>setContactDrafts(p=>({...p,[row.id]:{...p[row.id],phone:e.target.value}}))}/><button className="btn btn-primary" disabled={busy} onClick={()=>convert(row)}>Add to CRM</button></div>}
  </article>)}</div>}
 </section>
}
