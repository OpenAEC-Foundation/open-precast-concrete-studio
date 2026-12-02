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

test('a 0.12 rollback cannot replace the selected 0.13 draft', () => {
  const localStorage = storage();
  const sessionStorage = storage();
  const old = 'openaec.precast.drafts.v8.old';
  localStorage.setItem(old,JSON.stringify({savedAt:1,content:'BP-LOKAAL'}));
  localStorage.setItem('openaec.precast.activeDraft.v8',old);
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
  assert.match(newKey,/\.v10\./);

  // An older installed app can change its v8 pointer, but not the v9 pointer.
  const rollback = 'openaec.precast.drafts.v8.rollback';
  localStorage.setItem(rollback,JSON.stringify({savedAt:3,content:'BP-OUD'}));
  localStorage.setItem('openaec.precast.activeDraft.v8',rollback);
  const resumed = load();
  assert.equal(resumed.initial().content,'BP-LOKAAL-updated');
  assert.equal(resumed.current(),newKey);
  assert.ok(resumed.entries().some(entry => entry.content === 'BP-OUD'));
});

test('a 0.13.2 rollback cannot replace the selected 0.13.4 draft', () => {
  const localStorage = storage();
  const sessionStorage = storage();
  const firstKey = 'openaec.precast.drafts.v10.current';
  const oldKey = 'openaec.precast.drafts.v10.rollback';
  localStorage.setItem(firstKey,JSON.stringify({savedAt:1,content:'BP-LOKAAL'}));
  localStorage.setItem('openaec.precast.activeDraft.v10',firstKey);
  let number = 0;
  function load() {
    const window = {};
    vm.runInNewContext(source,{window,localStorage,sessionStorage,PrecastIFC:{newIdentity:()=>String(++number)}});
    return window.PrecastDrafts;
  }
  assert.equal(load().initial().content,'BP-LOKAAL');
  localStorage.setItem(oldKey,JSON.stringify({savedAt:3,content:'BP-OUD'}));
  localStorage.setItem('openaec.precast.activeDraft.v10',oldKey);
  const resumed = load();
  assert.equal(resumed.initial().content,'BP-LOKAAL');
  assert.equal(resumed.current(),firstKey);
  assert.ok(resumed.entries().some(entry => entry.content==='BP-OUD'));
});
