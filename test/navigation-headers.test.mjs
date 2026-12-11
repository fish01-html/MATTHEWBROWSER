import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeNavigationHeaders } from '../public/js/navigation-headers.js';

function rewrite(method, destination, headers) {
  const props = { init: { headers } };
  normalizeNavigationHeaders({ request: { method }, parsed: { destination } }, props);
  return props.init.headers;
}
test('document GET drops the erroneous app Origin and preserves other headers', () => {
  assert.deepEqual(rewrite('GET', 'iframe', [['Origin','https://proxy.example'],['Accept','text/html'],['Cookie','session=test']]), [['Accept','text/html'],['Cookie','session=test']]);
});
test('HEAD navigation removes Origin case insensitively', () => {
  assert.deepEqual(rewrite('HEAD','document',[['oRiGiN','https://proxy.example']]), []);
});
test('API, POST and subresource origins remain intact', () => {
  const headers = [['Origin','https://luna.amazon.com']];
  for (const [method,destination] of [['POST','document'],['GET',''],['GET','script'],['OPTIONS','']]) {
    assert.deepEqual(rewrite(method,destination,headers), headers);
  }
});
