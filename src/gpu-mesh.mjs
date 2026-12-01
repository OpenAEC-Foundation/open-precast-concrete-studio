import earcut from './vendor/earcut.mjs';

const concrete = [187, 184, 176, 255];
const outline = [72, 76, 80, 255];
const stride = 32;
const key = p => p.map(v => Math.round(v * 1e5)).join(',');

function normal(points) {
  const n = [0,0,0];
  points.forEach((a,i) => {
    const b = points[(i+1)%points.length];
    n[0] += (a[1]-b[1])*(a[2]+b[2]);
    n[1] += (a[2]-b[2])*(a[0]+b[0]);
    n[2] += (a[0]-b[0])*(a[1]+b[1]);
  });
  const length = Math.hypot(...n);
  return length > 1e-10 ? n.map(v=>v/length) : null;
}

export function buildGpuMesh(model) {
  const triangles = [], lines = [], parts = [];
  let concreteTriangles=0;
  const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
  const concreteParts=model.parts.length;
  for (const [partIndex,part] of [...model.parts,...(model.accessories??[])].entries()) {
    const color=part.color??concrete;
    const start = triangles.length;
    const partMin = [Infinity,Infinity,Infinity], partMax = [-Infinity,-Infinity,-Infinity];
    const edges = new Map();
    for (const face of part.faces) {
      if (face.length < 3) continue;
      const n = normal(face);
      if (!n) continue;
      const dominant = n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs)));
      const pair = dominant === 0 ? [1,2] : dominant === 1 ? [0,2] : [0,1];
      const flat = face.flatMap(p => [p[pair[0]],p[pair[1]]]);
      const indices = earcut(flat);
      for (let i=0;i<indices.length;i+=3) {
        const points = [face[indices[i]],face[indices[i+1]],face[indices[i+2]]];
        const a = points[0], b = points[1], c = points[2];
        const cross = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
        const triNormal = [
          (b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),
          (b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]), cross
        ];
        if (Math.hypot(...triNormal) < 1e-10) continue;
        if (triNormal.reduce((sum,v,j)=>sum+v*n[j],0)<0) [points[1],points[2]]=[points[2],points[1]];
        for (const p of points) triangles.push({p,n,color});
      }
      face.forEach((p,i) => {
        const q = face[(i+1)%face.length];
        const a=key(p), b=key(q), edgeKey=a<b?a+'|'+b:b+'|'+a;
        const previous=edges.get(edgeKey);
        if (previous) {
          previous.count++;
          previous.coplanar &&= previous.n.every((v,j)=>Math.abs(v-n[j])<1e-6);
        }
        else edges.set(edgeKey,{p,q,n,count:1,coplanar:true});
        p.forEach((v,j) => {
          min[j]=Math.min(min[j],v); max[j]=Math.max(max[j],v);
          partMin[j]=Math.min(partMin[j],v); partMax[j]=Math.max(partMax[j],v);
        });
      });
    }
    const end = triangles.length;
    if (end === start) continue;
    parts.push({start,end,bounds:[...partMin,...partMax].map(v=>v/1000),color});
    if(partIndex===concreteParts-1) concreteTriangles=end;
    for (const edge of edges.values()) if (edge.count===1 || !edge.coplanar)
      lines.push({p:edge.p,n:edge.n,color:outline},{p:edge.q,n:edge.n,color:outline});
  }
  const vertices = [...triangles,...lines];
  const bytes = new Uint8Array(vertices.length*stride);
  const floats = new Float32Array(bytes.buffer);
  vertices.forEach(({p,n,color},i) => {
    floats.set(p.map(v=>v/1000),i*8);
    floats.set(n,i*8+3);
    bytes.set(color,i*stride+24);
  });
  return {bytes,triangles:triangles.length,concreteTriangles,
    bounds:vertices.length?[...min,...max].map(v=>v/1000):[0,0,0,0,0,0],parts,direction:{x:1,y:0}};
}
