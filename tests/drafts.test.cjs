const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname,'../src/drafts.js'),'utf8');

function storage() {
  const data = {};
  Object.defineProperties(data, {
    getItem:{value:key => Object.hasOwn(data,key) ? data[key] : null},
    setItem:{value:(key,value) => { data[key] = String(value); }}
  });
  return data;
}

test('a 0.11 rollback cannot replace the selected 0.12 draft', () => {
  const localStorage = storage();
  const sessionStorage = storage();
  const old = 'openaec.precast.drafts.v7.old';
  localStorage.setItem(old,JSON.stringify({savedAt:1,content:'BP-LOKAAL'}));
  localStorage.setItem('openaec.precast.activeDraft.v7',old);
  let number = 0;
  function load() {
    const window = {};
    vm.runInNewContext(source,{window,localStorage,sessionStorage,PrecastIFC:{newIdentity:()=>String(++number)}});
    return window.PrecastDrafts;
  }
  const first = load();
  assert.equal(first.initial().content,'BP-LOKAAL');
  first.write('BP-LOKAAL-updated');
  const newKey = first.current();
  assert.match(newKey,/\.v8\./);

  // An older installed app can change its v7 pointer, but not the v8 pointer.
  const rollback = 'openaec.precast.drafts.v7.rollback';
  localStorage.setItem(rollback,JSON.stringify({savedAt:3,content:'BP-OUD'}));
  localStorage.setItem('openaec.precast.activeDraft.v7',rollback);
  const resumed = load();
  assert.equal(resumed.initial().content,'BP-LOKAAL-updated');
  assert.equal(resumed.current(),newKey);
  assert.ok(resumed.entries().some(entry => entry.content === 'BP-OUD'));
});
