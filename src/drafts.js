// Each open editor writes to its own slot. Older apps still use the single legacy key.
(() => {
  'use strict';
  const prefix = 'openaec.precast.drafts.v10.';
  const readablePrefixes = [prefix, 'openaec.precast.drafts.v9.', 'openaec.precast.drafts.v8.', 'openaec.precast.drafts.v7.', 'openaec.precast.drafts.v6.', 'openaec.precast.drafts.v5.', 'openaec.precast.drafts.v4.', 'openaec.precast.drafts.v3.', 'openaec.precast.drafts.v2.', 'openaec.precast.drafts.v1.'];
  // A rollback to 0.13.2 may write a different v10 pointer. Keep this release's
  // selection separate while retaining the same readable draft records.
  const active = 'openaec.precast.activeDraft.v11';
  const previousPointers = ['openaec.precast.activeDraft.v10', 'openaec.precast.activeDraft.v9', 'openaec.precast.activeDraft.v8', 'openaec.precast.activeDraft.v7', 'openaec.precast.activeDraft.v6', 'openaec.precast.activeDraft.v5', 'openaec.precast.activeDraft.v4', 'openaec.precast.activeDraft.v3', 'openaec.precast.activeDraft.v2', 'openaec.precast.activeDraft.v1'];
  const legacy = 'openaec.precast.design.v2';
  let selected = null;
  let writable = null;

  function entries() {
    const result = [];
    for (const key of Object.keys(localStorage)) {
      if (!readablePrefixes.some(version => key.startsWith(version))) continue;
      const raw = localStorage.getItem(key);
      try {
        const record = JSON.parse(raw);
        if (typeof record?.content !== 'string' || !Number.isFinite(record.savedAt)) throw new Error();
        result.push({key, savedAt:record.savedAt, content:record.content, ...(record.source ? {source:record.source} : {})});
      } catch {
        // Keep an unknown or damaged storage record available for a raw download.
        result.push({key, content:raw, savedAt:0});
      }
    }
    const original = localStorage.getItem(legacy);
    if (original !== null && !result.some(entry => entry.content === original)) {
      result.push({key:legacy, savedAt:0, content:original});
    }
    return result.sort((a,b) => b.savedAt - a.savedAt);
  }

  function select(key) {
    selected = key;
    writable = null;
    // If the pointer cannot be updated, the record itself is still accessible in Werkversies.
    try { localStorage.setItem(active, key); } catch { /* Storage can be full. */ }
    try { sessionStorage.setItem(active, key); } catch { /* The shared pointer is enough after a restart. */ }
  }

  function initial() {
    const available = entries();
    const old = available.find(entry => entry.key === legacy);
    if (old) {
      // Retain edits made during a downgrade, even when this version cannot decode them.
      try {
        const key = prefix + PrecastIFC.newIdentity();
        localStorage.setItem(key, JSON.stringify({savedAt:Date.now(), content:old.content}));
        old.key = key;
      } catch { /* A full store can still read and export the original through entries(). */ }
    }
    let tabKey;
    try { tabKey = sessionStorage.getItem(active); } catch { /* Use the last opened draft. */ }
    const chosen = available.find(e => e.key === tabKey) ||
      available.find(e => e.key === localStorage.getItem(active)) ||
      previousPointers.map(pointer => available.find(e => e.key === localStorage.getItem(pointer))).find(Boolean) ||
      available[0];
    selected = chosen?.key || null;
    if (chosen) {
      try { localStorage.setItem(active, chosen.key); } catch { /* Raw records remain recoverable. */ }
      try { sessionStorage.setItem(active, chosen.key); } catch { /* Optional tab-specific resume. */ }
    }
    return chosen;
  }

  function write(content, source) {
    const key = writable || prefix + PrecastIFC.newIdentity();
    localStorage.setItem(key, JSON.stringify({savedAt:Date.now(),content,source:source || undefined}));
    if (key !== selected) select(key);
    writable = key;
  }

  function open(content, source) {
    // Reopening an unchanged file or selecting it repeatedly should not fill the list.
    writable = null;
    const existing = entries().find(record => record.content === content && (record.source || null) === (source || null));
    if (existing) select(existing.key);
    else write(content, source);
  }

  window.PrecastDrafts = {initial, entries, select, write, open, current:() => selected};
})();
