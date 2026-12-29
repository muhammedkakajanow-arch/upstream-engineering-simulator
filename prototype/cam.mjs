process.env.VITEST='1';
const { stationTriangles } = await import('./tools/view_hints.mjs');
const { createRayScene } = await import('./tools/ray_scene.mjs');
const D = await import('./src/scene/offshore/deckPlaces.js');
const A=[-70,0,9]; const T = stationTriangles('platform'); const R = createRayScene(T);
const world=(p)=>p.map((v,i)=>v+A[i]);
for (const w of [0,1,2]) console.log('hold',w,D.holdAt(w).map((v)=>+v.toFixed(1)), [0.2,0.4,0.6,0.8].map((k)=>{const q=D.flightAt({heli:2,way:k,sock:w},0);return [q.x,q.y,q.z].map((v)=>+v.toFixed(0)).join('/')}).join(' '));
const phone={v:0.298,h:0.54}, desk={v:0.72,h:0.92};
function rate(name,wind,pos,target,ww,hh,pts){
  for (const [n,f] of [['phone',phone],['desk',desk]]) {
    const d=pos.map((v,i)=>v-target[i]), L=Math.hypot(...d), dist=Math.max(ww/2/Math.tan(f.h/2), hh/2/Math.tan(f.v/2)), c=target.map((v,i)=>v+d[i]/L*dist);
    const fw=d.map((v)=>-v/L), right=(()=>{const r=[-fw[2],0,fw[0]]; const l=Math.hypot(...r); return r.map((v)=>v/l)})(), up=[right[1]*fw[2]-right[2]*fw[1], right[2]*fw[0]-right[0]*fw[2], right[0]*fw[1]-right[1]*fw[0]];
    let hid=[],out=[],ax=[];
    for (const [k,p] of Object.entries(pts)) { const q=p.map((v,i)=>v-c[i]), z=q[0]*fw[0]+q[1]*fw[1]+q[2]*fw[2], x=(q[0]*right[0]+q[1]*right[1]+q[2]*right[2])/z, y=(q[0]*up[0]+q[1]*up[1]+q[2]*up[2])/z; const X=x/Math.tan(f.h/2), Y=y/Math.tan(f.v/2); ax.push(k+' '+X.toFixed(2)+','+Y.toFixed(2)); if (Math.abs(X)>1||Math.abs(Y)>1) out.push(k); const l=Math.hypot(...q); const wc=world(c); if (R.blocked(...wc, q[0]/l,q[1]/l,q[2]/l, l-0.6, 0.3)) hid.push(k); }
    console.log(name,wind,n,'cam',c.map((v)=>v.toFixed(0)).join(),'dist',dist.toFixed(0),'OUT',out.join('|')||'-','HID',hid.join('|')||'-', ax.join('  '));
  }
}
globalThis.rate=rate; globalThis.D=D;
const deck=(k)=>Object.fromEntries([0,90,180,270].map((a)=>['d'+a,[28.45+8*Math.cos(a*Math.PI/180),21.95,8*Math.sin(a*Math.PI/180)]]));
const L = await import('./src/scene/offshore/deckLesson.js');
const pts=(w,kind)=>({...deck(), H:[28.45,21.95,0], stand:[28.45,24.5,0], ...(kind?{o1:D.outAt(w)}:{hold:D.holdAt(w)}), ...Object.fromEntries([0.3,0.6,0.85].map((k)=>{const q=D.flightAt(kind?{heli:5,up:k,sock:w}:{heli:2,way:k,sock:w},0);return ['w'+k,[q.x,q.y+1.5,q.z]]}))});
for (const w of [0,1,2]) for (const kind of [0,1]) { const c=L.over(kind?D.outAt(w):D.holdAt(w),kind?28:34); rate(kind?'leaves':'comes',w,c.pos,c.target,c.w,c.h,pts(w,kind)); }
const V=L.VIEWS;
const crew={m1:[17.35,22.2,2.75],m2:[17.45,22.2,-4.65],h1:[17.35,21.3,2.75],h2:[17.45,21.3,-4.65],foam:[18.1,21.9,1.6]};
rate('crew','-',V.crew.pos,V.crew.target,V.crew.w,V.crew.h,crew);
