import { useState } from 'react'
import { Bot, MessageCircle, Send, X, ExternalLink } from 'lucide-react'

const welcome = 'Vanakkam! I’m the MrSa Properties assistant. I can help you explore approved property listings across Vellore and nearby towns. You can ask in Tamil or English. What type of property are you looking for?'

export default function PropertyAssistant(){
 const [open,setOpen]=useState(false)
 const [messages,setMessages]=useState([{role:'assistant',content:welcome}])
 const [draft,setDraft]=useState('')
 const [busy,setBusy]=useState(false)
 const lastQuestion=[...messages].reverse().find(item=>item.role==='user')?.content||'I would like help finding a property.'
 const whatsappUrl='https://wa.me/918838037689?text='+encodeURIComponent('Hello MrSa Properties, I need help finding a property. My question: '+lastQuestion)
 const sendQuestion=async(value)=>{
  const question=String(value||'').trim()
  if(!question||busy)return
  const history=messages.slice(-6).map(item=>({role:item.role,content:item.content}))
  setMessages(current=>[...current,{role:'user',content:question}])
  setDraft('')
  setBusy(true)
  try{
   const response=await fetch('/api/public/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,history})})
   const data=await response.json().catch(()=>({}))
   if(!response.ok)throw new Error(data.error||'The assistant is temporarily unavailable.')
   setMessages(current=>[...current,{role:'assistant',content:data.reply||'Please contact our team for help.'}])
  }catch(error){
   setMessages(current=>[...current,{role:'assistant',content:(error.message||'I could not process that request.')+' You can also contact our team on WhatsApp.'}])
  }finally{setBusy(false)}
 }
 const submit=event=>{event.preventDefault();sendQuestion(draft)}
 return <>
  {open&&<section className="mrsa-assistant-panel" role="dialog" aria-label="MrSa AI Property Assistant">
   <header className="mrsa-assistant-header">
    <div className="mrsa-assistant-brand"><span className="mrsa-assistant-avatar"><Bot size={21}/></span><span><strong>MrSa AI Property Assistant</strong><small>Your Local Property Guide · Tamil &amp; English</small></span></div>
    <button className="mrsa-assistant-close" type="button" onClick={()=>setOpen(false)} aria-label="Close assistant"><X size={19}/></button>
   </header>
   <div className="mrsa-assistant-messages" aria-live="polite">
    {messages.map((item,index)=><div key={index} className={'mrsa-assistant-message '+item.role}>{item.content}</div>)}
    {busy&&<div className="mrsa-assistant-message assistant">Checking approved MrSa listings…</div>}
   </div>
   {messages.length===1&&<div className="mrsa-assistant-quick">
    <button type="button" onClick={()=>sendQuestion('Show me approved plots in Vellore.')}>Plots in Vellore</button>
    <button type="button" onClick={()=>sendQuestion('I am looking for a house. What is available?')}>Looking for a house</button>
    <button type="button" onClick={()=>sendQuestion('How do I check land documents before buying?')}>Land document guidance</button>
   </div>}
   <a className="mrsa-assistant-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer" data-track-target="ai_assistant_whatsapp"><MessageCircle size={15}/> Continue with MrSa on WhatsApp <ExternalLink size={12}/></a>
   <form className="mrsa-assistant-compose" onSubmit={submit}>
    <textarea value={draft} onChange={event=>setDraft(event.target.value)} placeholder="Ask about location, budget or property…" rows={1} maxLength={700} aria-label="Ask MrSa Properties"/>
    <button className="mrsa-assistant-send" type="submit" disabled={busy||!draft.trim()} aria-label="Send message"><Send size={17}/></button>
   </form>
   <div className="mrsa-assistant-footnote">Information is based on published listings. Confirm availability and independently verify documents before purchase. No rentals.</div>
  </section>}
  <button className="mrsa-assistant-launcher" type="button" onClick={()=>setOpen(value=>!value)} aria-expanded={open} aria-label={open?'Close MrSa AI Assistant':'Chat with MrSa AI Assistant'}>
   {open?<X size={19}/>:<MessageCircle size={19}/>}<span>{open?'Close':'Ask MrSa'}</span>
  </button>
 </>
}
