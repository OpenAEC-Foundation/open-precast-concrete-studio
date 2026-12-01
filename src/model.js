// Millimetres. +X follows the facade, +Y points outwards and +Z points up.
(function (global) {
  'use strict';

  const choices = {
    'element-type': ['balcony', 'gallery'],
    shape: ['rectangle', 'chamfer', 'trapezoid'],
    support: ['isokorf', 'console', 'columns', 'steel', 'nokken'],
    finish: ['anti-slip', 'smooth', 'waffle', 'blasted'],
    thicknessMode: ['constant', 'linear', 'reference', 'custom'],
    edgeProfile: ['none', 'step', 'bevel'],
    edgeSide: ['free', 'facade'],
    channelProfile: ['none', 'rect', 'v']
  };
  const names = {
    'element-type': 'elementtype', shape: 'plaatcontour', support: 'oplegging',
    finish: 'afwerking', drain: 'HWA', railing: 'hekwerk', upstand: 'opstand',
    thicknessMode: 'dikteverloop', edgeProfile: 'randprofiel', edgeSide: 'profielzijde',
    channelProfile: 'langsgoot', dripGroove: 'waterhol', facadeRebate: 'gevelsponning'
  };

  function checkRange(value, label, min, max) {
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new Error(label + ' moet tussen ' + min + ' en ' + max + ' liggen.');
    }
  }

  function readState(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new Error('De elementgegevens ontbreken.');
    }
    const state = {density: 2450, upstandHeight: 100, upstandWidth: 80,
      thicknessMode:'constant', freeThickness:180, edgeProfile:'none',
      edgeSide:'free', edgeWidth:120, edgeDrop:35, facadeRebate:false, rebateWidth:120, rebateDepth:30,
      channelProfile:'none', channelWidth:100, channelDepth:15, channelInset:50,
      dripGroove:false, dripWidth:15, dripDepth:8, dripInset:25, drainPosition:66,
      openings:[], localProfiles:[], sectionProfile:[], ...input};
    for (const [key, values] of Object.entries(choices)) {
      if (!values.includes(state[key])) throw new Error('Onbekende waarde voor ' + names[key] + '.');
    }
    for (const key of ['drain', 'railing', 'upstand', 'dripGroove', 'facadeRebate']) {
      if (typeof state[key] !== 'boolean') throw new Error('Ongeldige keuze voor ' + names[key] + '.');
    }
    checkRange(state.length, 'Lengte (mm)', 400, 12000);
    checkRange(state.depth, 'Diepte (mm)', 400, 5000);
    checkRange(state.thickness, 'Plaatdikte aan gevel (mm)', 40, 500);
    checkRange(state.freeThickness, 'Plaatdikte aan vrije rand (mm)', 40, 500);
    checkRange(state.edgeWidth, 'Profielbreedte (mm)', 10, 1000);
    checkRange(state.edgeDrop, 'Profielverdikking (mm)', 1, 300);
    checkRange(state.drainPosition, 'HWA-positie (%)', 0, 100);
    checkRange(state.channelWidth, 'Gootbreedte (mm)', 1, 4000);
    checkRange(state.channelDepth, 'Gootdiepte (mm)', 1, 800);
    checkRange(state.channelInset, 'Afstand goot tot vrije rand (mm)', 0, 4000);
    checkRange(state.dripWidth, 'Waterholbreedte (mm)', 1, 4000);
    checkRange(state.dripDepth, 'Waterholdiepte (mm)', 1, 800);
    checkRange(state.dripInset, 'Afstand waterhol tot vrije rand (mm)', 0, 4000);
    checkRange(state.rebateWidth, 'Sponningbreedte (mm)', 1, 5000);
    checkRange(state.rebateDepth, 'Sponningdiepte (mm)', 1, 800);
    if (state.facadeRebate && state.rebateWidth >= state.depth - geometryTolerance) {
      throw new Error('De sponningbreedte moet kleiner zijn dan de plaatdiepte.');
    }
    if (state.facadeRebate && state.upstand) {
      throw new Error('De gevelopstand en gevelsponning bezetten dezelfde rand. Kies één van beide.');
    }
    if (state.edgeProfile !== 'none' && state.edgeWidth >= state.depth) {
      throw new Error('De profielbreedte moet kleiner zijn dan de plaatdiepte.');
    }
    if (state.thicknessMode === 'reference' &&
        (state.depth !== 2210 || state.slope !== 1 || state.upstand || state.edgeProfile !== 'none' ||
         state.channelProfile !== 'none' || state.dripGroove || state.facadeRebate)) {
      throw new Error('Het gemeten referentieprofiel heeft vaste randdetails, 2210 mm diepte en 1% afschot.');
    }
    checkRange(state.slope, 'Afschot (%)', 0, 5);
    const cutLimit = state.shape === 'rectangle' ? 1000 : Math.floor(Math.min(1000, state.depth * 0.45, state.length * 0.3));
    checkRange(state.cut, 'Contourmaat (mm)', 0, cutLimit);
    checkRange(state.density, 'Volumieke massa (kg/m³)', 1000, 3500);
    checkRange(state.upstandHeight, 'Opstandhoogte (mm)', 20, 500);
    checkRange(state.upstandWidth, 'Opstandbreedte (mm)', 20, 300);
    if (!Array.isArray(state.openings) || !Array.isArray(state.localProfiles)) {
      throw new Error('Sparingen en plaatselijke randprofielen moeten als lijsten zijn opgegeven.');
    }
    const points=state.sectionProfile;
    if (!Array.isArray(points) || !points.every(p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite))) {
      throw new Error('Vul voor elk doorsnedepunt twee getallen in als Y;Z, in mm.');
    }
    if (state.thicknessMode==='custom') {
      if (state.slope!==0 || state.upstand || state.facadeRebate || state.dripGroove ||
        state.channelProfile!=='none' || state.edgeProfile!=='none') {
        throw new Error('De vrije doorsnede bepaalt zelf alle hoogten. Zet globaal afschot en doorlopende randdetails uit.');
      }
      if (points.length<2 || points.some(p=>p[1]<=geometryTolerance) || points[0][0]!==0 || points.at(-1)[0]!==state.depth) {
        throw new Error('Geef de vrije doorsnede op met positieve betonhoogten in mm, van Y=0 tot Y=plaatdiepte.');
      }
      for (let i=1;i<points.length;i++) {
        const [y,z]=points[i], [prevY,prevZ]=points[i-1];
        if (y-prevY>geometryTolerance) continue;
        if (y!==prevY || y===0 || y===state.depth || adjacent(z,prevZ) || points[i-2]?.[0]===y)
          throw new Error('Doorsnedestations moeten oplopen. Gebruik voor een verticale schouder twee verschillende hoogten op dezelfde binnenmaat Y.');
      }
    }
    return state;
  }

  function outlineOf({shape, length, depth, cut}) {
    if (shape === 'chamfer' && cut > 0) {
      return [[0,0], [length,0], [length,depth], [cut,depth], [0,depth-cut]];
    }
    if (shape === 'trapezoid' && cut > 0) {
      return [[cut,0], [length-cut,0], [length,depth], [0,depth]];
    }
    return [[0,0], [length,0], [length,depth], [0,depth]];
  }

  function limitsAt(state, y) {
    const {shape, length, depth, cut} = state;
    if (shape === 'chamfer') return [Math.max(0, y - (depth-cut)), length];
    if (shape === 'trapezoid') {
      const inset = cut * (1 - y/depth);
      return [inset, length - inset];
    }
    return [0, length];
  }

  function planArea(ring) {
    let cross = 0;
    for (let i = 0; i < ring.length; i++) {
      const [x, y] = ring[i];
      const [nextX, nextY] = ring[(i+1) % ring.length];
      cross += x * nextY - y * nextX;
    }
    return cross / 2;
  }

  // A–A crosses the centreline of the measured concrete body (#14918). Y runs
  // outwards and Z=0 is the extrapolated walking surface at the facade. These
  // y/z stations are in mm, converted from the manufacturer's local coordinates.
  const referenceTop = [[0,20.8], [45,20.8], [66.46465,-0.66465], [2210,-22.1]];
  const referenceBottom = [
    [0,-109.2], [2165.00025,-87.55], [2167.45683,-83.19509],
    [2172.45658,-83.14509], [2174.99975,-87.45], [2210,-87.1]
  ];
  const referenceFeatures = [
    {id:'facade-lip', startY:0, endY:66.46465},
    {id:'drip-groove', startY:2165.00025, endY:2174.99975}
  ];

  // IFC model context is 1e-7 m. Allow one last written coordinate digit
  // (1e-12 m) so rounding in the STEP file cannot collapse a retained interval.
  const geometryTolerance = 0.0001 + 1e-9; // mm

  function interpolate(points, y) {
    const index = points.findIndex(p => p[0] >= y);
    const b = points[index];
    if (y === b[0]) return b[1];
    const a = points[index-1];
    return a[1] + (b[1]-a[1]) * ((y-a[0])/(b[0]-a[0]));
  }

  function sectionBands(state, outline) {
    const {depth, thickness, freeThickness, slope, thicknessMode, edgeProfile, edgeSide, edgeWidth} = state;
    const measured = thicknessMode === 'reference';
    const custom = thicknessMode === 'custom';
    const stations = [0,depth];
    function addStation(y) {
      const existing = stations.find(other => Math.abs(other-y) <= geometryTolerance);
      if (existing !== undefined) return existing;
      stations.push(y);
      return y;
    }
    if (measured) {
      for (const [y] of [...referenceBottom,...referenceTop]) addStation(y);
    }
    if (custom) for (const [y] of state.sectionProfile) addStation(y);
    for (const [,y] of outline) addStation(y);
    const upstandEnd = state.upstand ? addStation(state.upstandWidth) : 0;
    const rebateEnd = state.facadeRebate ? addStation(state.rebateWidth) : 0;
    const edgeEnd = edgeProfile === 'none' ? 0 : addStation(edgeSide === 'facade' ? edgeWidth : depth-edgeWidth);
    function groove(width, inset, label) {
      const outer = depth-inset, inner = outer-width;
      if (inner < -geometryTolerance) throw new Error(label + ' valt buiten de plaatdiepte.');
      return {inner:addStation(inner), centre:addStation(outer-width/2), outer:addStation(outer)};
    }
    const channel = state.channelProfile !== 'none' && groove(state.channelWidth,state.channelInset,'De langsgoot');
    const drip = state.dripGroove && groove(state.dripWidth,state.dripInset,'Het waterhol');
    if (channel && channel.inner < upstandEnd) throw new Error('De langsgoot overlapt de gevelopstand.');
    if (channel && channel.inner < rebateEnd) throw new Error('De langsgoot overlapt de gevelsponning.');
    // An adjacent rectangular channel and rebate can share one floor. Resolve
    // heights within the IFC context precision to avoid a zero-height face.
    const sharedFloor = channel && state.channelProfile === 'rect' && state.facadeRebate &&
      channel.inner === rebateEnd && Math.abs(state.channelDepth-state.rebateDepth) <= geometryTolerance;
    const channelDepth = sharedFloor ? state.rebateDepth : state.channelDepth;
    function vFraction(feature, y) {
      return y <= feature.centre ? (y-feature.inner)/(feature.centre-feature.inner) :
        (feature.outer-y)/(feature.outer-feature.centre);
    }
    stations.sort((a,b) => a-b);
    const bands = [];
    let channelCentreRow;
    for (let i = 1; i < stations.length; i++) {
      const y0 = stations[i-1], y1 = stations[i];
      const midpoint = (y0+y1)/2;
      const customIndex=custom ? state.sectionProfile.findIndex(([y])=>y>midpoint) : -1;
      const raised = midpoint < upstandEnd;
      const recessed = midpoint < rebateEnd;
      const edge = edgeProfile !== 'none' && (edgeSide === 'facade' ? midpoint < edgeEnd : midpoint > edgeEnd);
      const inChannel = channel && midpoint > channel.inner && midpoint < channel.outer;
      const inDrip = drip && midpoint > drip.inner && midpoint < drip.outer;
      // Profiles are evaluated separately on each side of a station. A step
      // has two genuine ordinates at its shoulder, which creates a vertical face.
      function sectionAt(y) {
        const [left,right] = limitsAt(state,y);
        if (custom) {
          const [[u,h],[v,k]]=state.sectionProfile.slice(customIndex-1,customIndex+1);
          return {y,left,right,top:h+(k-h)*(y-u)/(v-u),bottom:0,
            edgeDrop:0,upstand:0,channelCut:0,dripCut:0,rebateCut:0};
        }
        if (measured) {
          return {y, left, right, top:interpolate(referenceTop,y), bottom:interpolate(referenceBottom,y),
            edgeDrop:0, upstand:0, channelCut:0, dripCut:0, rebateCut:0};
        }
        const base = thicknessMode === 'linear' ? thickness+(freeThickness-thickness)*y/depth : thickness;
        const walk = -slope*y/100;
        let edgeDrop = 0;
        if (edge) {
          const offset = edgeSide === 'facade' ? y : depth-y;
          edgeDrop = edgeProfile === 'step' ? state.edgeDrop : state.edgeDrop * Math.max(0, (edgeWidth-offset)/edgeWidth);
          if (edgeProfile === 'bevel' && y === edgeEnd) edgeDrop = 0;
        }
        const upstand = raised ? state.upstandHeight : 0;
        const rebateCut = recessed ? state.rebateDepth : 0;
        const channelCut = inChannel ? channelDepth*(state.channelProfile === 'rect' ? 1 : vFraction(channel,y)) : 0;
        const dripCut = inDrip ? state.dripDepth*vFraction(drip,y) : 0;
        return {y, left, right, top:walk+upstand-channelCut-rebateCut, bottom:walk-base-edgeDrop+dripCut,
          edgeDrop, upstand, channelCut, dripCut, rebateCut};
      }
      const a = sectionAt(y0), b = sectionAt(y1), previous = bands.at(-1)?.b ?? a;
      // Both adjacent vertical intervals must overlap at a step. Positive
      // thickness on each side alone can still give two disconnected solids.
      if (Math.min(a.top,previous.top)-Math.max(a.bottom,previous.bottom) <= geometryTolerance ||
          b.top-b.bottom <= geometryTolerance) {
        throw new Error('Bij de randdetails blijft geen doorlopende betondoorsnede over.');
      }
      if (channel && y0 === channel.centre) channelCentreRow = a;
      bands.push({a, b, edge, raised, recessed, inChannel, inDrip});
    }
    return {bands, channelCentreRow};
  }

  function footprint(bands) {
    if (!bands.length) return [];
    const rows = [bands[0].a, ...bands.map(band => band.b)];
    return [...rows.map(r => [r.right,r.y]), ...rows.reverse().map(r => [r.left,r.y])];
  }

  // Shared cuts on a longitudinal sidewall prevent T-junctions where a step
  // starts on the top or the soffit.
  function sideHeights(row, neighbour) {
    const levels = [row.bottom,row.top];
    if (neighbour) {
      for (const z of [neighbour.bottom,neighbour.top]) {
        if (z > row.bottom && z < row.top) levels.push(z);
      }
    }
    return levels.sort((a,b) => a-b);
  }

  function meshOf(bands) {
    const faces = [];
    const at = (row, side, z) => [row[side],row.y,z];
    const crossWall = (row, low, high, towardFacade) => {
      if (low === high) return;
      const face = [at(row,'left',low),at(row,'right',low),at(row,'right',high),at(row,'left',high)];
      faces.push(towardFacade ? face : face.reverse());
    };
    for (const [index, {a,b}] of bands.entries()) {
      const previous = bands[index-1]?.b;
      const next = bands[index+1]?.a;
      for (const surface of ['bottom','top']) {
        const face = [at(a,'left',a[surface]),at(a,'right',a[surface]),at(b,'right',b[surface]),at(b,'left',b[surface])];
        faces.push(surface === 'top' ? face : face.reverse());
      }
      for (const side of ['left','right']) {
        const near = sideHeights(a,previous).map(z => at(a,side,z));
        const far = sideHeights(b,next).map(z => at(b,side,z));
        // Follow the first vertical edge down to the bottom, then go across.
        // One planar face avoids sliver triangles between two nearby steps.
        const [start,end] = side === 'right' ? [near,far] : [far,near];
        faces.push([start[1],start[0],...end,...start.slice(2).reverse()]);
      }
      if (!previous) crossWall(a,a.bottom,a.top,true);
      else {
        crossWall(a,Math.min(a.top,previous.top),Math.max(a.top,previous.top),a.top > previous.top);
        crossWall(a,Math.min(a.bottom,previous.bottom),Math.max(a.bottom,previous.bottom),a.bottom < previous.bottom);
      }
      if (!next) crossWall(b,b.bottom,b.top,false);
    }
    return faces;
  }

  function sectionPolygon(bands) {
    const top = [], bottom = [];
    const append = (list, y, z) => {
      const last = list.at(-1);
      if (!last || last[0] !== y || last[1] !== z) list.push([y,z]);
    };
    for (const {a,b} of bands) {
      for (const row of [a,b]) {
        append(top,row.y,row.top);
        append(bottom,row.y,row.bottom);
      }
    }
    return [...top,...bottom.reverse()];
  }

  // Width and vertical thickness are both linear within a band. Their
  // product is quadratic, so this integral is exact also on tapered outlines.
  function integratedVolume(bands, height) {
    let cubicMm = 0;
    for (const {a,b} of bands) {
      const widthA = a.right-a.left, widthB = b.right-b.left;
      const heightA = height(a), heightB = height(b);
      cubicMm += (b.y-a.y)/6 * (widthA*(2*heightA+heightB) + widthB*(heightA+2*heightB));
    }
    return cubicMm/1e9;
  }

  const snap = n => Math.round(n*1e8)/1e8;
  const adjacent = (a,b) => Math.abs(a-b) <= geometryTolerance;
  function sortedStations(values) {
    const stations=[];
    for (const x of [...new Set(values.map(snap))].sort((a,b)=>a-b)) {
      if (!stations.length || !adjacent(stations.at(-1),x)) stations.push(x);
    }
    return stations;
  }
  function nearestIndex(values, target) {
    let low=0,high=values.length-1;
    while (low<high) {
      const mid=Math.floor((low+high)/2);
      if (values[mid]<target) low=mid+1; else high=mid;
    }
    return low && Math.abs(values[low-1]-target)<Math.abs(values[low]-target) ? low-1 : low;
  }
  function edgesOf(ring) { return ring.map((a,i)=>[a,ring[(i+1)%ring.length]]); }
  function clipRectangle(outline,x0,x1,y0,y1) {
    let result=outline;
    for (const [k,limit,sign] of [[0,x0,1],[0,x1,-1],[1,y0,1],[1,y1,-1]]) {
      const output=[];
      for (const [a,b] of edgesOf(result)) {
        const da=(a[k]-limit)*sign,db=(b[k]-limit)*sign;
        if (da>=0) output.push(a);
        if (da*db<0) output.push(a.map((n,i)=>i===k ? limit : snap(n+(b[i]-n)*da/(da-db))));
      }
      result=output;
    }
    return result;
  }

  function planFeatures(state, outline) {
    const number=(n,label,min,max)=>checkRange(n,label,min,max);
    const openings=state.openings.map((item,index)=>{
      const name='Sparing '+(index+1);
      if (!item || !['rect','round'].includes(item.kind)) throw new Error(name+' heeft een onbekende vorm.');
      number(item.x,name+' X (mm)',0,state.length);
      number(item.y,name+' Y (mm)',0,state.depth);
      let ring;
      if (item.kind==='rect') {
        number(item.width,name+' breedte (mm)',1,state.length);
        number(item.depth,name+' diepte (mm)',1,state.depth);
        ring=clipRectangle(outline,item.x-item.width/2,item.x+item.width/2,item.y-item.depth/2,item.y+item.depth/2);
      } else {
        number(item.diameter,name+' diameter (mm)',1,Math.min(state.length,state.depth));
        const r=item.diameter/2;
        for (const [[ax,ay],[bx,by]] of edgesOf(outline)) {
          const dx=bx-ax,dy=by-ay;
          if ((dx*(item.y-ay)-dy*(item.x-ax))/Math.hypot(dx,dy)<=r+geometryTolerance)
            throw new Error(name+' moet als ronde doorvoer geheel binnen de plaat liggen.');
        }
        const steps=Math.max(128,4*Math.ceil(Math.PI/(4*Math.acos(1-.1/r))));
        ring=Array.from({length:steps},(_,i)=>[snap(item.x+r*Math.cos(i*2*Math.PI/steps)),snap(item.y+r*Math.sin(i*2*Math.PI/steps))]);
      }
      if (ring.length<3 || planArea(ring)<=geometryTolerance) throw new Error(name+' snijdt de plaat niet.');
      return ring;
    });
    // Both clipped rectangles and discretised circles are convex. A separating
    // edge normal is sufficient to detect overlap, nesting and tangency.
    for (const [i,ring] of openings.entries()) for (const other of openings.slice(i+1)) {
      function separate(a,b) {
        return edgesOf(a).some(([[x,y],[u,v]])=>b.every(([bx,by])=>
          (u-x)*(by-y)-(v-y)*(bx-x)<-geometryTolerance*Math.hypot(u-x,v-y)));
      }
      if (!separate(ring,other) && !separate(other,ring)) throw new Error('Sparingen overlappen of raken elkaar.');
    }
    const profiles=state.localProfiles.map((p,i)=>{
      const name='Plaatselijk randprofiel '+(i+1);
      if (!p || !['facade','free'].includes(p.side) || !['step','bevel'].includes(p.profile) ||
        !['add','remove'].includes(p.operation)) throw new Error(name+' heeft een onbekend type.');
      number(p.startX,name+' begin X (mm)',0,state.length);
      number(p.endX,name+' einde X (mm)',0,state.length);
      number(p.width,name+' breedte (mm)',1,state.depth);
      number(p.height,name+' hoogte (mm)',1,1000);
      if (p.endX-p.startX<=geometryTolerance) throw new Error(name+' moet een positief X-traject hebben.');
      const {face='bottom',inset=0,reverse=false}=p;
      if (!['top','bottom'].includes(face) || typeof reverse!=='boolean') throw new Error(name+' heeft een ongeldig vlak of verloop.');
      number(inset,name+' afstand tot rand (mm)',0,state.depth-p.width);
      const y0=p.side==='free'?state.depth-inset-p.width:inset, y1=y0+p.width;
      const ring=clipRectangle(outline,p.startX,p.endX,y0,y1);
      if (planArea(ring)<=geometryTolerance) throw new Error(name+' snijdt de plaat niet.');
      return {...p,face,inset,reverse,y0,y1,ring};
    });
    for (const [i,p] of profiles.entries()) for (const q of profiles.slice(i+1)) {
      if (p.face===q.face && Math.min(p.endX,q.endX)-Math.max(p.startX,q.startX)>geometryTolerance &&
        Math.min(p.y1,q.y1)-Math.max(p.y0,q.y0)>geometryTolerance)
        throw new Error('Plaatselijke randprofielen overlappen. Verdeel het gezamenlijke traject in afzonderlijke profielen.');
    }
    return {openings,profiles};
  }

  function profileDrop(p,y,depth) {
    if (!p) return 0;
    const offset=(p.side==='facade'?y:depth-y)-p.inset;
    const fraction=Math.min(1,Math.max(0,offset/p.width));
    const amount=p.profile==='step'?p.height:p.height*(p.reverse?fraction:1-fraction);
    return p.operation==='add'?amount:-amount;
  }

  function sliceInterval(ring, axis, station) {
    const hits=[];
    for (const [a,b] of edgesOf(ring)) {
      if (station<Math.min(a[axis],b[axis]) || station>Math.max(a[axis],b[axis])) continue;
      const delta=b[axis]-a[axis], other=1-axis;
      if (!delta) hits.push(a[other],b[other]);
      else hits.push(a[other]+(b[other]-a[other])*(station-a[axis])/delta);
    }
    return hits.length?[Math.min(...hits),Math.max(...hits)]:null;
  }

  function sectionAtX(state,outline,bands,openings,profiles,x) {
    if (!Number.isFinite(x) || x<0 || x>state.length) return [];
    const range=sliceInterval(outline,0,x);
    if (!range) return [];
    const omitted=openings.map(ring=>sliceInterval(ring,0,x)).filter(Boolean);
    const active=profiles.filter(p=>x>=p.startX && (x<p.endX || x===state.length && x===p.endX));
    const ys=sortedStations([...range,...bands.flatMap(({a,b})=>[a.y,b.y]),...omitted.flat(),...active.flatMap(p=>[p.y0,p.y1])]);
    const rings=[];
    let sections=[];
    for (let i=1;i<ys.length;i++) {
      const [y0,y1]=[ys[i-1],ys[i]], y=(y0+y1)/2;
      if (y<range[0] || y>range[1] || omitted.some(([low,high])=>y>low && y<high)) {
        if (sections.length) rings.push(sectionPolygon(sections));
        sections=[]; continue;
      }
      const band=bands.find(({a,b})=>y>=a.y && y<=b.y);
      const covering=active.filter(p=>y>p.y0 && y<p.y1);
      function row(v) {
        const {a,b}=band, t=(v-a.y)/(b.y-a.y);
        const ordinate=key=>a[key]+t*(b[key]-a[key])+(key==='top'?1:-1)*profileDrop(covering.find(p=>p.face===key),v,state.depth);
        return {y:v,top:ordinate('top'),bottom:ordinate('bottom')};
      }
      sections.push({a:row(y0),b:row(y1)});
    }
    if (sections.length) rings.push(sectionPolygon(sections));
    return rings;
  }

  // Sweep in Y. Each tile has linear left/right edges in plan and linear
  // upper/lower ordinates. Shared horizontal edges are split at every vertex
  // of both adjoining rows before closing the exterior and opening walls.
  function detailedSolid(state,outline,bands,openings,profiles) {
    const rings=[outline,...openings];
    const xs=sortedStations(profiles.flatMap(p=>[p.startX,p.endX]));
    const breaks=[...bands.flatMap(({a,b})=>[a.y,b.y]),...profiles.flatMap(p=>[p.y0,p.y1])];
    const segments=rings.map(ring=>edgesOf(ring));
    for (const lines of segments) for (const [[x,y],[u,v]] of lines) {
      breaks.push(y);
      for (const station of xs) if ((x-station)*(u-station)<0)
        breaks.push(y+(v-y)*(station-x)/(u-x));
    }
    // At a common end of two bevels the taller soffit can change sides.
    for (const [i,p] of profiles.entries()) for (const q of profiles.slice(i+1)) {
      if (p.face!==q.face || !adjacent(p.startX,q.endX) && !adjacent(q.startX,p.endX)) continue;
      const lo=Math.max(p.y0,q.y0),hi=Math.min(p.y1,q.y1);
      if (hi<=lo) continue;
      const difference=y=>profileDrop(p,y,state.depth)-profileDrop(q,y,state.depth);
      const a=difference(lo),b=difference(hi);
      if (a*b<0) breaks.push(lo+(hi-lo)*a/(a-b));
    }
    const ys=sortedStations(breaks), rows=ys.map(()=>[]), tiles=[];
    let grossProfile=0, voidVolume=0, volume=0;
    for (let i=1;i<ys.length;i++) {
      const y0=ys[i-1],y1=ys[i],mid=(y0+y1)/2;
      const {a,b}=bands.find(band=>mid>band.a.y && mid<band.b.y);
      const cuts=xs.map(x=>[x,x]);
      const spans=segments.map(lines=>{
        const crossings=[];
        for (const [[x,y],[u,v]] of lines) {
          if ((y-mid)*(v-mid)>=0) continue;
          const at=t=>x+(u-x)*(t-y)/(v-y);
          const pair=[at(y0),at(y1)];
          cuts.push(pair); crossings.push((pair[0]+pair[1])/2);
        }
        return crossings.sort((l,r)=>l-r);
      });
      cuts.sort((p,q)=>p[0]+p[1]-q[0]-q[1]);
      const level=(y,key)=>a[key]+(b[key]-a[key])*(y-a.y)/(b.y-a.y);
      for (let j=1;j<cuts.length;j++) {
        const [l0,l1]=cuts[j-1],[r0,r1]=cuts[j];
        const x=(l0+l1+r0+r1)/4;
        if (Math.max(r0-l0,r1-l1)<=geometryTolerance || x<spans[0][0] || x>spans[0][1]) continue;
        const covering=profiles.filter(p=>x>p.startX && x<p.endX && mid>p.y0 && mid<p.y1);
        const top=covering.find(p=>p.face==='top'),bottom=covering.find(p=>p.face==='bottom');
        const z=(y,key)=>level(y,key)+(key==='top'?profileDrop(top,y,state.depth):-profileDrop(bottom,y,state.depth));
        const h0=z(y0,'top')-z(y0,'bottom'),h1=z(y1,'top')-z(y1,'bottom');
        const integrate=(v0,v1)=>(y1-y0)/6*((r0-l0)*(2*v0+v1)+(r1-l1)*(v0+2*v1))/1e9;
        const amount=integrate(h0,h1);
        grossProfile+=integrate(h0-level(y0,'top')+level(y0,'bottom'),h1-level(y1,'top')+level(y1,'bottom'));
        if (spans.slice(1).some(([lo,hi])=>x>lo && x<hi)) { voidVolume+=amount; continue; }
        if (Math.min(h0,h1)<-geometryTolerance || Math.max(h0,h1)<=geometryTolerance) throw new Error('Bij het plaatselijke randprofiel blijft onvoldoende beton over.');
        volume+=amount;
        rows[i-1].push(l0,r0); rows[i].push(l1,r1);
        tiles.push({i,l0,r0,l1,r1,z,index:tiles.length});
      }
    }
    if (!tiles.length) throw new Error('Na de sparingen blijft geen plaat over.');
    const rowStations=rows.map(sortedStations);
    const vertices=rowStations.map((row,i)=>row.map(x=>({x,y:ys[i],levels:[]})));
    const edgeMap=new Map(),faces=[];
    for (const tile of tiles) {
      const {i,l0,r0,l1,r1,z}=tile;
      const between=(row,lo,hi)=>vertices[row].slice(nearestIndex(rowStations[row],lo),1+nearestIndex(rowStations[row],hi));
      const loop=[...between(i-1,l0,r0),...between(i,l1,r1).reverse()];
      tile.loop=loop;
      for (const [p,q] of edgesOf(loop)) {
        p.levels.push(z(p.y,'top'),z(p.y,'bottom'));
        const k1=p.x+','+p.y,k2=q.x+','+q.y,key=k1<k2?k1+'|'+k2:k2+'|'+k1;
        if (!edgeMap.has(key)) edgeMap.set(key,[]);
        edgeMap.get(key).push({p,q,tile});
      }
    }
    for (const row of vertices) for (const point of row) point.levels=sortedStations(point.levels);
    const point3=(p,z)=>[p.x,p.y,p.levels[nearestIndex(p.levels,z)]];
    for (const {loop,z} of tiles) {
      faces.push(loop.map(p=>point3(p,z(p.y,'top'))),loop.map(p=>point3(p,z(p.y,'bottom'))).reverse());
    }
    const neighbours=tiles.map(()=>[]);
    function wall(edge,low,high) {
      const {p,q}=edge;
      const column=v=>{
        const a=point3(v,low(v.y))[2],b=point3(v,high(v.y))[2];
        return v.levels.filter(level=>level>=a && level<=b).map(level=>[v.x,v.y,level]);
      };
      const face=[...column(p).reverse(),...column(q)];
      if (face.length>=3) faces.push(face);
    }
    for (const sides of edgeMap.values()) {
      const [a,b]=sides;
      const surface=(edge,key)=>y=>edge.tile.z(y,key);
      if (!b) { wall(a,surface(a,'bottom'),surface(a,'top')); continue; }
      if (sides.length!==2) throw new Error('De plaatselijke details vormen geen eenduidige plaatrand.');
      const mid=(a.p.y+a.q.y)/2;
      if (Math.min(a.tile.z(mid,'top'),b.tile.z(mid,'top'))-
          Math.max(a.tile.z(mid,'bottom'),b.tile.z(mid,'bottom'))<=geometryTolerance)
        throw new Error('De randdetails onderbreken de betondoorsnede.');
      neighbours[a.tile.index].push(b.tile.index); neighbours[b.tile.index].push(a.tile.index);
      for (const key of ['top','bottom']) {
        const [lower,upper]=a.tile.z(mid,key)<=b.tile.z(mid,key)?[a,b]:[b,a];
        if ([a.p,a.q].every(v=>adjacent(lower.tile.z(v.y,key),upper.tile.z(v.y,key)))) continue;
        wall(key==='top'?upper:lower,surface(lower,key),surface(upper,key));
      }
    }
    const seen=new Set([0]),stack=[0];
    while (stack.length) for (const next of neighbours[stack.pop()]) if (!seen.has(next)) {seen.add(next);stack.push(next);}
    if (seen.size!==tiles.length) throw new Error('De sparingen verdelen de plaat in losstaande elementen.');
    return {faces,volume,voidVolume,grossProfile};
  }

  function build(input) {
    const state = readState(input);
    const {depth,thickness,slope,thicknessMode} = state;
    const outline = outlineOf(state);
    const {bands, channelCentreRow} = sectionBands(state,outline);
    const near = bands[0].a, far = bands.at(-1).b;
    const {openings,profiles}=planFeatures(state,outline);
    const detailed=openings.length || profiles.length ? detailedSolid(state,outline,bands,openings,profiles) : null;
    const volumeM3 = detailed?.volume ?? integratedVolume(bands,r => r.top-r.bottom);
    const sectionAt=x=>sectionAtX(state,outline,bands,openings,profiles,x);
    const sectionRings=detailed?sectionAt(state.length/2):[sectionPolygon(bands)];
    const endThicknessMm=[0,depth].map(y=>{
      const levels=sectionRings.flat().filter(([v])=>adjacent(v,y)).map(([,z])=>z);
      return levels.length ? Math.max(...levels)-Math.min(...levels) : null;
    });
    const openingAreaM2=openings.reduce((sum,ring)=>sum+planArea(ring),0)/1e6;
    // Symbols reserve locations. The illustrative layouts do not select products.
    const channelBands = bands.filter(b => b.inChannel);
    const drainRow = channelCentreRow ?? far;
    const reservationWarnings=[];
    function inOpening(x,y) {
      return openings.some(ring=>{
        const range=sliceInterval(ring,0,x);
        return range && y>=range[0]-geometryTolerance && y<=range[1]+geometryTolerance;
      });
    }
    function localTop(x,row) {
      const y=row.y;
      const profile=profiles.find(p=>p.face==='top' && x>=p.startX &&
        (x<p.endX || x===state.length && x===p.endX) &&
        y>=p.y0 && (y<p.y1 || y===depth && y===p.y1));
      return row.top+profileDrop(profile,y,depth);
    }
    function reservation(row,fraction,label) {
      const x=row.left+fraction*(row.right-row.left);
      if (inOpening(x,row.y)) {
        reservationWarnings.push(label+' valt in een doorlopende sparing.');
        return null;
      }
      return [x,row.y,localTop(x,row)];
    }
    const reservations = {
      drain:state.drain ? reservation(drainRow,state.drainPosition/100,'De HWA-reservering') : null,
      railing:state.railing ? [0.1,0.5,0.9].map((fraction,i) => reservation(far,fraction,'Hekwerkreservering '+(i+1))).filter(Boolean) : []
    };
    let lowLipWarningMm = null;
    if (reservations.drain && channelBands.length) {
      const channelEnd = channelBands.at(-1).b;
      // The outer face of a rectangular groove rises to the adjacent walking surface.
      // A groove cut to the free edge ends at its actual floor without that rise.
      const lip = bands.find(band => band.a.y === channelEnd.y)?.a ?? channelEnd;
      const x=reservations.drain[0];
      if (detailed && (x<lip.left || x>lip.right || inOpening(x,lip.y))) {
        reservationWarnings.push('De buitenlip ontbreekt ter plaatse van de HWA.');
      } else {
        const difference=reservations.drain[2]-localTop(x,lip);
        if (difference>geometryTolerance) lowLipWarningMm=difference;
      }
    }
    const measured = thicknessMode === 'reference';
    return {
      state, outline, upstandOutline:footprint(bands.filter(b => b.raised)),
      rebateOutline:footprint(bands.filter(b => b.recessed)),
      edgeOutline:footprint(bands.filter(b => b.edge)), edgeAtFacade:[near.left,near.right],
      channelOutline:footprint(channelBands), dripOutline:footprint(bands.filter(b => b.inDrip)),
      sectionRing:sectionRings[0]??[], sectionRings, sectionAt,
      openingRings:openings, localProfileRings:profiles.map(p=>p.ring),
      endThicknessMm,
      baseThicknessMm:measured ? [109.2,65] : thicknessMode==='custom'?[near.top,far.top]:
        [thickness,thicknessMode === 'linear' ? state.freeThickness : thickness],
      referenceFeatures:measured ? referenceFeatures.map(feature => ({...feature})) : [],
      parts:[{id:'slab', faces:detailed?.faces??meshOf(bands)}], reservations, reservationWarnings, lowLipWarningMm,
      areaM2:planArea(outline)/1e6,
      openingAreaM2, netAreaM2:planArea(outline)/1e6-openingAreaM2,
      openingVolumeM3:detailed?.voidVolume??0, localProfileVolumeM3:detailed?.grossProfile??0,
      upstandVolumeM3:integratedVolume(bands,r => r.upstand),
      rebateVolumeM3:integratedVolume(bands,r => r.rebateCut),
      edgeVolumeM3:integratedVolume(bands,r => r.edgeDrop),
      channelVolumeM3:integratedVolume(bands,r => r.channelCut), dripVolumeM3:integratedVolume(bands,r => r.dripCut),
      volumeM3, massKg:volumeM3*state.density, dropMm:thicknessMode==='custom'?near.top-far.top:slope*depth/100
    };
  }

  const api = Object.freeze({build});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.PrecastModel = api;
})(globalThis);
