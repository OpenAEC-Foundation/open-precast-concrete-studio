const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const project = require('../src/project.js');

function meshVolume(data) {
  const vertices = new Float32Array(data.bytes.buffer);
  let volume = 0;
  for (let i=0; i<data.triangles; i+=3) {
    const a=i*8, b=(i+1)*8, c=(i+2)*8;
    volume += (vertices[a]*(vertices[b+1]*vertices[c+2]-vertices[b+2]*vertices[c+1])
      +vertices[a+1]*(vertices[b+2]*vertices[c]-vertices[b]*vertices[c+2])
      +vertices[a+2]*(vertices[b]*vertices[c+1]-vertices[b+1]*vertices[c]))/6;
  }
  return volume;
}

(async () => {
  const {buildGpuMesh} = await import('../src/gpu-mesh.mjs');
  const samples = JSON.parse(fs.readFileSync(path.join(__dirname,'../research/praktijktoets/voorbeelden.json'),'utf8'));
  assert.equal(samples.length,838);
  let compared=0, refused=0, worst=0, worstId='';
  for (const sample of samples) {
    const state={...project.defaults,...sample.input,'element-type':sample.type,mark:sample.id};
    let model;
    try {model=project.validate(state);} catch {refused++;continue;}
    const data=buildGpuMesh(model);
    const error=Math.abs(meshVolume(data)-model.volumeM3);
    if(error>worst){worst=error;worstId=sample.id;}
    assert.ok(error<Math.max(1e-5,model.volumeM3*1e-5),`${sample.id}: ${error} m³`);
    compared++;
  }
  console.log(`Rust GPU mesh/IFC-geometrie: ${compared} van 838 bronvoorbeelden vergeleken, ${refused} geweigerd; grootste afwijking ${worst.toExponential(3)} m³ (${worstId}).`);
})().catch(error=>{console.error(error);process.exitCode=1;});
