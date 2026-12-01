// Millimetres. +X follows the facade, +Y points outwards and +Z points up.
(function (global) {
  'use strict';

  const choices = {
    'element-type': ['balcony', 'gallery'],
    shape: ['rectangle', 'chamfer', 'trapezoid', 'inset-left', 'inset-both'],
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
    channelProfile: 'langsgoot', ringGutter:'ringgoot', dripGroove: 'waterhol', facadeRebate: 'gevelsponning'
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
      isokorbType:'none',isokorbStart:100,isokorbLength:1000,isokorbCount:3,
      reinforcement:false,barDiameter:10,barSpacing:150,barCover:30,
      channelProfile:'none', channelWidth:100, channelDepth:15, channelInset:50,
      dripGroove:false, dripWidth:15, dripDepth:8, dripInset:25, drainPosition:66,
      ringGutter:false, ringWidth:100, ringDepth:15, ringInset:50,
      openings:[], localProfiles:[], edgeDetails:[], sideBores:[], sectionProfile:[], ...input};
    state.isokorbLength=Number(state.isokorbLength);
    for (const [key, values] of Object.entries(choices)) {
      if (!values.includes(state[key])) throw new Error('Onbekende waarde voor ' + names[key] + '.');
    }
    for (const key of ['drain', 'railing', 'upstand', 'dripGroove', 'facadeRebate', 'ringGutter','reinforcement']) {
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
    checkRange(state.ringWidth, 'Ringgootbreedte (mm)', 1, 1000);
    checkRange(state.ringDepth, 'Ringgootdiepte (mm)', 1, 800);
    checkRange(state.ringInset, 'Ringgootafstand tot rand (mm)', 0, 1000);
    if (state.ringGutter) {
      if (!['rectangle','inset-left','inset-both'].includes(state.shape))
        throw new Error('De ringgoot vraagt een rechthoekige of inpandige plaatcontour.');
      if (2*(state.ringInset+state.ringWidth) >= Math.min(state.length,state.depth)-geometryTolerance)
        throw new Error('Binnen de ringgoot moet een betonvlak overblijven.');
      if (state.channelProfile !== 'none' || state.facadeRebate || state.upstand)
        throw new Error('Ringgoot, langsgoot, gevelopstand en gevelsponning mogen niet overlappen.');
      if (state.thicknessMode === 'reference' || state.thicknessMode === 'custom')
        throw new Error('De ringgoot is alleen beschikbaar bij een constante of lineaire plaatdikte.');
    }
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
    if (state.shape.startsWith('inset-') && state.cut<=geometryTolerance)
      throw new Error('Een inpandige contour vraagt een positieve inspringing.');
    checkRange(state.density, 'Volumieke massa (kg/m³)', 1000, 3500);
    checkRange(state.upstandHeight, 'Opstandhoogte (mm)', 20, 500);
    checkRange(state.upstandWidth, 'Opstandbreedte (mm)', 20, 300);
    if (!Array.isArray(state.openings) || !Array.isArray(state.localProfiles) ||
        !Array.isArray(state.edgeDetails) || !Array.isArray(state.sideBores)) {
      throw new Error('Sparingen, randdetails, plaatselijke profielen en zijboringen moeten als lijsten zijn opgegeven.');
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
    if (shape === 'inset-left' && cut > 0) {
      return [[cut,0],[length,0],[length,depth],[0,depth],[0,cut],[cut,cut]];
    }
    if (shape === 'inset-both' && cut > 0) {
      return [[cut,0],[length-cut,0],[length-cut,cut],[length,cut],
        [length,depth],[0,depth],[0,cut],[cut,cut]];
    }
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
    if (shape === 'inset-left') return [y<cut?cut:0,length];
    if (shape === 'inset-both') return [y<cut?cut:0,y<cut?length-cut:length];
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

  function typedEdgeProfiles(state,outline) {
    const kinds=['standard','masonry','frame','masonry-step','frame-step'];
    const sides=['facade','free','left','right'];
    const rectangles=[];
    if (state.edgeDetails.length && !['rectangle','inset-left','inset-both'].includes(state.shape))
      throw new Error('Getypeerde randdetails vragen een rechthoekige of inpandige plaatcontour.');
    for (const [index,d] of state.edgeDetails.entries()) {
      const name='Randdetail '+(index+1);
      if (!d || !kinds.includes(d.type) || !sides.includes(d.side))
        throw new Error(name+' heeft een onbekend type of een onbekende zijde.');
      const head=d.side==='left'||d.side==='right';
      const extent=head?state.depth:state.length,transverse=head?state.length:state.depth;
      checkRange(d.start,name+' begin (mm)',0,extent);
      checkRange(d.end,name+' einde (mm)',0,extent);
      if (d.end-d.start<=geometryTolerance) throw new Error(name+' vraagt een positief traject.');
      const startBoundary=d.side==='facade' && state.shape.startsWith('inset-') ||
        d.side==='left' && state.shape.startsWith('inset-') ||
        d.side==='right' && state.shape==='inset-both' ? state.cut : 0;
      const endBoundary=d.side==='facade' && state.shape==='inset-both' ? state.length-state.cut : extent;
      if (d.start<startBoundary-geometryTolerance || d.end>endBoundary+geometryTolerance)
        throw new Error(name+' ligt deels buiten de werkelijke buitenrand. Pas begin en einde aan.');
      for (const prior of state.edgeDetails.slice(0,index)) if (prior.side===d.side &&
        Math.min(prior.end,d.end)-Math.max(prior.start,d.start)>geometryTolerance)
        throw new Error('Randdetails op dezelfde zijde overlappen. Verdeel het traject.');
      if (d.type==='standard') continue;
      if (d.side==='facade' && (state.upstand || state.facadeRebate))
        throw new Error('Het getypeerde geveldetail overlapt de doorlopende gevelopstand of gevelsponning. Kies één systeem.');
      checkRange(d.width,name+' breedte bovenzijde (mm)',1,transverse);
      checkRange(d.height,name+' hoogte bovenzijde (mm)',1,500);
      const withStep=d.type.endsWith('-step');
      if (withStep) {
        checkRange(d.underWidth,name+' breedte onderzijde (mm)',1,transverse);
        checkRange(d.underHeight,name+' sprong onderzijde (mm)',1,300);
      }
      const area=width=>{
        if (d.side==='facade') return [d.start,d.end,0,width];
        if (d.side==='free') return [d.start,d.end,state.depth-width,state.depth];
        if (d.side==='left') return [0,width,d.start,d.end];
        return [state.length-width,state.length,d.start,d.end];
      };
      const signature=[d.type,d.width,d.height,withStep?d.underWidth:0,withStep?d.underHeight:0].join(':');
      const top=area(d.width);
      rectangles.push({bounds:top,face:'top',operation:d.type.startsWith('masonry')?'add':'remove',
        height:d.height,signature});
      if (withStep) rectangles.push({bounds:area(d.underWidth),face:'bottom',operation:'add',
        height:d.underHeight,signature});
    }
    const result=[];
    for (const face of ['top','bottom']) {
      const shapes=rectangles.filter(r=>r.face===face);
      if (!shapes.length) continue;
      const xs=sortedStations(shapes.flatMap(r=>r.bounds.slice(0,2)));
      const ys=sortedStations(shapes.flatMap(r=>r.bounds.slice(2)));
      for (let a=1;a<xs.length;a++) for (let b=1;b<ys.length;b++) {
        const x=(xs[a-1]+xs[a])/2,y=(ys[b-1]+ys[b])/2;
        const covering=shapes.filter(({bounds:[x0,x1,y0,y1]})=>x>x0&&x<x1&&y>y0&&y<y1);
        if (!covering.length) continue;
        if (covering.some(other=>other.signature!==covering[0].signature))
          throw new Error('Randdetails sluiten op de hoek niet aan. Kies daar hetzelfde detail met dezelfde maten.');
        const ring=clipRectangle(outline,xs[a-1],xs[a],ys[b-1],ys[b]);
        if (planArea(ring)<=geometryTolerance) continue;
        result.push({side:'facade',face,profile:'step',operation:covering[0].operation,
          startX:xs[a-1],endX:xs[a],width:ys[b]-ys[b-1],height:covering[0].height,
          inset:ys[b-1],reverse:false,generated:'edge'});
      }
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
    function separate(a,b) {
      return edgesOf(a).some(([[x,y],[u,v]])=>b.every(([bx,by])=>
        (u-x)*(by-y)-(v-y)*(bx-x)<-geometryTolerance*Math.hypot(u-x,v-y)));
    }
    for (const [i,ring] of openings.entries()) for (const other of openings.slice(i+1)) {
      if (!separate(ring,other) && !separate(other,ring)) throw new Error('Sparingen overlappen of raken elkaar.');
    }
    const grateProfiles=[];
    state.openings.forEach((item,index)=>{
      const rebate=item.rebate??'none';
      if (!['none','grate'].includes(rebate)) throw new Error('Sparing '+(index+1)+' heeft een onbekende sponning.');
      if (rebate==='none') return;
      if (item.kind!=='rect') throw new Error('Een roostersponning vraagt een rechthoekige sparing.');
      number(item.rebateWidth,'Sparing '+(index+1)+' oplegbreedte (mm)',10,300);
      number(item.rebateDepth,'Sparing '+(index+1)+' sponningdiepte (mm)',1,100);
      const w=item.rebateWidth,h=item.rebateDepth;
      const x0=item.x-item.width/2,x1=item.x+item.width/2,y0=item.y-item.depth/2,y1=item.y+item.depth/2;
      const outer=clipRectangle(outline,x0-w,x1+w,y0-w,y1+w);
      if(Math.abs(planArea(outer)-(item.width+2*w)*(item.depth+2*w))>geometryTolerance)
        throw new Error('De roostersponning moet met de volledige oplegrand binnen de plaat liggen.');
      if(openings.some((ring,i)=>i!==index && !separate(outer,ring) && !separate(ring,outer)))
        throw new Error('De roostersponning overlapt een andere sparing.');
      for(const [a,b,c,d] of [[x0-w,x1+w,y0-w,y0],[x0-w,x1+w,y1,y1+w],
        [x0-w,x0,y0,y1],[x1,x1+w,y0,y1]]) {
        grateProfiles.push({side:'facade',face:'top',profile:'step',operation:'remove',
          startX:a,endX:b,width:d-c,height:h,inset:c,reverse:false,generated:'grate',opening:index});
      }
    });
    const ringProfiles=[];
    if (state.ringGutter) {
      const {ringInset:i,ringWidth:w,ringDepth:h,length:l,depth:d}=state;
      const strip=(x0,x1,y0,y1)=>({side:'facade',face:'top',profile:'step',operation:'remove',
        startX:x0,endX:x1,width:y1-y0,height:h,inset:y0,reverse:false,generated:'ring'});
      if (state.shape==='rectangle') {
        ringProfiles.push(strip(i,l-i,i,i+w),strip(i,l-i,d-i-w,d-i),
          strip(i,i+w,i+w,d-i-w),strip(l-i-w,l-i,i+w,d-i-w));
      } else {
        // Orthogonal inset corners are resolved into disjoint rectangular
        // cells. Their union is the square-cornered offset of the outline.
        const offsets=[0,i,i+w,-i,-i-w];
        const xs=sortedStations([0,l,...outline.flatMap(([x])=>offsets.map(v=>x+v).filter(v=>v>=0&&v<=l))]);
        const ys=sortedStations([0,d,...outline.flatMap(([,y])=>offsets.map(v=>y+v).filter(v=>v>=0&&v<=d))]);
        const inside=(x,y)=>edgesOf(outline).filter(([[a,b],[c,e]])=>(b>y)!==(e>y) &&
          a+(c-a)*(y-b)/(e-b)>x).length%2===1;
        const distance=(x,y)=>Math.min(...edgesOf(outline).map(([[a,b],[c,e]])=>{
          const dx=Math.max(Math.min(a,c)-x,0,x-Math.max(a,c));
          const dy=Math.max(Math.min(b,e)-y,0,y-Math.max(b,e));
          return Math.max(dx,dy);
        }));
        for (let a=1;a<xs.length;a++) for (let b=1;b<ys.length;b++) {
          const x=(xs[a-1]+xs[a])/2,y=(ys[b-1]+ys[b])/2,offset=distance(x,y);
          if (inside(x,y) && offset>i && offset<i+w) ringProfiles.push(strip(xs[a-1],xs[a],ys[b-1],ys[b]));
        }
      }
    }
    const profiles=[...state.localProfiles,...ringProfiles,...grateProfiles,...typedEdgeProfiles(state,outline)].map((p,i)=>{
      const name='Plaatselijk randprofiel '+(i+1);
      if (!p || !['facade','free','left','right'].includes(p.side) || !['step','bevel'].includes(p.profile) ||
        !['add','remove'].includes(p.operation)) throw new Error(name+' heeft een onbekend type.');
      const head=p.side==='left'||p.side==='right';
      if (head && p.profile==='bevel') throw new Error(name+' op een kopkant ondersteunt alleen een recht profiel.');
      number(p.startX,name+(head?' begin Y':' begin X')+' (mm)',0,head?state.depth:state.length);
      number(p.endX,name+(head?' einde Y':' einde X')+' (mm)',0,head?state.depth:state.length);
      number(p.width,name+' breedte (mm)',1,head?state.length:state.depth);
      number(p.height,name+' hoogte (mm)',1,1000);
      if (p.endX-p.startX<=geometryTolerance) throw new Error(name+' moet een positief traject hebben.');
      const {face='bottom',inset=0,reverse=false}=p;
      if (!['top','bottom'].includes(face) || typeof reverse!=='boolean') throw new Error(name+' heeft een ongeldig vlak of verloop.');
      number(inset,name+' afstand tot rand (mm)',0,(head?state.length:state.depth)-p.width);
      const x0=head?(p.side==='left'?inset:state.length-inset-p.width):p.startX;
      const x1=head?x0+p.width:p.endX;
      const y0=head?p.startX:(p.side==='free'?state.depth-inset-p.width:inset);
      const y1=head?p.endX:y0+p.width;
      const ring=clipRectangle(outline,x0,x1,y0,y1);
      if (planArea(ring)<=geometryTolerance) throw new Error(name+' snijdt de plaat niet.');
      return {...p,side:head?'facade':p.side,sourceSide:p.side,face,inset:head?y0:inset,
        reverse,y0,y1,startX:x0,endX:x1,width:y1-y0,ring};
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

  function sideBoreGeometry(state,outline) {
    const bores=state.sideBores.map((b,i)=>{
      const name='Zijboring '+(i+1);
      if (!b || !['left','right'].includes(b.side)) throw new Error(name+' heeft een onbekende kopzijde.');
      checkRange(b.length,name+' boordiepte (mm)',1,state.length);
      checkRange(b.diameter,name+' maat over punten (mm)',1,state.depth);
      const radius=b.diameter/2, halfFlat=radius*Math.sqrt(3)/2;
      checkRange(b.y,name+' hart Y (mm)',radius,state.depth-radius);
      if (!Number.isFinite(b.z)) throw new Error(name+' vraagt een geldige hoogte Z in mm.');
      const ring=[[-radius,0],[-radius/2,-halfFlat],[radius/2,-halfFlat],[radius,0],
        [radius/2,halfFlat],[-radius/2,halfFlat]].map(([dy,dz])=>[b.y+dy,b.z+dz]);
      const face=b.side==='left'?0:state.length;
      const end=face+(b.side==='left'?b.length:-b.length);
      const head=sliceInterval(outline,0,face);
      if (!head || b.y-radius<=head[0]+geometryTolerance || b.y+radius>=head[1]-geometryTolerance)
        throw new Error(name+' moet geheel binnen de rechte kopzijde van de plaat beginnen.');
      // Vertical extent of a regular hexagon with its points along Y.
      const z=(y,key)=>{
        const height=Math.max(0,Math.min(halfFlat,(radius-Math.abs(y-b.y))*Math.sqrt(3)));
        return b.z+(key==='top'?height:-height);
      };
      return {ring,z,center:b.z,y0:b.y-radius,y1:b.y+radius,x0:Math.min(face,end),x1:Math.max(face,end)};
    });
    for (const [i,a] of bores.entries()) for (const b of bores.slice(i+1)) {
      if (Math.min(a.x1,b.x1)<Math.max(a.x0,b.x0)-geometryTolerance) continue;
      if (edgesOf(a.ring).some(([[y,z],[v,w]])=>b.ring.every(([p,q])=>
        (v-y)*(q-z)-(w-z)*(p-y)<-geometryTolerance*Math.hypot(v-y,w-z)))) continue;
      // All hexagons have the same six separating axes (opposite parallel sides).
      throw new Error('Zijboringen raken of overlappen elkaar. Geef een doorlopende boring als één traject op.');
    }
    return bores;
  }

  function concreteLayers(z,bores) {
    const limits=[(y)=>z(y,'bottom')];
    for (const bore of [...bores].sort((a,b)=>a.center-b.center)) {
      limits.push(y=>bore.z(y,'bottom'),y=>bore.z(y,'top'));
    }
    limits.push(y=>z(y,'top'));
    const layers=[];
    for (let i=0;i<limits.length;i+=2) layers.push({low:limits[i],high:limits[i+1]});
    return layers;
  }

  // A bore that just grazes a vertical opening can meet it along a single
  // edge or at a single point. Both give an invalid boundary for an IFC solid.
  // Each vertex of a closed shell must have one oriented fan of incident faces.
  function checkBoreJunctions(faces) {
    const fans=new Map();
    const invalid=()=>new Error('De zijboring raakt een sparing of plaatrand op een punt of lijn. Verplaats de boring of pas de maat aan.');
    for (const face of faces) {
      const loop=face.map(p=>p.join(','));
      for (let i=0;i<loop.length;i++) {
        const vertex=loop[i],prev=loop[(i+loop.length-1)%loop.length],next=loop[(i+1)%loop.length];
        if (!fans.has(vertex)) fans.set(vertex,new Map());
        const fan=fans.get(vertex);
        if (fan.has(prev) || prev===next || vertex===prev) throw invalid();
        fan.set(prev,next);
      }
    }
    for (const fan of fans.values()) {
      const first=fan.keys().next().value;
      let next=first;
      for (let i=0;i<fan.size;i++) {
        next=fan.get(next);
        if (next===undefined || next===first && i<fan.size-1) throw invalid();
      }
      if (next!==first) throw invalid();
    }
  }

  function sectionBandsAtX(state,outline,bands,openings,profiles,x) {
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
        if (sections.length) rings.push(sections);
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
    if (sections.length) rings.push(sections);
    return rings;
  }

  // Join the material strips in a YZ section. A through-opening may expose
  // part or all of a bore, so a hexagon can be an interior ring or a notch.
  function boredSection(bands,bores) {
    const min=bands[0].a.y,max=bands.at(-1).b.y;
    const active=bores.filter(b=>b.y1>min && b.y0<max);
    if (!active.length) return [{outer:sectionPolygon(bands),holes:[]}];
    const ys=sortedStations([...bands.flatMap(({a,b})=>[a.y,b.y]),
      ...active.flatMap(b=>b.ring.map(([y])=>y)).filter(y=>y>min && y<max)]);
    const levels=ys.map(()=>[]), cells=[];
    for (let i=1;i<ys.length;i++) {
      const lo=ys[i-1],hi=ys[i],mid=(lo+hi)/2;
      const {a,b}=bands.find(({a,b})=>a.y<mid && mid<b.y);
      const plane=(y,key)=>a[key]+(y-a.y)*(b[key]-a[key])/(b.y-a.y);
      const cuts=active.filter(b=>b.y0<mid && mid<b.y1);
      for (const {low,high} of concreteLayers(plane,cuts)) {
        levels[i-1].push(low(lo),high(lo)); levels[i].push(low(hi),high(hi));
        cells.push({i,low,high});
      }
    }
    const points=levels.map((zs,i)=>sortedStations(zs).map(z=>[ys[i],z]));
    const boundary=new Map();
    function add(p,q) {
      if (p===q) return;
      if (boundary.get(q)?.delete(p)) return;
      if (!boundary.has(p)) boundary.set(p,new Set());
      boundary.get(p).add(q);
    }
    for (const {i,low,high} of cells) {
      const edge=k=>points[k].filter(([,z])=>z>=low(ys[k])-geometryTolerance && z<=high(ys[k])+geometryTolerance);
      const path=[...edge(i-1),...edge(i).reverse()];
      for (const [p,q] of edgesOf(path)) add(p,q);
    }
    const groups=[],holes=[];
    for (const [start,next] of boundary) while (next.size) {
      let prev=start,at=next.values().next().value;
      const loop=[start];
      next.delete(at);
      while (at!==start) {
        loop.push(at);
        const options=boundary.get(at);
        if (!options?.size) throw new Error('De doorsnede van de zijboring sluit niet.');
        // At a point contact keep the concrete on the right of the boundary.
        const reverse=Math.atan2(prev[1]-at[1],prev[0]-at[0]);
        const turn=p=>(Math.atan2(p[1]-at[1],p[0]-at[0])-reverse+2*Math.PI)%(2*Math.PI);
        const target=options.size===1 ? options.values().next().value :
          Array.from(options).sort((a,b)=>turn(a)-turn(b))[0];
        options.delete(target); prev=at; at=target;
      }
      const signedArea=edgesOf(loop).reduce((sum,[[y,z],[v,w]])=>sum+y*w-z*v,0);
      if (signedArea<0) groups.push({outer:loop,holes:[]});
      else if (signedArea>0) holes.push(loop);
    }
    for (const hole of holes) {
      const [y,z]=hole.reduce(([y,z],p)=>[y+p[0]/hole.length,z+p[1]/hole.length],[0,0]);
      const contains=ring=>edgesOf(ring).filter(([a,b])=>(a[1]>z)!==(b[1]>z) &&
        a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1])>y).length%2===1;
      const owner=groups.find(g=>contains(g.outer));
      if (!owner) throw new Error('Binnencontour van de zijboring valt buiten de doorsnede.');
      owner.holes.push(hole);
    }
    return groups;
  }

  // Sweep in Y. Each tile has linear left/right edges in plan and linear
  // upper/lower ordinates. Shared horizontal edges are split at every vertex
  // of both adjoining rows before closing the exterior and opening walls.
  function detailedSolid(state,outline,bands,openings,profiles,bores) {
    const rings=[outline,...openings];
    const xs=sortedStations([...profiles.flatMap(p=>[p.startX,p.endX]),...bores.flatMap(b=>[b.x0,b.x1])]);
    const breaks=[...bands.flatMap(({a,b})=>[a.y,b.y]),...profiles.flatMap(p=>[p.y0,p.y1]),
      ...bores.flatMap(b=>b.ring.map(([y])=>y))];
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
    // At a blind end the neighbouring tile can have a different top or soffit.
    // Partition a shared wall wherever that face crosses the hexagon.
    if (bores.length) {
      const base=sortedStations(breaks);
      for (let i=1;i<base.length;i++) {
        const lo=base[i-1],hi=base[i],mid=(lo+hi)/2;
        const active=bores.filter(b=>mid>b.y0 && mid<b.y1);
        if (!active.length) continue;
        const band=bands.find(({a,b})=>mid>a.y && mid<b.y);
        for (const key of ['bottom','top']) {
          const plane=y=>band.a[key]+(y-band.a.y)*(band.b[key]-band.a[key])/(band.b.y-band.a.y);
          const candidates=[null,...profiles.filter(p=>p.face===key && mid>p.y0 && mid<p.y1)];
          for (const p of candidates) for (const bore of active) for (const side of ['bottom','top']) {
            const gap=y=>plane(y)+(key==='top'?1:-1)*profileDrop(p,y,state.depth)-bore.z(y,side);
            const a=gap(lo),b=gap(hi);
            if (a*b<0) breaks.push(lo+(hi-lo)*a/(a-b));
          }
        }
      }
    }
    const ys=sortedStations(breaks), rows=ys.map(()=>[]), tiles=[];
    let grossProfile=0, voidVolume=0, boreVolume=0, volume=0, layerCount=0;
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
        const active=bores.filter(b=>x>b.x0 && x<b.x1 && mid>b.y0 && mid<b.y1);
        const layers=concreteLayers(z,active);
        for (const layer of layers) {
          if (active.length && [y0,y1].some(y=>layer.high(y)-layer.low(y)<=geometryTolerance))
            throw new Error('Zijboring raakt een plaatoppervlak. Verplaats het hart of verklein de boring.');
          layer.index=layerCount++;
        }
        const drilled=active.reduce((total,b)=>total+integrate(b.z(y0,'top')-b.z(y0,'bottom'),
          b.z(y1,'top')-b.z(y1,'bottom')),0);
        boreVolume+=drilled;
        volume+=amount-drilled;
        rows[i-1].push(l0,r0); rows[i].push(l1,r1);
        tiles.push({i,l0,r0,l1,r1,layers});
      }
    }
    if (!tiles.length) throw new Error('Na de sparingen blijft geen plaat over.');
    const rowStations=rows.map(sortedStations);
    const vertices=rowStations.map((row,i)=>row.map(x=>({x,y:ys[i],levels:[]})));
    const edgeMap=new Map(),faces=[];
    for (const tile of tiles) {
      const {i,l0,r0,l1,r1,layers}=tile;
      const between=(row,lo,hi)=>vertices[row].slice(nearestIndex(rowStations[row],lo),1+nearestIndex(rowStations[row],hi));
      const loop=[...between(i-1,l0,r0),...between(i,l1,r1).reverse()];
      tile.loop=loop;
      for (const [p,q] of edgesOf(loop)) {
        for (const layer of layers) p.levels.push(layer.low(p.y),layer.high(p.y));
        const k1=p.x+','+p.y,k2=q.x+','+q.y,key=k1<k2?k1+'|'+k2:k2+'|'+k1;
        if (!edgeMap.has(key)) edgeMap.set(key,[]);
        edgeMap.get(key).push({p,q,tile});
      }
    }
    for (const row of vertices) for (const point of row) point.levels=sortedStations(point.levels);
    const point3=(p,z)=>[p.x,p.y,p.levels[nearestIndex(p.levels,z)]];
    for (const {loop,layers} of tiles) for (const layer of layers) {
      faces.push(loop.map(p=>point3(p,layer.high(p.y))),loop.map(p=>point3(p,layer.low(p.y))).reverse());
    }
    const neighbours=Array.from({length:layerCount},()=>[]);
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
      if (!b) {
        for (const {low,high} of a.tile.layers) wall(a,low,high);
        continue;
      }
      if (sides.length!==2) throw new Error('De plaatselijke details vormen geen eenduidige plaatrand.');
      const mid=(a.p.y+a.q.y)/2;
      const heights=[...a.tile.layers,...b.tile.layers].flatMap(layer=>[layer.low,layer.high])
        .sort((l,r)=>l(mid)-r(mid));
      for (let j=1;j<heights.length;j++) {
        const low=heights[j-1],high=heights[j],z=(low(mid)+high(mid))/2;
        if (high(mid)-low(mid)<1e-10) continue;
        const filled=edge=>edge.tile.layers.find(c=>c.low(mid)<z && z<c.high(mid));
        const left=filled(a),right=filled(b);
        if (left && right) {
          neighbours[left.index].push(right.index); neighbours[right.index].push(left.index);
        } else if (left || right) {
          wall(left?a:b,low,high);
        }
      }
    }
    const seen=new Set([0]),stack=[0];
    while (stack.length) for (const next of neighbours[stack.pop()]) if (!seen.has(next)) {seen.add(next);stack.push(next);}
    if (seen.size!==layerCount) throw new Error('De sparingen of randdetails verdelen de plaat in losstaande elementen.');
    if (bores.length) checkBoreJunctions(faces);
    return {faces,volume,voidVolume,boreVolume,grossProfile};
  }

  function boxFaces(x0,x1,y0,y1,z0,z1) {
    const a=[x0,y0,z0],b=[x1,y0,z0],c=[x1,y1,z0],d=[x0,y1,z0];
    const e=[x0,y0,z1],f=[x1,y0,z1],g=[x1,y1,z1],h=[x0,y1,z1];
    return [[d,c,b,a],[e,f,g,h],[a,b,f,e],[c,d,h,g],[d,a,e,h],[b,c,g,f]];
  }

  function pitchedBoxFaces(x0,x1,y0,y1,bottom0,bottom1,top0,top1) {
    const a=[x0,y0,bottom0],b=[x1,y0,bottom0],c=[x1,y1,bottom1],d=[x0,y1,bottom1];
    const e=[x0,y0,top0],f=[x1,y0,top0],g=[x1,y1,top1],h=[x0,y1,top1];
    return [[d,c,b,a],[e,f,g,h],[a,b,f,e],[c,d,h,g],[d,a,e,h],[b,c,g,f]];
  }

  function grateParts(state,sectionGroupsAt) {
    const grates=[];
    for(const [index,o] of state.openings.entries()) {
      if(o.placeGrate===undefined||o.placeGrate===false)continue;
      if(o.placeGrate!==true||o.kind!=='rect'||o.rebate!=='grate')
        throw new Error('Een rooster vraagt een rechthoekige sparing met roostersponning.');
      checkRange(o.grateHeight,'Roosterhoogte (mm)',8,80);
      checkRange(o.grateSpacing,'Spijlafstand h.o.h. (mm)',20,100);
      checkRange(o.grateBarWidth,'Spijldikte (mm)',2,12);
      if(o.grateHeight>o.rebateDepth)throw new Error('Het rooster is hoger dan de roostersponning diep is.');
      if(o.grateBarWidth>=o.grateSpacing/2)throw new Error('De spijldikte moet kleiner zijn dan de halve spijlafstand.');
      const clearance=3,support=o.rebateWidth-clearance;
      if(support<30)throw new Error('Het rooster vraagt minimaal 30 mm oplegging na 3 mm inlegspeling.');
      const x0=o.x-o.width/2-support,x1=o.x+o.width/2+support;
      const y0=o.y-o.depth/2-support,y1=o.y+o.depth/2+support;
      const topAt=y=>{
        const x=o.x-o.width/2-o.rebateWidth/2;
        const levels=[];
        for(const group of sectionGroupsAt(x))for(const [[a,z],[b,w]] of edgesOf(group.outer))
          if((a<=y&&y<b)||(b<=y&&y<a))levels.push(z+(w-z)*(y-a)/(b-a));
        if(!levels.length)throw new Error('Het rooster heeft geen doorlopende oplegrand.');
        return Math.max(...levels)+o.rebateDepth;
      };
      const rail=o.grateBarWidth,faces=[];
      const box=(a,b,c,d)=>{
        const z0=topAt(c),z1=topAt(d);
        faces.push(...pitchedBoxFaces(a,b,c,d,z0-o.grateHeight,z1-o.grateHeight,z0,z1));
      };
      box(x0,x0+rail,y0,y1);box(x1-rail,x1,y0,y1);
      const first=o.y-o.depth/2+o.grateSpacing/2;
      for(let y=first;y<=o.y+o.depth/2-o.grateSpacing/2+geometryTolerance;y+=o.grateSpacing)
        box(x0+rail,x1-rail,y-rail/2,y+rail/2);
      if(faces.length<=12)throw new Error('De sparing is te klein voor deze spijlafstand.');
      grates.push({kind:'grate',index:index+1,opening:index+1,faces,color:[111,126,133,255],
        width:x1-x0,depth:y1-y0,height:o.grateHeight,spacing:o.grateSpacing,barWidth:rail,
        support,clearance});
    }
    return grates;
  }

  function rodFaces(start,end,diameter) {
    const alongX=Math.abs(end[0]-start[0])>Math.abs(end[1]-start[1]);
    const length=Math.hypot(...start.map((c,j)=>end[j]-c));
    const tangent=start.map((c,j)=>(end[j]-c)/length);
    const u=alongX?[0,1,0]:[1,0,0];
    const v=[tangent[1]*u[2]-tangent[2]*u[1],tangent[2]*u[0]-tangent[0]*u[2],
      tangent[0]*u[1]-tangent[1]*u[0]];
    const point=(p,i)=>{const a=i*Math.PI/4,r=diameter/2;return p.map((c,j)=>
      snap(c+r*(Math.cos(a)*u[j]+Math.sin(a)*v[j])));};
    const a=Array.from({length:8},(_,i)=>point(start,i));
    const b=Array.from({length:8},(_,i)=>point(end,i));
    return [a.slice().reverse(),b,...a.map((p,i)=>[p,a[(i+1)%8],b[(i+1)%8],b[i]])];
  }

  function coordinationParts(state,outline,bands,openings,profiles,bores,sectionGroupsAt) {
    const accessories=[],isokorbModules=[],reinforcementBars=[];
    if(state.isokorbType!=='none') {
      if(state.support!=='isokorf') throw new Error('Isokorf-elementen vragen het aansluitprincipe koudebrugonderbreking.');
      if(!['T-K-E','XT-K-E','T-Q-E','XT-Q-E'].includes(state.isokorbType)) throw new Error('Onbekend Isokorf-type.');
      if(state.thickness<160 || state.thickness>250 || !['constant','linear'].includes(state.thicknessMode))
        throw new Error('Dit schematische Isokorf-element vraagt 160–250 mm plaatdikte aan de gevel.');
      if(state.upstand||state.facadeRebate||state.edgeSide==='facade'&&state.edgeProfile!=='none')
        throw new Error('De Isokorf-module vraagt een ononderbroken rechte geveldoorsnede zonder opstand of sponning.');
      checkRange(state.isokorbStart,'Isokorf begin X (mm)',0,state.length);
      if(![250,500,1000].includes(state.isokorbLength)) throw new Error('Kies een Isokorf-module van 250, 500 of 1000 mm.');
      if(!Number.isInteger(state.isokorbCount)||state.isokorbCount<1||state.isokorbCount>12)
        throw new Error('Het aantal Isokorf-modules moet tussen 1 en 12 liggen.');
      if(state.isokorbStart+state.isokorbCount*state.isokorbLength>state.length+geometryTolerance)
        throw new Error('De Isokorf-modules vallen buiten de plaatlengte.');
      const depth=state.isokorbType.startsWith('XT')?120:80;
      for(let i=0;i<state.isokorbCount;i++) {
        const x0=state.isokorbStart+i*state.isokorbLength,x1=x0+state.isokorbLength;
        if(openings.some(ring=>{const span=sliceInterval(ring,1,0);return span&&x0<span[1]&&x1>span[0];}))
          throw new Error('Een gevelsparing doorsnijdt een Isokorf-module.');
        const item={kind:'isokorb',index:i+1,type:state.isokorbType,x0,x1,
          depth,height:state.thickness,faces:boxFaces(x0,x1,-depth,0,-state.thickness,0),
          color:[108,154,181,255]};
        isokorbModules.push(item);accessories.push(item);
      }
    }
    if(state.reinforcement) {
      if(!['constant','linear'].includes(state.thicknessMode))
        throw new Error('Indicatieve wapening ondersteunt alleen een constante of lineaire plaatdikte.');
      checkRange(state.barDiameter,'Staafdiameter (mm)',6,25);
      checkRange(state.barSpacing,'Hartafstand wapening (mm)',75,300);
      checkRange(state.barCover,'Nominale betondekking (mm)',15,80);
      const r=state.barDiameter/2,edge=state.barCover+r;
      if(Math.min(state.thickness,state.freeThickness)<2*state.barCover+4*state.barDiameter)
        throw new Error('De plaat is te dun voor twee indicatieve wapeningslagen met deze dekking.');
      const reservedBands=bands.filter(b=>b.raised||b.recessed||b.inChannel||b.inDrip||b.edge)
        .map(b=>[b.a.y,b.b.y]);
      const cutIntervals=(axis,station)=>{
        const outer=sliceInterval(outline,axis,station);
        if(!outer)return [];
        if(axis===1 && reservedBands.some(([lo,hi])=>station>lo-edge&&station<hi+edge))return [];
        let intervals=[[outer[0]+edge,outer[1]-edge]];
        const excludes=[...openings,...profiles.map(p=>p.ring),...bores.map(b=>
          [[b.x0,b.y0],[b.x1,b.y0],[b.x1,b.y1],[b.x0,b.y1]])];
        if(axis===0)for(const [lo,hi] of reservedBands)
          excludes.push([[0,lo],[state.length,lo],[state.length,hi],[0,hi]]);
        for(const ring of excludes) {
          const hole=sliceInterval(ring,axis,station);
          if(!hole)continue;
          const lo=hole[0]-edge,hi=hole[1]+edge;
          intervals=intervals.flatMap(([a,b])=>[[a,Math.min(b,lo)],[Math.max(a,hi),b]]
            .filter(([u,v])=>v-u>2*state.barDiameter));
        }
        return intervals.filter(([a,b])=>b-a>2*state.barDiameter);
      };
      const levels=(x,y)=>{
        const intersections=[];
        for(const group of sectionGroupsAt(x))for(const ring of [group.outer])for(const [[a,z],[b,w]] of edgesOf(ring))
          if((a<=y&&y<b)||(b<=y&&y<a))intersections.push(z+(w-z)*(y-a)/(b-a));
        return intersections.length?[Math.min(...intersections),Math.max(...intersections)]:null;
      };
      for(const axis of [0,1]) {
        const extent=axis===0?state.depth:state.length;
        const count=Math.floor((extent-2*edge)/state.barSpacing)+1;
        for(let i=0;i<count;i++) {
          const station=edge+i*state.barSpacing;
          for(const [a,b] of cutIntervals(1-axis,station)) {
            for(const layer of ['top','bottom']) {
              const x=axis===0?(a+b)/2:station,y=axis===0?station:(a+b)/2;
              const height=levels(x,y);
              if(!height)continue;
              const offset=state.barCover+r+(axis===1?state.barDiameter:0);
              const z=layer==='top'?height[1]-offset:height[0]+offset;
              if(z-r<height[0]+geometryTolerance||z+r>height[1]-geometryTolerance)continue;
              const endpoints=axis===0?[height,height]:[levels(station,a),levels(station,b)];
              if(endpoints.some(h=>!h))continue;
              const at=h=>layer==='top'?h[1]-offset:h[0]+offset;
              const start=axis===0?[a,station,z]:[station,a,at(endpoints[0])];
              const end=axis===0?[b,station,z]:[station,b,at(endpoints[1])];
              const item={kind:'rebar',index:reinforcementBars.length+1,axis,layer,diameter:state.barDiameter,
                length:Math.hypot(...start.map((c,j)=>end[j]-c)),start,end,
                faces:rodFaces(start,end,state.barDiameter),color:[174,93,72,255]};
              reinforcementBars.push(item);accessories.push(item);
            }
          }
        }
      }
    }
    return {accessories,isokorbModules,reinforcementBars};
  }

  function build(input) {
    const state = readState(input);
    const {depth,thickness,slope,thicknessMode} = state;
    const outline = outlineOf(state);
    const {bands, channelCentreRow} = sectionBands(state,outline);
    const near = bands[0].a, far = bands.at(-1).b;
    const {openings,profiles}=planFeatures(state,outline);
    const bores=sideBoreGeometry(state,outline);
    const detailed=openings.length || profiles.length || bores.length || state.shape.startsWith('inset-') ?
      detailedSolid(state,outline,bands,openings,profiles,bores) : null;
    const volumeM3 = detailed?.volume ?? integratedVolume(bands,r => r.top-r.bottom);
    const sectionGroupsAt=x=>{
      const active=bores.filter(b=>(x>b.x0 || x===0 && b.x0===0) &&
        (x<b.x1 || x===state.length && b.x1===x));
      return sectionBandsAtX(state,outline,bands,openings,profiles,x).flatMap(rows=>boredSection(rows,active));
    };
    const sectionAt=x=>sectionGroupsAt(x).flatMap(g=>[g.outer,...g.holes]);
    const coordination=coordinationParts(state,outline,bands,openings,profiles,bores,sectionGroupsAt);
    const grates=grateParts(state,sectionGroupsAt);
    coordination.accessories.push(...grates);
    const sectionGroups=sectionGroupsAt(state.length/2);
    const sectionRings=sectionGroups.map(g=>g.outer);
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
    const ringDrain=state.ringGutter ? [state.ringInset+(state.length-2*state.ringInset)*state.drainPosition/100,
      state.depth-state.ringInset-state.ringWidth/2] : null;
    const reservations = {
      drain:state.drain ? ringDrain ? (inOpening(...ringDrain) ?
        (reservationWarnings.push('De HWA-reservering valt in een doorlopende sparing.'),null) :
        [ringDrain[0],ringDrain[1],-slope*ringDrain[1]/100-state.ringDepth]) :
        reservation(drainRow,state.drainPosition/100,'De HWA-reservering') : null,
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
    if (reservations.drain && state.ringGutter) {
      const outerY=depth-state.ringInset;
      if (state.ringInset<=geometryTolerance) {
        reservationWarnings.push('De buitenlip van de ringgoot ontbreekt ter plaatse van de HWA.');
      } else {
        const difference=reservations.drain[2]+slope*outerY/100;
        if (difference>geometryTolerance) lowLipWarningMm=difference;
      }
    }
    const measured = thicknessMode === 'reference';
    const ringGutterVolumeM3=profiles.filter(p=>p.generated==='ring').reduce((sum,p)=>sum+planArea(p.ring)*p.height/1e9,0);
    const edgeDetailVolumeM3=profiles.filter(p=>p.generated==='edge').reduce((sum,p)=>
      sum+planArea(p.ring)*p.height*(p.operation==='add'?1:-1)/1e9,0);
    const grateRebateVolumeM3=profiles.filter(p=>p.generated==='grate').reduce((sum,p)=>
      sum+planArea(p.ring)*p.height/1e9,0);
    return {
      state, outline, upstandOutline:footprint(bands.filter(b => b.raised)),
      rebateOutline:footprint(bands.filter(b => b.recessed)),
      edgeOutline:footprint(bands.filter(b => b.edge)), edgeAtFacade:[near.left,near.right],
      channelOutline:footprint(channelBands), dripOutline:footprint(bands.filter(b => b.inDrip)),
      sectionRing:sectionRings[0]??[], sectionRings, sectionAt, sectionGroupsAt,sectionGroups,
      openingRings:openings, localProfileRings:profiles.filter(p=>!p.generated).map(p=>p.ring),
      ringGutterRings:profiles.filter(p=>p.generated==='ring').map(p=>p.ring),
      grateRebateRings:profiles.filter(p=>p.generated==='grate').map(p=>p.ring),
      edgeDetailRings:profiles.filter(p=>p.generated==='edge').map(p=>p.ring),sideBoreRings:bores.map(b=>b.ring),
      endThicknessMm,
      baseThicknessMm:measured ? [109.2,65] : thicknessMode==='custom'?[near.top,far.top]:
        [thickness,thicknessMode === 'linear' ? state.freeThickness : thickness],
      referenceFeatures:measured ? referenceFeatures.map(feature => ({...feature})) : [],
      parts:[{id:'slab', faces:detailed?.faces??meshOf(bands)}], reservations, reservationWarnings, lowLipWarningMm,
      ...coordination,
      grates,
      areaM2:planArea(outline)/1e6,
      openingAreaM2, netAreaM2:planArea(outline)/1e6-openingAreaM2,
      openingVolumeM3:detailed?.voidVolume??0,
      ringGutterVolumeM3, edgeDetailVolumeM3,grateRebateVolumeM3,
      localProfileVolumeM3:(detailed?.grossProfile??0)-ringGutterVolumeM3-edgeDetailVolumeM3+grateRebateVolumeM3,
      sideBoreVolumeM3:detailed?.boreVolume??0,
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
