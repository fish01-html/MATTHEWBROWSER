import test from 'node:test';
import assert from 'node:assert/strict';
import { resilientRequest } from '../public/js/network-request.js';
const url = new URL('https://example.com/');
test('safe reads retry one transient transport failure', async () => {
  let calls = 0;
  const result = await resilientRequest(async () => { if (++calls === 1) throw new Error('Request failed with error code 16: HTTP2 framing error'); return {status:200}; })(url,'GET',null,[]);
  assert.equal(calls,2); assert.equal(result.status,200);
});
test('form submissions and HTTP denials are never replayed', async () => {
  let calls = 0;
  await assert.rejects(resilientRequest(async () => { calls++; throw new Error('Request failed with error code 56'); })(url,'POST','form',[]));
  assert.equal(calls,1);
  calls=0; const response = await resilientRequest(async () => { calls++; return {status:403}; })(url,'GET',null,[]);
  assert.equal(response.status,403); assert.equal(calls,1);
});
test('unresponsive requests time out and exhaust at most one retry', async () => {
  let calls=0, aborts=0;
  const get = resilientRequest((_u,_m,_b,_h,signal) => {calls++;signal.addEventListener('abort',()=>aborts++);return new Promise(()=>{});},{timeoutMs:8});
  await assert.rejects(get(url,'GET',null,[]),{name:'TimeoutError'}); assert.equal(calls,2); assert.equal(aborts,2);
});
test('completed response headers clear the deadline without stopping streaming', async () => {
  let signal;
  const result=await resilientRequest(async(_u,_m,_b,_h,s)=>{signal=s;return {status:200};},{timeoutMs:8})(url,'GET',null,[]);
  await new Promise(resolve=>setTimeout(resolve,15));
  assert.equal(result.status,200);assert.equal(signal.aborted,false);
});
test('an already cancelled request is not sent or retried', async () => {
  let calls=0;const abort=new AbortController();abort.abort();
  await assert.rejects(resilientRequest(async()=>{calls++;})(url,'GET',null,[],abort.signal));assert.equal(calls,0);
});
