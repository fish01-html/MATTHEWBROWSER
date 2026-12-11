// Ordinary GET/HEAD document navigations do not send an Origin header.
// Scramjet's rewriter can carry the app origin into these requests, causing
// sites such as Luna to reject the navigation before any page is rendered.
// Keep Origin untouched for API calls, form POSTs, sockets and other resources.
export function normalizeNavigationHeaders({ request, parsed }, { init }) {
  if (!['GET', 'HEAD'].includes(String(request.method).toUpperCase())) return;
  if (!['document', 'iframe', 'frame'].includes(parsed.destination)) return;
  init.headers = init.headers.filter(([name]) => name.toLowerCase() !== 'origin');
}
