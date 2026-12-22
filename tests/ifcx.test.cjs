const test = require('node:test');
const assert = require('node:assert/strict');
const project = require('../src/project.js');
require('../src/ifc.js');

const identity = 'c27020f4-b0d2-4e7e-aa0d-01b790adc137';
const release = version => 'https://github.com/OpenAEC-Foundation/ifcx-schema/releases/download/v' + version + '/openaec.ifcx';
const model = project.validate({...project.defaults,
  openings:[{kind:'rect',x:1600,y:800,width:400,depth:300}]});
const layer = PrecastIFC.exportIfcX(model.state,model,identity);

test('IFCX is een laag met één schemaversie en een lijst van knopen', () => {
  assert.deepEqual(Object.keys(layer),['header','imports','schemas','data']);
  assert.equal('openaecSchema' in layer.header,false);
  assert.deepEqual(layer.imports,[{uri:release('2026.52.1')}]);
  assert.deepEqual(layer.schemas,{});
  assert.ok(Array.isArray(layer.data));
  assert.equal(layer.data.length,1);
  assert.equal(layer.data[0].path,identity);
});

test('IFCX draagt de elementgegevens in de gedeelde begrippen over', () => {
  const {attributes} = layer.data[0], element = attributes['openaec::ifc4::element'];
  assert.equal('openaec::precast::element' in attributes,false);
  const guid = PrecastIFC.export(model.state,model,identity).match(/IFCSLAB\('([^']+)'/)[1];
  assert.equal(element.globalId,guid,'Zelfde element als in de IFC4-export');
  assert.deepEqual(attributes['openaec::material'],{name:element.material});
  assert.equal(attributes['bsi::ifc::prop::NetVolume'],model.volumeM3);
  const properties = element.propertySets.OpenPrecast_Ontwerp;
  assert.deepEqual(properties.lengthMm,{value:3200,unit:'MILLIMETRE'});
  assert.deepEqual(properties.volumeM3,{value:model.volumeM3,unit:'CUBIC_METRE'});
  for (const [name,property] of Object.entries(properties)) assert.notEqual(property.value,undefined,name);
});

test('IFCX-mesh heeft punten in meters en driehoeken met het betonvolume', () => {
  const {points,faceVertexIndices} = layer.data[0].attributes['usd::usdgeom::mesh'];
  assert.ok(points.every(point => point.length === 3 && point.every(Number.isFinite)));
  assert.equal(Math.max(...points.map(point => point[0])),3.2);
  assert.equal(faceVertexIndices.length % 3,0);
  let volume = 0;
  for (let i=0; i<faceVertexIndices.length; i+=3) {
    const [a,b,c] = faceVertexIndices.slice(i,i+3).map(index => points[index]);
    volume += (a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
  }
  assert.ok(Math.abs(volume-model.volumeM3) < 1e-9,volume+' m³');
});

test('schemaversie komt uit imports, bij oudere bestanden zo nodig uit de header', () => {
  const read = (imports,openaecSchema) => PrecastIFC.ifcxSchemaVersion(JSON.stringify(
    {header:{ifcxVersion:'ifcx_alpha',openaecSchema},imports:imports.map(uri => ({uri})),schemas:{},data:[]},null,2));
  const usd = 'https://ifcx.dev/@openusd.org/usd@v1.ifcx';
  assert.deepEqual(PrecastIFC.ifcxSchemaVersion(JSON.stringify(layer)),{version:'2026.52.1',conflict:undefined});
  assert.deepEqual(read([usd],'2026.52.0'),{version:'2026.52.0',conflict:undefined});
  assert.deepEqual(read([usd,release('2026.52.1')],'2026.52.0'),{version:'2026.52.1',conflict:'2026.52.0'});
  assert.deepEqual(read([usd]),{version:undefined,conflict:undefined});
  // Layout of version 0.13.4: data was an object and the element had its own definition.
  const old = {header:{id:'urn:openaec:open-precast-concrete-studio:'+identity,ifcxVersion:'ifcx_alpha',openaecSchema:'2026.52.0'},
    imports:[{uri:usd},{uri:release('2026.52.0')}],schemas:{'openaec::precast::element':{value:{dataType:'Object'}}},
    data:{[identity]:{path:identity,attributes:{'openaec::precast::element':{globalId:identity}}}}};
  assert.deepEqual(PrecastIFC.ifcxSchemaVersion(JSON.stringify(old,null,2)),{version:'2026.52.0',conflict:undefined});
});

test('oude ontwerpen en werkversies blijven bewerkbaar met vreemde IFCX-gegevens', () => {
  const fs = require('node:fs');
  for (const file of fs.readdirSync('examples').filter(x=>x.endsWith('.opc.json'))) {
    const source = fs.readFileSync('examples/'+file,'utf8');
    const decoded = project.decode(source,PrecastIFC.newIdentity);
    const text = PrecastIFC.writeDesign(source).replace('{','{"foreign":1.234567890123456789,');
    assert.equal(PrecastIFC.readDesign(text),source);
    assert.equal(PrecastIFC.writeDesign(source,text),text);
    const edited = JSON.stringify({...JSON.parse(source),unfinished:{depth:''}});
    const saved = PrecastIFC.writeDesign(edited,text);
    assert.ok(saved.includes('1.234567890123456789'));
    assert.equal(PrecastIFC.readDesign(saved),edited);
    assert.deepEqual(project.decode(PrecastIFC.readDesign(saved),PrecastIFC.newIdentity).state,decoded.state);
  }
});
