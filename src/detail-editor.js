/* Repeatable detail controls. Unfinished numbers are kept as text in the local working copy. */
(function () {
  'use strict';
  const kinds = ['openings','localProfiles','edgeDetails','sideBores'];
  const names = {openings:'Sparing', localProfiles:'Randprofiel', edgeDetails:'Getypeerd randdetail', sideBores:'Zijboring'};
  const get = id => document.getElementById(id);
  const fields = {
    kind:['Vorm', {rect:'Rechthoek',round:'Rond'}],
    x:['Hart X (mm)'], y:['Hart Y (mm)'], width:['Breedte (mm)'], depth:['Diepte Y (mm)'], diameter:['Diameter (mm)'],
    rebate:['Roostersponning',{none:'Geen',grate:'Oplegrand voor rooster'}],
    rebateWidth:['Oplegbreedte rooster (mm)'], rebateDepth:['Verdieping bovenzijde (mm)'],
    placeGrate:['Rooster tekenen',{false:'Nee',true:'Ja, stalen spijlenrooster'}],
    grateHeight:['Roosterhoogte (mm)'],grateSpacing:['Spijlafstand h.o.h. (mm)'],
    grateBarWidth:['Spijldikte (mm)'],
    side:['Rand',{facade:'Gevelzijde',free:'Vrije rand',left:'Linker kopkant',right:'Rechter kopkant'}],
    operation:['Bewerking',{add:'Beton toevoegen',remove:'Beton wegnemen'}],
    face:['Vlak',{bottom:'Onderzijde',top:'Bovenzijde'}], inset:['Afstand tot rand (mm)'],
    reverse:['Hoogste profielmaat',{false:'Aan randzijde',true:'Aan plaatzijde'}],
    profile:['Profiel',{step:'Recht',bevel:'Verlopend'}],
    startX:['Begin X (mm)'], endX:['Einde X (mm)'], height:['Hoogte (mm)'],
    type:['Detailtype',{standard:'Standaardrand',masonry:'Metselwerkopstand',frame:'Kozijnsponning',
      'masonry-step':'Opstand + ondersprong','frame-step':'Sponning + ondersprong'}],
    start:['Begin langs zijde (mm)'], end:['Einde langs zijde (mm)'],
    underWidth:['Breedte ondersprong (mm)'], underHeight:['Extra dikte onderzijde (mm)'],
    z:['Hart Z (mm)'],length:['Boordiepte X (mm)']
  };
  function control(row, key, value) {
    const bore = row.dataset.detail === 'sideBores';
    const [caption, choices] = bore && key === 'side' ? ['Kopkant',{left:'Links',right:'Rechts'}] :
      bore && key === 'diameter' ? ['Maat over de punten (mm)'] : fields[key];
    const label = document.createElement('label');
    label.textContent = key === 'width' && row.dataset.detail === 'openings' ? 'Breedte X (mm)' : caption;
    const input = document.createElement(choices ? 'select' : 'input');
    input.dataset.key = key;
    if (choices) {
      for (const [v, text] of Object.entries(choices)) input.add(new Option(text,v));
    } else {
      input.type = 'number';
      input.step = 'any';
      input.required = true;
    }
    input.value = value ?? '';
    label.append(input);
    return label;
  }
  function makeRow(group, item, index) {
    const row = document.createElement('div');
    row.className = 'detail-card';
    row.dataset.detail = group;
    const heading = document.createElement('header');
    const title = document.createElement('b');
    title.textContent = names[group] + ' ' + (index + 1);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.dataset.remove = '';
    remove.textContent = 'Verwijderen';
    remove.setAttribute('aria-label', title.textContent + ' verwijderen');
    heading.append(title,remove);
    row.append(heading);
    const pairs = group === 'sideBores' ? [['side'],['y','z'],['length','diameter']] : group === 'openings'
      ? [['kind'],['x','y'],['width','depth'],['diameter'],['rebate'],['rebateWidth','rebateDepth'],['placeGrate'],['grateHeight','grateSpacing','grateBarWidth']]
      : group === 'edgeDetails' ? [['side'],['type'],['start','end'],['width','height'],['underWidth','underHeight']]
      : [['side','face'],['profile','operation'],['startX','endX'],['width','height'],['inset'],['reverse']];
    for (const keys of pairs) {
      const pair = document.createElement('div');
      if (keys.length > 1) pair.className = 'field-pair';
      pair.dataset.keys = keys.join(' ');
      for (const key of keys) pair.append(control(row,key,item[key] ?? ({face:'bottom',inset:0,reverse:false,rebate:'none',placeGrate:false,grateHeight:20,grateSpacing:33,grateBarWidth:3})[key]));
      row.append(pair);
    }
    if (group === 'openings') openingShape(row);
    if (group === 'localProfiles') profileShape(row);
    if (group === 'edgeDetails') edgeDetailShape(row);
    return row;
  }
  function openingShape(row) {
    const round = row.querySelector('[data-key="kind"]').value === 'round';
    row.querySelector('[data-keys="width depth"]').hidden = round;
    row.querySelector('[data-keys="diameter"]').hidden = !round;
    const rebate=row.querySelector('[data-key="rebate"]');
    row.querySelector('[data-keys="rebate"]').hidden=round;
    if(round) rebate.value='none';
    row.querySelector('[data-keys="rebateWidth rebateDepth"]').hidden=rebate.value!=='grate';
    row.querySelector('[data-keys="placeGrate"]').hidden=rebate.value!=='grate';
    if(rebate.value!=='grate')row.querySelector('[data-key="placeGrate"]').value='false';
    row.querySelector('[data-keys="grateHeight grateSpacing grateBarWidth"]').hidden=
      rebate.value!=='grate'||row.querySelector('[data-key="placeGrate"]').value!=='true';
  }
  function profileShape(row) {
    const head=['left','right'].includes(row.querySelector('[data-key="side"]').value);
    const bevel=row.querySelector('[data-key="profile"]').value==='bevel';
    row.querySelector('[data-keys="reverse"]').hidden = !bevel || head;
    for (const [key,label] of [['startX',head?'Begin Y (mm)':'Begin X (mm)'],
      ['endX',head?'Einde Y (mm)':'Einde X (mm)']]) {
      row.querySelector('[data-key="'+key+'"]').parentElement.firstChild.textContent=label;
    }
    row.querySelector('[data-key="profile"] option[value="bevel"]').disabled=head;
    row.querySelector('[data-key="profile"] option[value="bevel"]').hidden=head;
    if (head && bevel) row.querySelector('[data-key="profile"]').value='step';
  }
  function edgeDetailShape(row) {
    const kind=row.querySelector('[data-key="type"]').value;
    row.querySelector('[data-keys="width height"]').hidden=kind==='standard';
    row.querySelector('[data-keys="underWidth underHeight"]').hidden=!kind.endsWith('-step');
    row.querySelector('[data-key="height"]').parentElement.firstChild.textContent=
      kind.startsWith('frame')?'Diepte sponning (mm)':'Hoogte opstand (mm)';
  }
  function read(group, numeric) {
    return Array.from(get(group).children, row => {
      const item = {};
      for (const input of row.querySelectorAll('[data-key]')) {
        if (input.closest('[data-keys]').hidden) continue;
        const key = input.dataset.key;
        if (numeric && ['reverse','placeGrate'].includes(key)) item[key] = input.value==='true';
        else item[key] = numeric && input.type === 'number' ? input.valueAsNumber : input.value;
      }
      return item;
    });
  }
  function write(group, items) {
    get(group).replaceChildren(...(items ?? []).map((item,i)=>makeRow(group,item,i)));
  }
  function defaultItem(group,model) {
    const length = get('length').valueAsNumber || 3200;
    const depth = get('depth').valueAsNumber || 1600;
    const existing = read(group,true);
    if (group === 'edgeDetails') {
      const source=existing[0] ?? {type:'frame',width:40,height:20,underWidth:60,underHeight:25};
      for (const side of ['facade','free','left','right']) {
        const extent=['left','right'].includes(side)?depth:length;
        const intervals=existing.filter(d=>d.side===side).sort((a,b)=>a.start-b.start);
        let start=0;
        for (const detail of [...intervals,{start:extent,end:extent}]) {
          if (detail.start-start>=100) return {side,type:source.type,start,end:detail.start,
            width:source.width??40,height:source.height??20,
            underWidth:source.underWidth??60,underHeight:source.underHeight??25};
          start=Math.max(start,detail.end);
        }
      }
      return {side:'facade',type:'standard',start:0,end:length,width:40,height:20,
        underWidth:60,underHeight:25};
    }
    if (group === 'sideBores') {
      const side = existing.length % 2 ? 'right' : 'left';
      const reference = get('thicknessMode').value === 'reference';
      const boreLength = Math.min(400,length/3);
      if (reference && !existing.some(b=>b.side===side && Math.abs(b.y-2010)<32)) {
        return {side,y:2010,z:-57.1,length:boreLength,diameter:32};
      }
      const groups = model?.sectionGroupsAt(side==='left' ? 0 : length) || [];
      for (const fraction of [.5,.25,.75,.125,.875]) {
        const y = Math.round(depth*fraction);
        if (existing.some(b=>b.side===side && Math.abs(b.y-y)<(b.diameter+32)/2)) continue;
        for (const {outer} of groups) {
          const heights = [];
          outer.forEach(([u,h],i)=>{
            const [v,k]=outer[(i+1)%outer.length];
            if ((u>y)!==(v>y)) heights.push(h+(k-h)*(y-u)/(v-u));
          });
          if (heights.length!==2) continue;
          const z = Math.round((heights[0]+heights[1])*5)/10;
          return {side,y,z,length:boreLength,diameter:Math.min(32,Math.floor(Math.abs(heights[1]-heights[0])/2))};
        }
      }
      return {side,y:Math.round(depth/2),z:0,length:boreLength,diameter:32};
    }
    if (group === 'openings') {
      const size = Math.min(200, Math.floor(Math.min(length,depth) / 5));
      const fractions = [.5,.25,.75,.125,.875,.375,.625];
      for (const fy of fractions) {
        for (const fx of fractions) {
          const x = Math.round(length*fx), y = Math.round(depth*fy);
          const clear = existing.every(o => Math.abs(o.x-x) > ((o.width ?? o.diameter) + size)/2 ||
            Math.abs(o.y-y) > ((o.depth ?? o.diameter) + size)/2);
          if (clear) return {kind:'rect',x,y,width:size,depth:size};
        }
      }
      return {kind:'rect',x:length/2,y:depth/2,width:size,depth:size};
    }
    let side = 'free', startX = Math.round(length*.25), endX = Math.round(length*.75);
    for (const edge of ['free','facade']) {
      const intervals = existing.filter(p=>p.side===edge).sort((a,b)=>a.startX-b.startX);
      let cursor = 0;
      const gaps = [];
      for (const p of intervals) {
        if (p.startX > cursor) gaps.push([cursor,p.startX]);
        cursor = Math.max(cursor,p.endX);
      }
      if (cursor < length) gaps.push([cursor,length]);
      const gap = gaps.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0];
      if (gap && gap[1]-gap[0] >= 100) {
        side = edge;
        startX = Math.round((3*gap[0]+gap[1])/4);
        endX = Math.round((gap[0]+3*gap[1])/4);
        break;
      }
    }
    return {side, startX, endX, width:Math.min(120,Math.floor(depth/4)),height:30,profile:'step',operation:'add'};
  }
  function bind(onChange,getModel) {
    for (const [group,button] of [['openings','add-opening'],['localProfiles','add-local-profile'],
      ['edgeDetails','add-edge-detail'],['sideBores','add-side-bore']]) {
      get(button).addEventListener('click', event => {
        const list = get(group);
        const row = makeRow(group,defaultItem(group,getModel()),list.children.length);
        list.append(row);
        onChange(event);
        row.querySelector('[data-key]').focus();
      });
      get(group).addEventListener('click', event => {
        if (!event.target.closest('button[data-remove]')) return;
        const row = event.target.closest('[data-detail]');
        const index = Array.from(get(group).children).indexOf(row);
        const remaining = read(group,false);
        remaining.splice(index,1);
        write(group,remaining);
        onChange(event);
        get(button).focus();
      });
    }
    get('openings').addEventListener('input', event => {
      if (!['kind','rebate','placeGrate'].includes(event.target.dataset.key)) return;
      const row = event.target.closest('[data-detail]');
      const diameter = row.querySelector('[data-key="diameter"]');
      const width = row.querySelector('[data-key="width"]');
      const depth = row.querySelector('[data-key="depth"]');
      if (event.target.dataset.key==='kind' && event.target.value === 'round' && !diameter.value) diameter.value = width.value;
      if (event.target.dataset.key==='kind' && event.target.value === 'rect') {
        if (!width.value) width.value = diameter.value;
        if (!depth.value) depth.value = diameter.value;
      }
      if (event.target.dataset.key==='rebate' && event.target.value==='grate') {
        const w=row.querySelector('[data-key="rebateWidth"]'),d=row.querySelector('[data-key="rebateDepth"]');
        if(!w.value)w.value='40';
        if(!d.value)d.value='20';
      }
      openingShape(row);
    });
    get('localProfiles').addEventListener('input',event=>{
      if (['profile','side'].includes(event.target.dataset.key)) profileShape(event.target.closest('[data-detail]'));
    });
    get('edgeDetails').addEventListener('input',event=>{
      if (event.target.dataset.key==='type') edgeDetailShape(event.target.closest('[data-detail]'));
    });
  }
  window.PrecastDetailEditor = Object.freeze({kinds,bind,read,write});
})();
