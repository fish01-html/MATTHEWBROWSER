import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeHistoryArgs } from '../public/js/history-args.js';
const current = 'https://duckduckgo.com/?q=baseball';
test('missing, undefined and null history URLs retain the current address', () => {
  for (const args of [[{},''], [{},'',undefined], [{},'',null]]) assert.equal(normalizeHistoryArgs(args,current)[2],current);
});
test('explicit URL arguments pass through, retaining native same-origin validation', () => {
  for (const url of ['', '/next', 'https://other.example/path']) assert.equal(normalizeHistoryArgs([{},'',url],current)[2],url);
});
