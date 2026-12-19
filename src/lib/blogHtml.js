const ALLOWED_TAGS = new Set(['P','DIV','BR','STRONG','B','EM','I','U','H2','H3','UL','OL','LI','A','BLOCKQUOTE']);

const PRESERVED_TERMS = ['Vellore','Tamil Nadu','Patta','Chitta','Chennai','Gudiyatham','Ranipet','Arcot','Walajah','Sholinghur','Arni','Anaicut','DTCP','CMDA','RERA','TNRERA','EC','PAN','GST','Aadhaar','NOC','FMB','OSR','RCC'];

export function sentenceCaseHeading(value = '') {
  const text = String(value || '').trim();
  if (!text || text !== text.toLocaleUpperCase('en-IN') || !/[A-Z]/.test(text)) return value;
  let result = text.toLocaleLowerCase('en-IN');
  result = result.charAt(0).toLocaleUpperCase('en-IN') + result.slice(1);
  for (const term of PRESERVED_TERMS) {
    result = result.replace(new RegExp('\\b' + term + '\\b', 'gi'), term);
  }
  return result;
}

export function sanitizeBlogHtml(value = '') {
  const source = String(value || '');
  const hasMarkup = /<[a-z][\s\S]*>/i.test(source);
  const html = hasMarkup ? source : source.split(/\n\s*\n/).filter(Boolean).map(p =>
    '<p>' + p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>') + '</p>'
  ).join('');
  const doc = new DOMParser().parseFromString(html, 'text/html');

  const clean = node => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.COMMENT_NODE) { child.remove(); continue; }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const tag = child.tagName;
      if (['SCRIPT','STYLE','IFRAME','OBJECT','SVG','FORM','INPUT','VIDEO','AUDIO'].includes(tag)) {
        child.remove();
        continue;
      }
      clean(child);
      if (tag === 'H2' || tag === 'H3') {
        const normalized = sentenceCaseHeading(child.textContent);
        if (normalized !== child.textContent) child.textContent = normalized;
      }
      if (!ALLOWED_TAGS.has(tag)) {
        child.replaceWith(...child.childNodes);
        continue;
      }
      const href = tag === 'A' ? child.getAttribute('href') : null;
      for (const attr of [...child.attributes]) child.removeAttribute(attr.name);
      if (tag === 'A') {
        const safeHref = href && (
          href.startsWith('https://') || href.startsWith('http://') ||
          href.startsWith('mailto:') || href.startsWith('/') || href.startsWith('#')
        );
        if (safeHref) {
          child.setAttribute('href', href);
          child.setAttribute('rel', 'noopener noreferrer');
          child.setAttribute('target', '_blank');
        } else {
          child.replaceWith(...child.childNodes);
        }
      }
    }
  };

  clean(doc.body);
  return doc.body.innerHTML;
}
