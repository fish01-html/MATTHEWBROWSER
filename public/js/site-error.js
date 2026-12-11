export function isSiteError(text) {
  const value=String(text||'').trim();
  return value.length<3000 && /sorry,? something went wrong on our end|we.re having technical difficulties|this site can.t be reached|invalid cors request/i.test(value);
}
