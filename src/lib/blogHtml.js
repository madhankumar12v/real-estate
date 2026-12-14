const ALLOWED_TAGS=new Set(['P','DIV','BR','STRONG','B','EM','I','U','H2','H3','UL','OL','LI','A','BLOCKQUOTE'])
export function sanitizeBlogHtml(value=''){
 const source=String(value||'')
 const hasMarkup=/<[a-z][\s\S]*>/i.test(source)
 const html=hasMarkup?source:source.split(/\n\s*\n/).filter(Boolean).map(p=>'<p>'+p.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>')+'</p>').join('')
 const doc=new DOMParser().parseFromString(html,'text/html')
 const clean=node=>{
  for(const child of [...node.childNodes]){
   if(child.nodeType===Node.COMMENT_NODE){child.remove();continue}
   if(child.nodeType!==Node.ELEMENT_NODE)continue
   const tag=child.tagName
   if(['SCRIPT','STYLE','IFRAME','OBJECT','SVG','FORM','INPUT','VIDEO','AUDIO'].includes(tag)){child.remove();continue}
   clean(child)
   if(!ALLOWED_TAGS.has(tag)){child.replaceWith(...child.childNodes);continue}
   const href=tag==='A'?child.getAttribute('href'):null
   for(const attr of [...child.attributes])child.removeAttribute(attr.name)
   if(tag==='A'){
    if(href&&/^(https?:\/\/|mailto:|\/|#)/i.test(href)){child.setAttribute('href',href);child.setAttribute('rel','noopener noreferrer');child.setAttribute('target','_blank')}
    else child.replaceWith(...child.childNodes)
   }
  }
 }
 clean(doc.body)
 return doc.body.innerHTML
}
