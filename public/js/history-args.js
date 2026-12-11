// pushState/replaceState allow omitting the URL (or passing null/undefined).
// Preserve the current page rather than letting the core stringify it as
// the relative address "undefined" or "null".
export function normalizeHistoryArgs(args, currentUrl) {
  if (args.length < 3 || args[2] == null) args[2] = currentUrl;
  return args;
}
