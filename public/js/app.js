import { catalog, filterCatalog } from './catalog.js';
import { launchBlank, launchBlob } from './blank-launch.js';
import { isSiteError } from './site-error.js';
import { resilientRequest } from './network-request.js';
import { normalizeNavigationHeaders } from './navigation-headers.js';
import { normalizeHistoryArgs } from './history-args.js';
const $ = selector => document.querySelector(selector);
const dom = Object.fromEntries(['tabs','address','homeAddress','start','frames','status','progress','notice','noticeText','connection','bookmark','panel','panelTitle','panelBody'].map(id => [id, $(`#${id}`)]));
const storage = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(`mb:${key}`)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(`mb:${key}`, JSON.stringify(value)); } catch {} }
};
const engines = { ddg: ['DuckDuckGo', 'https://duckduckgo.com/?q='], bing: ['Bing', 'https://www.bing.com/search?q='], google: ['Google', 'https://www.google.com/search?q='] };
const savedSettings = storage.get('settings', {});
const settings = { engine: engines[savedSettings?.engine] ? savedSettings.engine : 'ddg', theme: savedSettings?.theme === 'light' ? 'light' : 'dark' };
let bookmarks = storage.get('bookmarks', []);
let history = storage.get('history', []);
bookmarks = Array.isArray(bookmarks) ? bookmarks.filter(validEntry).slice(0, 100) : [];
history = Array.isArray(history) ? history.filter(validEntry).slice(0, 150) : [];
let tabs = [], activeId, controller, utils, NavigationHeadersPlugin, bootPromise, lastClosed, keepalive;
const LIMIT = 12;
let activeSection = 'discover', lastSession = '';
const sections = {discover:['Home','Shortcuts',''],watch:['Movies & TV','Movies & TV','Official streaming sites. Sign-in, playback and availability vary by service and region, and some may not work through a proxy.'],play:['Games','Games','Browser and cloud games. Some need an account or membership, and some may not run well through a proxy.'],explore:['Explore','Explore','Search engines and reference sites.'],saved:['Saved','Saved pages','Pages you bookmarked with the star in the address bar.']};

function validUrl(value) {
  try { const u = new URL(value); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password; } catch { return false; }
}
function validEntry(entry) { return entry && typeof entry.title === 'string' && validUrl(entry.url); }
function normalize(input) {
  const value = input.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) { if (!validUrl(value)) throw new Error('Enter a valid http or https address.'); return new URL(value).href; }
  if (/^[a-z][a-z\d+.-]*:/i.test(value) && !/^[\w.-]+:\d+(?:\/|$)/.test(value)) throw new Error('Only http and https websites can be opened.');
  if (/^(?:localhost|(?:[\w-]+\.)+[a-z\d-]+)(?::\d+)?(?:[/?#][^\s]*)?$/i.test(value)) return new URL(`https://${value}`).href;
  return engines[settings.engine][1] + encodeURIComponent(value);
}
function host(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return 'New tab'; } }
function current() { return tabs.find(tab => tab.id === activeId); }
function saveSession() { const session = { tabs: tabs.map(({url,title}) => ({url,title})), active: tabs.findIndex(t => t.id === activeId) }; const serialized = JSON.stringify(session); if (serialized !== lastSession) { lastSession = serialized; storage.set('session', session); } }
function setStatus(text) { dom.status.textContent = text; }
function showNotice(text, retry = false) { dom.noticeText.textContent = text; dom.notice.hidden = false; $('#retry').hidden = !retry; }
function hideNotice() { dom.notice.hidden = true; }
function applySettings() {
  document.body.classList.toggle('light', settings.theme === 'light');
  dom.homeAddress.placeholder = `Search ${engines[settings.engine][0]} or enter a URL`;
  storage.set('settings', settings);
}
function renderTabs() {
  dom.tabs.replaceChildren();
  tabs.forEach(tab => {
    const wrap = document.createElement('div');
    wrap.className = `tab${tab.id === activeId ? ' active' : ''}${tab.loading ? ' loading' : ''}`;
    const dot = document.createElement('span'); dot.className = 'tab-dot';
    const select = document.createElement('button'); select.className = 'tab-select'; select.role = 'tab';
    select.setAttribute('aria-selected', String(tab.id === activeId)); select.textContent = tab.title; select.title = tab.url || 'New tab';
    select.addEventListener('click', () => selectTab(tab.id));
    const close = document.createElement('button'); close.className = 'tab-close'; close.textContent = '×';
    close.title = 'Close tab'; close.setAttribute('aria-label', `Close ${tab.title}`); close.addEventListener('click', () => closeTab(tab.id));
    wrap.append(dot, select, close); dom.tabs.append(wrap);
  });
  $('#newtab').disabled = tabs.length >= LIMIT;
}
function updateChrome(forceAddress = false) {
  const tab = current(); if (!tab) return;
  if (forceAddress || document.activeElement !== dom.address) dom.address.value = tab.url || '';
  dom.start.hidden = Boolean(tab.url);
  tabs.forEach(t => { if (t.element) t.element.hidden = t.id !== activeId || !t.url; });
  dom.progress.hidden = !tab.loading;
  setStatus(controller ? (tab.loading ? 'Loading…' : tab.error ? 'Needs attention' : 'Ready') : bootPromise ? 'Connecting…' : 'Ready');
  $('#reload').textContent = tab.loading ? '×' : '↻';
  $('#reload').title = tab.loading ? 'Stop loading' : 'Reload page';
  $('#reload').setAttribute('aria-label', tab.loading ? 'Stop loading' : 'Reload page');
  $('#loadState').hidden = !tab.loading || !tab.showHint;
  $('#loadingHost').textContent = host(tab.url);
  if (tab.error && !tab.loading) showNotice(tab.error, true);
  const saved = bookmarks.some(b => b.url === tab.url);
  dom.bookmark.textContent = saved ? '★' : '☆'; dom.bookmark.classList.toggle('saved', saved); dom.bookmark.disabled = !tab.url;
  dom.bookmark.setAttribute('aria-label', saved ? 'Remove bookmark' : 'Bookmark page');
  document.title = tab.url ? `${tab.title} · Orbit` : 'Orbit';
  $('#original').disabled = !tab.url;
  $('#back').disabled = !tab.frame || !tab.url; $('#forward').disabled = !tab.frame || !tab.url; $('#reload').disabled = !tab.url;
  renderTabs();
}
function createTab(url = '', focus = true) {
  if (tabs.length >= LIMIT) { showNotice('Close a tab before opening another. Up to 12 tabs can stay open.'); return; }
  const tab = { id: crypto.randomUUID(), url, title: url ? host(url) : 'New tab', loading: false, error: '', errorKind: '', stopped: false, revision: 0, element: null, frame: null, timer: null, hintTimer: null };
  tabs.push(tab);
  if (focus) selectTab(tab.id); else renderTabs();
  saveSession(); return tab;
}
function selectTab(id) {
  activeId = id; hideNotice(); updateChrome(true); saveSession();
  const tab = current();
  if (tab.url && !tab.frame && !tab.stopped) {
    const url = tab.url, revision = tab.revision;
    if (controller) navigate(tab, url, true);
    else ensureBoot().then(() => {
      if (tabs.includes(tab) && tab.revision === revision && tab.url === url && !tab.frame && !tab.stopped) navigate(tab, url, true);
    }).catch(() => {});
  }
  if (!tab.url) { dom.homeAddress.value = ''; dom.homeAddress.focus(); }
}
function closeTab(id) {
  const index = tabs.findIndex(t => t.id === id); if (index < 0) return;
  const [tab] = tabs.splice(index, 1); lastClosed = { url: tab.url, title: tab.title };
  clearTimeout(tab.timer); clearTimeout(tab.hintTimer); tab.observer?.disconnect(); tab.pageObserver?.disconnect(); clearTimeout(tab.inspectTimer); tab.element?.remove();
  if (controller && tab.frame) controller.frames = controller.frames.filter(frame => frame !== tab.frame);
  if (!tabs.length) createTab(); else if (activeId === id) selectTab(tabs[Math.min(index, tabs.length - 1)].id); else updateChrome();
  saveSession();
}
function trackHistory(tab) {
  if (!validUrl(tab.url)) return;
  history = [{ url: tab.url, title: tab.title, time: Date.now() }, ...history.filter(h => h.url !== tab.url)].slice(0, 150);
  storage.set('history', history);
}
function watchTitle(tab) {
  try {
    tab.observer?.disconnect();
    const doc = tab.element.contentDocument;
    const update = () => {
      const title = doc.title?.trim();
      if (title && title !== tab.title) { tab.title = title.slice(0, 160); renderTabs(); if (tab.id === activeId) document.title = `${tab.title} · Orbit`; saveSession(); }
    };
    update();
    tab.observer = new MutationObserver(update);
    if (doc.head) tab.observer.observe(doc.head, {childList:true, subtree:true, characterData:true});
    const watchUntil = Date.now() + 20000;
    const inspect = () => {
      if (!tabs.includes(tab) || tab.element?.contentDocument !== doc) return;
      // Error pages are tiny. Skip large pages and stop watching after 20s so
      // busy sites (games, video) are not forced to re-layout every 500ms.
      if (Date.now() > watchUntil || !doc.body || doc.body.getElementsByTagName('*').length > 300) { tab.pageObserver?.disconnect(); return; }
      if (isSiteError(doc.body.innerText || doc.body.textContent)) {
        tab.error = 'This website hit an error. Use Retry for a clean page load, or ↗ to open the original website.';
        finishLoading(tab);
      }
    };
    tab.pageObserver?.disconnect();
    tab.pageObserver = new MutationObserver(() => { clearTimeout(tab.inspectTimer); tab.inspectTimer = setTimeout(inspect, 500); });
    if (doc.body) tab.pageObserver.observe(doc.body, { childList:true, subtree:true, characterData:true });
    inspect();
  } catch {}
}
function beginLoading(tab) {
  clearTimeout(tab.timer); clearTimeout(tab.hintTimer);
  tab.loading = true; tab.error = ''; tab.errorKind = ''; tab.showHint = false;
  tab.hintTimer = setTimeout(() => { tab.showHint = true; if (tab.id === activeId) updateChrome(); }, 2500);
  tab.timer = setTimeout(() => {
    tab.loading = false; tab.showHint = false;
    tab.error = 'This website is taking too long. Retry with a fresh connection or enter another address.'; tab.errorKind = 'timeout';
    clearTimeout(tab.hintTimer);
    if (tab.id === activeId) updateChrome(); else renderTabs();
  }, 55000);
  if (tab.id === activeId) { hideNotice(); updateChrome(); } else renderTabs();
}
function finishLoading(tab) {
  clearTimeout(tab.timer); clearTimeout(tab.hintTimer); tab.loading = false; tab.showHint = false;
  if (tab.id === activeId) { if (!tab.error) hideNotice(); updateChrome(); } else renderTabs();
}
function discardFrame(tab) {
  tab.revision++;
  clearTimeout(tab.timer); clearTimeout(tab.hintTimer); tab.observer?.disconnect(); tab.pageObserver?.disconnect(); clearTimeout(tab.inspectTimer);
  tab.element?.remove();
  if (controller && tab.frame) controller.frames = controller.frames.filter(f => f !== tab.frame);
  tab.frame = null; tab.element = null;
}
function ensureFrame(tab) {
  if (tab.frame) return;
  const iframe = document.createElement('iframe'); iframe.title = 'Website'; iframe.referrerPolicy = 'no-referrer'; iframe.hidden = true;
  // The controller instruments the page; sandboxing here would break its worker and navigation APIs.
  dom.frames.append(iframe); tab.element = iframe;
  tab.cachePlugin = new utils.HttpCachePlugin();
  tab.frame = controller.createFrame(iframe, { plugins: [
    tab.cachePlugin,
    new NavigationHeadersPlugin(),
    new utils.UrlWatcherPlugin(url => {
      if (!validUrl(String(url))) return;
      tab.url = String(url); saveSession();
      if (tab.id === activeId) { if (document.activeElement !== dom.address) dom.address.value = tab.url; updateChrome(); }
    }),
    new utils.EventHandlerPlugin(),
    new utils.LinkHandlerPlugin(url => { if (validUrl(url)) createTab(url); })
  ] });
  const liveFrame = () => tabs.includes(tab) && tab.element === iframe;
  const pageNavigation = parsed => ['iframe','document'].includes(parsed.destination) && !parsed.isIframe;
  window.$scramjet.Tap.tap(tab.frame.hooks.fetch.request, ({ parsed }) => {
    if (liveFrame() && pageNavigation(parsed)) beginLoading(tab);
  });
  window.$scramjet.Tap.tap(tab.frame.hooks.fetch.response, ({ parsed }, { response }) => {
    if (!liveFrame() || !pageNavigation(parsed)) return;
    if (response.status >= 400) {
      tab.error = `This website returned HTTP ${response.status}. You can retry or open a different page.`;
      finishLoading(tab);
    }
  });
  window.$scramjet.Tap.tap(tab.frame.hooks.error.request, ({ rawrequest }) => {
    if (!liveFrame() || !['iframe','document'].includes(rawrequest.destination)) return;
    tab.error = 'The connection to this website failed. Retry to start a fresh connection.';
    finishLoading(tab);
  });
  iframe.addEventListener('load', () => {
    if (!liveFrame() || !tab.url || !iframe.getAttribute('src')) return;
    try { if (iframe.contentWindow.location.href === 'about:blank') return; } catch {}
    if (tab.errorKind === 'timeout') { tab.error = ''; tab.errorKind = ''; }
    watchTitle(tab); if (!tab.error) trackHistory(tab); finishLoading(tab);
  });
}
// keepDraft: background navigations (retry, tab restore) must not overwrite what the user is typing.
function navigate(tab, url, keepDraft = false) {
  if (!controller || !tab || !validUrl(url)) return;
  tab.revision++; tab.stopped = false; ensureFrame(tab); tab.observer?.disconnect(); tab.url = url; tab.title = host(url);
  beginLoading(tab);
  try { tab.frame.go(url); } catch (error) { tab.error = error.message || 'The page could not be opened.'; finishLoading(tab); }
  saveSession(); updateChrome(tab.id === activeId && !keepDraft);
}
async function go(raw) {
  hideNotice();
  try {
    const url = normalize(raw); if (!url) return;
    const target = current();
    if (!controller) { showNotice('The browser is still starting. Your website will open when it’s ready.'); await ensureBoot(); hideNotice(); }
    if (tabs.includes(target)) navigate(target, url);
  } catch (error) { showNotice(error.message || 'The page could not be opened.', !controller); }
}
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = src;
    const timer = setTimeout(() => { s.remove(); reject(new Error('Startup timed out. Check your connection and reload.')); }, 30000);
    s.onload = () => { clearTimeout(timer); resolve(); }; s.onerror = () => { clearTimeout(timer); reject(new Error(`A browser component could not load: ${src}`)); };
    document.head.append(s);
  });
}
function deadline(promise, ms, message) {
  let timer; return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); })]).finally(() => clearTimeout(timer));
}
async function boot() {
  if (!window.isSecureContext || !('serviceWorker' in navigator)) throw new Error('Open this browser through its https website. This device must support service workers.');
  const registration = await navigator.serviceWorker.register('/sw.js', { scope:'/', updateViaCache:'none' });
  await deadline(navigator.serviceWorker.ready, 30000, 'The browser worker could not start. Reload to try again.');
  if (!navigator.serviceWorker.controller) await deadline(new Promise(resolve => {
    const onChange = () => { if (navigator.serviceWorker.controller) { navigator.serviceWorker.removeEventListener('controllerchange', onChange); resolve(); } };
    navigator.serviceWorker.addEventListener('controllerchange', onChange); onChange();
  }), 15000, 'The browser worker did not connect. Reload to try again.');
  for (const src of ['/scram/scramjet.js', '/controller/controller.api.js', '/utils/scramjet-utils.js']) await loadScript(src);
  utils = window.$scramjetUtils;
  NavigationHeadersPlugin = class extends utils.ManagedPlugin {
    constructor() { super('navigation-headers', []); }
    install(frame) {
      super.install(frame);
      this.tap(frame.hooks.fetch.request, normalizeNavigationHeaders);
      this.tap(frame.hooks.init.post, ({ window: realm, client }) => {
        for (const name of ['pushState', 'replaceState']) {
          const method = realm.history[name];
          realm.history[name] = new realm.Proxy(method, {
            apply(target, receiver, args) {
              return realm.Reflect.apply(target, receiver, normalizeHistoryArgs(args, client.url.href));
            }
          });
        }
      });
    }
  };
  const {default: LibcurlClient} = await import('/libcurl/index.mjs');
  const transport = new LibcurlClient({ wisp:`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/wisp/` });
  transport.request = resilientRequest(transport.request.bind(transport));
  const candidate = new window.$scramjetController.Controller({ serviceworker:navigator.serviceWorker.controller || registration.active, transport,
    config:{ scramjetPath:'/scram/scramjet.js', wasmPath:'/scram/scramjet.wasm', injectPath:'/controller/controller.inject.js' }, scramjetConfig:{ flags:{ allowFailedIntercepts:true } } });
  await deadline(candidate.wait(), 45000, 'The proxy could not connect. Reload to try again.');
  controller = candidate;
  clearInterval(keepalive); keepalive = setInterval(() => navigator.serviceWorker.controller?.postMessage('keepalive'), 15000);
  dom.connection.replaceChildren(); const dot = document.createElement('span'); dot.className = 'live-dot'; dom.connection.append(dot, ' Browser ready');
  updateChrome();
}
function renderBookmarks() {
  $('#bookmarks').replaceChildren();
  bookmarks.forEach(entry => { const b = document.createElement('button'); b.textContent = `☆  ${entry.title}`; b.title = `${entry.url} · Right-click to remove`; b.addEventListener('click', () => go(entry.url)); b.addEventListener('contextmenu', e => { e.preventDefault(); bookmarks = bookmarks.filter(x => x.url !== entry.url); storage.set('bookmarks', bookmarks); renderBookmarks(); renderPortal(); updateChrome(); }); $('#bookmarks').append(b); });
}
function openPanel(title) { dom.panelTitle.textContent = title; dom.panelBody.replaceChildren(); if (!dom.panel.open) dom.panel.showModal(); }
function openHistory() {
  openPanel('History');
  const note = document.createElement('p'); note.className = 'panel-note'; note.textContent = 'Recent pages on this device. Your network and destination sites may still see your activity.'; dom.panelBody.append(note);
  if (!history.length) { const empty = document.createElement('p'); empty.className = 'muted'; empty.textContent = 'Your recent pages will appear here.'; dom.panelBody.append(empty); }
  history.forEach(entry => {
    const row = document.createElement('div'); row.className = 'history-row';
    const b = document.createElement('button'); const title = document.createElement('strong'); title.textContent = entry.title; const url = document.createElement('small'); url.textContent = entry.url; b.append(title, url);
    b.addEventListener('click', () => { dom.panel.close(); go(entry.url); }); row.append(b); dom.panelBody.append(row);
  });
  if (history.length) { const clear = document.createElement('button'); clear.className = 'action'; clear.textContent = 'Clear history'; clear.onclick = () => { history = []; storage.set('history', []); openHistory(); }; dom.panelBody.append(clear); }
}
function openSettings() {
  openPanel('Settings');
  [['Search engine','engine',Object.entries(engines).map(([key, value]) => [key,value[0]])], ['Appearance','theme',[['dark','Dark'],['light','Light']]]].forEach(([label, key, options]) => {
    const row = document.createElement('label'); row.className = 'setting'; row.append(label); const select = document.createElement('select'); select.setAttribute('aria-label', label);
    options.forEach(([value,text]) => { const option = document.createElement('option'); option.value = value; option.textContent = text; select.append(option); }); select.value = settings[key]; select.onchange = () => { settings[key] = select.value; applySettings(); }; row.append(select); dom.panelBody.append(row);
  });
  const cloak = document.createElement('section'); cloak.className = 'cloak-setting';
  const info = document.createElement('div');
  const heading = document.createElement('h3'); heading.textContent = 'about:blank cloak';
  const description = document.createElement('p'); description.textContent = 'Open Orbit inside an about:blank tab.';
  info.append(heading, description);
  const launch = document.createElement('button'); launch.id = 'blankLaunch'; launch.className = 'cloak-launch';
  launch.textContent = window.self !== window.top ? 'Cloak active' : 'Launch cloak'; launch.disabled = window.self !== window.top;
  launch.onclick = () => launchCloak(launchBlank); cloak.append(info, launch); dom.panelBody.append(cloak);
  const blobCloak = document.createElement('section'); blobCloak.className = 'cloak-setting';
  const blobInfo = document.createElement('div');
  const blobHeading = document.createElement('h3'); blobHeading.textContent = 'Blob cloak';
  const blobDescription = document.createElement('p'); blobDescription.textContent = 'Open Orbit inside a blob: tab instead.';
  blobInfo.append(blobHeading, blobDescription);
  const blobLaunch = document.createElement('button'); blobLaunch.id = 'blobLaunch'; blobLaunch.className = 'cloak-launch';
  blobLaunch.textContent = window.self !== window.top ? 'Cloak active' : 'Launch blob cloak'; blobLaunch.disabled = window.self !== window.top;
  blobLaunch.onclick = () => launchCloak(launchBlob); blobCloak.append(blobInfo, blobLaunch); dom.panelBody.append(blobCloak);
  const note = document.createElement('p'); note.className = 'panel-note'; note.textContent = 'Up to 12 tabs. Your session, bookmarks and recent pages save on this device. The free server may take a moment to wake up. Some logins, video services and websites may not work through a proxy.'; dom.panelBody.append(note);
  const blankNote = document.createElement('p'); blankNote.className = 'panel-note'; blankNote.textContent = 'Blank tab opens Orbit inside about:blank. It does not make browsing anonymous, hide network traffic, or remove website restrictions. Use ↗ to open a service directly if it cannot run inside Orbit.'; dom.panelBody.append(blankNote);
  const shortcuts = document.createElement('p'); shortcuts.className = 'panel-note'; shortcuts.textContent = 'Shortcuts while the address bar is focused: Alt+L address bar · Alt+T new tab · Alt+W close tab · Alt+Shift+T reopen tab. Inside a website, keyboard shortcuts belong to that page.'; dom.panelBody.append(shortcuts);
}
function renderPortal() {
  const [label,title,note] = sections[activeSection];
  dom.start.dataset.section = activeSection;
  $('#sectionBreadcrumb').textContent = activeSection === 'discover' ? '' : label;
  $('#libraryTitle').textContent = title; $('#libraryNote').textContent = note;
  $('#discoverHero').hidden = activeSection !== 'discover';
  document.querySelectorAll('.side-link').forEach(button => {
    const selected = button.dataset.section === activeSection;
    button.classList.toggle('active', selected);
    if (selected) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current');
  });
  const query = $('#catalogFilter').value;
  let items = activeSection === 'saved' ? bookmarks.filter(b=>`${b.title} ${b.url}`.toLowerCase().includes(query.toLowerCase())).map(b=>({name:b.title,url:b.url,mark:'☆',tone:'green',description:host(b.url),tag:'Saved page'})) : filterCatalog(activeSection === 'discover' ? 'all' : activeSection, query);
  if (activeSection === 'discover' && !query) { const order = ['duck','youtube','luna','wiki','tubi','pluto','crazy','plex']; items = order.map(id=>items.find(item=>item.id===id)).filter(Boolean); }
  $('#catalogGrid').replaceChildren();
  items.forEach(item => {
    const card=document.createElement('article');card.className='service-card';
    const open=document.createElement('button');open.className='service-open';open.setAttribute('aria-label',`Open ${item.name}`);
    const mark=document.createElement('span');mark.className=`service-mark ${item.tone}`;mark.textContent=item.mark;
    const name=document.createElement('span');name.className='service-name';name.textContent=item.name;
    const desc=document.createElement('span');desc.className='service-desc';desc.textContent=item.description;
    const tag=document.createElement('span');tag.className='service-tag';tag.textContent=item.tag;
    const arrow=document.createElement('span');arrow.className='service-arrow';arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');
    open.append(mark,name,desc,tag,arrow);open.addEventListener('click',()=>go(item.url));card.append(open);$('#catalogGrid').append(card);
  });
  $('#emptyCatalog').hidden = items.length !== 0;
  $('#emptyCatalog').textContent = activeSection === 'saved' && !query ? 'Nothing saved yet. Use the star in the address bar to save a page.' : 'No matches.';
}
function showSection(section) {
  if (!sections[section]) return;
  activeSection=section;$('#catalogFilter').value='';
  if (current()?.url) createTab();
  renderPortal();$('#portalScroll').scrollTop=0;
}
function openOriginal() { const url=current()?.url; if (validUrl(url)) window.open(url,'_blank','noopener,noreferrer'); }
$('#original').onclick=openOriginal;
function launchCloak(launcher = launchBlank) {
  if (window.self !== window.top) { showNotice('Orbit is already running inside another tab.');return; }
  dom.panel.close();
  try { const popup = launcher(); if (!popup) showNotice('Your browser blocked the new tab. Allow pop-ups for this site, then use Launch cloak in Settings again.'); }
  catch { showNotice('The blank tab could not open. You can keep browsing here.'); }
}
if (new URLSearchParams(location.search).get('embedded') === '1') { $('#footerHint').textContent='Orbit · about:blank'; }
$('#sidebarSettings').onclick=openSettings;
$('#brandHome').onclick=()=>showSection('discover');
$('.brand').onclick=e=>{ e.preventDefault(); showSection('discover'); };
document.querySelectorAll('[data-section]').forEach(button=>button.addEventListener('click',()=>showSection(button.dataset.section)));
$('#catalogFilter').addEventListener('input',renderPortal);
$('#nav').onsubmit = e => { e.preventDefault(); go(dom.address.value); dom.address.blur(); };
$('#homeNav').onsubmit = e => { e.preventDefault(); go(dom.homeAddress.value); };
$('#newtab').onclick = () => createTab();
$('#home').onclick = () => { const tab = current(); if (tab) { discardFrame(tab); tab.loading = false; tab.error = ''; tab.errorKind = ''; tab.stopped = false; tab.url = ''; tab.title = 'New tab'; hideNotice(); updateChrome(); saveSession(); dom.homeAddress.value = ''; dom.homeAddress.focus(); } };
$('#back').onclick = () => current()?.frame?.back(); $('#forward').onclick = () => current()?.frame?.forward();
async function retryActive() {
  const tab = current(); hideNotice();
  if (!controller) { location.reload(); return; }
  if (tab?.url) { const url = tab.url, revision = tab.revision; try { await tab.cachePlugin?.bust(); } catch {} if (!tabs.includes(tab) || tab.revision !== revision || tab.url !== url) return; discardFrame(tab); navigate(tab, url, true); }
}
function stopLoading() {
  const tab = current(); if (!tab) return;
  try { tab.element?.contentWindow?.stop(); } catch {}
  discardFrame(tab); tab.stopped = true; tab.errorKind = 'stopped'; tab.error = 'Loading stopped. Retry when you’re ready.'; finishLoading(tab);
}
$('#reload').onclick = () => { if (current()?.loading) stopLoading(); else retryActive(); };
$('#retry').onclick = retryActive;
$('#loadingRetry').onclick = retryActive;
$('#loadingStop').onclick = stopLoading;
$('#dismissNotice').onclick = hideNotice;
$('#bookmark').onclick = () => { const tab = current(); if (!tab?.url) return; const saved = bookmarks.some(b => b.url === tab.url); bookmarks = saved ? bookmarks.filter(b => b.url !== tab.url) : [...bookmarks, {url:tab.url,title:tab.title}].slice(-100); storage.set('bookmarks', bookmarks); renderBookmarks(); renderPortal(); updateChrome(); };
$('#history').onclick = openHistory; $('#settings').onclick = openSettings; $('#closePanel').onclick = () => dom.panel.close();
dom.panel.addEventListener('click', e => { if (e.target === dom.panel) { const r = dom.panel.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dom.panel.close(); } });
document.querySelectorAll('[data-url]').forEach(b => b.addEventListener('click', () => go(b.dataset.url)));
document.addEventListener('keydown', e => {
  if (e.altKey && e.code === 'KeyT') { e.preventDefault(); const reopen = e.shiftKey && lastClosed; lastClosed = e.shiftKey ? null : lastClosed; createTab(reopen ? reopen.url : ''); }
  if (e.altKey && e.code === 'KeyL') { e.preventDefault(); dom.address.focus(); dom.address.select(); }
  if (e.altKey && e.code === 'KeyW') { e.preventDefault(); closeTab(activeId); }
  if (e.key === 'Escape') hideNotice();
});
window.addEventListener('offline', () => { dom.connection.textContent = 'Offline'; showNotice('You’re offline. Reconnect to open websites.'); });
window.addEventListener('online', () => { dom.connection.textContent = controller ? 'Browser ready' : 'Connecting'; hideNotice(); });
applySettings(); renderBookmarks();
const session = storage.get('session', {});
const restored = Array.isArray(session?.tabs) ? session.tabs.filter(t => t && (t.url === '' || validUrl(t.url))).slice(0, LIMIT) : [];
restored.forEach(t => createTab(t.url, false));
if (!tabs.length) createTab(); else selectTab(tabs[Number.isInteger(session.active) && tabs[session.active] ? session.active : 0].id);
function ensureBoot() {
  if (!bootPromise) {
    bootPromise = boot().catch(error => { setStatus('Startup failed'); dom.connection.textContent = 'Not connected'; showNotice(error.message || 'The browser could not start.', true); throw error; });
    dom.connection.textContent = 'Connecting…';
    bootPromise.catch(() => {}); updateChrome();
  }
  return bootPromise;
}
const restoreTarget = current();
if (restoreTarget?.url) ensureBoot().then(() => { if (tabs.includes(restoreTarget) && !restoreTarget.frame) navigate(restoreTarget, restoreTarget.url, true); }).catch(() => {});
renderPortal();
