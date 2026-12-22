/* IFC4 ADD2 coordination export, with SI units in the file and mm in the editor. */
(() => {
  'use strict';

  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  const uuidPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

  function newIdentity() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  }

  // Each role has a fixed number. Changing geometry or inserting a STEP record
  // cannot renumber the slab or its relationships. Role 0 is the saved UUID.
  function guid(identity, role) {
    let value = BigInt('0x' + identity.replaceAll('-', '')) ^ BigInt(role);
    let result = '';
    for (let digit = 0; digit < 22; digit++) {
      result = alphabet[Number(value & 63n)] + result;
      value >>= 6n;
    }
    return "'" + result + "'";
  }

  function quote(value) {
    let step = "'";
    for (const char of String(value)) {
      const number = char.codePointAt(0);
      if (char === "'") step += "''";
      else if (char === '\\') step += '\\\\';
      else if (number >= 32 && number < 127) step += char;
      else {
        const wide = number > 65535;
        step += (wide ? '\\X4\\' : '\\X2\\') +
          number.toString(16).toUpperCase().padStart(wide ? 8 : 4, '0') + '\\X0\\';
      }
    }
    return step + "'";
  }

  function real(number) {
    if (!Number.isFinite(number)) throw new Error('Ongeldige numerieke waarde bij IFC-export.');
    // IEC/STEP REAL requires a decimal point. Submicrometre precision suffices here.
    return number.toFixed(12).replace(/0+$/, '');
  }

  function bimData(state) {
    const gallery = state['element-type'] === 'gallery';
    return {
      name: gallery ? 'Galerijplaat' : 'Balkonplaat',
      type: gallery ? 'Prefab galerijplaat' : 'Prefab balkonplaat',
      classification: gallery ? '23.23' : '23.22',
      classificationName: gallery ? 'vloeren; constructief, galerijen' : 'vloeren; constructief, balkons',
      material: 'beton_gewapend_prefab-element'
    };
  }

  function exportIfc(state, model, identity) {
    if (!uuidPattern.test(identity)) throw new Error('Het project mist een geldige elementidentiteit.');
    const records = [];
    function add(entity) {
      const id = '#' + (records.length + 1);
      records.push(id + '=' + entity + ';');
      return id;
    }
    const id = role => guid(identity, role);
    const list = refs => '(' + refs.join(',') + ')';
    const mark = String(state.mark || (state['element-type'] === 'gallery' ? 'GP-01' : 'BP-01'));
    const bim = bimData(state);
    const name = bim.name;

    const world = add('IFCCARTESIANPOINT((0.,0.,0.))');
    const origin = add('IFCAXIS2PLACEMENT3D(' + world + ',$,$)');
    const context = add("IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-7," + origin + ',$)');
    const body = add("IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*," + context + ',$,.MODEL_VIEW.,$)');
    const units = [
      add('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)'),
      add('IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)'),
      add('IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)'),
      add('IFCSIUNIT(*,.MASSUNIT.,.KILO.,.GRAM.)')
    ];
    const cubicMetreInverse = add('IFCDERIVEDUNITELEMENT(' + units[0] + ',-3)');
    const kilogram = add('IFCDERIVEDUNITELEMENT(' + units[3] + ',1)');
    const densityUnit = add('IFCDERIVEDUNIT((' + kilogram + ',' + cubicMetreInverse + '),.MASSDENSITYUNIT.,$)');
    units.push(densityUnit);
    const assignment = add('IFCUNITASSIGNMENT(' + list(units) + ')');
    const project = add('IFCPROJECT(' + id(1) + ",$,'Prefab elementen',$,$,$,$,(" + context + '),' + assignment + ')');
    const place = parent => add('IFCLOCALPLACEMENT(' + parent + ',' + origin + ')');
    const buildingLocation = place('$');
    const storeyLocation = place(buildingLocation);
    const building = add('IFCBUILDING(' + id(2) + ",$,'Gebouw',$,$," + buildingLocation + ',$,$,.ELEMENT.,$,$,$)');
    const storeyName = quote(String(state.storey || '').trim() || 'Onbenoemde bouwlaag');
    const storey = add('IFCBUILDINGSTOREY(' + id(3) + ',$,' + storeyName + ',$,$,' + storeyLocation + ',$,$,.ELEMENT.,$)');
    add('IFCRELAGGREGATES(' + id(4) + ',$,$,$,' + project + ',(' + building + '))');
    add('IFCRELAGGREGATES(' + id(5) + ',$,$,$,' + building + ',(' + storey + '))');

    function closedMesh(part) {
      const indexed = new Map();
      const vertices = [];
      const indices = part.faces.map(face => face.map(point => {
        const coordinates = point.map(axis => real(axis / 1000));
        const key = list(coordinates);
        if (!indexed.has(key)) {
          vertices.push(key);
          indexed.set(key, vertices.length);
        }
        return indexed.get(key);
      }));
      const coordinates = add('IFCCARTESIANPOINTLIST3D(' + list(vertices) + ')');
      const faces = indices.map(loop => add('IFCINDEXEDPOLYGONALFACE(' + list(loop) + ')'));
      return add('IFCPOLYGONALFACESET(' + coordinates + ',.T.,' + list(faces) + ',$)');
    }
    const items = model.parts.map(closedMesh);
    const representation = add('IFCSHAPEREPRESENTATION(' + body + ",'Body','Tessellation'," + list(items) + ')');
    const shape = add('IFCPRODUCTDEFINITIONSHAPE($,$,(' + representation + '))');
    const slab = add('IFCSLAB(' + id(0) + ',$,' + quote(name) + ',$,' + quote(bim.type) + ',' + place(storeyLocation) + ',' + shape + ',' + quote(mark) + ',.FLOOR.)');
    add('IFCRELCONTAINEDINSPATIALSTRUCTURE(' + id(6) + ',$,$,$,(' + slab + '),' + storey + ')');

    const material = add('IFCMATERIAL(' + quote(bim.material) + ",$,'concrete')");
    add('IFCRELASSOCIATESMATERIAL(' + id(7) + ',$,$,$,(' + slab + '),' + material + ')');
    const classification = add("IFCCLASSIFICATION($,$,$,'NL-SfB',$,$,$)");
    const group = add('IFCCLASSIFICATIONREFERENCE($,' + quote(bim.classification) + ',' + quote(bim.classificationName) + ',' + classification + ',$,$)');
    add('IFCRELASSOCIATESCLASSIFICATION(' + id(14) + ',$,$,$,(' + slab + '),' + group + ')');
    function relateProperties(role, set) {
      add('IFCRELDEFINESBYPROPERTIES(' + id(role) + ',$,$,$,(' + slab + '),' + set + ')');
    }
    function property(name, type, value) {
      return add('IFCPROPERTYSINGLEVALUE(' + quote(name) + ',$,' + type + '(' + value + '),$)');
    }
    function propertySet(role, name, properties) {
      return add('IFCPROPERTYSET(' + id(role) + ',$,' + quote(name) + ',$,' + list(properties) + ')');
    }
    relateProperties(8, propertySet(9, 'Pset_SlabCommon', [
      property('IsExternal', 'IFCBOOLEAN', '.T.'),
      property('LoadBearing', 'IFCBOOLEAN', '.T.')
    ]));
    const length = (name, mm) => property(name, 'IFCLENGTHMEASURE', real(mm / 1000));
    const label = (name, value) => property(name, 'IFCLABEL', quote(value));
    const bool = (name, value) => property(name, 'IFCBOOLEAN', value ? '.T.' : '.F.');
    const supports = { isokorf:'Koudebrugonderbreking', console:'Consoles', columns:'Kolommen', steel:'Staal', nokken:'Nokken / stekken' };
    const finishes = { 'anti-slip':'Antislipstructuur', smooth:'Glad', waffle:'Wafelprofiel', blasted:'Gezandstraald' };
    const profiles = { generic:'Generiek', olbecon:'Olbecon', vebo:'Vebo', omg:'OMG Prefabbeton' };
    const drainCount = model.reservations.drain ? 1 : 0;
    const railingCount = model.reservations.railing.length;
    const properties = [
      label('Gebruiksfunctie', name),
      label('Ontwerpstatus', 'Coördinatieontwerp'),
      label('Referentieprofiel fabrikant', profiles[state.supplier] || 'Generiek'),
      label('Constructieve uitwerking', 'Open'),
      label('Bevestigingsprincipe', supports[state.support]),
      label('Loopvlak', finishes[state.finish]),
      length('Buitenmaat X', state.length),
      length('Buitenmaat Y', state.depth),
      property('Horizontaal projectieoppervlak', 'IFCAREAMEASURE', real(model.areaM2)),
      property('Bruto projectieoppervlak', 'IFCAREAMEASURE', real(model.areaM2)),
      property('Netto projectieoppervlak', 'IFCAREAMEASURE', real(model.netAreaM2)),
      property('Aantal sparingen', 'IFCINTEGER', model.openingRings.length),
      property('Aantal sparingen met roostersponning','IFCINTEGER',(state.openings??[]).filter(o=>o.rebate==='grate').length),
      property('Aantal wapeningsstaven (indicatief)','IFCINTEGER',(model.reinforcementBars??[]).length),
      property('Aantal thermische verbindingsmodules','IFCINTEGER',(model.isokorbModules??[]).length),
      property('Aantal plaatselijke randprofielen', 'IFCINTEGER', model.localProfileRings.length),
      property('Aantal getypeerde randdetails', 'IFCINTEGER', (state.edgeDetails??[]).length),
      property('Dichtheid voor massaraming', 'IFCMASSDENSITYMEASURE', real(state.density ?? 2450)),
      bool('HWA-reservering', drainCount > 0),
      bool('Hekwerkreservering', railingCount > 0),
      property('Aantal HWA-reserveringen', 'IFCINTEGER', drainCount),
      property('Aantal hekwerkreserveringen', 'IFCINTEGER', railingCount),
      bool('Gevelopstand', state.upstand), bool('Gevelsponning bovenzijde', !!state.facadeRebate)
    ];
    const mode = state.thicknessMode ?? 'constant';
    if (mode!=='custom') properties.push(property('Afschot','IFCRATIOMEASURE',real(state.slope/100)));
    else properties.push(length('Peilverschil bovenzijde gevel tot vrije rand',model.dropMm));
    const profile = state.edgeProfile ?? 'none';
    const channel = state.channelProfile ?? 'none';
    const channelNames = {none:'Geen', rect:'Rechthoekige langsgoot', v:'V-goot'};
    properties.push(label('Langsgoot bovenzijde', channelNames[channel]));
    properties.push(bool('Ringgoot bovenzijde',!!state.ringGutter));
    properties.push(label('Waterhol onderzijde', mode === 'reference' ? 'Volgens Hi-Con-referentiedoorsnede' : (state.dripGroove ? 'V-waterhol' : 'Geen')));
    const cutVolume = (name, value) => property(name, 'IFCVOLUMEMEASURE', real(value));
    const detailTypes={standard:'Standaardrand',masonry:'Metselwerkopstand',frame:'Kozijnsponning',
      'masonry-step':'Metselwerkopstand met ondersprong','frame-step':'Kozijnsponning met ondersprong'};
    const detailSides={facade:'Gevelzijde',free:'Vrije rand',left:'Linker kopkant',right:'Rechter kopkant'};
    (state.edgeDetails??[]).forEach((detail,index)=>{
      const prefix='Randdetail '+(index+1)+' ';
      properties.push(label(prefix+'type',detailTypes[detail.type]),label(prefix+'zijde',detailSides[detail.side]),
        length(prefix+'begin langs zijde',detail.start),length(prefix+'einde langs zijde',detail.end));
      if (detail.type!=='standard') properties.push(length(prefix+'breedte bovenzijde',detail.width),
        length(prefix+'hoogte bovenzijde',detail.height));
      if (detail.type.endsWith('-step')) properties.push(length(prefix+'breedte ondersprong',detail.underWidth),
        length(prefix+'extra dikte onderzijde',detail.underHeight));
    });
    if (model.sideBoreRings.length) {
      properties.push(property('Aantal horizontale zijboringen','IFCINTEGER',model.sideBoreRings.length),
        cutVolume('Uitsparingsvolume zijboringen',model.sideBoreVolumeM3));
      model.state.sideBores.forEach((b,index)=>{
        const prefix='Zijboring '+(index+1)+' ';
        properties.push(label(prefix+'vorm','Regelmatige zeskant met horizontale boven- en onderzijde'),
          label(prefix+'kopzijde',b.side==='left'?'Links':'Rechts'),length(prefix+'boordiepte',b.length),
          length(prefix+'hart Y',b.y),length(prefix+'hart Z',b.z),length(prefix+'maat over punten',b.diameter));
      });
    }
    if (state.facadeRebate) {
      properties.push(length('Breedte gevelsponning', state.rebateWidth), length('Diepte gevelsponning', state.rebateDepth),
        cutVolume('Uitsparingsvolume gevelsponning', model.rebateVolumeM3));
    }
    (state.openings??[]).forEach((opening,index)=>{
      if(opening.rebate!=='grate')return;
      const prefix='Sparing '+(index+1)+' roostersponning ';
      properties.push(length(prefix+'oplegbreedte',opening.rebateWidth),
        length(prefix+'verdieping',opening.rebateDepth),
        label(prefix+'status','Roosterafmeting en draagkracht uitwerken'));
    });
    if(model.grateRebateVolumeM3)properties.push(cutVolume('Uitsparingsvolume roostersponningen',model.grateRebateVolumeM3));
    if (channel !== 'none') {
      properties.push(length('Breedte langsgoot', state.channelWidth), length('Diepte langsgoot', state.channelDepth),
        length('Vrije rand tot buitenste gootlip', state.channelInset),
        cutVolume('Uitsparingsvolume langsgoot', model.channelVolumeM3));
    }
    if (state.ringGutter) {
      properties.push(length('Breedte ringgoot',state.ringWidth),length('Diepte ringgoot',state.ringDepth),
        length('Afstand ringgoot tot buitenrand',state.ringInset),
        cutVolume('Uitsparingsvolume ringgoot',model.ringGutterVolumeM3));
    }
    if (state.dripGroove) {
      properties.push(length('Breedte waterhol', state.dripWidth), length('Diepte waterhol', state.dripDepth),
        length('Vrije rand tot buitenste lip waterhol', state.dripInset),
        cutVolume('Uitsparingsvolume waterhol', model.dripVolumeM3));
    }
    const modeNames = {constant:'Constant', linear:'Lineair', reference:'Hi-Con referentiedoorsnede',custom:'Vrije bovendoorsnede op vlakke onderzijde'};
    const edgeNames = {none:'Geen', step:'Rechthoekige verdikking', bevel:'Schuine verdikking'};
    properties.push(label('Dikteverloop', modeNames[mode]));
    if (mode === 'constant') {
      const baseName = profile === 'none' ? 'Verticale plaatdikte' : 'Basisplaatdikte buiten randprofiel';
      properties.push(length(channel !== 'none' || state.dripGroove || state.facadeRebate ? 'Basisplaatdikte buiten randdetails' : baseName, state.thickness));
    }
    if (mode === 'linear') {
      properties.push(length('Basisdikte gevelzijde', state.thickness), length('Basisdikte vrije rand', state.freeThickness));
    }
    if (mode === 'reference') {
      properties.push(
        property('Bron referentiedoorsnede', 'IFCTEXT',
          quote('https://www.hi-con.com/media/jzod25co/hi-con-2000x2200x65-115-basis-isokorf.ifc')),
        label('Herkomst profiel', 'Maatgegevens op X = 1000 mm van betonlichaam #14918, geëxtrudeerd over de plaatlengte')
      );
    }
    properties.push(label('Randprofiel', mode === 'reference' ? 'Volgens referentiedoorsnede' : edgeNames[profile]));
    if (mode !== 'reference' && profile !== 'none') {
      properties.push(
        label('Zijde randprofiel', state.edgeSide === 'facade' ? 'Gevel' : 'Vrije rand'),
        length('Breedte randprofiel', state.edgeWidth),
        length('Extra dikte randprofiel', state.edgeDrop)
      );
    }
    const [nearDepth, farDepth] = model.endThicknessMm;
    if (nearDepth !== null) properties.push(length('Totale eindhoogte gevelzijde',nearDepth));
    if (farDepth !== null) properties.push(length('Totale eindhoogte vrije rand',farDepth));
    properties.push(length('Doorsnede A-A X',state.length/2),
      property('Aantal doorsnedecontouren','IFCINTEGER',model.sectionRings.length));
    function sectionProperties(ring,prefix) {
      for (const [axis,name] of ['Y','Z'].entries()) {
        const values=ring.map(point=>'IFCLENGTHMEASURE('+real(point[axis]/1000)+')');
        properties.push(add('IFCPROPERTYLISTVALUE(' + quote(prefix+name) + ',' +
          quote('Omtrek in elementcoördinaten, gekoppeld op puntvolgorde')+','+list(values)+',$)'));
      }
    }
    model.sectionGroups.forEach(({outer,holes},index)=>{
      const number=index+1, component=model.sectionGroups.length>1 ? number+' ' : '';
      sectionProperties(outer,'Doorsnede A-A '+component);
      if (holes.length) {
        properties.push(property('Aantal gaten doorsnede '+number,'IFCINTEGER',holes.length));
        holes.forEach((hole,i)=>sectionProperties(hole,'Doorsnede A-A '+number+' gat '+(i+1)+' '));
      }
    });
    if (state.upstand) {
      properties.push(length('Breedte gevelopstand', state.upstandWidth ?? 80), length('Hoogte gevelopstand', state.upstandHeight ?? 100));
    }
    function reservationLocation(name, point) {
      const values = point.map(axis => 'IFCLENGTHMEASURE(' + real(axis / 1000) + ')');
      return add('IFCPROPERTYLISTVALUE(' + quote(name) +
        ",'Lokale X, Y, Z ten opzichte van het elementnulpunt'," + list(values) + ',$)');
    }
    if (drainCount + railingCount > 0) {
      properties.push(label('Status reserveringen', 'Schematische posities voor coördinatie'));
    }
    if (model.reservations.drain) {
      properties.push(property('HWA-positie vanaf links', 'IFCRATIOMEASURE', real((state.drainPosition ?? 66)/100)));
      properties.push(reservationLocation('Positie HWA-reservering', model.reservations.drain));
    }
    model.reservations.railing.forEach((point, index) => {
      properties.push(reservationLocation('Positie hekwerkreservering ' + (index + 1), point));
    });
    relateProperties(10, propertySet(11, 'OpenPrecast_Ontwerp', properties));
    const volume = add("IFCQUANTITYVOLUME('NetVolume',$,$," + real(model.volumeM3) + ',$)');
    const weight = add("IFCQUANTITYWEIGHT('NetWeight','Indicatieve massa op basis van volume en dichtheid',$," + real(model.massKg) + ',$)');
    const grossArea=add("IFCQUANTITYAREA('GrossArea',$,$,"+real(model.areaM2)+',$)');
    const netArea=add("IFCQUANTITYAREA('NetArea',$,$,"+real(model.netAreaM2)+',$)');
    const quantities = add('IFCELEMENTQUANTITY(' + id(12) + ",$,'Qto_SlabBaseQuantities',$,$,(" +
      [volume,weight,grossArea,netArea].join(',')+'))');
    relateProperties(13, quantities);

    const bars=[],thermal=[],grates=[];
    for(const accessory of model.accessories??[]) {
      const mesh=closedMesh(accessory);
      const representation=add('IFCSHAPEREPRESENTATION('+body+",'Body','Tessellation',("+mesh+'))');
      const geometry=add('IFCPRODUCTDEFINITIONSHAPE($,$,('+representation+'))');
      if(accessory.kind==='rebar') {
        const diameter=accessory.diameter/1000;
        const bar=add('IFCREINFORCINGBAR('+id(2000+accessory.index)+',$,'+
          quote('Wapeningsstaaf '+accessory.index)+','+quote('Indicatieve rechte staaf; constructief te dimensioneren')+
          ','+quote('Rechte wapeningsstaaf')+','+place(storeyLocation)+','+geometry+','+quote('W'+accessory.index)+','+
          '$,'+real(diameter)+','+real(Math.PI*diameter*diameter/4)+','+real(accessory.length/1000)+',$,.PLAIN.)');
        bars.push(bar);
      } else if(accessory.kind==='isokorb') {
        const element=add('IFCDISCRETEACCESSORY('+id(3000+accessory.index)+',$,'+
          quote('Isokorf '+accessory.type+' module '+accessory.index)+','+
          quote('Schematische isolatiekern; geen fabrikantmodel of constructieve berekening')+','+
          quote('Thermische balkonverbinding')+','+place(storeyLocation)+','+geometry+','+
          quote('IK'+accessory.index)+',.USERDEFINED.)');
        thermal.push(element);
      } else if(accessory.kind==='grate') {
        const element=add('IFCDISCRETEACCESSORY('+id(5000+accessory.index)+',$,'+
          quote('Inlegrooster sparing '+accessory.opening)+','+
          quote('Schematisch stalen spijlenrooster; belasting en bevestiging door leverancier te toetsen')+','+
          quote('Rooster in roostersponning')+','+place(storeyLocation)+','+geometry+','+
          quote('RG'+accessory.index)+',.USERDEFINED.)');
        grates.push(element);
      }
    }
    if(bars.length) {
      const steel=add("IFCMATERIAL('metaal_staal_generiek',$,'steel')");
      add('IFCRELASSOCIATESMATERIAL('+id(4100)+',$,$,$,'+list(bars)+','+steel+')');
      const pset=propertySet(4101,'OpenPrecast_Wapening',[
        label('Status','Indicatief; constructeur controleert aantal, dekking en verankering'),
        length('Staafdiameter',state.barDiameter),length('Hartafstand',state.barSpacing),
        length('Nominale dekking',state.barCover)]);
      add('IFCRELDEFINESBYPROPERTIES('+id(4102)+',$,$,$,'+list(bars)+','+pset+')');
    }
    if(thermal.length) {
      const insulation=add("IFCMATERIAL('isolatie_generiek_generiek',$,'insulation')");
      add('IFCRELASSOCIATESMATERIAL('+id(4200)+',$,$,$,'+list(thermal)+','+insulation+')');
      const pset=propertySet(4201,'OpenPrecast_ThermischeVerbinding',[
        label('Productfamilie','Schöck Isokorf '+state.isokorbType),
        label('Status','Schematisch; fabrikant en constructeur bepalen het definitieve type'),
        length('Isolatiedikte',state.isokorbType.startsWith('XT')?120:80),
        length('Modulelengte',state.isokorbLength)]);
      add('IFCRELDEFINESBYPROPERTIES('+id(4202)+',$,$,$,'+list(thermal)+','+pset+')');
    }
    if(grates.length) {
      const steel=add("IFCMATERIAL('metaal_staal_generiek',$,'steel')");
      add('IFCRELASSOCIATESMATERIAL('+id(5100)+',$,$,$,'+list(grates)+','+steel+')');
      for(const [index,element] of grates.entries()) {
        const grate=model.grates[index];
        const pset=propertySet(5200+index,'OpenPrecast_Inlegrooster',[
          label('Status','Schematisch; leverancier toetst belasting, slipweerstand en bevestiging'),
          length('Roosterbreedte',grate.width),length('Roosterdiepte',grate.depth),
          length('Roosterhoogte',grate.height),length('Spijlafstand',grate.spacing),
          length('Spijldikte',grate.barWidth),length('Oplegging',grate.support),
          length('Inlegspeling',grate.clearance)]);
        add('IFCRELDEFINESBYPROPERTIES('+id(5300+index)+',$,$,$,('+element+'),'+pset+')');
      }
    }
    if(bars.length||thermal.length||grates.length) {
      add('IFCRELASSOCIATESCLASSIFICATION('+id(4301)+',$,$,$,'+list([...bars,...thermal,...grates])+','+group+')');
      add('IFCRELCONTAINEDINSPATIALSTRUCTURE('+id(4300)+',$,$,$,'+list([...bars,...thermal,...grates])+','+storey+')');
    }

    const timestamp = new Date().toISOString().slice(0, 19);
    return [
      'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION(('Coordination model'),'2;1');",
      'FILE_NAME(' + quote(mark + '.ifc') + ',' + quote(timestamp) + ",(''),(''),'Open Precast Concrete Studio','Open Precast Concrete Studio','');",
      "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...records, 'ENDSEC;', 'END-ISO-10303-21;', ''
    ].join('\r\n');
  }

  function exportIfcX(state, model, identity) {
    if (!uuidPattern.test(identity)) throw new Error('Het project mist een geldige elementidentiteit.');
    const bim = bimData(state);
    const path = identity;
    const faces = model.parts?.[0]?.faces ?? [];
    const points = [], indices = [];
    const pointIndex = new Map();
    for (const face of faces) {
      for (let i = 1; i + 1 < face.length; i++) {
        for (const point of [face[0], face[i], face[i + 1]]) {
          const key = point.join(',');
          let index = pointIndex.get(key);
          if (index === undefined) {
            index = points.length / 3;
            pointIndex.set(key, index);
            points.push(...point.map(value => value / 1000));
          }
          indices.push(index);
        }
      }
    }
    const source = {globalId: identity, Name: state.mark, ObjectType: bim.type,
      material: bim.material, classifications:[{code:bim.classification, system:'NL-SfB', name:bim.classificationName}],
      propertySets:{OpenPrecast_Ontwerp:{elementType:state['element-type'], shape:state.shape,
        lengthMm:state.length, depthMm:state.depth, thicknessMm:state.thickness,
        volumeM3:model.volumeM3, massKg:model.massKg, openings:(state.openings??[]).length,
        reinforcement:!!state.reinforcement, supplier:state.supplier ?? 'generic'}}};
    return {header:{id:'urn:openaec:open-precast-concrete-studio:'+identity,ifcxVersion:'ifcx_alpha',
      dataVersion:'0.13.4',author:'Open Precast Concrete Studio',timestamp:new Date().toISOString(),openaecSchema:'2026.52.0'},
      imports:[{uri:'https://ifcx.dev/@standards.buildingsmart.org/ifc/core/ifc@v5a.ifcx'},
        {uri:'https://ifcx.dev/@standards.buildingsmart.org/ifc/core/prop@v5a.ifcx'},
        {uri:'https://ifcx.dev/@openusd.org/usd@v1.ifcx'},
        {uri:'https://github.com/OpenAEC-Foundation/ifcx-schema/releases/download/v2026.52.0/openaec.ifcx'}],
      schemas:{'openaec::precast::element':{value:{dataType:'Object'}},'usd::usdgeom::mesh':{value:{dataType:'Object'}}},
      data:{[path]:{path,attributes:{'bsi::ifc::class':{code:'IfcSlab',uri:'https://identifier.buildingsmart.org/uri/buildingsmart/ifc/4.3/class/IfcSlab'},
        'bsi::ifc::prop::Name':state.mark,'openaec::precast::element':source,
        'usd::usdgeom::mesh':{points,faceVertexCounts:Array(indices.length/3).fill(3),faceVertexIndices:indices}}}}};
  }

  globalThis.PrecastIFC = Object.freeze({ newIdentity, bimData, export: exportIfc, exportIfcX });
})();
