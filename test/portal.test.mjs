import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, filterCatalog } from '../public/js/catalog.js';
import { launchBlank } from '../public/js/blank-launch.js';
import { isSiteError } from '../public/js/site-error.js';
test('movie and game sections use distinct working-format service links',()=>{
  assert.ok(filterCatalog('watch').length>=4);assert.ok(filterCatalog('play').length>=4);assert.ok(filterCatalog('watch').every(i=>i.category==='watch'));
  assert.equal(filterCatalog('watch','plex')[0].id,'plex');assert.equal(filterCatalog('play','no-such-service').length,0);
  assert.equal(new Set(catalog.map(item=>item.id)).size,catalog.length);
  catalog.forEach(item=>assert.equal(new URL(item.url).protocol,'https:'));
});
test('blocked blank-tab popups return a recoverable result',()=>{
  let opened;
  assert.equal(launchBlank({win:{open:(...args)=>{opened=args;return null;}},source:'https://proxy.example/'}),null);
  assert.deepEqual(opened,['about:blank','_blank']);
});
test('blank launch rejects executable URLs',()=>{
  assert.throws(()=>launchBlank({win:{open:()=>{throw Error('should not open');}},source:'javascript:alert(1)'}));
});
test('short Luna app error pages are detected without treating large articles as errors',()=>{
  assert.equal(isSiteError('Sorry, something went wrong on our end. Please click the button below to reload the page.'),true);
  assert.equal(isSiteError('Invalid CORS request'),true);
  assert.equal(isSiteError('Everything is ready'),false);
  assert.equal(isSiteError('a'.repeat(4000)+' Invalid CORS request'),false);
});
