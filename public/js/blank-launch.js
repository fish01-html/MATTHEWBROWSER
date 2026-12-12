export function launchBlank({win=window,source=location.href}={}) {
  const url=new URL(source);
  if (!['http:','https:'].includes(url.protocol)) throw new Error('Open Orbit from its website first.');
  url.searchParams.set('embedded','1');
  const popup=win.open('about:blank','_blank');
  if (!popup) return null;
  const doc=popup.document;
  doc.title='Orbit'; doc.documentElement.lang='en';
  const meta=doc.createElement('meta');meta.name='viewport';meta.content='width=device-width,initial-scale=1';doc.head.append(meta);
  const style=doc.createElement('style');style.textContent='html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#0d1520}iframe{display:block;border:0;width:100%;height:100%}';doc.head.append(style);
  const iframe=doc.createElement('iframe');iframe.title='Orbit';iframe.src=url.href;iframe.referrerPolicy='no-referrer';
  iframe.allow='fullscreen; autoplay; gamepad; encrypted-media; clipboard-write';iframe.allowFullscreen=true;
  doc.body.replaceChildren(iframe);
  // The wrapper stays about:blank; it still loads the real Orbit website.
  popup.opener=null;popup.focus();return popup;
}

// Opens Orbit inside a blob: page. Same idea as launchBlank, but the tab's address is a blob: URL.
const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export function launchBlob({win=window,source=location.href,urlApi=URL,BlobCtor=Blob}={}) {
  const url=new URL(source);
  if (!['http:','https:'].includes(url.protocol)) throw new Error('Open Orbit from its website first.');
  url.searchParams.set('embedded','1');
  const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orbit</title>'
    +'<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#0d1520}iframe{display:block;border:0;width:100%;height:100%}</style></head>'
    +'<body><iframe title="Orbit" src="'+escapeHtml(url.href)+'" referrerpolicy="no-referrer" allow="fullscreen; autoplay; gamepad; encrypted-media; clipboard-write" allowfullscreen></iframe></body></html>';
  const blobUrl=urlApi.createObjectURL(new BlobCtor([html],{type:'text/html'}));
  const popup=win.open(blobUrl,'_blank');
  if (!popup) { urlApi.revokeObjectURL?.(blobUrl); return null; }
  try { popup.opener=null; } catch {}
  popup.focus?.();
  return popup;
}
