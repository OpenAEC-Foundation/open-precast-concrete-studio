(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const fields = Object.keys(PrecastProject.defaults);
  const isDetail = key => PrecastDetailEditor.kinds.includes(key);
  const typeNames = {balcony:'Balkonplaat', gallery:'Galerijplaat'};
  const drainageFields = ['channelProfile','channelWidth','channelDepth','channelInset','ringGutter','ringWidth','ringDepth','ringInset','dripGroove','dripWidth','dripDepth','dripInset'];
  const rebateFields = ['facadeRebate','rebateWidth','rebateDepth'];
  const profileFields = ['depth','slope','thickness','freeThickness','edgeProfile','edgeSide','edgeWidth','edgeDrop','upstand','upstandWidth','upstandHeight',...drainageFields,...rebateFields];
  const referenceSettings = {depth:2210, slope:1, thickness:109.2, freeThickness:65, edgeProfile:'none', upstand:false, channelProfile:'none', ringGutter:false, dripGroove:false, facadeRebate:false};
  const media = matchMedia('(prefers-color-scheme: dark)');
  const useTheme = () => { document.documentElement.dataset.oaTheme = media.matches ? 'dark' : 'light'; };
  useTheme();
  media.addEventListener('change', useTheme);
  let identity = PrecastIFC.newIdentity();
  let projectName = '';
  let view = 'iso';
  let currentModel = null;
  let importNumber = 0;
  let openRequest = 0;
  let locallySaved = true;
  let manualProfile = null;
  let validProject = '';
  let originalLayer = null;
  let changed = false;
  let downloadRevision = -1;
  const undoSteps = [], redoSteps = [];
  let present, editingField = null;

  function rawInputs(keys) {
    return Object.fromEntries(keys.map(key => {
      if (isDetail(key)) return [key,PrecastDetailEditor.read(key,false)];
      const control = get(key);
      return [key,control.type === 'checkbox' ? control.checked : control.value];
    }));
  }

  function snapshot() {
    return {inputs:rawInputs(fields), manualProfile, validProject};
  }

  function updateHistoryButtons() {
    get('undo-edit').disabled = !undoSteps.length;
    get('redo-edit').disabled = !redoSteps.length;
  }

  function resetHistory() {
    undoSteps.length = redoSteps.length = 0;
    editingField = null;
    present = snapshot();
    updateHistoryButtons();
  }

  function sameInputs(a, b) {
    return a && a.manualProfile === b.manualProfile && fields.every(key => isDetail(key)
      ? JSON.stringify(a.inputs[key]) === JSON.stringify(b.inputs[key]) : a.inputs[key] === b.inputs[key]);
  }

  function recordEdit(field) {
    const next = snapshot();
    if (sameInputs(present,next)) return;
    if (editingField !== field) {
      undoSteps.push(present);
      if (undoSteps.length > 100) undoSteps.shift();
    }
    // Group typing, deleting and spinner input until this field is committed.
    editingField = ['number','text'].includes(field.type) ? field : null;
    if (sameInputs(undoSteps.at(-1),next)) {
      undoSteps.pop();
      editingField = null;
    }
    present = next;
    redoSteps.length = 0;
    updateHistoryButtons();
  }

  function applyEdit(steps, opposite) {
    if (!steps.length) return;
    opposite.push(present);
    present = steps.pop();
    editingField = null;
    ++importNumber;
    changed = true;
    validProject = present.validProject;
    manualProfile = present.manualProfile;
    setControls(present.inputs);
    refresh();
    remember();
    updateHistoryButtons();
    if (locallySaved && currentModel) {
      setStatus(steps === undoSteps ? 'Bewerking ongedaan gemaakt · werkversie bewaard' :
        'Bewerking opnieuw uitgevoerd · werkversie bewaard');
    }
  }

  function readControls() {
    return Object.fromEntries(fields.map(key => {
      if (isDetail(key)) return [key,PrecastDetailEditor.read(key,true)];
      const control = get(key);
      if (key === 'sectionProfile') {
        const lines = control.value.trim().split(/\r?\n/).filter(line=>line.trim());
        const points = lines.map(line=>line.split(';').map(cell=>{
          const value=cell.trim().replace(',','.');
          return value ? Number(value) : NaN;
        }));
        const incomplete = points.some(p=>p.length !== 2 || !p.every(Number.isFinite));
        return [key,get('thicknessMode').value !== 'custom' && incomplete ? [] : points];
      }
      if (control.type === 'number') return [key,control.valueAsNumber];
      if (control.type === 'checkbox') return [key,control.checked];
      return [key,control.value];
    }));
  }

  function setControls(state, keys = fields) {
    for (const key of keys) {
      if (isDetail(key)) {
        PrecastDetailEditor.write(key,state[key]);
        continue;
      }
      const control = get(key);
      if (key === 'sectionProfile' && Array.isArray(state[key])) {
        control.value = state[key].map(pair=>pair.join(';')).join('\n');
        continue;
      }
      if (control.type === 'checkbox') control.checked = state[key];
      else control.value = state[key];
    }
  }

  function setStatus(message) {
    get('status').textContent = message;
    window.dispatchEvent(new CustomEvent('precast-status', {detail:{changed}}));
  }

  function refreshProfile(state, model) {
    const profile = PrecastProfiles.assess(state, model);
    get('profile-caption').textContent = profile.caption;
    get('profile-checks').replaceChildren(...profile.checks.map(check => {
      const item = document.createElement('li');
      item.textContent = check.text;
      item.dataset.level = check.warning ? 'warning' : 'ok';
      return item;
    }));
    const link = get('profile-source');
    link.hidden = !profile.url;
    if (profile.url) link.href = profile.url;
    else link.removeAttribute('href');
  }

  const format = (value, digits) => value == null ? '—' : value.toLocaleString('nl-NL', {
    minimumFractionDigits:digits, maximumFractionDigits:digits
  });

  function handleInvalid(message) {
    currentModel = null;
    get('cutout-row').hidden = true;
    get('opening-volume-row').hidden = get('local-volume-row').hidden = get('typed-volume-row').hidden =
      get('bore-volume-row').hidden = get('grate-rebate-row').hidden =
      get('reinforcement-row').hidden = get('isokorb-row').hidden = get('grate-row').hidden = true;
    get('drain-coordinates').hidden = true;
    get('drain-warning').textContent = '';
    for (const id of ['area-value','volume-value','mass-value','drop-value','drawing-size','end-values']) get(id).textContent = '—';
    for (const id of ['plan-view','section-view','iso-view','legend','profile-source']) get(id).setAttribute('hidden','');
    get('profile-checks').replaceChildren();
    get('profile-caption').textContent = 'Vul de elementgegevens aan om het profiel te vergelijken.';
    get('invalid').textContent = message;
    get('invalid').hidden = false;
    get('print-sheet').textContent = 'Onvolledige elementgegevens. ' + message;
    window.dispatchEvent(new CustomEvent('precast-view',{detail:{model:null,view}}));
    for (const id of ['print-drawing','save-project','export-ifc']) get(id).disabled = true;
    setStatus(message);
  }

  function refresh() {
    const state = readControls();
    const reference = state.thicknessMode === 'reference';
    const custom = state.thicknessMode === 'custom';
    const fixedProfile=reference||custom;
    const available=(id,possible,active=false)=>{
      get(id).closest('label').hidden=!possible&&!active;
    };
    available('depth',!reference);
    available('slope',!fixedProfile);
    available('edgeProfile',!fixedProfile);
    available('upstand',!fixedProfile&&!state.facadeRebate&&!state.ringGutter&&state.isokorbType==='none',state.upstand);
    available('facadeRebate',!fixedProfile&&!state.upstand&&!state.ringGutter&&state.isokorbType==='none',state.facadeRebate);
    available('ringGutter',!fixedProfile&&['rectangle','inset-left','inset-both'].includes(state.shape)&&
      !state.upstand&&!state.facadeRebate&&state.channelProfile==='none',state.ringGutter);
    available('channelProfile',!fixedProfile&&!state.ringGutter,state.channelProfile!=='none');
    available('dripGroove',!fixedProfile,state.dripGroove);
    available('isokorbType',!fixedProfile&&state.support==='isokorf'&&
      state.thickness>=160&&state.thickness<=250&&!state.upstand&&!state.facadeRebate&&
      !(state.edgeProfile!=='none'&&state.edgeSide==='facade'),state.isokorbType!=='none');
    available('reinforcement',!fixedProfile,state.reinforcement);
    const facadeEdge=get('edgeSide').querySelector('[value="facade"]');
    facadeEdge.hidden=facadeEdge.disabled=state.isokorbType!=='none'&&state.edgeSide!=='facade';
    get('typed-details-fieldset').hidden=
      !['rectangle','inset-left','inset-both'].includes(state.shape)&&!state.edgeDetails.length;
    get('free-field').hidden = state.thicknessMode !== 'linear';
    get('thickness-fields').hidden = reference || custom;
    get('custom-fields').hidden = !custom;
    get('thickness-label').textContent = state.thicknessMode === 'linear' ? 'Bij gevel (mm)' : 'Plaatdikte (mm)';
    get('reference-note').hidden = !reference;
    get('edge-fields').hidden = state.edgeProfile === 'none';
    get('depth').disabled = reference;
    for (const id of ['slope','edgeProfile','upstand','channelProfile','ringGutter','dripGroove','facadeRebate']) get(id).disabled = reference || custom;
    get('rebate-fields').hidden = !state.facadeRebate;
    get('isokorb-fields').hidden=state.isokorbType==='none';
    get('reinforcement-fields').hidden=!state.reinforcement;
    get('drainage-reference').hidden = !reference;
    get('channel-fields').hidden = state.channelProfile === 'none';
    get('ring-fields').hidden = !state.ringGutter;
    get('drip-fields').hidden = !state.dripGroove;
    get('drain-position-field').hidden = !state.drain;
    get('cut-row').hidden = state.shape === 'rectangle';
    get('upstand-fields').hidden = !state.upstand;
    get('element-code').textContent = state.mark;
    get('element-label').textContent = typeNames[state['element-type']];
    const bim = PrecastIFC.bimData(state);
    get('bim-material').textContent = bim.material;
    get('bim-classification').textContent = bim.classification + ' · ' + bim.classificationName;
    let model;
    try { model = PrecastProject.validate(state); }
    catch (error) { handleInvalid(error.message); return false; }
    currentModel = model;
    get('invalid').hidden = true;
    for (const id of ['print-drawing','save-project','export-ifc']) get(id).disabled = false;
    get('area-value').textContent = format(model.netAreaM2, 2) + ' m²';
    get('volume-value').textContent = format(model.volumeM3, 3) + ' m³';
    get('cutout-row').hidden = state.channelProfile === 'none' && !state.ringGutter && !state.dripGroove && !state.facadeRebate;
    get('cutout-value').textContent = format((model.channelVolumeM3 + model.ringGutterVolumeM3 + model.dripVolumeM3 + model.rebateVolumeM3) * 1000, 3) + ' L';
    get('opening-volume-row').hidden = !state.openings.length;
    get('opening-volume').textContent = format(model.openingVolumeM3*1000,3)+' L';
    get('grate-rebate-row').hidden=!model.grateRebateRings.length;
    get('grate-rebate-volume').textContent=format(model.grateRebateVolumeM3*1000,3)+' L';
    get('reinforcement-row').hidden=!model.reinforcementBars.length;
    get('reinforcement-count').textContent=String(model.reinforcementBars.length);
    get('isokorb-row').hidden=!model.isokorbModules.length;
    get('isokorb-count').textContent=String(model.isokorbModules.length);
    get('grate-row').hidden=!model.grates.length;
    get('grate-count').textContent=String(model.grates.length);
    get('bim-elements').textContent=['IfcSlab',model.reinforcementBars.length?'IfcReinforcingBar':'',
      model.isokorbModules.length||model.grates.length?'IfcDiscreteAccessory':''].filter(Boolean).join(' · ');
    get('bore-volume-row').hidden = !state.sideBores.length;
    get('bore-volume').textContent = format(model.sideBoreVolumeM3*1000,3)+' L';
    get('local-volume-row').hidden = !state.localProfiles.length;
    get('local-volume').textContent = format(model.localProfileVolumeM3*1000,3)+' L';
    get('typed-volume-row').hidden = !state.edgeDetails.length;
    get('typed-volume').textContent = format(model.edgeDetailVolumeM3*1000,3)+' L';
    const outlet = model.reservations.drain;
    get('drain-coordinates').hidden = !outlet;
    if (outlet) {
      const axes = ['X','Y','Z'].map((axis,i) => axis + ' ' + format(outlet[i],1));
      get('drain-coordinates').textContent = 'HWA-reservering · ' + axes.join(' / ') + ' mm';
    }
    get('mass-value').textContent = format(model.massKg, 0) + ' kg';
    get('drop-value').textContent = format(model.dropMm, 1) + ' mm';
    get('end-values').textContent = model.endThicknessMm.map(n => format(n,1)).join(' / ') + ' mm';
    get('drawing-size').textContent = [state.length,state.depth].map(n => format(n,0)).join(' × ') + ' mm';
    refreshProfile(state, model);
    redraw();
    return true;
  }

  function draftContents() {
    if (currentModel) validProject = PrecastProject.encode(currentModel.state, identity, projectName);
    if (currentModel && !manualProfile) return validProject;
    const record = JSON.parse(validProject);
    if (manualProfile) record.manualProfile = manualProfile;
    if (!currentModel) {
      record.unfinished = rawInputs(fields);
    }
    return JSON.stringify(record);
  }

  function remember(opening = false) {
    try {
      const content = draftContents();
      if (opening) PrecastDrafts.open(content,originalLayer);
      else PrecastDrafts.write(content,originalLayer);
      locallySaved = true;
    } catch { locallySaved = false; }
    get('save-project').disabled = !currentModel && locallySaved;
    if (!locallySaved) setStatus(currentModel ? 'Lokaal bewaren is mislukt. Gebruik Opslaan voor een eigen bestand.' :
      'Lokaal bewaren is mislukt. Gebruik Opslaan voor een herstelkopie van je onvolledige invoer.');
    else if (currentModel) setStatus('Werkversie lokaal bewaard');
    if (get('drafts').open) listDrafts();
  }

  function canSwitch() {
    if (locallySaved || !changed) return true;
    if (downloadRevision === importNumber && confirm('Heb je het gedownloade ontwerp als bestand bewaard en wil je doorgaan?')) return true;
    setStatus('Bewaar je huidige ontwerp met Opslaan voordat je van werkversie wisselt.');
    return false;
  }
  window.addEventListener('beforeunload', event => {
    if (changed && !locallySaved) { event.preventDefault(); event.returnValue = true; }
  });

  function updateField(event) {
    importNumber++;
    changed = true;
    if (event.target.id === 'thicknessMode') {
      const mode = get('thicknessMode').value;
      if (mode === 'reference' || mode === 'custom') {
        // Keep raw inputs so an unfinished edit can also be resumed.
        if (!manualProfile) manualProfile = rawInputs(profileFields);
        if (mode === 'reference') setControls(referenceSettings, Object.keys(referenceSettings));
        else {
          setControls(manualProfile,profileFields);
          const settings = {slope:0, edgeProfile:'none', upstand:false, channelProfile:'none', ringGutter:false, dripGroove:false, facadeRebate:false};
          setControls(settings,Object.keys(settings));
          if (!get('sectionProfile').value.trim()) {
            const t = get('thickness').value || 180;
            get('sectionProfile').value = '0;' + t + '\n' + get('depth').value + ';' + t;
          }
        }
      } else if (manualProfile) {
        setControls(manualProfile, profileFields);
        manualProfile = null;
      }
      if (get('thicknessMode').value === 'constant' && !get('freeThickness').checkValidity()) {
        get('freeThickness').value = PrecastProject.defaults.freeThickness;
      }
    }
    if (event.target.id === 'element-type' && ['GP-01','BP-01'].includes(get('mark').value)) {
      get('mark').value = get('element-type').value === 'gallery' ? 'GP-01' : 'BP-01';
    }
    // Closed controls keep the last usable value so an incomplete edit never gets trapped.
    if (event.target.id === 'shape' && get('shape').value === 'rectangle') {
      const cut = get('cut').valueAsNumber;
      if (!Number.isFinite(cut) || cut < 0 || cut > 1000) get('cut').value = PrecastProject.defaults.cut;
    }
    const inactiveFields = [
      ...(get('edgeProfile').value === 'none' ? ['edgeWidth','edgeDrop'] : []),
      ...(!get('upstand').checked ? ['upstandWidth','upstandHeight'] : []),
      ...(!get('facadeRebate').checked ? ['rebateWidth','rebateDepth'] : []),
      ...(get('channelProfile').value === 'none' ? ['channelWidth','channelDepth','channelInset'] : []),
      ...(!get('ringGutter').checked ? ['ringWidth','ringDepth','ringInset'] : []),
      ...(!get('dripGroove').checked ? ['dripWidth','dripDepth','dripInset'] : []),
      ...(!get('drain').checked ? ['drainPosition'] : [])
    ];
    for (const key of inactiveFields) {
      const field = get(key);
      if (!Number.isFinite(field.valueAsNumber) || !field.checkValidity()) field.value = PrecastProject.defaults[key];
    }
    refresh();
    remember();
    recordEdit(event.target);
  }

  function setView(next) {
    view = next;
    document.querySelectorAll('[data-view]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.view === next)));
    get('view-caption').textContent = next === 'iso'
      ? 'Slepen of pijltjestoetsen draait het model. Houd Shift ingedrukt om te schuiven. Home herstelt de kijkrichting.'
      : (next === 'plan' ? 'Maten in mm. ' : 'Doorsnede A–A. ') + 'Sleep of gebruik de pijltjestoetsen om te schuiven.';
    get('section-station').hidden = next === 'iso';
    redraw();
  }

  function redraw() {
    if (!currentModel) return;
    const field = get('section-x');
    const length = currentModel.state.length;
    field.max = length;
    field.placeholder = 'Midden';
    const x = field.value === '' ? length / 2 : field.valueAsNumber;
    if (field.validity.badInput || !Number.isFinite(x) || x < 0 || x > length) {
      field.setAttribute('aria-invalid','true');
      get('section-position-message').textContent = 'Snede buiten de plaat. Vul een X tussen 0 en ' + length + ' mm in. De tekening toont het midden.';
    } else {
      field.removeAttribute('aria-invalid');
      get('section-position-message').textContent = '';
    }
    PrecastDrawings.render(currentModel.state,currentModel,view,field.hasAttribute('aria-invalid') ? length/2 : x);
    window.PrecastCurrentModel = currentModel;
    window.PrecastCurrentView = view;
    window.dispatchEvent(new CustomEvent('precast-view',{detail:{model:currentModel,view}}));
  }
  get('section-x').addEventListener('input',redraw);

  function download(contents, suggestedName, mime) {
    const link = document.createElement('a');
    link.download = suggestedName;
    const url = URL.createObjectURL(new Blob([contents], {type:mime}));
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Download aangeboden · ' + link.download);
  }

  function documentMark() {
    return get('mark').value.trim().replace(/[^\p{L}\p{N}._-]+/gu,'-').slice(0,60) || 'element';
  }

  async function saveDocument(kind) {
    const isIfc = kind === 'ifc';
    const isIfcX = kind === 'ifcx';
    if (!currentModel && (isIfc || locallySaved)) return;
    const revision = importNumber;
    try {
      const state = currentModel?.state;
      let contents;
      if (isIfc) contents = PrecastIFC.export(state, currentModel, identity);
      else if (isIfcX) contents = JSON.stringify(PrecastIFC.exportIfcX(state, currentModel, identity), null, 2);
      else contents = PrecastIFC.writeDesign(draftContents(), originalLayer);
      const suggestedName = documentMark() + (isIfc ? '.ifc' : '.ifcx');
      const desktop = window.__TAURI__?.core;
      if (desktop) {
        const saved = await desktop.invoke('save_document', {kind, suggestedName, contents});
        if (revision !== importNumber) return;
        if (saved && !isIfc && !isIfcX) changed = false;
        setStatus(saved ? (isIfc ? 'IFC-bestand opgeslagen' : isIfcX ? 'IFCX-bestand opgeslagen · OpenAEC-schema v' + PrecastIFC.ifcxSchema : 'Ontwerp opgeslagen') : 'Opslaan geannuleerd');
      } else {
        download(contents, suggestedName, isIfc ? 'application/x-step' : 'application/json');
        if (!isIfc && !isIfcX) downloadRevision = revision;
      }
    } catch (error) {
      setStatus((isIfc ? 'IFC-export mislukt. ' : isIfcX ? 'IFCX-export mislukt. ' : 'Opslaan mislukt. ') + (error.message || error));
    }
  }

  async function openFile(file) {
    const request = ++openRequest;
    const number = importNumber;
    try {
      const ifcx = file.name.toLowerCase().endsWith('.ifcx');
      if (ifcx && file.size > 64_000_000) throw new Error('Het IFCX-bestand is te groot.');
      const source = ifcx ? await file.text() : null;
      const design = ifcx ? PrecastIFC.readDesign(source) : null;
      if (ifcx && design === null) {
        const {version, conflict} = PrecastIFC.ifcxSchemaVersion(await file.slice(0, 131072).text());
        const schema = version ? 'v' + version : 'onbekend';
        if (number === importNumber && request === openRequest) {
          get('ifcx-details-file').textContent = file.name;
          get('ifcx-details-version').textContent = 'OpenAEC-schema ' + schema;
          get('ifcx-details-warning').hidden = !conflict;
          get('ifcx-details-warning').textContent = conflict ?
            'Let op: de header noemt schema v' + conflict + '. De versie uit imports geldt.' : '';
          get('ifcx-details-dialog').showModal();
          setStatus('IFCX-bestandsdetails geopend · schema ' + schema);
        }
        return;
      }
      if ((design?.length ?? file.size) > 1_000_000) throw new Error('Het ontwerpbestand is te groot.');
      const content = design ?? await file.text();
      const loaded = PrecastProject.decode(content, PrecastIFC.newIdentity);
      if (number !== importNumber || request !== openRequest || !canSwitch()) return;
      importNumber++;
      restore(content, loaded);
      originalLayer = source;
      changed = false;
      remember(true);
      if (locallySaved) setStatus('Geopend · ' + file.name);
    } catch (error) {
      if (number === importNumber && request === openRequest) setStatus('Openen mislukt. ' + error.message);
    }
  }

  PrecastDetailEditor.bind(updateField,()=>currentModel);
  get('parameters').addEventListener('input', updateField);
  get('parameters').addEventListener('submit', event => event.preventDefault());
  get('supplier').addEventListener('input', updateField);
  document.addEventListener('focusout', event => {
    if (event.target === editingField) editingField = null;
  });
  get('undo-edit').addEventListener('click', () => applyEdit(undoSteps,redoSteps));
  get('redo-edit').addEventListener('click', () => applyEdit(redoSteps,undoSteps));
  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target === editingField) editingField = null;
    if (event.defaultPrevented || event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey) ||
        document.querySelector('dialog[open], .app-shell[inert]') || event.target.closest('input,select,textarea,[contenteditable]')) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && !(key === 'y' && !event.shiftKey)) return;
    event.preventDefault();
    if (key === 'z' && !event.shiftKey) applyEdit(undoSteps,redoSteps);
    else applyEdit(redoSteps,undoSteps);
  });
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
  get('open-project').addEventListener('click', () => get('file-input').click());
  get('file-input').addEventListener('change', event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) openFile(file);
  });
  get('save-project').addEventListener('click', () => saveDocument('project'));
  get('export-ifc').addEventListener('click', () => saveDocument('ifc'));
  get('ifcx-schema').textContent = 'v' + PrecastIFC.ifcxSchema;
  get('export-ifcx').addEventListener('click', () => saveDocument('ifcx'));
  get('print-drawing').addEventListener('click', async () => {
    if (!currentModel) return;
    const desktop = window.__TAURI__?.core;
    if (!desktop) { window.print(); return; }
    const shell = document.querySelector('.app-shell');
    if (shell.inert) return;
    shell.inert = true;
    try {
      const saved = await desktop.invoke('export_sheet_pdf', {suggestedName:documentMark() + '.pdf'});
      setStatus(saved ? 'Elementblad als PDF opgeslagen' : 'PDF-export geannuleerd');
    } catch (error) {
      setStatus('PDF-export mislukt. ' + (error.message || error));
    } finally {
      shell.inert = false;
      get('print-drawing').focus();
    }
  });
  get('profile-source').addEventListener('click', async event => {
    const desktop = window.__TAURI__?.core;
    if (!desktop) return;
    event.preventDefault();
    try {
      await desktop.invoke('open_supplier_source', {url:event.currentTarget.href});
    } catch {
      setStatus('Openen van de productspecificatie is mislukt. Je kunt het linkadres kopiëren.');
    }
  });
  get('new-project').addEventListener('click', () => {
    get('new-element-form').reset();
    get('new-element-dialog').showModal();
  });
  get('cancel-element').addEventListener('click', () => get('new-element-dialog').close());
  get('new-element-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!canSwitch()) return;
    importNumber++;
    manualProfile = null;
    originalLayer = null;
    identity = PrecastIFC.newIdentity();
    projectName = '';
    changed = false;
    get('section-x').value = '';
    setControls(PrecastTemplates.selected());
    PrecastViewport.reset();
    refresh(); setView('iso'); remember(true);
    resetHistory();
    get('new-element-dialog').close();
    if (locallySaved) setStatus('Nieuw element aangemaakt');
  });

  function hasInputs(values, keys) {
    return values && keys.every(key => isDetail(key)
      ? Array.isArray(values[key]) && values[key].every(item=>item && typeof item === 'object')
      : typeof values[key] === (get(key).type === 'checkbox' ? 'boolean' : 'string'));
  }

  function restore(content, loaded = PrecastProject.decode(content, PrecastIFC.newIdentity)) {
    const record = JSON.parse(content);
    const backup = record.manualProfile;
    if (record.schema !== PrecastProject.schema && record.unfinished && typeof record.unfinished === 'object') {
      if (!['open-precast-concrete-studio/0.9','open-precast-concrete-studio/0.10'].includes(record.schema))
        record.unfinished.edgeDetails = [];
      if (!['open-precast-concrete-studio/0.7','open-precast-concrete-studio/0.8',
        'open-precast-concrete-studio/0.9','open-precast-concrete-studio/0.10'].includes(record.schema))
        record.unfinished.sideBores = [];
      if (!['open-precast-concrete-studio/0.6','open-precast-concrete-studio/0.7',
        'open-precast-concrete-studio/0.8','open-precast-concrete-studio/0.9',
        'open-precast-concrete-studio/0.10'].includes(record.schema)) {
        record.unfinished.openings = [];
        record.unfinished.localProfiles = [];
        record.unfinished.sectionProfile = '';
      }
    }
    const migrationFields = [];
    if (record.schema === 'open-precast-concrete-studio/0.3') {
      migrationFields.push(...drainageFields);
      if (record.unfinished && typeof record.unfinished === 'object') record.unfinished.drainPosition = String(loaded.state.drainPosition);
    }
    if (['open-precast-concrete-studio/0.3','open-precast-concrete-studio/0.4'].includes(record.schema)) migrationFields.push(...rebateFields);
    if (record.schema !== PrecastProject.schema && !['open-precast-concrete-studio/0.8',
      'open-precast-concrete-studio/0.9','open-precast-concrete-studio/0.10'].includes(record.schema))
      migrationFields.push('ringGutter','ringWidth','ringDepth','ringInset');
    for (const key of migrationFields) {
      const value = get(key).type === 'checkbox' ? loaded.state[key] : String(loaded.state[key]);
      for (const inputs of [backup,record.unfinished]) {
        if (inputs && typeof inputs === 'object') inputs[key] = value;
      }
    }
    originalLayer = null;
    identity = loaded.identity;
    projectName = loaded.name;
    validProject = PrecastProject.encode(loaded.state, identity, projectName);
    manualProfile = hasInputs(backup,profileFields) ? backup : null;
    get('section-x').value = '';
    setControls(hasInputs(record.unfinished,fields) ? record.unfinished : loaded.state);
    PrecastViewport.reset();
    refresh();
    resetHistory();
  }

  let listed = [];
  function listDrafts() {
    const select = get('draft-list');
    const previous = select.value;
    try { listed = PrecastDrafts.entries(); } catch { listed = []; }
    select.replaceChildren(...listed.map(entry => {
      let label = 'Onleesbare werkversie';
      try {
        const record = JSON.parse(entry.content);
        const state = record.unfinished || record.element;
        if (state?.mark) label = state.mark + ' · ' + state.length + ' mm';
      } catch { /* A raw copy can still be saved. */ }
      const date = entry.savedAt ? new Date(entry.savedAt).toLocaleString('nl-NL') : 'eerdere versie';
      return new Option(label + ' · ' + date, entry.key);
    }));
    if (listed.some(entry => entry.key === previous)) select.value = previous;
    else if (PrecastDrafts.current()) select.value = PrecastDrafts.current();
    for (const id of ['restore-draft','export-draft']) get(id).disabled = !select.value;
  }
  get('drafts').addEventListener('toggle', () => { if (get('drafts').open) listDrafts(); });
  window.addEventListener('storage', () => { if (get('drafts').open) listDrafts(); });
  get('restore-draft').addEventListener('click', () => {
    listDrafts();
    const entry = listed.find(item => item.key === get('draft-list').value);
    if (!entry || !canSwitch()) return;
    try {
      restore(entry.content);
      originalLayer = entry.source ?? null;
      importNumber++;
      locallySaved = true;
      changed = true;
      PrecastDrafts.select(entry.key);
      setStatus('Lokale werkversie hersteld');
    } catch { setStatus('Deze werkversie kan niet worden geopend. Met Kopie opslaan bewaar je het oorspronkelijke bestand.'); }
  });
  get('export-draft').addEventListener('click', async () => {
    listDrafts();
    const entry = listed.find(item => item.key === get('draft-list').value);
    if (!entry) return;
    const suggestedName = 'werkversie.ifcx';
    try {
      const desktop = window.__TAURI__?.core;
      if (desktop) {
        const saved = await desktop.invoke('save_document', {kind:'project',suggestedName,contents:PrecastIFC.writeDesign(entry.content,entry.source)});
        setStatus(saved ? 'Kopie van werkversie opgeslagen' : 'Opslaan geannuleerd');
      } else download(PrecastIFC.writeDesign(entry.content,entry.source),suggestedName,'application/json');
    } catch { setStatus('Kopie opslaan is mislukt.'); }
  });

  let initialStatus = 'Nieuw element';
  setControls(PrecastProject.defaults);
  refresh();
  validProject = PrecastProject.encode(currentModel.state,identity,projectName);
  try {
    const record = PrecastDrafts.initial();
    if (record) {
      restore(record.content);
      originalLayer = record.source ?? null;
      initialStatus = 'Lokale werkversie hersteld';
      changed = true;
      if (JSON.parse(record.content).schema === 'open-precast-concrete-studio/concept-0.1') remember(true);
    } else remember(true);
  } catch {
    initialStatus = 'Lokale werkversie kon niet worden geopend. Kijk bij Werkversies om een kopie te bewaren.';
  }
  setView(view);
  resetHistory();
  if (locallySaved) setStatus(initialStatus);
  window.PrecastPrepareUpdate = () => {
    remember(true);
    return locallySaved;
  };
})();
