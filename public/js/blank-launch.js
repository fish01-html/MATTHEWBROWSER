export function launchBlank({win=window,source=location.href}={}) {
  const url=new URL(source);
  if (!['http:','https:'].includes(url.protocol)) throw new Error('Open Orbit from its website first.');
  url.searchParams.set('embedded','1');
  const popup=win.open('about:blank','_blank');
  if (!popup) return null;
  const doc=popup.document;
  doc.title='Orbit'; doc.documentElement.lang='en';
  const meta=doc.createElement('meta');meta.name='viewport';meta.content='width=device-width,initial-scale=1';doc.head.append(meta);
  const style=doc.createElement('style');style.textContent='html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#090c12}iframe{display:block;border:0;width:100%;height:100%}';doc.head.append(style);
  const iframe=doc.createElement('iframe');iframe.title='Orbit';iframe.src=url.href;iframe.referrerPolicy='no-referrer';
  iframe.allow='fullscreen; autoplay; gamepad; encrypted-media; clipboard-write';iframe.allowFullscreen=true;
  doc.body.replaceChildren(iframe);
  // The wrapper stays about:blank; it still loads the real Orbit website.
  popup.opener=null;popup.focus();return popup;
}
