"""Build the standalone Dutch case browser from the published inventory and measurement report."""
import argparse
import json
from pathlib import Path


PAGE = r'''<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Praktijktoets prefab platen · Open Precast Concrete Studio</title>
<style>
:root{color-scheme:light;--text:#202e32;--muted:#516264;--border:#cbd4d2;--paper:#f6f7f4;--accent:#176854;--warn:#804918;--fail:#983d28}
*{box-sizing:border-box}body{margin:0;color:var(--text);background:var(--paper);font:15px/1.5 Inter,"Segoe UI",sans-serif}main{width:min(1360px,100%);margin:auto;padding:36px 4vw 55px}
header{border-top:5px solid var(--accent);padding-top:18px}header p{margin:0;color:var(--muted)}h1{font-size:clamp(28px,4vw,47px);line-height:1.13;letter-spacing:-.045em;margin:8px 0 14px}h2{font-size:20px;letter-spacing:-.025em;margin:0 0 8px}h3{font-size:16px;margin:12px 0 6px}
.stats{display:grid;grid-template-columns:repeat(4,1fr);margin:26px 0 16px;border:1px solid var(--border);border-radius:8px;background:#fff}.stats div{padding:14px 18px}.stats div+div{border-left:1px solid var(--border)}.stats strong{font-size:26px;line-height:1.25;display:block;font-variant-numeric:tabular-nums}.stats span,.muted,small{color:var(--muted)}
.method{margin:14px 0 24px}.method summary{color:var(--accent);font-weight:600;cursor:pointer;width:fit-content}.method p{margin:6px 0;max-width:90ch}
.filters{display:grid;grid-template-columns:minmax(180px,1.3fr) repeat(4,minmax(120px,1fr));gap:10px 12px}.filters label{font-size:13px;font-weight:650}.filters input,.filters select{margin-top:4px;display:block;width:100%;height:39px;border:1px solid #9faeab;border-radius:4px;padding:4px 8px;background:#fff;font:inherit;color:var(--text);font-weight:400}
:focus-visible{outline:3px solid #26967c;outline-offset:2px}.results-top,.pager{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:14px 0 9px}.pager{justify-content:flex-end;flex-wrap:wrap}.pager span,#count{font-variant-numeric:tabular-nums}.pager button,.reset{appearance:none;border:1px solid #aebbb7;border-radius:4px;background:#fff;padding:6px 12px;color:var(--text);font:inherit;cursor:pointer}.pager button:disabled,.reset:disabled{opacity:.5;cursor:default}
#rows{background:#fff;border:1px solid var(--border);border-radius:6px;overflow:hidden}.entry+.entry{border-top:1px solid var(--border)}.entry summary{cursor:pointer;list-style:none;padding:11px 15px;display:grid;grid-template-columns:4.2em minmax(0,1.55fr) minmax(0,1fr) minmax(0,.8fr) 12px;gap:14px;align-items:center}.entry summary::-webkit-details-marker{display:none}.entry summary::after{content:"＋";color:var(--accent);font-size:18px}.entry[open] summary::after{content:"−"}.entry summary:hover,.entry[open]>summary{background:#f0f5f2}.entry summary strong{font-size:15px;overflow-wrap:anywhere}.entry summary small{display:block}.id{font-family:Consolas,monospace;font-size:13px;color:var(--muted)}
.good{color:var(--accent)}.warn{color:var(--warn)}.bad{color:var(--fail)}.detail{margin:0 15px 15px;padding:10px 16px;background:#f6f8f6;border-left:3px solid #8eaba1}.detail p{margin:5px 0;overflow-wrap:anywhere}.detail a{color:var(--accent)}.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 22px}.data{overflow:auto}table{border-collapse:collapse;font-variant-numeric:tabular-nums}td,th{text-align:right;padding:4px 10px;border-bottom:1px solid var(--border);white-space:nowrap}th{font-size:13px}td:first-child,th:first-child{text-align:left;padding-left:0}code{overflow-wrap:anywhere}.empty{padding:15px}
@media(max-width:850px){.filters{grid-template-columns:repeat(3,minmax(0,1fr))}.entry summary{gap:8px;grid-template-columns:4em minmax(0,1.4fr) minmax(0,1fr) minmax(0,.8fr) 12px}}
@media(max-width:590px){main{padding:16px 3.5vw 32px}.stats{grid-template-columns:1fr 1fr}.stats div+div{border-left:0}.stats div:nth-child(even){border-left:1px solid var(--border)}.stats div:nth-child(n+3){border-top:1px solid var(--border)}.stats div{padding:9px 10px}.stats strong{font-size:21px}.filters{grid-template-columns:1fr 1fr}.filters label:first-child{grid-column:span 2}.entry summary{grid-template-columns:minmax(0,1fr) auto;gap:2px 6px}.entry summary .id,.entry summary strong,.entry summary .supplier,.entry summary .status{grid-column:1}.entry summary::after{grid-column:2;grid-row:1/5}.grid{grid-template-columns:1fr}.detail{padding:6px 8px;margin:0 7px 10px}td,th{padding:3px 6px}.pager{font-size:14px}}
</style></head>
<body><main><header><p>Open Precast Concrete Studio</p><h1>Praktijktoets prefab balkon- en galerijplaten</h1>
<p>Vergelijk de getekende plaat met de bron en bekijk de metingen aan het geëxporteerde IFC-bestand.</p></header>
<section class="stats" aria-label="Uitkomsten van de volledige toets">
<div><strong id="n-total"></strong><span>onderzochte voorbeelden</span></div><div><strong id="n-export"></strong><span>exports met kloppende tekening en hoeveelheden</span></div>
<div><strong id="n-volume"></strong><span>bronvolumes binnen tolerantie</span></div><div><strong id="n-sections"></strong><span>bronmeetpunten met overeenkomende snededikte</span></div></section>
<p id="version-summary" hidden></p>
<details class="method"><summary>Hoe zijn de resultaten getoetst?</summary>
<p>De toets opende ieder geval in de editor en las de SVG-tekeningen en de IFC-download uit. IfcOpenShell las de geometrie onafhankelijk terug. De controle vergeleek het schermvolume en de IFC-hoeveelheden met de gesloten mesh, en het bovenaanzicht en de doorsnede A–A met het IFC-lichaam.</p>
<p>De toets vergeleek gepubliceerde of uit een bron-IFC gemeten waarden met het getekende element. Het verschil is steeds de exportwaarde min de bronwaarde. De tolerantie voor volume is 0,00051 m³, voor snededikte 0,1 mm en voor planoppervlak 0,00001 m². Deze grenzen horen bij dit onderzoek.</p>
<p>Voor de Hi-Con-zijboringen is ook de volledige binnencontour op zes X-posities per balkon uit de oorspronkelijke IFC gesneden. De gewenste contourafstand is nul. Een streepje bij een van beide versies betekent dat de snede daar geen boring bevatte.</p>
<p>Projecten met uitsluitend beschrijvingen kunnen de teken- en exportroute beproeven. De editor gebruikt standaardwaarden voor ontbrekende invoer. De technische bronvergelijking gebruikt alleen beschikbare bronmaten. Bij een genoemde afwijking staat in de meettabel welke maat afwijkt.</p></details>
<section aria-label="Voorbeelden doorzoeken"><div class="filters">
<label>Zoeken<input id="search" type="search" placeholder="Projectnaam, merk, maat of nummer"></label>
<label>Leverancier of bron<select id="supplier"><option value="">Alle bronnen</option></select></label>
<label>Elementtype<select id="type"><option value="">Beide elementtypen</option><option value="balcony">Balkonplaat</option><option value="gallery">Galerijplaat</option></select></label>
<label>Bronkenmerk<select id="feature"><option value="">Alle kenmerken</option></select></label>
<label>Technische uitkomst<select id="outcome"><option value="">Alle uitkomsten</option>
<option value="diff">Minstens één bronmaat wijkt af</option><option value="match">Alle vergeleken bronmaten binnen tolerantie</option>
<option value="volDiff">Bronvolume wijkt af</option><option value="volMatch">Bronvolume binnen tolerantie</option>
<option value="noVolume">Zonder bronvolume</option><option value="noGeometry">Zonder vergelijkbare bronmaten</option>
<option value="pass">IFC intern akkoord</option><option value="refused">Editor weigert invoer</option><option value="fail">Interne controle mislukt</option></select></label></div>
<div class="results-top"><span id="count" aria-live="polite"></span><button class="reset" id="reset" type="button">Wis filters</button></div>
<div id="rows"></div><nav class="pager" aria-label="Resultaatpagina"><span id="pages"></span><button id="prev" type="button">Vorige</button><button id="next" type="button">Volgende</button></nav>
</section></main>
<script type="application/json" id="records">__DATA__</script>
<script>
'use strict';
const data=JSON.parse(document.getElementById('records').textContent);
const el=id=>document.getElementById(id);
const featureLabels={'variableThickness':'Variabele plaatdikte','hollowCore':'Kanaalplaat','rectangle':'Rechthoek','irregular':'Onregelmatige contour','throughOpening':'Doorgaande sparing','thermal-break':'Thermische onderbreking','parapet':'Borstwering','twoEdgeBearing':'Tweezijdige oplegging','cantilever':'Uitkraging','columns':'Kolommen','gutter':'Goot','slope':'Afschot','drain':'HWA','steel-support':'Staaloplegging','drip':'Waterhol','railing':'Hekwerk','corner':'Hoek','curved':'Gebogen','wraparound':'Omloopbalkon','console':'Console','antislip':'Antislip','ribbed':'Geribd','upstand':'Opstand','trapezoid':'Trapezium','notch':'Inspringende hoek','chamfer':'Afgeschuinde hoek'};
const metrics={volumeM3:['Betonvolume','m³'],planAreaM2:['Planoppervlak','m²'],lengthMm:['Lengte','mm'],depthMm:['Diepte','mm'],envelopeHeightMm:['Totale hoogte','mm'],thickEndMm:['Dik uiteinde','mm'],thinEndMm:['Dun uiteinde','mm']};
const inputLabels={length:'Lengte (mm)',depth:'Diepte (mm)',thickness:'Dikte aan gevel (mm)',freeThickness:'Dikte vrije rand (mm)',cut:'Contourmaat (mm)',slope:'Afschot (%)',drain:'HWA-reservering',railing:'Hekwerkreservering',shape:'Contour',thicknessMode:'Dikteverloop',support:'Oplegging',upstand:'Gevelopstand',channelProfile:'Gootprofiel',dripGroove:'Waterhol',facadeRebate:'Gevelsponning'};
const opts={reference:'Hi-Con-referentie',constant:'constant',linear:'lineair',rectangle:'rechthoek',trapezoid:'trapezium',chamfer:'afgeschuinde hoek',rect:'rechthoekig',v:'V-vorm',columns:'kolommen',console:'console',steel:'staal',isokorf:'koudebrugonderbreking',none:'geen'};
const labelType=t=>t==='gallery'?'Galerijplaat':'Balkonplaat';
const labelFeature=f=>featureLabels[f]||f;
const n=new Intl.NumberFormat('nl-NL',{maximumFractionDigits:9});
const number=v=>v==null?'—':n.format(v);
const tags={project:'Project',model:'Model',detail:'Detail'};
const statusText={pass:'IFC intern akkoord',refused:'Invoer geweigerd',fail:'Interne controle mislukt'};
const statusStyle={pass:'good',refused:'warn',fail:'bad'};
const changes={improved:'Kleinere volumeafwijking',worse:'Grotere volumeafwijking',unchanged:'Gelijke volumeafwijking','no-volume':'Geen vergelijkbaar bronvolume'};
const clean=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('nl');
function node(tag,text,cls){
 const item=document.createElement(tag); if(text!=null)item.textContent=text; if(cls)item.className=cls; return item;
}
function link(text,url){
 const a=node('a',text); const dest=new URL(url);
 if(dest.protocol==='https:'||dest.protocol==='http:'){a.href=dest.href;a.target='_blank';a.rel='noopener noreferrer'}
 return a;
}
function metricRows(c){
 const rows=[];
 for(const [key,[name,unit]] of Object.entries(metrics)){if(c[key])rows.push({key,name,unit,...c[key]})}
 for(const s of c.sectionThicknessMm||[])rows.push({key:'section',name:'Snededikte op '+number(s.stationMm)+' mm',unit:'mm',...s});
 for(const p of c.probeThicknessMm||[])rows.push({key:'probe',name:'Betondikte op X '+number(p.xMm)+', Y '+number(p.yMm)+' mm',unit:'mm',...p});
 for(const p of c.boreBoundaryMm||[])rows.push({key:'bore',name:'Afstand tot de binnencontour van de zijboring bij X '+number(p.xMm)+' mm',unit:'mm',...p});
 return rows;
}
for(const r of data.rows){
 const s=r.sourceData,c=r.result.sourceComparison;r.measures=metricRows(c);
 r.needle=clean([r.id,s.title,s.source,s.evidence,s.bewijsmaat,s.series,s.guid,s.ifcId,s.notes,s.note,JSON.stringify(r.modelBasis||s.modelBasis||''),...s.features.map(labelFeature),s.length,s.depth,s.thickness].filter(x=>x!=null).join(' '));
}
const stats=data.summary;
el('n-total').textContent=number(stats.total);
el('n-export').textContent=number(stats.pass);
el('n-volume').textContent=number(stats.volumeM3.match)+' / '+number(stats.volumeM3.compared);
el('n-sections').textContent=number(stats.sectionThicknessMm.match)+' / '+number(stats.sectionThicknessMm.compared);
if(data.versions){
 const message=el('version-summary');message.hidden=false;
 const count=change=>number(data.rows.filter(r=>r.comparison?.change===change).length);
 message.textContent='Versie '+data.versions[0]+' → '+data.versions[1]+'. De absolute afwijking van het bronvolume werd bij '+count('improved')+' voorbeelden kleiner, bij '+count('worse')+' groter en bleef bij '+count('unchanged')+' gelijk.';
 for(const [key,text] of [['improved','Volumeafwijking kleiner dan bij de nulmeting'],['worse','Volumeafwijking groter dan bij de nulmeting'],['unchanged','Volumeafwijking gelijk aan de nulmeting']])el('outcome').add(new Option(text,key));
}
function fillOptions(id,items,label){
 for(const item of [...new Set(items)].sort((a,b)=>label(a).localeCompare(label(b),'nl')))el(id).add(new Option(label(item),item));
}
fillOptions('supplier',data.rows.map(r=>r.sourceData.source),s=>s);
fillOptions('feature',data.rows.flatMap(r=>r.sourceData.features),labelFeature);
function matches(r,outcome){
 const c=r.result.sourceComparison, m=r.measures;
 if(Object.hasOwn(changes,outcome))return r.comparison?.change===outcome;
 switch(outcome){
 case 'diff':return m.some(v=>!v.match);
 case 'match':return m.length>0&&m.every(v=>v.match);
 case 'volDiff':return c.volumeM3?.match===false;
 case 'volMatch':return c.volumeM3?.match===true;
 case 'noVolume':return r.sourceData.volume==null&&r.sourceData.expectedVolumeM3==null;
 case 'noGeometry':return m.length===0&&r.result.internalStatus==='pass';
 case 'pass':case 'fail':case 'refused':return r.result.internalStatus===outcome;
 default:return true;
 }
}
function column(title){const x=node('section');x.append(node('h3',title));return x}
function previousMeasure(cmp,m){
 if(m.key==='volumeM3')return cmp.previousVolume;
 if(m.key==='section')return cmp.sectionReadings?.find(v=>v.stationMm===m.stationMm)?.previous;
 if(m.key==='probe')return cmp.probeReadings?.find(v=>v.xMm===m.xMm&&v.yMm===m.yMm)?.previous;
 if(m.key==='bore')return cmp.boreReadings?.find(v=>v.xMm===m.xMm)?.previous;
 return cmp.otherMeasurements?.[m.key]?.previous;
}
function detailInputs(input,values){
 if(values.sideBores?.length){
  input.append(node('h3','Zeskantige zijboringen'));
  for(const b of values.sideBores)input.append(node('p',(b.side==='left'?'Linker':'Rechter')+' kopzijde · Y '+number(b.y)+' mm, Z '+number(b.z)+' mm · maat over de hoeken '+number(b.diameter)+' mm · boordiepte '+number(b.length)+' mm'));
 }
 if(values.openings?.length){
  input.append(node('h3','Sparingen'));
  for(const [i,h] of values.openings.entries()){
   const dims=h.kind==='rect'?'Rechthoek '+number(h.width)+' × '+number(h.depth):'Rond Ø '+number(h.diameter);
   input.append(node('p',(i+1)+'. '+dims+' mm · hart X '+number(h.x)+' mm, Y '+number(h.y)+' mm'));
  }
 }
 if(values.localProfiles?.length){
  input.append(node('h3','Plaatselijke randprofielen'));
  for(const [i,p] of values.localProfiles.entries()){
   const operation=p.operation==='add'?'Verdikking':'Uitsparing',side=p.side==='facade'?'gevelzijde':'vrije rand';
   const face=p.face==='top'?'bovenzijde':'onderzijde';
   input.append(node('p',(i+1)+'. '+operation+' aan '+face+', '+side+' · '+(p.profile==='bevel'?'verlopend':'recht')+' · X '+number(p.startX)+'–'+number(p.endX)+' mm · breedte '+number(p.width)+' mm · hoogte '+number(p.height)+' mm'+(p.inset?' · randafstand '+number(p.inset)+' mm':'')+(p.reverse?' · omgekeerd profielverloop':'')));
  }
 }
 if(values.sectionProfile?.length){
  input.append(node('h3','Gemeten bovendoorsnede'));
  input.append(node('p','Profielpunten (Y, Z) in mm · '+values.sectionProfile.map(([y,z])=>'('+number(y)+'; '+number(z)+')').join(' · ')));
 }
}
function body(r){
 const s=r.sourceData,res=r.result,detail=node('div',null,'detail'),grid=node('div',null,'grid');
 const src=column('Brongegevens');
 const links=node('p');links.append(link(s.source,s.url));
 if(s.tableUrl&&s.tableUrl!==s.url)links.append(' · ',link('Producttabel',s.tableUrl));
 if(s.indexUrl&&s.indexUrl!==s.url)links.append(' · ',link('Projectenoverzicht',s.indexUrl));
 const audit=r.detailSources||{};
 if(audit.domain)links.append(' · ',link('Hoco-knopenblad',audit.domain));
 if(audit.edgeDetail)links.append(' · ',link('VOCON, gerealiseerd randdetail',audit.edgeDetail));
 src.append(links,node('p',s.evidence));
 if(audit.omittedTopPockets?.length){
  const holes=audit.omittedTopPockets,total=holes.reduce((v,h)=>v+h.volumeCm3,0);
  src.append(node('p','De bron bevat '+holes.length+' verticale blinde gaten vanaf het loopvlak. Hun op de bronvlakken gemeten gezamenlijke inhoud is '+number(Number(total.toFixed(5)))+' cm³. Deze gaten verklaren de resterende volumeoverschatting.' ));
 }
 if(audit.analyticalVolumeM3!=null)src.append(node('p','Afzonderlijke integratie van de Hoco-profielen met een wiskundig ronde doorvoer: '+number(audit.analyticalVolumeM3)+' m³.'));
 if(s.bewijsmaat)src.append(node('p',s.bewijsmaat));
 if(s.note||s.notes)src.append(node('p',s.note||s.notes));
 for(const [key,label] of [['meanAnalysisThicknessMm','Gemiddelde rekendikte'],['meanThicknessMm','Gemiddelde plaatdikte'],['spanMm','Overspanning'],['cutoutLength','Sparinglengte'],['cutoutDepth','Sparingdiepte']]){
  if(s[key]!=null)src.append(node('p',label+' '+number(s[key])+' mm'));
 }
 if(s.features.length)src.append(node('p',s.features.map(labelFeature).join(' · ')));
 if(s.guid)src.append(node('p','IFC GlobalId '+s.guid+' · #'+s.ifcId));
 const basis=r.modelBasis||s.modelBasis;
 if(basis){src.append(node('h3','Herkomst van de modelinvoer'));
  if(typeof basis==='string')src.append(node('p',basis));
  else{const entries=Array.isArray(basis)?basis.map((v,i)=>[String(i+1),v]):Object.entries(basis);
   for(const [k,v] of entries){const p=node('p');if(typeof v==='string'&&/^https?:\/\//i.test(v))p.append(link(k,v));else p.textContent=k+' · '+(typeof v==='object'?JSON.stringify(v):v);src.append(p)}
  }
 }
 const own=column('Teken- en exportcontrole');own.append(node('p',statusText[res.internalStatus],statusStyle[res.internalStatus]));
 if(res.meshVolumeM3!=null)own.append(node('p','IFC-meshvolume '+number(res.meshVolumeM3)+' m³'),node('p','Maximaal contourverschil tussen SVG en IFC in bovenaanzicht '+number(res.planDeltaMm)+' mm en in doorsnede '+number(res.sectionDeltaMm)+' mm.'));
 if(res.sectionStations)own.append(node('p',number(res.sectionStations)+' gecontroleerde snijposities langs X.'));
 if(res.refusal)own.append(node('p',res.refusal));
 for(const err of res.internalErrors||[]){if(err!==res.refusal)own.append(node('p',err))}
 grid.append(src,own);detail.append(grid);
 const cmp=r.comparison;
 if(cmp&&data.versions){
  detail.append(node('h3','Nulmeting en nieuwe meting'));
  if(cmp.expectedVolume!=null){
   const volumeLine=(version,v)=>'Versie '+version+' · '+number(v)+' m³ · absolute afwijking '+number(v==null?null:Math.abs(v-cmp.expectedVolume))+' m³';
   detail.append(node('p','Bronvolume '+number(cmp.expectedVolume)+' m³'),node('p',volumeLine(data.versions[0],cmp.previousVolume)),node('p',volumeLine(data.versions[1],cmp.updatedVolume)),node('p',changes[cmp.change],cmp.change==='improved'?'good':cmp.change==='worse'?'warn':'muted'));
  }else detail.append(node('p',changes['no-volume'],'muted'));
  if(cmp.sectionCount)detail.append(node('p','Snedediktes binnen 0,1 mm bij de nulmeting '+cmp.previousSectionMatches+' van '+cmp.sectionCount+', bij de nieuwe meting '+cmp.updatedSectionMatches+' van '+cmp.sectionCount+'.'));
  if(cmp.probeCount)detail.append(node('p','Extra XY-meetpunten binnen 0,1 mm bij de nulmeting '+cmp.previousProbeMatches+' van '+cmp.probeCount+', bij de nieuwe meting '+cmp.updatedProbeMatches+' van '+cmp.probeCount+'.'));
  if(cmp.boreCount)detail.append(node('p','Binnencontour van de zijboring binnen 0,1 mm van de bron bij de nulmeting '+cmp.previousBoreMatches+' van '+cmp.boreCount+', bij de nieuwe meting '+cmp.updatedBoreMatches+' van '+cmp.boreCount+'.'));
 }
 if(r.measures.length){
  detail.append(node('h3','Gemeten ten opzichte van de bron'));
  const box=node('div',null,'data'),table=node('table'),head=table.createTHead().insertRow();
  const headers=['Grootheid','Bron',...(cmp?[...data.versions.map(v=>'Versie '+v)]:['Export']),'Verschil','Tolerantie','Uitkomst'];
  for(const name of headers){const h=node('th',name);h.scope='col';head.append(h)}
  const t=table.createTBody();for(const m of r.measures){
   const tr=t.insertRow();tr.append(node('td',m.name+' ('+m.unit+')'),node('td',number(m.expected)));
   if(cmp)tr.append(node('td',number(previousMeasure(cmp,m))));
   tr.append(node('td',number(m.actual)),node('td',(m.delta>0?'+':'')+number(m.delta)),node('td',number(m.tolerance)),node('td',m.match?'Binnen tolerantie':'Afwijking',m.match?'good':'warn'));
  }
  box.append(table);detail.append(box);
 }else if(res.internalStatus==='pass')detail.append(node('p','Deze bron bevat geen bronmaten die in deze uitvoer zijn vergeleken.','muted'));
 const input=node('details',null,'method');input.append(node('summary','Gebruikte projectinvoer'));
 const values=Object.entries(r.input).filter(([,v])=>!Array.isArray(v)).map(([k,v])=>(inputLabels[k]||k)+' '+(typeof v==='boolean'?(v?'ja':'nee'):typeof v==='number'?number(v):v==='custom'?'vrije bovendoorsnede':opts[v]||v));
 input.append(node('p',values.join(' · ')));detailInputs(input,r.input);detail.append(input);
 return detail;
}
function entry(r){
 const s=r.sourceData,res=r.result,c=res.sourceComparison;
 const d=node('details',null,'entry');d.id=r.id;const summary=node('summary');
 const project=node('span');project.append(node('strong',s.title),node('small',labelType(r.type)+' · '+(tags[s.kind]||s.kind)));
 const tech=node('span',null,'status');tech.append(node('span',statusText[res.internalStatus],statusStyle[res.internalStatus]));
 if(c.volumeM3)tech.append(node('small',c.volumeM3.match?'Bronvolume binnen tolerantie':'Bronvolume wijkt af',c.volumeM3.match?'good':'warn'));
 else if(res.internalStatus==='pass')tech.append(node('small','Geen bronvolume'));
 if(['improved','worse'].includes(r.comparison?.change))tech.append(node('small',changes[r.comparison.change],r.comparison.change==='improved'?'good':'warn'));
 summary.append(node('span',r.id,'id'),project,node('span',s.source,'supplier'),tech);d.append(summary);
 d.addEventListener('toggle',()=>{if(d.open&&d.children.length===1)d.append(body(r))});return d;
}
const size=25;let page=0,filtered=[];
function render(){
 const max=Math.max(1,Math.ceil(filtered.length/size));page=Math.max(0,Math.min(page,max-1));const a=page*size;
 el('rows').replaceChildren(...filtered.slice(a,a+size).map(entry));
 if(!filtered.length)el('rows').append(node('p','Geen voorbeelden gevonden.','empty'));
 el('count').textContent=number(filtered.length)+' van '+number(data.rows.length)+' voorbeelden';
 el('pages').textContent='Pagina '+(page+1)+' van '+max;el('prev').disabled=page===0;el('next').disabled=page+1>=max;
}
const controls=['search','supplier','type','feature','outcome'];
function filter(){
 const q=clean(el('search').value.trim()),s=el('supplier').value,t=el('type').value,f=el('feature').value,o=el('outcome').value;
 filtered=data.rows.filter(r=>(!q||r.needle.includes(q))&&(!s||s===r.sourceData.source)&&(!t||t===r.type)&&(!f||r.sourceData.features.includes(f))&&matches(r,o));
 page=0;el('reset').disabled=!controls.some(id=>el(id).value);render();
}
for(const id of controls)el(id).addEventListener(id==='search'?'input':'change',filter);
el('reset').addEventListener('click',()=>{for(const id of controls)el(id).value='';filter()});
function changePage(step){page+=step;render();el('count').scrollIntoView({block:'start'});}
el('prev').addEventListener('click',()=>changePage(-1));el('next').addEventListener('click',()=>changePage(1));
function jump(){
 const id=location.hash.slice(1);const idx=data.rows.findIndex(r=>r.id===id);if(idx<0)return;
 for(const control of controls)el(control).value='';filter();page=Math.floor(idx/size);render();const item=el(id);item.open=true;item.scrollIntoView();
}
filter();jump();window.addEventListener('hashchange',jump);
</script></body></html>'''


def index(records):
    by_id = {record["id"]: record for record in records}
    if len(by_id) != len(records):
        raise ValueError("Dubbele identificatie in de praktijktoets")
    return by_id


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", nargs="?", type=Path,
                        default=Path(__file__).resolve().parents[1] / "research" / "praktijktoets")
    folder = parser.parse_args().folder
    samples = json.loads((folder/"voorbeelden.json").read_text(encoding="utf-8-sig"))
    report = json.loads((folder/"resultaten.json").read_text(encoding="utf-8-sig"))
    results = index(report["cases"])
    if index(samples).keys() != results.keys() or report["summary"]["total"] != len(samples):
        raise ValueError("De bronnen en toetsresultaten bevatten verschillende gevallen")
    payload = {"summary":report["summary"], "rows":[dict(sample, result=results[sample["id"]]) for sample in samples]}
    detail_path=folder/"details.json"
    if detail_path.is_file():
        details=index(json.loads(detail_path.read_text(encoding="utf-8-sig")))
        for sample in payload["rows"]:
            detail=details.get(sample["id"],{})
            extra={key:detail[key] for key in ("domain","edgeDetail","omittedTopPockets","analyticalVolumeM3") if key in detail}
            if extra:
                sample["detailSources"]=extra
    comparison_path=folder/"vergelijking.json"
    if comparison_path.is_file():
        comparison=json.loads(comparison_path.read_text(encoding="utf-8-sig"))
        changes=index(comparison["cases"])
        if changes.keys()!=results.keys() or len(comparison["versions"])!=2:
            raise ValueError("De voor/nameting moet beide versies en alle voorbeeldnummers bevatten")
        payload["versions"]=comparison["versions"]
        for sample in payload["rows"]:
            sample["comparison"]=changes[sample["id"]]
    serialized = json.dumps(payload,ensure_ascii=False,separators=(",",":"),allow_nan=False)
    (folder/"rapport.html").write_text(PAGE.replace("__DATA__", serialized.replace("<",r"\u003c")),encoding="utf-8")
    print(f"{len(samples)} voorbeelden in {folder/'rapport.html'}")


if __name__ == "__main__":
    main()
