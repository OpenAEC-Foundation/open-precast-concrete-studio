/* Plan, section and orthographic 3D projections of the precast element. */
(function () {
  'use strict';

  const number = (value, digits = 2) => value == null ? '—' : value.toLocaleString('nl-NL', { maximumFractionDigits: digits });
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const supportNames = { isokorf: 'Koudebrugonderbreking', console: 'Console', columns: 'Kolom', steel: 'Staaloplegging', nokken: 'Nokken / stekken' };
  const finishNames = { 'anti-slip': 'Antislipstructuur', smooth: 'Glad', waffle: 'Wafelprofiel', blasted: 'Gezandstraald' };
  const contourNames = { rectangle: 'Rechthoek', chamfer: 'Afgeschuinde hoek', trapezoid: 'Trapezium',
    'inset-left':'Eenzijdig inpandig','inset-both':'Tweezijdig inpandig' };
  const point = ([x, y]) => x.toFixed(6) + ',' + y.toFixed(6);
  const referenceDisplay = state => state.thicknessMode === 'reference';
  const hasChannel = state => state.channelProfile === 'rect' || state.channelProfile === 'v';
  const polygon = (vertices, css, extra = '') =>
    '<polygon points="' + vertices.map(point).join(' ') + '" class="' + css + '" ' + extra + '/>';
  const line = (a, b, css) => '<path d="M' + point(a) + 'L' + point(b) + '" class="' + css + '"/>';
  const label = (x, y, text, css = 'pc-tag', anchor = 'middle') =>
    '<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" class="' + css + '">' + escape(text) + '</text>';
  const circle = ([x, y], r, css) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" class="' + css + '"/>';

  // The same factor on both axes preserves real angles, including the slope in section.
  function fit(points, box) {
    const xs = points.map(p => p[0]);
    const ys = points.map(p => p[1]);
    const xMin = Math.min(...xs), yMin = Math.min(...ys);
    const width = Math.max(...xs) - xMin, height = Math.max(...ys) - yMin;
    const k = Math.min(box.w / (width || 1), box.h / (height || 1));
    const dx = box.x + (box.w - width * k) / 2 - k * xMin;
    const dy = box.y + (box.h - height * k) / 2 - k * yMin;
    return ([x, y]) => [dx + x * k, dy + y * k];
  }

  function dimension(a, b, offset, caption) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const length = Math.hypot(dx, dy);
    if (!length) return '';
    const ux = dx / length, uy = dy / length, nx = -uy, ny = ux;
    const shift = (p, distance) => [p[0] + nx * distance, p[1] + ny * distance];
    const start = shift(a, offset), end = shift(b, offset);
    const mark = p => line([p[0] - 3 * (ux + nx), p[1] - 3 * (uy + ny)],
      [p[0] + 3 * (ux + nx), p[1] + 3 * (uy + ny)], 'pc-dim');
    const mid = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
    // Vertical labels read from the right of the drawing sheet.
    const angle = Math.abs(dx) < 0.001 ? -90 : Math.atan2(dy, dx) * 180 / Math.PI;
    const sign = offset > 0 ? 1 : -1;
    return line(shift(a, sign * 4), shift(a, offset + sign * 6), 'pc-extension') +
      line(shift(b, sign * 4), shift(b, offset + sign * 6), 'pc-extension') +
      line(start, end, 'pc-dim') + mark(start) + mark(end) +
      '<g transform="translate(' + point(mid) + ') rotate(' + angle + ')">' +
      label(0, -6, caption, 'pc-dim-label') + '</g>';
  }

  function finishPattern(prefix, finish) {
    const id = prefix + '-finish';
    const tile = {
      'anti-slip': '<circle cx="2" cy="2" r=".8"/>',
      waffle: '<path d="M0 9V0H9" fill="none" stroke="currentColor" stroke-width=".7"/>',
      blasted: '<circle cx="2" cy="2" r=".6"/><circle cx="6" cy="6" r=".8"/>'
    }[finish];
    return tile ? '<defs><pattern class="pc-texture" id="' + id + '" width="9" height="9" patternUnits="userSpaceOnUse">' + tile + '</pattern></defs>' : '';
  }

  function transverseLine(outline, y, map, css) {
    const xs = [];
    outline.forEach(([x0,y0], i) => {
      const [x1,y1] = outline[(i+1) % outline.length];
      if (y0 !== y1 && y >= Math.min(y0,y1) && y <= Math.max(y0,y1)) {
        xs.push(x0 + (x1-x0) * (y-y0)/(y1-y0));
      }
    });
    return xs.length >= 2 ? line(map([Math.min(...xs),y]),map([Math.max(...xs),y]),css) : '';
  }

  function nearestStation(stations, requested) {
    return stations.reduce((nearest,y) => Math.abs(y-requested) < Math.abs(nearest-requested) ? y : nearest);
  }

  function onOutline([x,y], outline) {
    return outline.some(([ax,ay],i) => {
      const [bx,by] = outline[(i+1)%outline.length];
      const dx=bx-ax, dy=by-ay;
      const t=((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy);
      return t >= 0 && t <= 1 && Math.hypot(x-ax-t*dx,y-ay-t*dy) < .0001;
    });
  }

  function plan(state, model, prefix, station) {
    const map = fit(model.outline, { x: 117, y: 90, w: 555, h: 265 });
    const { length, depth } = state;
    const slope = referenceDisplay(state) ? 1 : state.slope;
    const ll = map([0, 0]), right = map([length, 0]), front = map([0, depth]);
    const free = map([length, depth]);
    const [leftX, rightX] = model.edgeAtFacade;
    const wallLeft = map([leftX, 0]), wallRight = map([rightX, 0]);
    const sectionX = map([station, 0])[0];
    const frontStartX = state.shape === 'chamfer' ? state.cut : 0;
    const contour = model.outline.map(map);
    const def = finishPattern(prefix, state.finish);
    let drawing = def;
    const holes = model.openingRings;
    if (holes.length) drawing += '<defs><mask id="' + prefix + '-holes" maskUnits="userSpaceOnUse" x="0" y="0" width="760" height="440"><rect width="760" height="440" fill="white"/>' +
      holes.map(ring=>polygon(ring.map(map),'','fill="black"')).join('') + '</mask></defs><g mask="url(#' + prefix + '-holes)">';
    drawing += polygon(contour, 'pc-concrete');
    if (def) drawing += polygon(contour, 'pc-surface', 'fill="url(#' + prefix + '-finish)"');
    if (model.upstandOutline?.length) drawing += polygon(model.upstandOutline.map(map), 'pc-curb');
    if (model.rebateOutline?.length) drawing += polygon(model.rebateOutline.map(map), 'pc-rebate', 'data-plan="rebate"');
    if (model.edgeOutline?.length) drawing += polygon(model.edgeOutline.map(map), 'pc-hidden-edge');
    for (const ring of model.localProfileRings) drawing += polygon(ring.map(map),'pc-local-profile','data-plan="local-profile"');
    for (const ring of model.grateRebateRings) drawing += polygon(ring.map(map),'pc-rebate','data-plan="grate-rebate"');
    for (const ring of model.edgeDetailRings) drawing += polygon(ring.map(map),'pc-local-profile','data-plan="typed-edge-detail"');
    for (const ring of model.ringGutterRings) drawing += polygon(ring.map(map),'pc-channel','data-plan="ring-gutter"');
    if (model.channelOutline?.length) {
      drawing += polygon(model.channelOutline.map(map), 'pc-channel', 'data-plan="channel"');
      if (state.channelProfile === 'v') {
        const center = nearestStation(model.channelOutline.map(([,y])=>y), depth-state.channelInset-state.channelWidth/2);
        drawing += transverseLine(model.channelOutline,center,map,'pc-channel-fold');
      }
    }
    if (model.dripOutline?.length) drawing += polygon(model.dripOutline.map(map), 'pc-drip-edge', 'data-plan="drip"');
    for (const [i,b] of state.sideBores.entries()) {
      const start = b.side === 'left' ? 0 : length, end = start + (b.side === 'left' ? b.length : -b.length);
      const lower = b.y - b.diameter/2, upper = b.y + b.diameter/2;
      drawing += polygon([[start,lower],[end,lower],[end,upper],[start,upper]].map(map),'pc-hidden-edge','data-plan="side-bore"');
      const [x,y] = map([end,b.y]);
      drawing += label(x,y-6,'B'+(i+1),'pc-opening-tag',b.side === 'left' ? 'end' : 'start');
    }
    if (state.thicknessMode==='custom') {
      const shoulders = new Set(state.sectionProfile.slice(1,-1).map(pair=>pair[0]));
      for (const y of shoulders) drawing += transverseLine(model.outline,y,map,'pc-edge-detail');
    }
    if (referenceDisplay(state)) {
      for (const feature of model.referenceFeatures) {
        const y = feature.id === 'facade-lip' ? feature.endY : (feature.startY + feature.endY)/2;
        drawing += transverseLine(model.outline,y,map,
          feature.id === 'facade-lip' ? 'pc-edge-detail' : 'pc-hidden-edge');
      }
    }
    drawing += line(wallLeft, wallRight, 'pc-facade');
    if (holes.length) {
      drawing += '</g>';
      for (const [i,ring] of holes.entries()) {
        drawing += polygon(ring.map(map),'pc-void','data-plan="opening"');
        for (const [j,p] of ring.entries()) {
          const q=ring[(j+1)%ring.length];
          if (!onOutline([(p[0]+q[0])/2,(p[1]+q[1])/2],model.outline))
            drawing += line(map(p),map(q),'pc-opening-edge');
        }
        const centre = map(ring.reduce(([x,y],[a,b])=>[x+a/ring.length,y+b/ring.length],[0,0]));
        drawing += label(centre[0],centre[1]-3,'S'+(i+1),'pc-opening-tag');
      }
    }
    for (const bar of model.reinforcementBars) drawing += line(map(bar.start),map(bar.end),'pc-rebar-plan');
    for (const grate of model.grates)for(let i=1;i<grate.faces.length;i+=6)
      drawing+=polygon(grate.faces[i].map(map),'pc-grate-plan','data-plan="grate"');
    for (const module of model.isokorbModules) drawing += polygon(
      [[module.x0,-module.depth],[module.x1,-module.depth],[module.x1,0],[module.x0,0]].map(map),
      'pc-isokorb-plan','data-plan="isokorb"');
    drawing += label((wallLeft[0] + wallRight[0]) / 2, wallLeft[1] - 41, 'Gevelzijde · ' + supportNames[state.support]);
    if (state.railing) {
      drawing += line(map([frontStartX, depth]), free, 'pc-rail');
      for (const pos of model.reservations.railing) drawing += circle(map(pos), 3, 'pc-socket');
    }
    if (model.reservations.drain) {
      const [x, y] = map(model.reservations.drain);
      drawing += circle([x, y], 6, 'pc-drain') + line([x - 4, y], [x + 4, y], 'pc-cross') +
        line([x, y - 4], [x, y + 4], 'pc-cross');
    }
    drawing += line([sectionX, ll[1] - 15], [sectionX, front[1] + 12], 'pc-cut') +
      label(sectionX + 8, ll[1] - 15, 'A', 'pc-tag', 'start') +
      label(sectionX + 8, front[1] + 16, 'A', 'pc-tag', 'start');
    drawing += dimension(front, free, 42, number(length)) +
      dimension(ll, front, state.facadeRebate ? 60 : 35, number(depth));
    if (state.facadeRebate) {
      const strip = model.rebateOutline;
      const y = Math.max(...strip.map(p => p[1]));
      const leftShoulder = Math.min(...strip.filter(p => p[1] === y).map(p => p[0]));
      const shoulder = map([0,y]);
      drawing += '<g data-dimension="rebate"><title>Breedte gevelsponning</title>' +
        dimension(ll,shoulder,26,number(y)) +
        (leftX > 0 ? line(ll,wallLeft,'pc-extension') : '') +
        (leftShoulder > 0 ? line(shoulder,map([leftShoulder,y]),'pc-extension') : '') + '</g>';
    }
    if (slope > 0) {
      const sx = right[0] + 20, sy = (ll[1] + front[1]) / 2;
      drawing += line([sx, sy - 10], [sx, sy + 12], 'pc-flow') +
        line([sx - 4, sy + 6], [sx, sy + 12], 'pc-flow') +
        line([sx + 4, sy + 6], [sx, sy + 12], 'pc-flow') +
        label(sx + 8, sy + 3, number(slope, 2) + '%', 'pc-tag', 'start');
    }
    if (state.shape === 'chamfer' && state.cut > 0 && map([state.cut, 0])[0] - ll[0] >= 36) {
      const corner = map([state.cut / 2, depth - state.cut / 2]);
      const end = [corner[0] - 11, corner[1] + 11];
      drawing += line(corner, end, 'pc-extension') + label(end[0], end[1] + 14, number(state.cut) + ' × ' + number(state.cut), 'pc-tag');
    }
    return drawing;
  }

  const edgeNames = {step: 'Rechte verdikking', bevel: 'Verlopende verdikking'};
  const sideNames = {facade: 'gevelzijde', free: 'vrije rand',left:'linker kopkant',right:'rechter kopkant'};

  // Intersect the section polygon with a vertical half-plane for the local detail.
  // A synthetic cut at the edge of this window is shown as a dashed break line.
  function clipAt(loop, axis, boundary, keepLower) {
    const inside = p => keepLower ? p[axis] <= boundary : p[axis] >= boundary;
    const result = [];
    for (let index = 0; index < loop.length; index++) {
      const a = loop[index], b = loop[(index + 1) % loop.length];
      if (inside(a)) result.push(a);
      if (inside(a) !== inside(b) && a[axis] !== boundary && b[axis] !== boundary) {
        const t = (boundary - a[axis]) / (b[axis] - a[axis]);
        const intersection = [a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1])];
        intersection[axis] = boundary;
        result.push(intersection);
      }
    }
    return result;
  }

  function concreteSection(loop, map, hatch, role) {
    const contour = loop.map(map);
    return polygon(contour, 'pc-concrete', 'data-section="' + role + '"') +
      polygon(contour, 'pc-surface', 'fill="url(#' + hatch + ')"');
  }

  function sectionEnd(loop, station) {
    const y = nearestStation(loop.map(p=>p[0]), station);
    const values = loop.filter(p => p[0] === y).map(p => p[1]);
    return {top:[y, Math.min(...values)], bottom:[y, Math.max(...values)]};
  }

  // Section-space Y points down on the sheet. Both axes use one scale per view.
  function section(state, model, prefix, x) {
    const groups = model.sectionGroupsAt(x);
    const toSheet = ring => ring.map(([y,z]) => [y,-z]);
    const loops = groups.map(group=>toSheet(group.outer));
    const holes = groups.flatMap(group=>group.holes.map(toSheet));
    const points = loops.flat();
    const reference = state.thicknessMode === 'reference';
    const profiled = state.edgeProfile !== 'none' && Boolean(state.edgeProfile);
    const cutDetails = hasChannel(state) || state.dripGroove || state.facadeRebate;
    const local = state.localProfiles.filter(p=>{
      if (p.side==='left') return x>=p.inset && x<=p.inset+p.width;
      if (p.side==='right') return x>=state.length-p.inset-p.width && x<=state.length-p.inset;
      return x>=p.startX && (x<p.endX || x===state.length && x===p.endX);
    });
    const ends = points.length ? [sectionEnd(points,0),sectionEnd(points,state.depth)] : [];
    const complete = loops.length===1 && Math.abs(ends[0].top[0])<1e-6 && Math.abs(ends[1].top[0]-state.depth)<1e-6;
    const originalDetail = complete && !local.length && !(state.edgeDetails??[]).length && !holes.length && (reference || profiled || cutDetails);
    const detailed = originalDetail || local.length>0 || (state.edgeDetails??[]).length>0 || holes.length>0;
    const map = fit([...points,[0,0],[state.depth,0]], detailed ? {x:110,y:59,w:540,h:118} : {x:110,y:120,w:540,h:170});
    const deepest = points.length ? Math.max(...points.map(p => p[1])) : 0;
    const sectionSvg = document.getElementById('section-view');
    const [ox,oy] = map([0,0]);
    Object.assign(sectionSvg.dataset,{sectionX:x,sectionScale:map([1,0])[0]-ox,sectionOriginX:ox,sectionOriginY:oy});
    if (!points.length) return label(380,200,'Op deze snijpositie ligt geen beton.');
    const hatch = prefix + '-hatch';
    let drawing = '<defs><pattern id="' + hatch + '" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M-3 3l6 -6 M0 12l12 -12 M9 15l6 -6" class="pc-hatch"/></pattern></defs>' +
      loops.map(loop => concreteSection(loop, map, hatch, 'whole')).join('') +
      holes.map(loop=>polygon(loop.map(map),'pc-bore-void','data-section="void"')).join('');
    for(const bar of model.reinforcementBars) {
      if(bar.axis===0 && x>=bar.start[0] && x<=bar.end[0])
        drawing+=circle(map([bar.start[1],-bar.start[2]]),Math.max(1.7,bar.diameter*Math.abs(map([1,0])[0]-map([0,0])[0])/2),'pc-rebar-section');
      if(bar.axis===1 && Math.abs(x-bar.start[0])<=bar.diameter/2)
        drawing+=line(map([bar.start[1],-bar.start[2]]),map([bar.end[1],-bar.end[2]]),'pc-rebar-section');
    }
    for(const module of model.isokorbModules)if(x>=module.x0&&x<=module.x1)
      drawing+=polygon([[0,0],[-module.depth,0],[-module.depth,module.height],[0,module.height]].map(map),
        'pc-isokorb-section','data-section="isokorb"');
    for(const grate of model.grates)for(let i=0;i<grate.faces.length;i+=6) {
      const bottom=grate.faces[i],top=grate.faces[i+1];
      const lo=top[0][0],hi=top[1][0];
      if(x>=lo&&x<=hi)drawing+=polygon([bottom[3],bottom[0],top[2],top[0]].map(([,y,z])=>map([y,-z])),
        'pc-grate-section','data-section="grate"');
    }
    for (const [i,end] of ends.entries()) {
      const a = map(end.top);
      drawing += dimension(a,map(end.bottom),i ? -52 : 38,number(end.bottom[1]-end.top[1]));
      const nearby = points.map(map).filter(p=>Math.abs(p[0]-a[0])<130);
      drawing += label(a[0],Math.min(...nearby.map(p=>p[1]))-14,i ? 'Richting vrije rand' : 'Richting gevel','pc-tag',i ? 'end':'start');
    }
    drawing += dimension(map([ends[0].top[0],deepest]),map([ends[1].top[0],deepest]),28,number(ends[1].top[0]-ends[0].top[0]));
    const fall = state.thicknessMode==='custom' ? 'Ingemeten bovenzijde · vlakke onderzijde' :
      'Loopvlak ' + number(reference ? 1 : state.slope) + '% · verval ' + number(model.dropMm) + ' mm';
    drawing += label(380, detailed ? 23 : 56, fall);

    const loop = loops[0];
    if (originalDetail) {
      if (reference) drawing += referenceDetails(state,model,loop,hatch);
      else if (cutDetails) drawing += recessDetails(state,model,loop,hatch,profiled);
      else drawing += edgeDetail(state,model,loop,hatch);
    } else if (detailed) {
      const details = local.map(p=>{
        const head=p.side==='left'||p.side==='right';
        const from = head?p.startX:p.side==='facade' ? (p.inset??0) : state.depth-(p.inset??0)-p.width;
        const width=head?p.endX-p.startX:p.width;
        return {min:from-width*.25,max:from+width*1.25,
          title:'R'+(state.localProfiles.indexOf(p)+1)+' · '+sideNames[p.side],
          size:number(p.width)+' × '+number(p.height)+' mm'};
      });
      for (const hole of holes) {
        const ys = hole.map(p=>p[0]), left=Math.min(...ys), right=Math.max(...ys);
        const zs = hole.map(p=>-p[1]), z=(Math.min(...zs)+Math.max(...zs))/2;
        const idx=state.sideBores.findIndex(b=>Math.abs(b.y-(left+right)/2)<.01 && Math.abs(b.z-z)<.01 &&
          (b.side==='left' ? x<=b.length : x>=state.length-b.length));
        details.push({min:left-(right-left),max:right+(right-left),title:(idx<0?'':('B'+(idx+1)+' · '))+'Zijboring',
          size:number(right-left)+' mm over de punten'});
      }
      details.forEach((detail,i) => {
        const cropped = rings=>rings.map(r=>clipAt(clipAt(r,0,detail.min,false),0,detail.max,true)).filter(r=>r.length>=3);
        const rings = cropped(loops);
        if (!rings.length) return;
        const colWidth = 580 / details.length, left=90+i*colWidth;
        const zoom = fit(rings.flat(),{x:left+10,y:242,w:colWidth-24,h:93});
        drawing += rings.map(r=>concreteSection(r,zoom,hatch,'local')).join('') +
          cropped(holes).map(r=>polygon(r.map(zoom),'pc-bore-void','data-section="detail-void"')).join('') +
          label(left+colWidth/2,221,detail.title) + label(left+colWidth/2,361,detail.size);
      });
    }
    return drawing;
  }

  function recessDetails(state, model, loop, hatch, profiled) {
    const panels = [];
    // Each enlargement is a clipping of the drawn concrete contour. This keeps
    // the local slopes and intersecting soffit profiles at their real angles.
    function addCut(id, title, outline, depth, top) {
      const stations = [...new Set(outline.map(([,y])=>y))];
      const start = Math.min(...stations), end = Math.max(...stations);
      const width = end-start;
      const margin = width * .4;
      const crop = clipAt(clipAt(loop, 0, start - margin, false), 0, end + margin, true);
      const levels = stations.map(y => sectionEnd(loop,y)[top ? 'top' : 'bottom'][1]);
      const backing = Math.max(depth * .55, width * .2);
      const cut = top ? Math.max(...levels) + backing : Math.min(...levels) - backing;
      panels.push({id,title,contour:clipAt(crop,1,cut,top),
        size:'B × D ' + number(width) + ' × ' + number(depth) + ' mm',
        position:id === 'rebate' ? 'Gevelzijde' : number(state.depth-end) + ' mm uit vrije rand'});
    }
    if (state.facadeRebate) addCut('rebate','Gevelsponning',model.rebateOutline,state.rebateDepth,true);
    if (hasChannel(state)) addCut('channel', state.channelProfile === 'rect' ? 'Rechthoekige langsgoot' : 'V-langsgoot',
      model.channelOutline, state.channelDepth, true);
    if (state.dripGroove) addCut('drip','V-waterhol onderzijde',model.dripOutline,state.dripDepth,false);
    if (profiled) {
      const facade = state.edgeSide === 'facade';
      const margin = state.edgeWidth * 1.3;
      panels.push({id:'edge', title:edgeNames[state.edgeProfile],
        contour:clipAt(loop,0,facade ? margin : state.depth-margin,facade),
        size:'B × H ' + number(state.edgeWidth) + ' × ' + number(state.edgeDrop) + ' mm',
        position:facade ? 'Gevelzijde' : 'Vrije rand'});
    }
    const slot = 704/panels.length;
    let drawing = line([44,236],[716,236],'pc-extension');
    panels.forEach(({id,title,contour,size,position},i) => {
      const center = 28 + slot*(i+.5);
      const width = Math.min(slot-30,280);
      const map = fit(contour,{x:center-width/2,y:280,w:width,h:78});
      drawing += '<g class="pc-profile-panel">' + label(center,260,title) +
        concreteSection(contour,map,hatch,id) + label(center,388,size) + label(center,411,position) + '</g>';
    });
    return drawing;
  }

  function referenceDetails(state, model, loop, hatch) {
    const [lip, groove] = model.referenceFeatures;
    const lipBox = clipAt(loop, 0, lip.endY + 22, true);
    const lipTop = Math.min(...lipBox.map(p => p[1]));
    const lipLoop = clipAt(lipBox,1,lipTop + 36,true);
    const lipMap = fit(lipLoop, {x:74,y:278,w:262,h:90});
    const grooveSpan = groove.endY - groove.startY;
    const grooveBox = clipAt(clipAt(loop, 0, groove.startY - grooveSpan, false), 0, groove.endY + grooveSpan, true);
    const grooveFloor = Math.max(...grooveBox.map(p => p[1]));
    const grooveLoop = clipAt(grooveBox, 1, grooveFloor - 12, false);
    const grooveMap = fit(grooveLoop, {x:423,y:278,w:252,h:90});
    const lipCrest = lipBox.filter(p => Math.abs(p[1]-lipTop)<1e-5);
    const crestWidth = Math.max(...lipCrest.map(p=>p[0])) - Math.min(...lipCrest.map(p=>p[0]));
    const startBottom = sectionEnd(loop, groove.startY).bottom[1];
    const endBottom = sectionEnd(loop, groove.endY).bottom[1];
    const floorAt = y => startBottom + (endBottom - startBottom) * (y-groove.startY)/grooveSpan;
    const grooveDepth = Math.max(...grooveLoop
      .filter(([y,zDown]) => y >= groove.startY && y <= groove.endY && zDown > grooveFloor - 12 + .01)
      .map(([y,zDown]) => floorAt(y) - zDown));
    let drawing = line([52,236],[708,236],'pc-extension');
    drawing += label(199,260,'Gevelneus', 'pc-tag') + concreteSection(lipLoop, lipMap, hatch, 'facade-detail') +
      label(200,393,'Vlakke kop ' + number(crestWidth) + ' mm', 'pc-tag') +
      label(200,416,'Overgang tot Y ' + number(lip.endY) + ' mm', 'pc-tag');
    drawing += label(550,260,'Waterhol aan onderzijde', 'pc-tag') + concreteSection(grooveLoop, grooveMap, hatch, 'groove-detail') +
      label(550,393,'Breedte ' + number(grooveSpan) + ' mm · diepte ' + number(grooveDepth) + ' mm', 'pc-tag') +
      label(550,416,'Vanaf vrije rand ' + number(state.depth - groove.endY) + ' mm', 'pc-tag');
    return drawing;
  }

  function edgeDetail(state, model, loop, hatch) {
    const facade = state.edgeSide === 'facade';
    const station = facade ? 0 : state.depth;
    const index = facade ? 0 : 1;
    const span = Math.min(state.depth, state.edgeWidth + Math.max(state.edgeWidth * .25, 50));
    const boundary = facade ? span : state.depth - span;
    const detailLoop = clipAt(loop, 0, boundary, facade);
    const map = fit(detailLoop, {x:90,y:282,w:260,h:95});
    const end = sectionEnd(detailLoop, station), cut = sectionEnd(detailLoop,boundary);
    let drawing = line([59,239],[701,239],'pc-extension') +
      label(61,264,'Randdetail · ' + sideNames[state.edgeSide], 'pc-tag', 'start') +
      concreteSection(detailLoop, map, hatch, 'edge') +
      dimension(map(end.top), map(end.bottom), facade ? 22 : -24, number(model.endThicknessMm[index]));
    if (span < state.depth) drawing += line(map(cut.top),map(cut.bottom),'pc-detail-break');
    const nominal = y => {
      const [nearT, farT] = model.baseThicknessMm;
      return state.slope*y/100 + nearT + (farT-nearT)*y/state.depth;
    };
    const start = facade ? state.edgeWidth : state.depth-state.edgeWidth;
    drawing += line(map([station,nominal(station)]),map([start,nominal(start)]),'pc-hidden-edge') +
      label(402,298,edgeNames[state.edgeProfile], 'pc-tag', 'start') +
      label(402,324,'Profielbreedte ' + number(state.edgeWidth) + ' mm', 'pc-tag', 'start') +
      label(402,350,'Verdieping onderzijde ' + number(state.edgeDrop) + ' mm', 'pc-tag', 'start') +
      label(402,376,'Basisdikte aan rand ' + number(model.baseThicknessMm[index]) + ' mm', 'pc-tag', 'start');
    return drawing;
  }

  const initialOrbit = { yaw: 0.52, pitch: 0.49 };
  const camera = { ...initialOrbit };
  const resetOrbit = () => Object.assign(camera, initialOrbit);
  let activeModel;
  const clampPitch = angle => Math.max(-1.35, Math.min(1.35, angle));

  function coversPoint(face, point3) {
    // Convex faces can be split about their first vertex. Interpolate the depth
    // in each projected triangle so a reservation behind the upstand stays hidden.
    const [x, y, depth] = point3;
    const a = face[0];
    for (let i = 1; i + 1 < face.length; i++) {
      const b = face[i], c = face[i + 1];
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (Math.abs(area) < 1e-8) continue;
      const u = ((x-a[0]) * (c[1]-a[1]) - (y-a[1]) * (c[0]-a[0])) / area;
      const v = ((b[0]-a[0]) * (y-a[1]) - (b[1]-a[1]) * (x-a[0])) / area;
      if (u >= -1e-8 && v >= -1e-8 && u+v <= 1+1e-8 && a[2] + u*(b[2]-a[2]) + v*(c[2]-a[2]) > depth + .01) return true;
    }
    return false;
  }

  // Within a Y band, a hole or a local shoulder can hide a face in the
  // neighbouring X cell. Compare depths where convex face projections overlap.
  function orderBand(faces) {
    if (faces.length < 2) return faces;
    const records = faces.map(face => {
      const points=face.projected, a=points[0];
      let normal;
      for (let i=1;i<points.length-1;i++) {
        const b=points[i], c=points[i+1];
        const u=b.map((value,k)=>value-a[k]), v=c.map((value,k)=>value-a[k]);
        const nz=u[0]*v[1]-u[1]*v[0];
        if (Math.abs(nz)>1e-8) {
          normal=[(u[1]*v[2]-u[2]*v[1])/nz,(u[2]*v[0]-u[0]*v[2])/nz,Math.sign(nz)];
          break;
        }
      }
      const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
      return {face,points,normal,minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),
        maxY:Math.max(...ys),before:0,after:[]};
    }).sort((a,b)=>a.minX-b.minX);
    function overlap(a,b) {
      let loop=a.points;
      for (let i=0;i<b.points.length && loop.length;i++) {
        const p=b.points[i], q=b.points[(i+1)%b.points.length];
        const cross=v=>b.normal[2]*((q[0]-p[0])*(v[1]-p[1])-(q[1]-p[1])*(v[0]-p[0]));
        const next=[];
        for (let j=0;j<loop.length;j++) {
          const u=loop[j], v=loop[(j+1)%loop.length], cu=cross(u), cv=cross(v);
          if (cu>=0) next.push(u);
          if ((cu<0)!==(cv<0)) {
            const t=cu/(cu-cv);
            next.push([u[0]+t*(v[0]-u[0]),u[1]+t*(v[1]-u[1])]);
          }
        }
        loop=next;
      }
      let area=0;
      for (let i=1;i<loop.length-1;i++) area+=(loop[i][0]-loop[0][0])*(loop[i+1][1]-loop[0][1])-
        (loop[i][1]-loop[0][1])*(loop[i+1][0]-loop[0][0]);
      return Math.abs(area)>1e-7 ? loop.reduce(([x,y],p)=>[x+p[0]/loop.length,y+p[1]/loop.length],[0,0]) : null;
    }
    const depth=(r,p)=>r.points[0][2]-r.normal[0]*(p[0]-r.points[0][0])-r.normal[1]*(p[1]-r.points[0][1]);
    for (let i=0;i<records.length;i++) {
      const a=records[i];
      for (let j=i+1;j<records.length;j++) {
        const b=records[j];
        if (b.minX>=a.maxX) break;
        if (!a.normal || !b.normal || b.minY>=a.maxY || a.minY>=b.maxY) continue;
        const p=overlap(a,b);
        if (!p) continue;
        const delta=depth(a,p)-depth(b,p);
        if (Math.abs(delta)<1e-7) continue;
        const [back,front]=delta<0?[a,b]:[b,a];
        back.after.push(front);
        front.before++;
      }
    }
    const queue=records.filter(r=>!r.before);
    for (let i=0;i<queue.length;i++) {
      for (const front of queue[i].after) if (--front.before===0) queue.push(front);
    }
    return [...queue,...records.filter(r=>r.before>0)].map(r=>r.face);
  }

  function draw3D() {
    if (!activeModel) return;
    const cosYaw = Math.cos(camera.yaw), sinYaw = Math.sin(camera.yaw);
    const cosPitch = Math.cos(camera.pitch), sinPitch = Math.sin(camera.pitch);
    const project = ([x, y, z]) => {
      const depth = x * sinYaw + y * cosYaw;
      return [x * cosYaw - y * sinYaw, depth * sinPitch - z * cosPitch, depth * cosPitch + z * sinPitch];
    };
    const faces = activeModel.parts.flatMap(part => part.faces.map(vertices => {
      const projected = vertices.map(project);
      const stations = vertices.map(p => p[1]);
      const bandCentreY = (Math.min(...stations) + Math.max(...stations)) / 2;
      // A normal from the polygon as a whole also handles collinear first edges.
      const normal = [0, 0, 0];
      vertices.forEach((a, i) => {
        const b = vertices[(i + 1) % vertices.length];
        normal[0] += (a[1] - b[1]) * (a[2] + b[2]);
        normal[1] += (a[2] - b[2]) * (a[0] + b[0]);
        normal[2] += (a[0] - b[0]) * (a[1] + b[1]);
      });
      const magnitude = Math.hypot(...normal);
      const light = (normal[2] - normal[0] * 0.5 + normal[1] * 0.2) / (magnitude || 1);
      const facing = normal[0] * cosPitch * sinYaw + normal[1] * cosPitch * cosYaw + normal[2] * sinPitch;
      return { vertices, projected, bandCentreY, light, facing, normal: normal.map(c => c / magnitude) };
    }));
    const map = fit(faces.flatMap(f => f.projected), { x: 75, y: 73, w: 610, h: 312 });
    const edgeKey = (a, b) => [a.join(','), b.join(',')].sort().join('|');
    const normalsByEdge = new Map();
    for (const face of faces) {
      face.vertices.forEach((a, i) => {
        const key = edgeKey(a, face.vertices[(i + 1) % face.vertices.length]);
        if (!normalsByEdge.has(key)) normalsByEdge.set(key, []);
        normalsByEdge.get(key).push(face.normal);
      });
    }
    // meshOf produces convex bands between consecutive Y stations. Front-facing
    // surfaces of one band only meet at edges. Where bands overlap on screen,
    // a sight ray crosses them in Y order, with a step wall at the shared station.
    const towardIncreasingY = cosPitch * cosYaw;
    let visible = faces.filter(f => f.facing > 1e-8)
      .sort((a, b) => (a.bandCentreY - b.bandCentreY) * towardIncreasingY);
    if (activeModel.openingRings.length || activeModel.localProfileRings.length ||
        activeModel.edgeDetailRings.length ||
        activeModel.ringGutterRings.length || activeModel.state.sideBores.length ||
        activeModel.state.shape.startsWith('inset-')) {
      const bands=new Map();
      for (const face of visible) {
        if (!bands.has(face.bandCentreY)) bands.set(face.bandCentreY,[]);
        bands.get(face.bandCentreY).push(face);
      }
      visible=Array.from(bands.values()).flatMap(orderBand);
    }
    const solids = visible.map(f => {
      const light = 27 + 40 * (1 - f.light) / 2;
      const corners = f.projected.map(map);
      let faceDrawing = polygon(corners, 'pc-mesh-face', 'style="--pc-shade:' + light.toFixed(1) + '%"');
      f.vertices.forEach((a, i) => {
        const j = (i + 1) % corners.length;
        const normals = normalsByEdge.get(edgeKey(a, f.vertices[j]));
        const coplanar = normals.length === 2 && normals[0].every((v, k) => Math.abs(v - normals[1][k]) < 1e-8);
        if (!coplanar) faceDrawing += line(corners[i], corners[j], 'pc-mesh-edge');
      });
      return faceDrawing;
    });
    const reservations = activeModel.reservations;
    if (camera.pitch > 0) {
      const marker = (at, css, radius) => {
        const p = project(at);
        if (!visible.some(face => coversPoint(face.projected, p))) solids.push(circle(map(p), radius, css));
      };
      for (const at of reservations.railing) marker(at, 'pc-socket', 3);
      if (reservations.drain) marker(reservations.drain, 'pc-drain', 5);
    }
    document.getElementById('iso-view').innerHTML = '<title>Betonlichaam in 3D</title>' + solids.join('');
  }

  function enableOrbit(svg) {
    if (svg.dataset.orbitReady) return;
    svg.dataset.orbitReady = 'true';
    let drag;
    svg.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.shiftKey || drag) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      svg.setPointerCapture(event.pointerId);
    });
    svg.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      camera.yaw += (event.clientX - drag.x) * 0.012;
      camera.pitch = clampPitch(camera.pitch + (event.clientY - drag.y) * 0.012);
      drag.x = event.clientX;
      drag.y = event.clientY;
      draw3D();
    });
    svg.addEventListener('lostpointercapture', () => { drag = null; });
    svg.addEventListener('keydown', event => {
      if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
      switch (event.key) {
        case 'ArrowLeft': camera.yaw -= 0.15; break;
        case 'ArrowRight': camera.yaw += 0.15; break;
        case 'ArrowUp': camera.pitch = clampPitch(camera.pitch + 0.15); break;
        case 'ArrowDown': camera.pitch = clampPitch(camera.pitch - 0.15); break;
        case 'Home': resetOrbit(); break;
        default: return;
      }
      event.preventDefault();
      draw3D();
    });
  }

  const typeName = state => state['element-type'] === 'gallery' ? 'Galerijplaat' : 'Balkonplaat';
  function legend(state, model, view, station) {
    if (view === 'iso') return '<span>Slepen of pijltjestoetsen om te draaien</span><span>Shift + slepen om te schuiven</span><span>Home herstelt de kijkrichting</span>';
    if (view === 'section') return '<span>A–A · X = ' + number(station, 1) + ' mm</span><span>Y = 0 aan gevel · ' +
      (state.thicknessMode==='custom' ? 'Z = 0 op vlakke onderzijde' : 'Z = 0 op doorgetrokken loopvlak aan gevel') + '</span>';
    let items = '<span><i class="pc-key facade"></i>Gevelrand</span>';
    if (state.openings.length) items += '<span>S = doorgaande sparing</span>';
    if(model.grateRebateRings.length) items += '<span><i class="pc-key rebate"></i>Roostersponning</span>';
    if(model.grates.length)items+='<span>Grijze spijlen = inlegrooster</span>';
    if(model.reinforcementBars.length) items += '<span>Rode lijnen = indicatieve wapening</span>';
    if(model.isokorbModules.length) items += '<span>Blauwe strook = thermische onderbreking</span>';
    if (state.sideBores.length) items += '<span>B = horizontale zijboring</span>';
    if (state.localProfiles.length) items += '<span><i class="pc-key underside"></i>Plaatselijk randprofiel</span>';
    if (state.facadeRebate) items += '<span><i class="pc-key rebate"></i>Gevelsponning bovenzijde</span>';
    if (referenceDisplay(state) || state.edgeProfile && state.edgeProfile !== 'none') items += '<span><i class="pc-key underside"></i>Profiel onderzijde</span>';
    if (hasChannel(state)) items += '<span><i class="pc-key channel"></i>Langsgoot bovenzijde</span>';
    if (state.dripGroove) items += '<span><i class="pc-key drip-groove"></i>Waterhol onderzijde</span>';
    if (state.drain) items += '<span><i class="pc-key drain"></i>HWA-reservering</span>';
    if (state.railing) items += '<span><i class="pc-key railing"></i>Hekwerkreservering</span>';
    return items;
  }

  function sheet(state, model, planDrawing, sectionDrawing, drainWarning, station) {
    const row = (name, value) => '<div><dt>' + escape(name) + '</dt><dd>' + escape(value) + '</dd></div>';
    const figure = (title, content, notes) =>
      '<figure><figcaption>' + escape(title) + '</figcaption><svg viewBox="0 0 760 440" class="pc-drawing" role="img" aria-label="' +
      escape(title) + '">' + content + '</svg><small>' + escape(notes) + '</small></figure>';
    const name = typeName(state);
    const defaultMark = state['element-type'] === 'gallery' ? 'GP-01' : 'BP-01';
    const supplier = { generic: 'Generiek', olbecon: 'Olbecon', vebo: 'Vebo', omg:'OMG Prefabbeton' }[state.supplier] ?? state.supplier ?? 'Generiek';
    const contour = contourNames[state.shape] + (state.shape === 'chamfer' ? ' · ' + number(state.cut) + ' × ' + number(state.cut) + ' mm' :
      state.shape === 'trapezoid' ? ' · inspringing ' + number(state.cut) + ' mm per zijde' :
      state.shape.startsWith('inset-') ? ' · inspringing ' + number(state.cut) + ' mm' : '');
    const fields = [
      ['Lengte × diepte', [state.length, state.depth].map(n => number(n)).join(' × ') + ' mm'],
      ['Contour', contour], ['Gevelopstand (b × h)', state.upstand ? number(state.upstandWidth) + ' × ' + number(state.upstandHeight) + ' mm' : 'Geen'],
      ['Afwerking loopvlak', finishNames[state.finish]], ['Oplegprincipe', supportNames[state.support]], ['Producentprofiel', supplier],
      ['Netto oppervlak in plan', number(model.netAreaM2, 3) + ' m²'], ['Betonvolume', number(model.volumeM3, 4) + ' m³'],
      ['Indicatieve massa', number(model.massKg, 1) + ' kg bij ' + number(state.density) + ' kg/m³']
    ];
    const reference = referenceDisplay(state);
    const modeLabel = reference ? 'Hi-Con-referentiedoorsnede' : state.thicknessMode === 'custom' ? 'Ingemeten bovenzijde' : state.thicknessMode === 'linear' ? 'Lineair' : 'Constant';
    const base = model.baseThicknessMm;
    const thicknessText = reference ? modeLabel : modeLabel + ' · ' + number(base[0]) + ' / ' + number(base[1]) + ' mm';
    let edgeText = 'Geen';
    if (reference) edgeText = 'Gevelneus en waterhol';
    else if (state.edgeProfile && state.edgeProfile !== 'none') {
      edgeText = edgeNames[state.edgeProfile] + ' · ' + sideNames[state.edgeSide] + ' · ' + number(state.edgeWidth) + ' × ' + number(state.edgeDrop) + ' mm';
    }
    fields.push([reference ? 'Dikteverloop' : 'Basisdikte gevel / vrij', thicknessText], ['Randdetail', edgeText],
      ['Dikte gevel / vrij bij midden', model.endThicknessMm.map(n=>number(n)).join(' / ') + ' mm']);
    state.openings.forEach((o,i) => fields.push(['S'+(i+1)+' · hart X / Y',number(o.x)+' / '+number(o.y)+' mm · '+
      (o.kind==='round' ? 'Ø '+number(o.diameter) : number(o.width)+' × '+number(o.depth))+' mm'+
      (o.rebate==='grate'?' · roostersponning '+number(o.rebateWidth)+' × '+number(o.rebateDepth)+' mm':'' )+
      (o.placeGrate?' · stalen inlegrooster '+number(o.grateHeight)+' mm hoog, h.o.h. '+number(o.grateSpacing)+' mm':'' )]));
    if(model.reinforcementBars.length)fields.push(['Indicatieve wapening',model.reinforcementBars.length+' rechte staven · Ø '+number(state.barDiameter)+' / h.o.h. '+number(state.barSpacing)+' / dekking '+number(state.barCover)+' mm']);
    if(model.isokorbModules.length)fields.push(['Thermische verbinding',state.isokorbType+' · '+model.isokorbModules.length+' × '+number(state.isokorbLength)+' mm']);
    state.sideBores.forEach((b,i)=>fields.push(['B'+(i+1)+' · kopkant '+(b.side==='left'?'links':'rechts'),
      'Y '+number(b.y)+' · Z '+number(b.z)+' · '+number(b.length)+' mm diep · '+number(b.diameter)+' mm over de punten']));
    state.localProfiles.forEach((p,i)=>fields.push(['R'+(i+1)+' · '+sideNames[p.side],
      (['left','right'].includes(p.side)?'Y ':'X ')+number(p.startX)+'–'+number(p.endX)+' · '+(p.operation==='add' ? 'verdikking':'uitsparing')+
      ' '+(p.face==='top'?'boven':'onder')+' · '+(p.profile==='step' ? 'recht':'verlopend')+' '+number(p.width)+' × '+number(p.height)+
      ' mm · randafstand '+number(p.inset??0)+' mm'+(p.reverse ? ' · maximum aan plaatzijde':'' )]));
    const detailNames={standard:'Standaardrand',masonry:'Metselwerkopstand',frame:'Kozijnsponning',
      'masonry-step':'Metselwerkopstand + ondersprong','frame-step':'Kozijnsponning + ondersprong'};
    (state.edgeDetails??[]).forEach((d,i)=>fields.push(['D'+(i+1)+' · '+sideNames[d.side],
      detailNames[d.type]+' · '+number(d.start)+'–'+number(d.end)+' mm langs zijde'+
      (d.type==='standard'?'':' · bovenzijde '+number(d.width)+' × '+number(d.height)+' mm')+
      (d.type.endsWith('-step')?' · onderzijde '+number(d.underWidth)+' × '+number(d.underHeight)+' mm':'')]));
    if (state.facadeRebate) fields.push(['Gevelsponning (b × d)', number(state.rebateWidth) + ' × ' + number(state.rebateDepth) + ' mm']);
    if (state.ringGutter) fields.push(['Ringgoot (afstand × breedte × diepte)',
      [state.ringInset,state.ringWidth,state.ringDepth].map(n=>number(n)).join(' × ')+' mm']);
    const planKeys = [hasChannel(state) ? 'ingekleurde strook = langsgoot' : '',
      (state.edgeDetails??[]).length ? 'gestreepte strook = getypeerd randdetail' : '',
      model.grateRebateRings.length ? 'grijze rand om sparing = roostersponning' : '',
      model.grates.length ? 'grijze spijlen = stalen inlegrooster' : '',
      model.reinforcementBars.length ? 'rode lijnen = indicatieve wapening' : '',
      model.isokorbModules.length ? 'blauwe strook aan gevel = thermische verbinding' : '',
      state.ringGutter ? 'ingekleurde stroken = ringgoot' : '',
      state.facadeRebate ? 'grijze strook aan gevel = sponning' : '',
      state.dripGroove ? 'korte streeplijn = waterhol onderzijde' : '',
      state.drain ? 'cirkel met kruis = HWA-reservering' : '',
      state.railing ? 'cirkels op vrije rand = hekwerkreserveringen' : ''].filter(Boolean).join(' · ');
    const cm = model.reservations;
    const positions = [];
    if (cm.drain) positions.push('HWA op X ' + number(cm.drain[0]) + ', Y ' + number(cm.drain[1]) + ', Z ' + number(cm.drain[2]) + ' mm');
    if (cm.railing.length) positions.push('hekwerk op X ' + cm.railing.map(p => number(p[0])).join(' / ') + ', Y ' + number(cm.railing[0][1]) + ' mm');
    const positionNote = positions.length ? '<p class="pc-print-detail"><strong>Reserveringen</strong> · ' + positions.join(' · ') +
      '. X vanaf linker buitenmaat, Y vanaf gevel.</p>' : '';
    let profileNote = '';
    if (state.supplier && state.supplier !== 'generic') {
      const profile = window.PrecastProfiles.assess(state, model);
      profileNote = '<p class="pc-print-detail"><strong>Profiel ' + escape(supplier) + '</strong> · ' +
        escape(profile.caption) + ' ' + profile.checks.map(c => escape(c.text)).join(' · ') + '</p>';
    }
    return '<header><div><p>Open Precast Concrete Studio</p><h1>' + escape(state.mark || defaultMark) + ' · ' + name +
      '</h1></div><div><strong>Concept-elementtekening</strong><p>' + escape(state.storey || 'Bouwlaag onbekend') +
      ' · maten in mm</p></div></header><div class="pc-sheet-figures">' +
      figure('Bovenaanzicht', planDrawing, planKeys || 'A–A geeft de plaats van de doorsnede aan.') +
      figure('Doorsnede A–A', sectionDrawing, 'X = ' + number(station, 1) + ' mm vanaf links. Y = 0 aan gevel. Z = 0 op ' +
        (state.thicknessMode==='custom' ? 'de vlakke onderzijde.' : 'het doorgetrokken loopvlak aan de gevel.')) +
      '</div><dl>' + fields.map(([key, value]) => row(key, value)).join('') +
      '</dl>' + positionNote + (drainWarning ? '<p class="pc-print-detail"><strong>' + escape(drainWarning) + '</strong></p>' : '') +
      profileNote + '<footer><strong>Open voor engineering</strong> · wapening, opleg- en ankerdetails, hijspunten en posities van de instortdelen.</footer>';
  }

  function render(state, model, view = 'plan', station = state.length/2) {
    const planSvg = document.getElementById('plan-view');
    const sectionSvg = document.getElementById('section-view');
    const isoSvg = document.getElementById('iso-view');
    const planDrawing = plan(state, model, 'pc-plan', station);
    const sectionDrawing = section(state, model, 'pc-section',station);
    for (const [key, svg] of [['plan', planSvg], ['section', sectionSvg], ['iso', isoSvg]]) {
      svg.classList.add('pc-drawing');
      svg.toggleAttribute('hidden', key !== view);
    }
    planSvg.innerHTML = planDrawing;
    sectionSvg.innerHTML = sectionDrawing;
    activeModel = model;
    enableOrbit(isoSvg);
    if (view === 'iso') draw3D();
    const key = document.getElementById('legend');
    key.hidden = false;
    key.innerHTML = legend(state, model, view, station);
    const lipWarning = model.lowLipWarningMm == null ? '' :
      'Let op, de buitenlip van de goot ligt ' + number(model.lowLipWarningMm,4) + ' mm lager dan het HWA-punt. Water kan over de lip aflopen.';
    const drainWarning = [lipWarning,...model.reservationWarnings].filter(Boolean).join(' ');
    const warning = document.getElementById('drain-warning');
    if (warning.textContent !== drainWarning) warning.textContent = drainWarning;
    document.getElementById('print-sheet').innerHTML = sheet(state, model,
      planDrawing.replaceAll('pc-plan-', 'pc-paper-'), sectionDrawing.replaceAll('pc-section-hatch', 'pc-paper-hatch'), drainWarning, station);
  }

  window.PrecastDrawings = Object.freeze({render, resetOrbit});
})();
