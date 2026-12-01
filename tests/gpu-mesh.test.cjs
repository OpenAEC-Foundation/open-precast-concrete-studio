const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const project=require('../src/project.js');
globalThis.ClipperLib=require('../src/vendor/clipper.js');

const mesh=import('../src/gpu-mesh.mjs');
const sections=import('../src/section-box.mjs');
const caps=import('../src/section-caps.mjs');

function gpuVolume(data,count=data.triangles) {
  const f=new Float32Array(data.bytes.buffer);
  let volume=0;
  for(let i=0;i<count;i+=3) {
    const a=f.subarray(i*8,i*8+3),b=f.subarray((i+1)*8,(i+1)*8+3),c=f.subarray((i+2)*8,(i+2)*8+3);
    volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
  }
  return volume;
}
test('Rust GPU vertex mesh preserves volumes of representative IFC solids',async()=>{
  const {buildGpuMesh}=await mesh;
  for(const name of ['BP-VEBO-D01','BP-T01','Hoco-A01']) {
    const file=fs.readFileSync(path.join(__dirname,'../examples',name+'.opc.json'),'utf8');
    const state=project.decode(file,()=> '00000000-0000-4000-8000-000000000001').state;
    const model=project.validate(state),data=buildGpuMesh(model);
    assert.ok(data.triangles>0 && data.triangles%3===0,name);
    assert.ok(Math.abs(gpuVolume(data)-model.volumeM3)<1e-6,name+' volume');
  }
});
test('accessory triangles are separate from the concrete volume',async()=>{
  const {buildGpuMesh}=await mesh;
  const state={...project.defaults,reinforcement:true,isokorbType:'XT-K-E',
    openings:[{kind:'rect',x:1600,y:800,width:400,depth:300,
      rebate:'grate',rebateWidth:40,rebateDepth:20}]};
  const model=project.validate(state),data=buildGpuMesh(model);
  assert.ok(data.triangles>data.concreteTriangles);
  assert.ok(Math.abs(gpuVolume(data,data.concreteTriangles)-model.volumeM3)<1e-6);
});
test('section box closes the concrete cut without changing project volume',async()=>{
  const {buildGpuMesh}=await mesh;
  const {sectionAround,sectionSetFace}=await sections;
  const {sectionCaps}=await caps;
  const model=project.validate(project.defaults),data=buildGpuMesh(model);
  const box=sectionSetFace(sectionAround(data.bounds),0,'max',1.6);
  const section=sectionCaps(data,box);
  assert.ok(section.triangleVertices>0);
  assert.equal(section.triangleVertices%3,0);
  assert.equal(section.bytes.byteLength%32,0);
  const f=new Float32Array(section.bytes.buffer);
  let area=0;
  for(let i=0;i<section.triangleVertices;i+=3) {
    const a=i*8,b=(i+1)*8,c=(i+2)*8;
    if(Math.abs(f[a]-1.6)>1e-5 || Math.abs(f[b]-1.6)>1e-5 || Math.abs(f[c]-1.6)>1e-5)continue;
    area+=Math.abs((f[b+1]-f[a+1])*(f[c+2]-f[a+2])-(f[b+2]-f[a+2])*(f[c+1]-f[a+1]))/2;
  }
  assert.ok(Math.abs(area-.288)<1e-5,'filled cut area '+area);
  assert.ok(Math.abs(gpuVolume(data)-model.volumeM3)<1e-6);
});
