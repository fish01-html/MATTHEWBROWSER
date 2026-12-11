// Test-only launcher: runs Orbit plus a local mock website.
// The relay's loopback block is lifted HERE ONLY so the proxy can reach the mock
// site. server.mjs itself never changes that default.
import http from 'node:http';
import { server as wisp } from '@mercuryworkshop/wisp-js/server';
wisp.options.allow_loopback_ips = true;
process.env.PORT ||= '8098';
const page = (title, body = '') => `<!doctype html><title>${title}</title><body><h1>${title}</h1>${body}<a id="two" href="/two">two</a> <a id="slow" href="/slow">slow</a> <a id="fail" href="/fail">fail</a>`;
http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  if (process.env.E2E_LOG) console.log('MOCK', Date.now() % 100000, req.method, pathname);
  const send = (code, html) => { res.writeHead(code, { 'content-type': 'text/html' }); res.end(html); };
  if (pathname === '/two') return send(200, page('Mock Two'));
  if (pathname === '/slow') return setTimeout(() => send(200, page('Mock Slow')), 12000);
  // Headers arrive at once, the body finishes after 58s: the page 'load' event is late, but the transport deadline is not hit.
  if (pathname === '/trickle') { res.writeHead(200, { 'content-type': 'text/html' }); res.write('<!doctype html><title>Mock Trickle</title><h1>Mock Trickle</h1>'); return void setTimeout(() => res.end('<p>done</p>'), 58000); }
  if (pathname === '/late') return setTimeout(() => send(200, page('Mock Late')), 3000);
  if (pathname === '/fail') return send(500, '<!doctype html><title>Mock Fail</title><p>Internal Server Error');
  if (pathname === '/history') return send(200, page('Mock History', '<script>history.pushState({}, "");document.title="Mock History ok"</script>'));
  send(200, page('Mock Home'));
}).listen(9100, '127.0.0.1');
await import('../../server.mjs');
