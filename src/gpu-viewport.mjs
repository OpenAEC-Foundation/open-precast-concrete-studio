import {buildGpuMesh} from './gpu-mesh.mjs';
import {projectCube,orientationFromCube,cubeFacets} from './view-cube.mjs';
import {sectionAround,sectionCorners,boxEdges,projectSectionPoint,projectSectionGrips,
  sectionSetFace,sectionSetTurn,sectionDragDistance,sectionPointerOnPlane,sectionCentre,sectionToWorld} from './section-box.mjs';
import {sectionCaps} from './section-caps.mjs';

const byId = id => document.getElementById(id);
const host = byId('gpu-view'), surface = byId('gpu-surface'), iso = byId('iso-view');
const cubeSvg = byId('gpu-cube-shape'), wire = byId('gpu-section-wire'), gripsHost = byId('gpu-section-grips');
const fields = byId('gpu-section-fields'), panel = byId('gpu-section-panel');
const decimal = new Intl.NumberFormat('nl-NL',{useGrouping:false,maximumFractionDigits:2});
const mm = value => decimal.format(value*1000);
let Scene, scene, canvas, mesh, model = window.PrecastCurrentModel ?? null;
let view = window.PrecastCurrentView ?? 'iso', loadedModel = null, enabled = false, box = null;
let orthographic = false, baseDistance = 1, frame = 0, initializing = false;
let accessoriesOnly=false;
let width = 0, height = 0, recoveries = 0;
const pointers = new Map();
const lossEvent = 'precast-gpu-loss';

function active() { return !!scene && !!model && view === 'iso'; }
function updateVisibility() {
  host.hidden = !active();
  if (active()) {
    iso.hidden = true;
    measure();
    refresh();
  }
  window.dispatchEvent(new Event('precast-gpu-camera'));
}
function camera() { return scene ? Array.from(scene.camera_state()) : null; }
function zoomPercent() { return camera() ? Math.max(1,Math.round(100*baseDistance/camera()[3])) : 100; }
function draw() {
  frame=0;
  if (!active() || !width || !height) return;
  try {
    surface.dataset.camera=camera().join(',');
    const color = getComputedStyle(host).backgroundColor.match(/[\d.]+/g)?.slice(0,3).map(Number) ?? [245,245,244];
    scene.draw(...color);
    renderCube();
    renderSectionOverlay();
    window.dispatchEvent(new Event('precast-gpu-camera'));
  } catch (error) { fail(error); }
}
function refresh() { if (active() && !frame) frame=requestAnimationFrame(draw); }
function measure() {
  if (!scene || !canvas || host.hidden) return;
  const rect=surface.getBoundingClientRect();
  width=rect.width; height=rect.height;
  if (!width || !height) return;
  const ratio=Math.min(devicePixelRatio||1,2,4096/Math.max(width,height));
  const w=Math.max(1,Math.round(width*ratio)), h=Math.max(1,Math.round(height*ratio));
  if(canvas.width!==w || canvas.height!==h) {canvas.width=w;canvas.height=h;}
  scene.resize(w,h);
  refresh();
}
function applySection() {
  if (!scene || !mesh) return;
  if (enabled && box) {
    scene.set_section_box([...box.min,...box.max],box.pivot,box.turn);
    const caps=sectionCaps(mesh,box);
    scene.set_section_caps(caps.bytes,caps.triangleVertices);
  } else scene.clear_section_box();
  byId('gpu-section-toggle').setAttribute('aria-pressed',String(enabled));
  byId('gpu-section-settings').hidden=!enabled;
  panel.hidden=!enabled || byId('gpu-section-settings').getAttribute('aria-expanded')!=='true';
  renderSectionFields();
  refresh();
}
function upload() {
  if (!scene || !model || model===loadedModel) return;
  const old=camera();
  if(!(model.accessories?.length))accessoriesOnly=false;
  byId('gpu-accessories-only').hidden=!(model.accessories?.length);
  byId('gpu-accessories-only').setAttribute('aria-pressed',String(accessoriesOnly));
  byId('gpu-accessories-only').textContent=accessoriesOnly?'Toon beton + inbouwdelen':'Toon inbouwdelen';
  mesh=buildGpuMesh(accessoriesOnly?{parts:model.accessories,accessories:[]}:model);
  scene.set_mesh(mesh.bytes,mesh.triangles,mesh.bounds);
  scene.iso(1,0);
  scene.fit();
  if (old) { const next=camera(); next[4]=old[4];next[5]=old[5];scene.restore(next); }
  baseDistance=camera()[3];
  loadedModel=model;
  box=sectionAround(mesh.bounds);
  applySection();
  updateVisibility();
}
function fail(error) {
  console.warn('OpenAEC Rust 3D viewport',error);
  if(scene) {scene.free();scene=null;}
  canvas?.remove();canvas=null;
  loadedModel=null;
  host.hidden=true;
  if(view==='iso' && model) iso.hidden=false;
  byId('gpu-error').textContent='De Rust 3D-engine is niet beschikbaar; de tekening blijft zichtbaar.';
  window.dispatchEvent(new Event('precast-gpu-camera'));
}
async function open() {
  if (initializing || scene || location.protocol==='file:') return;
  initializing=true;
  try {
    if (!Scene) {
      const runtime=await import('./viewport-wasm/precast_viewport.js');
      await runtime.default();
      Scene=runtime.PrecastScene;
    }
    const candidates=[];
    if(window.isSecureContext && navigator.gpu) {
      try {if(await navigator.gpu.requestAdapter()) candidates.push(false);} catch {/* WebGL2 remains available. */}
    }
    candidates.push(true);
    for (const webgl of candidates) {
      const candidate=document.createElement('canvas');
      surface.append(candidate);
      candidate.width=Math.max(1,surface.clientWidth);
      candidate.height=Math.max(1,surface.clientHeight);
      try {
        scene=await Scene.open(candidate,webgl,lossEvent);
        canvas=candidate;
        surface.dataset.backend=webgl?'WebGL2':'WebGPU';
        loadedModel=null;
        upload();
        updateVisibility();
        return;
      } catch(error) {console.warn(webgl?'WebGL2':'WebGPU',error);candidate.remove();}
    }
    fail('Geen WebGPU- of WebGL2-adapter beschikbaar.');
  } catch(error) {fail(error);} finally {initializing=false;}
}

function compass(cube) {
  const marks=cube.marks.map(mark=>`<g class="${mark.label==='N'?'north':''}"><line x1="${mark.inner[0]}" y1="${mark.inner[1]}" x2="${mark.outer[0]}" y2="${mark.outer[1]}"/><text x="${mark.text[0]}" y="${mark.text[1]}">${mark.label}</text></g>`).join('');
  return `<g class="compass"><polygon points="${cube.ring}" class="${cube.above?'':'below'}"/>${marks}</g>`;
}
function renderCube() {
  const state=camera(); if(!state) return;
  const cube=projectCube(state[4],state[5]);
  cubeSvg.innerHTML=`<circle class="orbit-zone" cx="73" cy="69" r="58"><title>Sleep om te draaien</title></circle>`+
    (cube.above?compass(cube):'')+
    cube.visible.map(f=>`<g class="facet" role="button" tabindex="0" aria-label="Aanzicht ${f.label}" data-direction="${f.id}"><title>${f.label}</title><polygon points="${f.points}" fill="${f.color}"/>${f.textMatrix?`<text transform="matrix(${f.textMatrix.join(' ')})">${f.label.toUpperCase()}</text>`:''}</g>`).join('')+
    (!cube.above?compass(cube):'');
  byId('gpu-projection').textContent=orthographic?'ORTHO':'PERSP';
  byId('gpu-projection').setAttribute('aria-pressed',String(orthographic));
}
function orient(direction) {
  if(!scene) return;
  const state=camera(), [yaw,pitch]=orientationFromCube(direction);
  state[4]=yaw;state[5]=pitch;scene.restore(state);refresh();
}
let cubePress=null;
cubeSvg.addEventListener('pointerdown',event=>{
  if(event.button!==0) return;
  cubePress={id:event.pointerId,x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,
    facet:event.target.closest('[data-direction]')?.dataset.direction,moved:false};
  cubeSvg.setPointerCapture(event.pointerId);
});
cubeSvg.addEventListener('pointermove',event=>{
  if(!cubePress || cubePress.id!==event.pointerId || !scene) return;
  if(Math.hypot(event.clientX-cubePress.x,event.clientY-cubePress.y)>3) cubePress.moved=true;
  if(cubePress.moved) {scene.orbit(event.clientX-cubePress.lastX,event.clientY-cubePress.lastY);refresh();}
  cubePress.lastX=event.clientX;cubePress.lastY=event.clientY;
});
cubeSvg.addEventListener('pointerup',event=>{
  if(!cubePress || cubePress.id!==event.pointerId) return;
  if(!cubePress.moved && cubePress.facet) orient(cubeFacets.find(f=>f.id===cubePress.facet).direction);
  cubePress=null;
});
cubeSvg.addEventListener('keydown',event=>{
  if(!['Enter',' '].includes(event.key)) return;
  const facet=event.target.closest('[data-direction]');
  if(facet) {event.preventDefault();orient(cubeFacets.find(f=>f.id===facet.dataset.direction).direction);}
});
byId('gpu-home').addEventListener('click',()=>{if(scene){scene.iso(1,0);scene.fit();baseDistance=camera()[3];refresh();}});
byId('gpu-projection').addEventListener('click',()=>{orthographic=!orthographic;scene?.set_orthographic(orthographic);refresh();});

function renderSectionOverlay() {
  if(!enabled || !box || !scene || !width || !height) {wire.replaceChildren();gripsHost.replaceChildren();return;}
  const matrix=scene.view_projection();
  const corners=sectionCorners(box).map(p=>projectSectionPoint(matrix,p,width,height));
  wire.innerHTML=boxEdges.map(([a,b])=>corners[a]&&corners[b]
    ?`<line x1="${corners[a].x}" y1="${corners[a].y}" x2="${corners[b].x}" y2="${corners[b].y}"/>`:'' ).join('');
  if(gripDrag) return;
  gripsHost.replaceChildren(...projectSectionGrips(box,matrix,width,height).filter(g=>g.screen).map(grip=>{
    const button=document.createElement('button');button.type='button';button.className=grip.side?'':'turn';
    button.style.left=grip.screen.x+'px';button.style.top=grip.screen.y+'px';
    button.setAttribute('aria-label',grip.side?'Snijvlak '+grip.name+' verplaatsen':'Snijbox draaien');
    button.title=grip.side?'Sleep of gebruik pijltoetsen':'Sleep om de snijbox te draaien';
    if(!grip.side) button.textContent='↻';
    else {const small=document.createElement('small');small.textContent=grip.name;button.append(small);}
    button.addEventListener('pointerdown',e=>startGrip(e,grip,matrix));
    button.addEventListener('keydown',e=>keyGrip(e,grip));
    return button;
  }));
}
function updateBox(next) {box=next;applySection();}
function renderSectionFields() {
  if(!box || !mesh) return;
  if(document.activeElement?.closest?.('#gpu-section-panel')) return;
  fields.replaceChildren(...['X','Y','Z'].map((axisLabel,axis)=>{
    const row=document.createElement('div');row.className='gpu-plane-row';
    const label=document.createElement('span');label.textContent=axisLabel;row.append(label);
    for(const side of ['min','max']) {
      const group=document.createElement('label');group.textContent=side==='min'?'Minimum':'Maximum';
      const input=document.createElement('input');input.type='number';input.step='1';input.value=String(Math.round(box[side][axis]*1000*100)/100);
      input.setAttribute('aria-label',`Snijvlak ${axisLabel} ${side} (mm)`);
      input.addEventListener('change',()=>{const value=Number(input.value);if(Number.isFinite(value)) updateBox(sectionSetFace(box,axis,side,value/1000));});
      const range=document.createElement('input');range.type='range';range.step='1';
      range.min=String(Math.floor(mesh.bounds[axis]*1000-100));range.max=String(Math.ceil(mesh.bounds[axis+3]*1000+100));
      range.value=String(box[side][axis]*1000);
      range.setAttribute('aria-label',`Snijvlak ${axisLabel} ${side} schuiven`);
      range.addEventListener('input',()=>{updateBox(sectionSetFace(box,axis,side,Number(range.value)/1000));input.value=String(Math.round(box[side][axis]*100000)/100);});
      group.append(input,range);row.append(group);
    }
    return row;
  }));
  byId('gpu-section-turn').value=String(Math.round(box.turn*180/Math.PI*100)/100);
}
byId('gpu-section-toggle').addEventListener('click',()=>{enabled=!enabled;if(enabled&&!box&&mesh)box=sectionAround(mesh.bounds);applySection();});
byId('gpu-accessories-only').addEventListener('click',()=>{
  if(!model?.accessories?.length)return;
  accessoriesOnly=!accessoriesOnly;loadedModel=null;upload();
});
byId('gpu-section-settings').addEventListener('click',event=>{
  const value=event.currentTarget.getAttribute('aria-expanded')!=='true';
  event.currentTarget.setAttribute('aria-expanded',String(value));panel.hidden=!value;
});
byId('gpu-section-turn').addEventListener('change',event=>{
  const angle=Number(event.currentTarget.value);
  if(Number.isFinite(angle)&&box)updateBox(sectionSetTurn(box,angle*Math.PI/180));
});
byId('gpu-section-reset').addEventListener('click',()=>{if(mesh)updateBox(sectionAround(mesh.bounds));});
let gripDrag=null;
function startGrip(event,grip,matrix) {
  if(event.button!==0 || !box) return;
  event.preventDefault();event.stopPropagation();
  const target=event.currentTarget,rect=surface.getBoundingClientRect();
  target.setPointerCapture(event.pointerId);
  const centre=sectionToWorld(box,sectionCentre(box));
  const plane=grip.side?null:sectionPointerOnPlane(matrix,grip.world[2],width,height,event.clientX-rect.left,event.clientY-rect.top);
  gripDrag={id:event.pointerId,grip,original:box,matrix,x:event.clientX,y:event.clientY,rect,centre,plane};
  target.addEventListener('pointermove',moveGrip);
  target.addEventListener('pointerup',endGrip,{once:true});
  target.addEventListener('pointercancel',endGrip,{once:true});
}
function moveGrip(event) {
  const d=gripDrag;if(!d || event.pointerId!==d.id) return;
  if(d.grip.side) {
    const delta=sectionDragDistance(d.matrix,d.grip,width,height,event.clientX-d.x,event.clientY-d.y);
    updateBox(sectionSetFace(d.original,d.grip.axis,d.grip.side,d.original[d.grip.side][d.grip.axis]+delta));
  } else {
    const world=sectionPointerOnPlane(d.matrix,d.grip.world[2],width,height,event.clientX-d.rect.left,event.clientY-d.rect.top);
    const angle=p=>Math.atan2(p[1]-d.centre[1],p[0]-d.centre[0]);
    const delta=world&&d.plane?angle(world)-angle(d.plane):(event.clientX-d.x)*Math.PI/180;
    updateBox(sectionSetTurn(d.original,d.original.turn+delta));
  }
}
function endGrip(event) {
  event.currentTarget.removeEventListener('pointermove',moveGrip);
  gripDrag=null;
  refresh();
}
function keyGrip(event,grip) {
  const step={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[event.key];
  if(step===undefined || !box) return;
  event.preventDefault();
  const delta=step*(event.shiftKey?10:1);
  if(grip.side) updateBox(sectionSetFace(box,grip.axis,grip.side,box[grip.side][grip.axis]+delta/1000));
  else updateBox(sectionSetTurn(box,box.turn+delta*Math.PI/180));
}

function zoomAt(steps,event) {
  if(!scene) return;
  const rect=surface.getBoundingClientRect();
  scene.zoom(steps,2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height);
  refresh();
}
surface.addEventListener('wheel',event=>{
  if(!scene) return;
  event.preventDefault();
  const pixels=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?height:1);
  zoomAt(Math.max(-8,Math.min(8,-pixels/100)),event);
},{passive:false});
surface.addEventListener('pointerdown',event=>{
  if(!scene || event.button>2) return;
  event.preventDefault();surface.focus({preventScroll:true});surface.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY,pan:event.button===2||(event.button===1?!event.shiftKey:event.shiftKey)});
  surface.classList.add('dragging');
});
surface.addEventListener('pointermove',event=>{
  const last=pointers.get(event.pointerId);if(!scene||!last) return;
  const dx=event.clientX-last.x,dy=event.clientY-last.y;
  if(last.pan)scene.pan(dx,dy,height);else scene.orbit(dx,dy);
  pointers.set(event.pointerId,{...last,x:event.clientX,y:event.clientY});refresh();
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,event=>{
  pointers.delete(event.pointerId);if(!pointers.size)surface.classList.remove('dragging');
});
surface.addEventListener('contextmenu',event=>event.preventDefault());
surface.addEventListener('keydown',event=>{
  if(!scene)return;
  const key=event.key.toLowerCase();
  if(key==='f'){scene.fit();baseDistance=camera()[3];}
  else if(key==='home'){scene.iso(1,0);scene.fit();baseDistance=camera()[3];}
  else if(key==='+'||key==='=')scene.zoom(-Math.log(1.25)/Math.log(.85),0,0);
  else if(key==='-')scene.zoom(-Math.log(.8)/Math.log(.85),0,0);
  else if(key==='arrowleft')scene.orbit(-10,0);
  else if(key==='arrowright')scene.orbit(10,0);
  else if(key==='arrowup')scene.orbit(0,-10);
  else if(key==='arrowdown')scene.orbit(0,10);
  else return;
  event.preventDefault();refresh();
});
window.addEventListener('precast-view',event=>{
  model=event.detail.model;view=event.detail.view;
  if(model)upload();
  updateVisibility();
});
window.addEventListener(lossEvent,()=>{if(++recoveries<=1){scene?.free();scene=null;open();}else fail('GPU-context verloren.');});
new ResizeObserver(measure).observe(surface);
new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-oa-theme']});
window.PrecastGpuViewport=Object.freeze({get active(){return active();},get zoomPercent(){return zoomPercent();},
  zoomBy(factor){if(scene&&factor>0){scene.zoom(-Math.log(factor)/Math.log(.85),0,0);refresh();}},
  fit(){if(scene){scene.fit();baseDistance=camera()[3];refresh();}},
  reset(){if(scene){scene.iso(1,0);scene.fit();baseDistance=camera()[3];refresh();}}});
open();
