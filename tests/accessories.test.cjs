const test=require('node:test');
const assert=require('node:assert/strict');
const project=require('../src/project.js');

const opening={kind:'rect',x:1600,y:800,width:400,depth:300,
  rebate:'grate',rebateWidth:40,rebateDepth:20};
const state={...project.defaults,openings:[opening],reinforcement:true,isokorbType:'XT-K-E'};

test('roostersponning sluit in vier stroken aan en mindert het betonvolume exact',()=>{
  const plain=project.validate({...project.defaults,openings:[{kind:'rect',x:1600,y:800,width:400,depth:300}]});
  const model=project.validate(state);
  assert.equal(model.grateRebateRings.length,4);
  assert.ok(Math.abs(model.grateRebateVolumeM3-.001248)<1e-10);
  assert.ok(Math.abs(plain.volumeM3-model.volumeM3-.001248)<1e-10);
  assert.ok(model.sectionAt(1600).some(ring=>ring.some(([y,z])=>y===650&&Math.abs(z+29.75)<1e-8)));
  assert.equal(model.parts.length,1);
  assert.equal(model.isokorbModules.length,3);
  assert.ok(model.reinforcementBars.length>0);
  assert.equal(model.accessories.length,model.isokorbModules.length+model.reinforcementBars.length);
  const saved=project.encode(state,'00000000-0000-4000-8000-000000000123','');
  const reopened=project.decode(saved);
  assert.equal(reopened.state.openings[0].rebate,'grate');
  assert.equal(reopened.state.isokorbType,'XT-K-E');
  assert.equal(reopened.state.reinforcement,true);
  for(const bar of model.reinforcementBars) {
    const [a,b]=bar.axis===0?[bar.start[0],bar.end[0]]:[bar.start[1],bar.end[1]];
    const cross=bar.axis===0?bar.start[1]:bar.start[0];
    const lo=bar.axis===0?opening.x-opening.width/2-opening.rebateWidth:opening.y-opening.depth/2-opening.rebateWidth;
    const hi=bar.axis===0?opening.x+opening.width/2+opening.rebateWidth:opening.y+opening.depth/2+opening.rebateWidth;
    const transverseLo=bar.axis===0?opening.y-opening.depth/2-opening.rebateWidth:opening.x-opening.width/2-opening.rebateWidth;
    const transverseHi=bar.axis===0?opening.y+opening.depth/2+opening.rebateWidth:opening.x+opening.width/2+opening.rebateWidth;
    assert.ok(cross<=transverseLo||cross>=transverseHi||b<=lo||a>=hi,'staaf kruist roostersponning');
  }
});

test('sponning en thermische verbinding weigeren onmogelijke liggingen',()=>{
  assert.throws(()=>project.validate({...project.defaults,openings:[{...opening,x:220}]}),/volledige oplegrand/);
  assert.throws(()=>project.validate({...project.defaults,openings:[{...opening,kind:'round',diameter:300}]}),/rechthoekige sparing/);
  assert.throws(()=>project.validate({...project.defaults,isokorbType:'XT-K-E',isokorbCount:4}),/buiten de plaatlengte/);
  assert.throws(()=>project.validate({...project.defaults,isokorbType:'XT-K-E',support:'console'}),/koudebrugonderbreking/);
});
