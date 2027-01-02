import{bR as Ct,bS as ne,R as Tt,bv as Ot,b as Rt,L as Dt,a as jt,bT as Mt,S as ve,c as Ge,C as Je,bU as it,M as K,u as bt,bV as kt,bW as Re,bX as ke,bY as Bt,bZ as we,b_ as W,b$ as le,c0 as je,c1 as re,h as ce,I as Me,y as Ue,l as ie,m as ot,Q as et,G as ue,p as Pt,aK as Fe,c2 as Se,c3 as ut,c4 as dt,T as Gt,c5 as Ne,c6 as De,c7 as st,E as tt,c8 as At,c9 as mt,ca as Ye,cb as Ut,cc as Ke,cd as $e,ce as at,B as nt,o as ht,cf as ct,w as Ht,cg as zt,ch as vt,d as He,ci as Wt,F as qe,b1 as Ft,bl as St,s as Vt,x as Xt,cj as Yt,ck as Kt,K as Zt,aN as Qt,N as Jt,k as ae,aP as eo,aA as to,cl as oo,bB as ao,bQ as no,aB as Ee,j as so,cm as ro,cn as io,co,cp as lo}from"./main-BYPPNwwM.js";import"./index-B6rbSv_H.js";const Ze={cols:4,files:["geology/rocks_color.jpg","geology/rocks_height.jpg"]};async function fo(e){const o=await Mt(kt(e));return createImageBitmap(new Blob([o],{type:"image/jpeg"}))}async function uo(e=512,o=4){const[f,a]=await Promise.all(Ze.files.map(fo)),v=f.width/Ze.cols,C=document.createElement("canvas");C.width=C.height=e;const F=C.getContext("2d",{willReadFrequently:!0}),S=ne.length,h=e*e*4,M=new Uint8Array(h*S);for(let l=0;l<S;l++){const P=[l%Ze.cols*v,Math.floor(l/Ze.cols)*v,v,v,0,0,e,e];F.drawImage(f,...P),M.set(F.getImageData(0,0,e,e).data,l*h),F.drawImage(a,...P);const y=F.getImageData(0,0,e,e).data;for(let I=0;I<h;I+=4)M[l*h+I+3]=y[I]}const d=document.createElement("canvas");d.width=768,d.height=576;const p=d.getContext("2d");p.imageSmoothingQuality="high",p.drawImage(f,0,0,d.width,d.height),f.close(),a.close();const q=new Ct(M,e,e,S);return q.format=Tt,q.colorSpace=Ot,q.wrapS=q.wrapT=Rt,q.minFilter=Dt,q.magFilter=jt,q.generateMipmaps=!0,q.anisotropy=o,q.needsUpdate=!0,{texture:q,small:d}}const We=`
const vec3 KEY = normalize(vec3(-0.46, 0.52, 0.72));
const vec3 FILL = normalize(vec3(0.75, 0.15, 0.5));
vec3 geoLight(vec3 c, vec3 n, vec3 v, float ao, float gloss) {
  float k = max(dot(n, KEY), 0.0), f = max(dot(n, FILL), 0.0);
  vec3 e = vec3(1.0, 0.95, 0.88) * 2.5 * k * mix(0.6, 1.0, ao) + vec3(0.62, 0.75, 1.0) * 0.42 * f;
  e += mix(vec3(0.36, 0.31, 0.27), vec3(0.62, 0.70, 0.82), n.y * 0.5 + 0.5) * 0.85 * ao;
  float s = pow(max(dot(n, normalize(KEY + v)), 0.0), mix(12.0, 90.0, gloss)) * gloss * 1.4 * k;
  return c * e * 0.47 + vec3(s) * ao;
}
// tilts the normal by the change of the relief over one pixel to the right and one up
vec3 geoTilt(vec3 p, vec3 n, float hx, float hy, float amount) {
  vec3 px = dFdx(p), py = dFdy(p);
  vec3 r1 = cross(py, n), r2 = cross(n, px);
  float det = dot(px, r1);
  return normalize(abs(det) * n - sign(det) * (hx * r1 + hy * r2) * amount);
}`,Ie=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;function lt(e,o=2964296,f=725013){const a=new ve({side:it,depthWrite:!1,uniforms:{a:{value:new Je(o)},b:{value:new Je(f)},size:{value:new Ge(1,1)}},vertexShader:"varying vec4 vP; void main() { vP = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = vP; }",fragmentShader:`uniform vec3 a; uniform vec3 b; varying vec4 vP;
      void main() { vec2 q = vP.xy / vP.w; float r = length(q * vec2(0.75, 0.9) - vec2(-0.1, 0.18)); gl_FragColor = vec4(mix(a, b, smoothstep(0.0, 1.25, r)), 1.0);
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5) - 0.5) / 255.0;
#include <colorspace_fragment>
}`}),v=new K(new bt(e,24,12),a);return v.name="backdrop",v.renderOrder=-1,v.frustumCulled=!1,v}const X=e=>{const o=Number(e).toPrecision(9).replace(/\.?0+$/,"");return/[.e]/.test(o)?o:o+".0"},pt=e=>`${X(e.height)} * exp(-((x - ${X(e.x)}) / ${X(e.width)}) * ((x - ${X(e.x)}) / ${X(e.width)})) * (1.0 - ${X(e.plunge)} * (y / ${X(W.y1)}) * (y / ${X(W.y1)}))`,mo=ne.map((e,o)=>o).filter(e=>e>Re),ho=`
float gUplift(float x, float y) { return ${pt(le.anticline)} + ${pt(le.syncline)}; }
float gUnconformity(float x, float y) { return ${X(je)} + 9.0 * sin(x * 0.006 + 1.0) + 5.0 * sin(x * 0.013 + y * 0.004); }
float gFaultX(float y, float d) { return ${X(re.x)} + ${X(re.strike)} * y + (d - ${X(je)}) / ${X(Math.tan(re.dip))}; }
// g: x east, y north, d depth. unit: index; s: metres down the pile of beds; along: metres along the bed;
// edge: metres to the nearest boundary of a unit; young: 1 above the unconformity
void geology(vec3 g, out int unit, out float s, out float along, out float edge, out float young) {
  float x = g.x, y = g.y, d = g.z, u = gUnconformity(x, y);
  along = x;
  edge = abs(d - u);
  if (d < u) {
    young = 1.0;
    s = d - x * 0.006;
    unit = ${Re-1};
${ne.slice(0,Re-1).map((e,o)=>Re-2-o).map(e=>`    { float b = ${X(ne[e].base)} + x * ${X(.006*e)} + 3.0 * sin(x * 0.009 + ${X(e*2)}); edge = min(edge, abs(d - b)); if (d < b) unit = ${e}; }`).join(`
`)}
    return;
  }
  young = 0.0;
  if (x > gFaultX(y, d)) { x -= ${X(re.dx)}; d -= ${X(re.dd)}; }
  along = x;
  s = d - ${X(je)} + gUplift(x, y);
  unit = ${Re};
${mo.map(e=>`  { float e = s - ${X(Bt[e])}; edge = min(edge, abs(e)); if (e >= 0.0) unit = ${e}; }`).join(`
`)}
}
// 0 none, 1 gas, 2 oil, 3 water
float gFluid(int unit, vec3 g) {
  if (unit != ${ke[we.unit]}) return 0.0;
  if (g.x > ${X(we.xMax)} || g.z > ${X(we.oilWater)}) return 3.0;
  return g.z < ${X(we.gasOil)} ? 1.0 : 2.0;
}`,$t={yellow:14721564,steel:5333102,green:6255440,white:14276818,blue:3105440},_e=(e,o,f)=>new ce(e,o,f);function qt(e){const o=[];e({bar:(S,h,M,d)=>{const p=h.clone().sub(S);o.push({p:S.clone().add(h).multiplyScalar(.5),q:new et().setFromUnitVectors(_e(0,1,0),p.clone().normalize()),s:_e(M,p.length(),M),color:d})},box:(S,h,M,d,p,q,l)=>o.push({p:_e(S,h,M),q:new et,s:_e(d,p,q),color:l}),v:_e});const v=new Me(new Ue(1,1,1),new ie({roughness:.55,metalness:.15}),o.length),C=new ot,F=new Je;return o.forEach((S,h)=>{v.setMatrixAt(h,C.compose(S.p,S.q,S.s)),v.setColorAt(h,F.setHex(S.color))}),v.frustumCulled=!1,v}const vo=()=>qt(({bar:e,box:o,v:f})=>{const{yellow:a,steel:v,green:C,white:F,blue:S}=$t,h=.62,M=.42,d=.12,p=4.4;for(const l of[-1,1])for(const P of[-1,1])e(f(l*.62,0,P*.55),f(l*.62,h,P*.55),.07,v),e(f(l*M,h,P*M),f(l*d,p,P*d),.05,a);const q=l=>M+(d-M)*(l-h)/(p-h);for(let l=0;l<6;l++){const P=h+(p-h)*l/6,y=h+(p-h)*(l+1)/6,I=q(P),A=q(y);for(const[u,g]of[[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]])e(f(u[0]*I,P,u[1]*I),f(g[0]*A,y,g[1]*A),.022,a),e(f(u[0]*A,y,u[1]*A),f(g[0]*A,y,g[1]*A),.022,a)}for(const l of[-.62,.62])e(f(l,0,-.55),f(l,h,.55),.035,v),e(f(l,0,.55),f(l,h,-.55),.035,v);o(0,h,0,1.6,.06,1.35,v),o(0,p+.05,0,.34,.1,.3,a),o(-.62,h+.2,.3,.3,.34,.4,F),o(.66,h+.2,-.3,.3,.34,.5,F),e(f(0,.02,0),f(0,3,0),.035,3752266),o(0,2.95,0,.16,.4,.16,S);for(let l=0;l<3;l++)o(-2.1-l*1.15,.17,.8,1.05,.3,.42,C);for(let l=0;l<2;l++)o(-2.2-l*1.2,.14,1.6,.7,.24,.3,S),o(-1.8-l*1.2,.16,1.6,.16,.3,.2,10824224);for(let l=0;l<4;l++)o(-2-l*.7,.2,-1,.55,.36,.3,l?a:F);for(let l=0;l<8;l++)e(f(1.6+l*.07,.12,.4),f(1.6+l*.07,.12,2),.035,4541783);e(f(.9,h,.9),f(1.8,.1,1),.09,a)}),J=50,be=(e,o,f,a=new ce)=>a.set(e/J,-f/J,-o/J),po=640,gt={whole:{pos:[-33,14,57],target:[-5,-22,-5],w:86,h:63},section:{pos:[-4,-22,74],target:[-5,-22,0],w:76,h:50},anticline:{pos:[-15,-13,41],target:[-9,-20,-1],w:37,h:31},syncline:{pos:[4,-15,40],target:[9.6,-22,-1],w:34,h:31},fault:{pos:[27,-14,40],target:[20,-22,-1],w:27,h:30},unconformity:{pos:[-14,0,32],target:[-5,-8,-1],w:36,h:20},trap:{pos:[-12,-15,27],target:[-9,-21,0],w:24,h:13},dome:{pos:[-34,14,34],target:[-6,-23,-8],w:77,h:52},well:{pos:[-20,-8,48],target:[-6,-16,0],w:24,h:38}},go={alluvium:.12,claystone:.14,conglomerate:.16,greyshale:.3,dunesand:.24,redmud:.26,limestone:.26,dolomite:.2,anhydrite:.12,reservoir:.24,blackshale:.3,basement:0};function xo(e,o,f){return new ve({defines:{...o&&{RICH:1},...f==="sea"&&{SEA_FLOOR:1}},uniforms:{rocks:{value:e},sel:{value:-1},dim:{value:0},fluids:{value:0},clock:{value:0},codes:{value:0},least:{value:0},bed:{value:ne.map(a=>go[a.id])}},vertexShader:`
      varying vec3 vP; varying vec3 vN;
      void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:`
      precision highp float; precision highp int; precision highp sampler2DArray;
      uniform sampler2DArray rocks; uniform float sel, dim, fluids, clock, codes, least; uniform float bed[${ne.length}];
      varying vec3 vP; varying vec3 vN;
      ${ho}
      ${We}
      void main() {
        vec3 n = normalize(vN);
        vec3 g = vec3(vP.x, -vP.z, -vP.y) * ${J.toFixed(1)};
        float top = smoothstep(0.35, 0.75, n.y);
        int unit; float s, along, edge, young;
        geology(g + vec3(0.0, 0.0, 0.8 * step(0.2, n.y)), unit, s, along, edge, young);
        if (top > 0.5) unit = max(unit, int(least)); // the mesh of the laid-bare bed is coarse and touches the bed that was taken off
        if (codes > 0.5) { gl_FragColor = vec4((float(unit) + 1.0) / 16.0, gFluid(unit, g) / 4.0, 0.0, 1.0); return; }
        bool massive = unit == ${ne.length-1};
        float side = step(0.7, abs(n.x));
        vec2 q = mix(vec2(along, massive ? g.z : s), vec2(g.y, massive ? g.z : s), side);
        q = mix(q, vec2(g.x, g.y), step(0.5, top));
        float layer = float(unit);
        vec4 a = texture(rocks, vec3(q / 125.0, layer));
        vec3 c = a.rgb;
        float h = a.a;
        float px = max(fwidth(g.x) + fwidth(g.y) + fwidth(g.z), 0.01) * 0.6;
        float line = (1.0 - top) * (1.0 - smoothstep(1.4 * px, 2.6 * px + 1.5, edge));
        #ifdef RICH
          vec4 b = texture(rocks, vec3(q / 517.0 + 0.31, layer));
          c *= 0.62 + 0.75 * dot(b.rgb, vec3(0.333)) / max(0.18, dot(c, vec3(0.333))) * 0.5 + 0.1 * b.a;
          h += 0.35 * b.a;
          float slow = texture(rocks, vec3(g.xy / 2300.0 + g.z / 3100.0, 0.0)).a + texture(rocks, vec3(g.yz / 1700.0 + g.x / 1500.0, 1.0)).a;
          c *= 0.80 + 0.36 * slow * 0.5 + 0.1 * a.a;
        #endif
        if (unit == 0 && top > 0.5) { // the ground: sand, tracks, the levelled pad below the rig; or the sea floor
          vec2 w = g.xy - vec2(${at.x.toFixed(1)}, 26.0);
          float wind = texture(rocks, vec3(g.xy / vec2(900.0, 390.0), 4.0)).a;
          #ifdef SEA_FLOOR
          c = mix(c, vec3(0.42, 0.37, 0.27) * (0.75 + 0.5 * a.a), 0.6) * (0.7 + 0.4 * wind + 0.09 * sin(g.x * 0.11 + 2.5 * sin(g.y * 0.021)));
          #else
          c = mix(c, vec3(0.47, 0.35, 0.23) * (0.75 + 0.5 * a.a), 0.55) * (0.72 + 0.5 * wind);
          vec2 e = abs(w - vec2(-45.0, 0.0)) - vec2(225.0, 120.0);
          float pad = 1.0 - smoothstep(-6.0, 6.0, max(e.x, e.y));
          float road = 1.0 - smoothstep(9.0, 16.0, abs(w.y - 60.0 - 40.0 * sin((g.x + 200.0) * 0.004) * step(0.0, w.x)));
          c = mix(c, vec3(0.50, 0.45, 0.38) * (0.7 + 0.5 * a.a), max(pad, road * step(0.0, w.x)) * 0.8);
          #endif
          line = 0.0;
        }
        // single beds inside a unit: harder and softer, lighter and darker
        float wide = texture(rocks, vec3(along / 5200.0, s / 610.0, 3.0)).a, thin = texture(rocks, vec3(along / 2900.0 + 0.4, s / 170.0, 3.0)).a;
        float beds = (wide - 0.55) * 1.6 + (thin - 0.55) * 1.1;
        c *= 1.0 + beds * bed[unit] * 2.2 * (1.0 - top);
        h += beds * bed[unit] * 2.6 * (1.0 - top);
        #ifdef RICH
          // relief from two neighbouring samples: smoother than derivatives of the finished value
          vec2 qx = dFdx(q), qy = dFdy(q);
          float hx = texture(rocks, vec3((q + qx) / 125.0, layer)).a - a.a, hy = texture(rocks, vec3((q + qy) / 125.0, layer)).a - a.a;
          n = geoTilt(vP, n, hx, hy, 0.12);
        #endif
        c *= 1.0 - 0.62 * line;
        if (young < 0.5) {
          float f = abs(g.x - gFaultX(g.y, g.z)) * ${Math.sin(re.dip).toFixed(4)};
          float gouge = 1.0 - smoothstep(5.0, 11.0 + px, f);
          c = mix(c, vec3(0.33, 0.28, 0.24) * (0.5 + 0.9 * a.a), 0.75 * gouge * (1.0 - top * 0.6));
          c *= 1.0 - 0.75 * (1.0 - smoothstep(1.6 * px, 2.8 * px + 1.0, f));
        }
        if (fluids > 0.0) {
          float k = gFluid(unit, g);
          vec3 tint = k < 0.5 ? c : k < 1.5 ? vec3(0.95, 0.30, 0.16) : k < 2.5 ? vec3(0.10, 0.42, 0.13) : vec3(0.12, 0.36, 0.72);
          c = mix(c, tint * (0.35 + 1.1 * a.a), k < 0.5 ? 0.0 : 0.62 * fluids);
          if (k > 0.5 && g.x < ${we.xMax.toFixed(1)}) c *= 1.0 - 0.5 * fluids * (1.0 - smoothstep(px, 2.0 * px, min(abs(g.z - ${we.gasOil.toFixed(1)}), abs(g.z - ${we.oilWater.toFixed(1)}))));
        }
        float mine = sel < -0.5 ? 0.0 : 1.0 - step(0.5, abs(sel - layer));
        if (sel > -0.5) {
          float grey = dot(c, vec3(0.3, 0.5, 0.2));
          c = mix(mix(vec3(grey), c, 0.35) * 0.42, c * (1.12 + 0.07 * sin(clock * 3.0)), mine);
        }
        c *= 1.0 - dim;
        float ao = mix(0.55, 1.0, smoothstep(0.1, 0.75, a.a));
        ao *= mix(1.0, 0.72, smoothstep(-34.0, -46.0, vP.y) * (1.0 - top));
        vec3 v = normalize(cameraPosition - vP);
        vec3 lit = geoLight(c, n, v, ao, massive || unit == ${ke.anhydrite} ? 0.35 : 0.08);
        gl_FragColor = vec4(lit, 1.0);
        ${Ie}
      }`})}function wo(e,o){const f=(e+1)*(o+1),a=(e+1)*2,v=(o+1)*2,C=f+a*2+v*2,F=new Float32Array(C*3),S=new Float32Array(C*3),h=[],M=(u,g)=>g*(e+1)+u;for(let u=0;u<o;u++)for(let g=0;g<e;g++)h.push(M(g,u),M(g+1,u),M(g,u+1),M(g+1,u),M(g+1,u+1),M(g,u+1));const d=(u,g,_)=>{for(let O=0;O<g;O++){const z=u+O*2;h.push(..._?[z,z+2,z+1,z+2,z+3,z+1]:[z,z+1,z+2,z+2,z+1,z+3])}},p=f,q=p+a,l=q+a,P=l+v;d(p,e,!1),d(q,e,!0),d(l,o,!0),d(P,o,!1);const y=new nt;y.setAttribute("position",new ht(F,3).setUsage(ct)),y.setAttribute("normal",new ht(S,3).setUsage(ct)),y.setIndex(h);const I=[[p,a,0,1],[q,a,0,-1],[l,v,-1,0],[P,v,1,0]];for(const[u,g,_,O]of I)for(let z=0;z<g;z++)S.set([_,0,O],(u+z)*3);const A=u=>W.x0+(W.x1-W.x0)*u/e;return y.userData.shape=(u,g)=>{const _=i=>g+(W.y1-g)*i/o,O=(i,n,s,m)=>{F[i*3]=n/J,F[i*3+1]=-m/J,F[i*3+2]=-s/J},z=new Float32Array(f);for(let i=0;i<=o;i++)for(let n=0;n<=e;n++)z[M(n,i)]=Math.min(W.depth-5,u(A(n),_(i))),O(M(n,i),A(n),_(i),z[M(n,i)]);const U=(W.x1-W.x0)/e,R=(W.y1-g)/o;for(let i=0;i<=o;i++)for(let n=0;n<=e;n++){const s=Math.max(0,n-1),m=Math.min(e,n+1),b=Math.max(0,i-1),w=Math.min(o,i+1),N=(z[M(m,i)]-z[M(s,i)])/((m-s)*U),j=(z[M(n,w)]-z[M(n,b)])/((w-b)*R),H=Math.hypot(N,j,1);S.set([N/H,1/H,-j/H],M(n,i)*3)}for(let i=0;i<=e;i++)for(const[n,s]of[[p,0],[q,o]])O(n+i*2,A(i),_(s),z[M(i,s)]),O(n+i*2+1,A(i),_(s),W.depth);for(let i=0;i<=o;i++)for(const[n,s]of[[l,0],[P,e]])O(n+i*2,A(s),_(i),z[M(s,i)]),O(n+i*2+1,A(s),_(i),W.depth);y.attributes.position.needsUpdate=y.attributes.normal.needsUpdate=!0,y.computeBoundingSphere(),y.computeBoundingBox()},y}class Qe extends zt{constructor(o,f,a=De){super(),this.a=o,this.b=f,this.path=a}getPoint(o,f=new ce){const a=this.path(this.a+(this.b-this.a)*o);return be(a.x,a.y-7,a.d,f)}}const ye=(e,o={})=>new Ht({color:e,toneMapped:!1,...o});class xt extends zt{constructor(o){super(),this.pts=o}getPoint(o,f=new ce){const a=o*(this.pts.length-1),v=Math.min(this.pts.length-2,Math.floor(a));return f.lerpVectors(this.pts[v],this.pts[v+1],a-v)}}const yo=(e,o)=>{const f=Math.hypot((e-at.x+45)/2,o-26);return-Math.min(1,Math.max(0,(f-150)/260))*(7+5*Math.sin(e*.011+o*.004)+4*Math.sin(e*.027-o*.013))},Mo=()=>({top:vo(),at:[at.x,26],ground:"land",extras:[],relief:yo,shape(){},update(){}});function bo({rocks:e,rich:o=!0,cells:f=[128,32],place:a=Mo()}){const v=new ue;v.name="geoBlock";const C=xo(e,o,a.ground),F=C.uniforms,S=wo(...f),h=new K(S,C);h.name="block",v.add(h,lt(220));const M=new K(new Pt(190,120).rotateX(-Math.PI/2),new ve({transparent:!0,depthWrite:!1,vertexShader:"varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:"varying vec2 q; void main() { vec2 e = max(abs(q) - vec2(31.0, 8.0), 0.0); float s = exp(-length(e) * 0.17); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.75 * s); }"}));M.position.set(0,-2300/J-.02,-9),v.add(M);const d=a.top;d.position.copy(be(...a.at,0)),v.add(d,...a.extras);const p=new ue,q=[];for(let r=0;r<=W.depth;r+=100)q.push(r);const l=ye(14673642),P=W.x0/J-.7,y=new Me(new Ue(1,1,1),l,q.length+1),I=new ot;y.setMatrixAt(0,I.makeScale(.07,W.depth/J,.07).setPosition(P,-2300/J/2,0)),q.forEach((r,x)=>{const k=r%500?.45:1.05;y.setMatrixAt(x+1,I.makeScale(k,r%500?.05:.09,.07).setPosition(P-k/2,-r/J,0))}),p.add(y),v.add(p);const A=new ue,u=300,g=10,_=new K(new Fe(new Qe(0,Se),u,.15,g),new ie({color:15330800,metalness:.55,roughness:.3,emissive:3884624})),O=new K(new Fe(new Qe(0,Se),u,.24,g),ye(790806,{side:it})),z=new Me(new bt(.13,8,6),ye(16769162),60);{const r=new Qe(0,Se,ut);for(let x=0;x<60;x++){const k=r.getPoint((x+.5)/60);z.setMatrixAt(x,I.makeTranslation(k.x,k.y,k.z))}}const U=new K(new dt(.4,.75,12).rotateX(Math.PI),new ie({color:16756768,emissive:8014336,metalness:.4,roughness:.4})),R=new Me(new Gt(.33,.07,6,20).rotateX(Math.PI/2),ye(16765527),Ne.length-1);Ne.slice(1).forEach((r,x)=>{const k=De(r.from),L=be(k.x,k.y-7,k.d);I.makeRotationZ(-k.inc),I.setPosition(L),R.setMatrixAt(x,I)}),R.count=0;const i=new K(new Fe(new Qe(0,st),140,.27,g),new ie({color:7316420,metalness:.5,roughness:.42,emissive:1323071})),n=new K(new tt(.3,.44,.34,14),new ie({color:7316420,metalness:.5,roughness:.42,emissive:1323071}));{const r=De(st);be(r.x,r.y-7,r.d,n.position),n.rotation.z=-r.inc}const s=new K(new tt(.23,.23,1.5,12).translate(0,.95,0),new ie({color:5069160,metalness:.7,roughness:.4,emissive:1119771}));z.frustumCulled=R.frustumCulled=!1,A.add(O,_,i,n,s,z,U,R),v.add(A);const m=new ue;v.add(m);const b={axis:16777215,bed:16765527,move:16738877,contact:10477823},w={level:0,shown:0,from:null,cut:0,unit:-1,structure:null,md:0,clock:0,sel:0,fluid:0,fluidTo:0},N=(r,x)=>be(r,w.cut-4,x);function j(r,x,k=.09,L=!1){const D=new xt(r),E=Math.max(2,r.length*2);if(!L){m.add(new K(new Fe(D,E,k,6),ye(x)),new K(new Fe(D,E,k*1.7,6),ye(790806,{side:it})));return}const G=r[0].distanceTo(r[r.length-1]),Q=Math.max(3,Math.round(G/1.5));for(let V=0;V<Q;V++)m.add(new K(new Fe(new xt([D.getPoint(V/Q),D.getPoint((V+.6)/Q)]),1,k,6),ye(x)))}function H(r,x,k){const L=x.clone().sub(r),D=L.length();j([r,r.clone().addScaledVector(L,1-.9/D)],k,.13);const E=new K(new dt(.42,1.05,14),ye(k));E.position.copy(x).addScaledVector(L.normalize(),-.5),E.quaternion.setFromUnitVectors(new ce(0,1,0),L),m.add(E)}function Z(r,x,k,L,D){let E=[];const G=()=>{E.length>1&&j(E,L,D),E=[]};let Q=null;for(let V=x;V<=k;V+=16){const ee=vt(r,V,w.cut);(ee===null||ee>W.depth||Q!==null&&Math.abs(ee-Q)>90)&&G(),Q=ee,ee!==null&&ee<W.depth&&E.push(N(V,ee))}G()}function Y(){for(const E of m.children)E.geometry.dispose(),E.material.dispose();m.clear();const r=w.cut,x=w.structure;if(!x||w.level>0)return;const k=le.anticline,L=ke.reservoir,D=ke.limestone;if(x==="anticline"||x==="syncline"){const E=le[x];j([N(E.x,120),N(E.x,2240)],b.axis,.075,!0);const[G,Q]=x==="anticline"?[-1350,60]:[-60,800];Z(D,G,Q,b.bed,.1),Z(L,G,Q,b.bed,.1);const V=x==="anticline"?1:-1;for(const ee of[-1,1]){const ze=E.x+ee*E.width*.45,pe=E.x+ee*E.width*.85,Ve=ke.dunesand+1,Xe=ft=>(vt(Ve,ft,r)??Ke(ft,r)+90)+65;H(...V>0?[N(ze,Xe(ze)),N(pe,Xe(pe))]:[N(pe,Xe(pe)),N(ze,Xe(ze))],b.move)}}if(x==="fault"){const E=ee=>N($e(r,ee),ee);j([E(Ke($e(r,je),r)),E(Math.min(2290,je+(W.x1-re.x-re.strike*r)*Math.tan(re.dip)))],b.move,.12);const G=Math.cos(re.dip),Q=Math.sin(re.dip),V=(ee,ze,pe)=>{const Ve=$e(r,ee)+ze;H(N(Ve-pe*G*95,ee-pe*Q*95),N(Ve+pe*G*95,ee+pe*Q*95),b.axis)};V(1180,120,1),V(1180,-120,-1),Z(D,380,1590,b.bed,.1),Z(L,380,1590,b.bed,.1)}if(x==="unconformity"){const E=[];for(let G=W.x0;G<=W.x1;G+=20)E.push(N(G,Ke(G,r)));j(E,b.bed,.11);for(const G of[ke.dunesand,ke.redmud])Z(G,-1e3,100,b.axis,.06)}if(x==="trap"){Z(L,-1100,200,b.axis,.08);for(const E of[we.gasOil,we.oilWater]){let G=null,Q=null;for(let V=k.x-700;V<k.x+700;V+=4)Ye(V,r,E)===L&&(G===null&&(G=V),Q=V);G!==null&&j([N(G,E),N(Q,E)],b.contact,.07)}}}const te=(r,x,k)=>r===0?a.relief(x,k):mt(r,x,k);let t=0;function c(){F.least.value=Math.floor(t+1e-6);const r=Math.floor(t),x=t-r,k=x*x*(3-2*x);S.userData.shape(k>0?(L,D)=>te(r,L,D)*(1-k)+te(r+1,L,D)*k:(L,D)=>te(r,L,D),w.cut),d.visible=t<.02&&w.cut<30,a.shape(w.cut,t)}function $(r){w.md=Math.max(0,Math.min(Se,r));const x=Math.round(w.md/Se*u)*g*6;_.geometry.setDrawRange(0,x),O.geometry.setDrawRange(0,x);const k=De(w.md);be(k.x,k.y-7,k.d,U.position),U.rotation.z=s.rotation.z=-k.inc,s.position.copy(U.position),s.visible=w.md>60,i.visible=n.visible=w.md>st+1,R.count=Ne.filter(L=>L.from>0&&L.from<=w.md).length}c(),$(Se);const B=new At;return{group:v,state:w,setLevel(r,x=!1){w.level=Math.max(0,Math.min(ne.length-1,r)),x&&(t=w.level,c()),Y()},setCut(r){w.cut=Math.max(0,Math.min(po,r)),c(),Y()},setUnit(r){w.unit=r,F.sel.value=r},setStructure(r){w.structure=r,w.fluidTo=r==="trap"?1:0,Y()},tags(){const r=w.structure,x=w.cut;return!r||w.level>0?[]:{anticline:[["tag",le.anticline.x,560]],syncline:[["tag",le.syncline.x,780]],fault:[["tag",$e(x,560),560],["down",$e(x,900)+260,860],["up",$e(x,1400)-330,1500]],unconformity:[["tag",-900,Ke(-900,x)+4]],trap:[["seal",le.anticline.x-20,950],["gas",le.anticline.x-75,1036],["liquid",le.anticline.x+110,1104],["water",le.anticline.x+330,1190]]}[r].map(([L,D,E])=>({key:L,pos:[D/J,-E/J,-(x-6)/J]}))},setMd:$,showWell(r){A.visible=r},pointAt:(r,x=!1)=>{const k=(x?ut:De)(r);return be(k.x,k.y-7,k.d).toArray()},pick(r,x){B.set(r,x);const k=B.intersectObject(h)[0];if(!k)return null;const L={x:k.point.x*J,y:-k.point.z*J,d:-k.point.y*J+(k.face.normal.y>.2?1:0)};return{...L,unit:Ye(L.x,L.y,L.d),hanging:Ut(L.x,L.y,L.d)}},column(r){const x=[];let k=mt(w.level,r,w.cut),L=Ye(r,w.cut,k+1);for(let D=k+8;D<=W.depth;D+=8){const E=D>=W.depth-8?-2:Ye(r,w.cut,D);E!==L&&(x.push({i:L,x:r,from:k,to:D,d:(k+D)/2}),L=E,k=D)}return x},codes(r){F.codes.value=r?1:0,v.children.forEach(x=>{x!==h&&(x.visible=!r)})},update(r){if(a.update(r),w.clock+=r,F.clock.value=w.clock,t!==w.level){const x=r*Math.max(2.2,Math.abs(w.level-t)*3);t=t<w.level?Math.min(w.level,t+x):Math.max(w.level,t-x),c()}F.fluids.value!==w.fluidTo&&(F.fluids.value=w.fluidTo>F.fluids.value?Math.min(1,F.fluids.value+r*1.6):Math.max(0,F.fluids.value-r*3)),U.rotation.y+=r*4},dispose(){S.dispose(),C.dispose()}}}const ko=`
  float sHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float sNoise(vec3 p) {
    vec3 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f);
    return mix(mix(mix(sHash(i), sHash(i + vec3(1, 0, 0)), f.x), mix(sHash(i + vec3(0, 1, 0)), sHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(sHash(i + vec3(0, 0, 1)), sHash(i + vec3(1, 0, 1)), f.x), mix(sHash(i + vec3(0, 1, 1)), sHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;function Nt(e,o,f,a){return e.onBeforeCompile=v=>{v.vertexShader=v.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vAt, vFace; varying float vPart;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vAt = position; vFace = normal; vPart = 0.0;
`+f),v.fragmentShader=v.fragmentShader.replace("#include <common>",`#include <common>
varying vec3 vAt, vFace; varying float vPart; float geoMetal = 1.0;`+ko).replace("#include <metalnessmap_fragment>",`#include <metalnessmap_fragment>
metalnessFactor *= geoMetal;`).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
`+a)},e.customProgramCacheKey=()=>"geo-"+o,e}function Po(e){return Nt(e,"wood",`
    #ifdef USE_INSTANCING
      vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vAt = position * size; vPart = instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 5.3 + instanceMatrix[3].y;
      if (size.z > size.x) { vAt = vAt.zyx; vFace = vFace.zyx; }
    #endif`,`
    {
      vec3 q = vAt + vec3(vPart * 7.0, vPart * 3.0, 0.0);
      float cut = step(0.6, abs(vFace.x));                              // the end of a board: rings, darker
      float bend = sNoise(vec3(q.x * 0.55, q.yz * 2.2)) + 0.35 * sNoise(vec3(q.x * 1.7, q.yz * 6.0));
      float ring = 0.5 + 0.5 * sin((q.y * 1.3 + q.z) * mix(44.0, 60.0, cut) + bend * 11.0);
      float fibre = sNoise(vec3(q.x * 3.0, q.yz * 95.0));
      float knot = smoothstep(0.80, 0.93, sNoise(vec3(q.x * 1.25, q.yz * 3.4 + 9.0))) * (1.0 - cut);
      float tone = 0.74 + 0.30 * ring * ring + 0.20 * (fibre - 0.5) - 0.42 * knot - 0.26 * cut;
      tone *= 0.84 + 0.28 * sNoise(q * 1.4 + 4.0);                      // stained by water and mud
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.34))) * vec3(1.06, 1.0, 0.92), 0.30) * tone;
      roughnessFactor = clamp(roughnessFactor + 0.12 * (0.5 - ring), 0.55, 1.0);
    }`)}function Lt(e){return Nt(e,"steel","",`
    {
      float around = atan(vAt.x, vAt.z), out1 = length(vAt.xz);
      float score = sNoise(vec3(around * 1.6, vAt.y * 74.0, out1 * 3.0)) * 0.6 + sNoise(vec3(around * 4.0, vAt.y * 190.0, 5.0)) * 0.4;
      float side = smoothstep(0.85, 0.35, abs(vFace.y));                // faces that rub on the wall
      float patchy = sNoise(vAt * 4.2) * 0.65 + sNoise(vAt * 11.0) * 0.35;
      vec3 m = vAt * vec3(3.1, 0.9, 3.1) + 7.0;                          // the mud flows upwards and leaves streaks
      float mud = smoothstep(0.50, 0.86, sNoise(m) * 0.45 + sNoise(m * 2.7) * 0.25 + sNoise(m * 7.3) * 0.17 + sNoise(m * 21.0) * 0.13);
      float bright = 0.80 + 0.34 * patchy + side * 0.44 * (score - 0.5);
      diffuseColor.rgb = mix(diffuseColor.rgb * bright, vec3(0.105, 0.094, 0.080), 0.75 * mud);
      roughnessFactor = clamp(mix(roughnessFactor + 0.34 * (0.5 - patchy) + side * 0.30 * (0.5 - score), 0.92, mud), 0.24, 1.0);
      geoMetal = 1.0 - 0.85 * mud;
    }`)}const oe=1.55,Ce=64*Math.PI/180,Ao={front:{pos:[3.6,2.6,13.4],target:[0,1.2,0],w:7,h:8.2},close:{pos:[3,.6,7.2],target:[0,.5,0],w:4.6,h:5.2},bottom:{pos:[2.6,6.4,8.2],target:[0,.7,-.4],w:6.4,h:6}},zo=8.5,It=.62,Be=15,fe=-9,Pe=13,Fo={alluvium:1,claystone:.55,conglomerate:.35,greyshale:.6,dunesand:.14,redmud:.4,limestone:.05,dolomite:.05,anhydrite:.1,reservoir:.12,blackshale:.7,basement:.02};function Ae(e,o){const f=Math.min(1,o/oe);if(e==="cone")return .13*(1-Math.min(1,f/.2))+.03+Math.max(0,f-.9)*1.6;const a=f*1.5;return a<.82?.3*(1-a/.82)**1.35:.8*(1-Math.sqrt(Math.max(0,1-((a-.82)/.69)**2)))}const de=5,wt=`
  uniform float md, layers[${de}], limits[${de}], tilts[${de}], wash[${ne.length}];
  uniform int count;
  // p: scene units, y = 0 at the lowest point of the hole; down: metres below that point
  int slot(vec3 p) {
    float down = -p.y * 0.1; int k = 0;
    for (int i = 1; i < ${de}; i++) { if (i >= count) break; float w = 0.012 * sin(p.x * 1.9 + limits[i] * 31.0) + 0.006 * sin(p.x * 5.3 + p.z * 3.1); if (down - p.x * 0.1 * tan(tilts[i]) + w > limits[i]) k = i; }
    return k;
  }
  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  float wave(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
  float holeRadius(vec3 p, float turn) {
    float m = md - p.y * 0.1, w = wash[int(layers[slot(vec3(0.0, p.y, 0.0))])];
    float later = smoothstep(2.2, 7.5, p.y);
    return ${oe.toFixed(3)} + later * w * (0.10 + 0.62 * wave(m * 5.0) * wave(m * 1.7 + 3.0) + 0.10 * sin(turn * 3.0 + m * 9.0));
  }`;function So(e,o){return new ve({side:He,defines:o?{RICH:1}:{},uniforms:{rocks:{value:e},md:{value:0},mdT:{value:0},count:{value:1},cone:{value:0},turn:{value:0},fresh:{value:1},lift:{value:0},layers:{value:new Array(de).fill(0)},limits:{value:new Array(de).fill(0)},tilts:{value:new Array(de).fill(0)},wash:{value:ne.map(f=>Fo[f.id])}},vertexShader:`
      precision highp float; precision highp int;
      attribute float part, edge; varying vec3 vP; varying vec3 vN; varying float vPart;
      ${wt}
      void main() {
        vec3 p = position; vPart = part; vN = normal;
        if (edge > 0.5) { float a = atan(p.x, p.z), r = holeRadius(p, a); p.x = sin(a) * r; p.z = cos(a) * r; }
        vP = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,fragmentShader:`
      precision highp float; precision highp int; precision highp sampler2DArray;
      uniform sampler2DArray rocks; uniform float mdT, cone, turn, fresh, lift;
      varying vec3 vP; varying vec3 vN; varying float vPart;
      ${wt}
      ${We}
      vec4 rockAt(vec2 q, float layer) { return texture(rocks, vec3(q / ${It.toFixed(2)}, layer)); }
      void main() {
        vec3 p = vP, n = normalize(vN); // points out of the rock on every surface
        int k = slot(p); float layer = layers[k], t = layer > ${(ne.length-1.5).toFixed(1)} ? 0.0 : tilts[k];
        float c = cos(t), s = sin(t), down = mdT - p.y * 0.1;
        // the bedding goes on inside the rock: every surface shows the same body from its own side
        vec2 qx = vec2(c * p.x * 0.1 + s * down, c * down - s * p.x * 0.1), qz = vec2(p.z * 0.1 + 0.27, c * down - s * p.x * 0.1), qy = vec2(p.x * 0.1, p.z * 0.1 + 0.4);
        vec3 w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z;
        vec4 a = rockAt(qx, layer) * w.z + rockAt(qz, layer) * w.x;
        if (w.y > 0.02) a = mix(a, rockAt(qy, layer), w.y);
        vec3 col = a.rgb; float h = a.a;
        #ifdef RICH
          vec2 q = w.z > w.x ? qx : qz; vec2 e1 = dFdx(q), e2 = dFdy(q);
          float base = rockAt(q, layer).a;
          n = geoTilt(vP, n, rockAt(q + e1, layer).a - base, rockAt(q + e2, layer).a - base, vPart > 1.5 ? 0.12 : 0.2);
          vec4 big = texture(rocks, vec3(q / 2.9 + 0.37, layer));
          col *= 0.74 + 0.42 * big.a;
        #endif
        // a thin dark seam where one formation lies on the next
        float seam = 0.0;
        for (int i = 1; i < ${de}; i++) { if (i >= count) break; float wv = 0.012 * sin(p.x * 1.9 + limits[i] * 31.0) + 0.006 * sin(p.x * 5.3 + p.z * 3.1); seam = max(seam, 1.0 - smoothstep(0.002, 0.007, abs(-p.y * 0.1 - p.x * 0.1 * tan(tilts[i]) + wv - limits[i]))); }
        col *= 1.0 - 0.55 * seam;
        float r = length(p.xz), ao = 1.0, gloss = 0.05;
        if (vPart < 1.5) {
          float ang = atan(p.x, p.z);
          if (vPart > 0.5) { // what the bit has just cut: rings from fixed cutters, dents from teeth
            float ring = r / 0.21, g;
            if (cone < 0.5) { g = abs(fract(ring + 0.25 * sin(ang * 3.0 + turn)) - 0.5) * 2.0; col *= 0.80 + 0.30 * g; n = normalize(n + vec3(sin(ang), 0.0, cos(ang)) * (g - 0.5) * 0.5); gloss = 0.18; }
            else { float row = floor(r / 0.3), num = 5.0 + row * 6.0; vec2 cell = vec2(fract(r / 0.3) - 0.5, fract(ang / 6.2832 * num + 0.37 * row + floor(turn * 0.7) * 0.41) - 0.5); g = 1.0 - smoothstep(0.12, 0.46, length(cell)); col *= mix(1.12, 0.52, g); n = normalize(n + vec3(cell.x, 0.0, cell.y) * g * 2.2); }
            col = mix(col, vec3(dot(col, vec3(0.333))) * 1.15, 0.12);
          } else {
            float score = cone < 0.5 ? sin((mdT - p.y * 0.1) * 420.0 + ang) : sin((mdT - p.y * 0.1) * 170.0 + ang * 2.0) * sin(ang * 9.0 + p.y);
            col *= 1.0 + 0.05 * score * (1.0 - smoothstep(3.0, 9.0, p.y));
            float cake = smoothstep(3.0, 12.0, p.y); // thin wet film of mud higher up
            col = mix(col, vec3(0.20, 0.16, 0.12), 0.30 * cake); gloss = 0.12 + 0.25 * cake;
          }
          ao = mix(vPart > 0.5 ? 0.62 : 0.34, 1.0, smoothstep(-1.75, 0.9, p.z));
          ao *= mix(1.0, 0.55, (1.0 - smoothstep(0.0, 2.6, p.y)) * (1.0 - lift));
        } else {
          ao = 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.35, r - ${oe.toFixed(2)})) * step(1.2, p.y);
          ao *= mix(0.45, 1.0, smoothstep(0.1, 0.7, h));
          // fine bright saw edge along the cut
          col *= 1.0 + 0.35 * (1.0 - smoothstep(0.0, 0.05, abs(r - ${oe.toFixed(2)}))) * step(1.2, p.y);
        }
        float fade = smoothstep(${Pe.toFixed(1)}, ${(Pe-6).toFixed(1)}, r) * smoothstep(${Be.toFixed(1)}, ${(Be-4).toFixed(1)}, p.y) * smoothstep(${fe.toFixed(1)}, ${(fe+3.5).toFixed(1)}, p.y);
        vec3 nl = vPart > 1.5 && vPart < 2.5 ? normalize(vec3(n.x * 0.7, n.y, n.z)) : n;
        col *= mix(1.9, 1.0, smoothstep(0.01, 0.11, dot(col, vec3(0.333)))); // a lamp for very dark rock
        vec3 lit = geoLight(col, nl, normalize(cameraPosition - vP), ao, gloss) * mix(0.16, 1.0, fade);
        gl_FragColor = vec4(lit, 1.0);
        ${Ie}
      }`})}function yt(e,{around:o=40,rows:f=64}={}){const a=[],v=[],C=[],F=[],S=[],h=(P,y,I,A,u,g,_,O)=>(a.push(P,y,I),v.push(A,u,g),C.push(_),F.push(O),C.length-1),M=(P,y,I)=>{const A=C.length;for(let u=0;u<=y;u++)for(let g=0;g<=P;g++)I(g/P,u/y);for(let u=0;u<y;u++)for(let g=0;g<P;g++){const _=A+u*(P+1)+g;S.push(_,_+1,_+P+1,_+1,_+P+2,_+P+1)}},d=P=>Ce+P*(2*Math.PI-2*Ce),p=Ae(e,oe),q=P=>p+(Be-p)*P**1.6;M(o,f,(P,y)=>{const I=d(P);h(Math.sin(I)*oe,q(y),Math.cos(I)*oe,-Math.sin(I),0,-Math.cos(I),0,1)}),M(o,26,(P,y)=>{const I=d(P),A=oe*y,u=.01,g=(Ae(e,Math.min(oe,A+u))-Ae(e,Math.max(0,A-u)))/(2*u),_=Math.hypot(1,g);h(Math.sin(I)*A,Ae(e,A),Math.cos(I)*A,-g/_*Math.sin(I),1/_,-g/_*Math.cos(I),1,0)});for(const P of[-1,1]){const y=P*Ce,I=Math.sin(y),A=Math.cos(y),u=-P*Math.cos(y),g=Math.sin(Ce);M(26,10,(z,U)=>{const R=oe*z;h(I*R,fe+(Ae(e,R)-fe)*(1-(1-U)**2.2),A*R,u,0,g,2,0)}),M(8,f,(z,U)=>{const R=oe+(Pe-oe)*z**1.8;h(I*R,q(U),A*R,u,0,g,2,z===0?1:0)}),M(8,6,(z,U)=>{const R=oe+(Pe-oe)*z**1.8;h(I*R,fe+(p-fe)*U,A*R,u,0,g,2,0)});const _=I*Pe,O=A*Pe;M(1,1,(z,U)=>h(_,fe+(Be-fe)*U,O+(-9-O)*z,P,0,0,3,0))}M(1,1,(P,y)=>h(-Math.sin(Ce)*Pe*(1-2*P),fe+(Be-fe)*y,-9,0,0,-1,3,0));const l=new nt;return l.setAttribute("position",new qe(a,3)),l.setAttribute("normal",new qe(v,3)),l.setAttribute("part",new qe(C,1)),l.setAttribute("edge",new qe(F,1)),l.setIndex(S),l}function Et(e){return new ve({uniforms:{rocks:{value:e}},vertexShader:`
      attribute float layer; varying float vL; varying vec3 vN, vP, vO;
      void main() { vL = layer; vO = position + instanceMatrix[3].xyz * 0.13; vec4 p = instanceMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; p = modelMatrix * p; vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,fragmentShader:`
      precision highp float; precision highp sampler2DArray; uniform sampler2DArray rocks; varying float vL; varying vec3 vN, vP, vO;
      ${We}
      void main() { vec4 a = texture(rocks, vec3(vO.xy * 0.21 + vO.z * 0.17, floor(vL + 0.5))); gl_FragColor = vec4(geoLight(a.rgb * 1.12, normalize(vN), normalize(cameraPosition - vP), 1.0, 0.1), 1.0);${Ie} }`})}function _t(e){const o=new Vt(1,0),f=o.attributes.position,a=new ce;for(let v=0;v<f.count;v++){a.fromBufferAttribute(f,v);const C=.72+.5*Math.abs(Math.sin(a.x*12.7+a.y*7.1+a.z*5.3));a.multiplyScalar(C),e==="flat"&&(a.z*=.24,a.x*=1.3,a.z+=.22*a.x*a.x),f.setXYZ(v,a.x,a.y,a.z)}return o.computeVertexNormals(),o}const Te=e=>e-Math.floor(e);function $o({rocks:e,bits:o,rich:f=!0,chips:a=150}){const v=new ue;v.name="geoBit";const C=So(e,f),F=C.uniforms,S=new K(yt("pdc"),C),h={pdc:S.geometry,cone:yt("cone")};S.frustumCulled=!1;const M=new ue,d={};for(const[s,m]of Object.entries(o)){const b=new ue;b.add(m);const w=[];if(s==="cone")for(let N=0;N<3;N++){const j=[];m.traverse(Y=>{Y.isMesh&&Y.name.startsWith(`move_cone${N}__`)&&j.push(Y)});const H=N*2*Math.PI/3,Z=33*Math.PI/180;w.push({nodes:j,axis:new ce(Math.cos(Z)*Math.cos(H),Math.sin(Z),-Math.cos(Z)*Math.sin(H))})}d[s]={group:b,cones:w},b.visible=!1,M.add(b)}const p=new ie({color:5922403,metalness:.75,roughness:.5});f&&Lt(p);const q=new K(new tt(1.06,1.06,14,40,1,!0).translate(0,12.1,0),p);M.add(q);const l=new ve({transparent:!0,depthWrite:!1,side:He,uniforms:{power:{value:0},clock:{value:0}},vertexShader:"varying float k; void main() { k = 0.5 - position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:"uniform float power, clock; varying float k; void main() { float w = 0.75 + 0.25 * sin(k * 26.0 - clock * 40.0); gl_FragColor = vec4(0.72, 0.62, 0.46, power * w * (1.0 - k) * 0.55); }"}),P=new ue;for(const[s,m,b]of[[32,.86,.6],[152,.86,.6],[272,.86,.6],[92,.62,.55],[212,.62,.55]]){const w=new K(new tt(.06,.19,1,12,1,!0),l),N=s*Math.PI/180;w.scale.y=b,w.position.set(Math.cos(N)*m,b/2+.05,-Math.sin(N)*m),P.add(w)}M.add(P);const y=a,I=Et(e),A=s=>{const m=_t(s);m.setAttribute("layer",new Ft(new Float32Array(y),1).setUsage(ct));const b=new Me(m,I,y);return b.frustumCulled=!1,b.visible=!1,b},u={pdc:A("flat"),cone:A("block")};v.add(S,M,u.pdc,u.cone,lt(120,2502971,593169));const g=new Float32Array(y).fill(-1),_=new ot,O=new et,z=new St,U=new ce,R=new ce,i={flow:0,power:0,bit:null,spin:0,base:null};function n(s,m,b,w){const N=Te(s*.618),j=Te(s*.7548+.13),H=Te(s*.5698+.41),Z=N*Math.PI*2-m*1.9;let Y,te;if(m<.16){const c=m/.16;Y=.45+.75*j+c*(1.36-.45-.75*j),te=.12+.1*H+Ae(b,Y)+.25*c*c}else{const c=(m-.16)/.84;Y=1.2+.24*j+.03*Math.sin(m*30+s),te=Ae(b,1.36)+.4+13.5*c}const t=(b==="pdc"?.062:.056)*(.55+1.1*H*H)*Math.min(1,m/.03);z.set(s+m*17*(j+.3),s*2+m*11,s*3+m*9*N),w.setMatrixAt(s,_.compose(U.set(Math.sin(Z)*Y,te,Math.cos(Z)*Y),O.setFromEuler(z),R.setScalar(t)))}return{group:v,state:i,update(s,m,b){if(i.bit!==s.bit){i.bit=s.bit,S.geometry=h[s.bit];for(const[c,$]of Object.entries(d))$.group.visible=c===s.bit;for(const[c,$]of Object.entries(u))$.visible=c===s.bit;F.cone.value=s.bit==="cone"?1:0}(i.base===null||s.md<i.base||s.md-i.base>4)&&(i.base=s.md),i.base+=Math.max(0,s.md-i.base-.16)*Math.min(1,b*1.6);const w=-(s.md-i.base)*10;S.position.y=0,v.position.y=w;const N=Wt(s.md);F.count.value=Math.min(de,N.layers.length);for(let c=0;c<de;c++)F.layers.value[c]=N.layers[Math.min(c,N.layers.length-1)],F.limits.value[c]=c?N.limits[Math.min(c-1,N.limits.length-1)]??99:-99,F.tilts.value[c]=N.tilts[Math.min(c,N.tilts.length-1)];F.md.value=s.md%1e3,F.mdT.value=s.md%(It*64),i.power+=((s.running?1:0)-i.power)*Math.min(1,b*4);const j=-m.turns*Math.PI*2;M.rotation.y=j+(s.bit==="cone"?1.25:0),F.turn.value=m.turns*6.2832;const H=s.lift*s.lift*(3-2*s.lift);M.position.y=H*zo,F.lift.value=H;const Z=-j*(oe/.76);for(const c of d[s.bit].cones)for(const $ of c.nodes)$.quaternion.setFromAxisAngle(c.axis,Z);l.uniforms.power.value=i.power,l.uniforms.clock.value+=b,P.visible=i.power>.02,i.flow+=b*.34*i.power;const Y=u[s.bit],te=Y.geometry.attributes.layer,t=Math.round(y*(.25+.75*s.pace));for(let c=0;c<y;c++){const $=i.flow+c/y,B=Math.floor($);if(g[c]!==B&&(g[c]=B,te.array[c]=Te(c*.37+B*.61)<s.face.share?s.face.below:s.face.above,c%y<t&&(te.needsUpdate=!0)),i.power<.01&&i.flow===0){Y.setMatrixAt(c,_.makeScale(0,0,0));continue}n(c,c<t?Te($):0,s.bit,Y)}te.needsUpdate=!0,Y.instanceMatrix.needsUpdate=!0},reset(){i.base=null,i.flow=0,g.fill(-1)},offset:()=>v.position.y}}const ge=.52,me=6.6,xe=3,Le=1.24,qo={wide:{pos:[1.1,7.2,7.6],target:[1.85,.3,.1],w:12.8,h:5.6},tall:{pos:[0,9.6,9],target:[0,.3,1.5],w:7.7,h:7.8},core:{pos:[-1.6,3.9,3.7],target:[-1.6,.5,0],w:3.6,h:3.4}},No={alluvium:8,claystone:3,conglomerate:3,greyshale:7,dunesand:2,redmud:3,limestone:1,dolomite:2,anhydrite:1,reservoir:2,blackshale:8,basement:1},se=e=>{const o=Math.sin(e*12.9898)*43758.5453;return o-Math.floor(o)};function Lo(e){const o=[],f=[],a=[],v=(h,M,d,p,q,l)=>(o.push(h,M,d),f.push(p,q,l),o.length/3-1),F=No[ne[e].id];for(let h=0;h<xe;h++){const M=(h-(xe-1)/2)*Le,d=[0,1];for(let p=0;p<F;p++)d.push((p+.35+.5*se(e*31+h*7+p))/F);d.sort((p,q)=>p-q);for(let p=0;p+1<d.length;p++){const q=se(e*5+h*13+p*3),l=se(e*11+h*17+p*5),P=.02+.03*q,y=-me/2+d[p]*me+P,I=-me/2+d[p+1]*me-P;if(I-y<.08)continue;const A=p?(q-.5)*.24:0,u=p+2<d.length?(l-.5)*.24:0,g=(l-.5)*.05,_=(q-.5)*.02,O=Math.max(2,Math.round((I-y)*3)),z=(i,n)=>y+A*n*(1-i)+(I-y)*i+u*n*i,U=(i,n,s,m)=>v(i,.62+_+n+s*g,M+s,...m);let R=o.length/3;if(h<xe-1){for(let i=0;i<=O;i++)for(const n of[-ge,ge])U(z(i/O,n),0,n,[0,1,0]);for(let i=0;i<O;i++){const n=R+i*2;a.push(n,n+1,n+2,n+2,n+1,n+3)}}for(const i of h<xe-1?[-1]:[-1,1]){R=o.length/3;for(let n=0;n<=O;n++)for(let s=0;s<=14;s++){const m=Math.PI*(s/14),b=-Math.cos(m)*ge,w=i*Math.sin(m)*ge;U(z(n/O,b),w,b,[0,w/ge,b/ge])}for(let n=0;n<O;n++)for(let s=0;s<14;s++){const m=R+n*15+s;a.push(m,m+14+1,m+1,m+1,m+14+1,m+14+2)}}for(const[i,n]of[[0,-1],[1,1]]){R=o.length/3;const s=h<xe-1?14:2*14;for(let m=0;m<=s;m++){const b=Math.PI*(m/14),w=-Math.cos(b)*ge;U(z(i,w),-Math.sin(b)*ge,w,[n,0,0])}for(let m=1;m<s;m++)a.push(R,R+m,R+m+1)}}}const S=new nt;return S.setAttribute("position",new qe(o,3)),S.setAttribute("normal",new qe(f,3)),S.setIndex(a),S}function Io(e,o){return new ve({side:He,defines:o?{RICH:1}:{},uniforms:{rocks:{value:e},layer:{value:0},tilt:{value:0},from:{value:0}},vertexShader:"varying vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:`
      precision highp float; precision highp sampler2DArray;
      uniform sampler2DArray rocks; uniform float layer, tilt, from; varying vec3 vP, vN;
      ${We}
      vec4 rockAt(vec2 q) { return texture(rocks, vec3(q / 3.4, layer)); }
      void main() {
        vec3 n = normalize(vN);
        float row = floor(vP.z / ${Le.toFixed(2)} + 0.5), across = vP.z - row * ${Le.toFixed(2)};
        float s = vP.x + ${(me/2).toFixed(2)} + (row + 1.0) * ${me.toFixed(2)} + from, c = cos(tilt), t = sin(tilt);
        float up = max(vP.y - 0.63, 0.0), A = up > 0.0 ? ${ge.toFixed(2)} * atan(across, up) : across; // around a whole core
        vec2 q = abs(n.x) > 0.6 ? vec2(across, vP.y + from) : n.y > 0.5 || up > 0.0 ? vec2(c * A + t * s, c * s - t * A) : vec2(vP.y * 1.3 + 0.9, c * s - t * across);
        vec4 a = rockAt(q);
        vec3 col = a.rgb;
        #ifdef RICH
          vec2 e1 = dFdx(q), e2 = dFdy(q);
          n = geoTilt(vP, n, rockAt(q + e1).a - a.a, rockAt(q + e2).a - a.a, n.y > 0.5 ? 0.05 : 0.10);
          col *= 0.78 + 0.36 * texture(rocks, vec3(q / 15.0 + 0.37, layer)).a;
        #endif
        bool open = vN.y > 0.5 || up > 0.0;
        float ao = open ? mix(0.62, 1.0, a.a) * (1.0 - 0.5 * smoothstep(0.38, 0.55, abs(across)) * (1.0 - smoothstep(0.0, 0.25, up))) : 0.45 + 0.4 * smoothstep(-0.5, 0.0, vP.y - 0.62);
        gl_FragColor = vec4(geoLight(col, n, normalize(cameraPosition - vP), ao, open ? 0.24 : 0.06), 1.0);
        ${Ie}
      }`})}function Eo({rocks:e,rich:o=!0,chips:f=260}){const a=new ue;a.name="geoCore";const v=Io(e,o),C=new K(new nt,v),F=new ie({color:9268035,roughness:.82,metalness:0});o&&Po(F);const S=[],h=.66,M=xe*Le+.12,d=me+.34;S.push([0,.05,0,d,.1,M]);for(let n=0;n<=xe;n++)S.push([0,h/2,(n-xe/2)*Le,d,h,.09]);for(const n of[-1,1])S.push([n*(d+.08)/2,h/2+.02,0,.1,h+.04,M+.06]);const p=new Me(new Ue(1,1,1),F,S.length),q=new ot,l=new et,P=new St,y=new ce,I=new ce,A=new Je;S.forEach((n,s)=>{p.setMatrixAt(s,q.makeScale(n[3],n[4],n[5]).setPosition(n[0],n[1],n[2])),p.setColorAt(s,A.setScalar(.86+.24*se(s+3)))});const u=new Me(new Ue(me/10,.03,.16),new ie({roughness:.6}),10);for(let n=0;n<10;n++)u.setMatrixAt(n,q.makeTranslation(-me/2+(n+.5)*me/10,h+.03,xe/2*Le+.02)),u.setColorAt(n,A.setHex(n%2?15330542:1382685));const g=new ue,_=new K(new Xt([[0,.05],[1.38,.05],[1.5,.34],[1.6,.36],[1.6,.31],[1.53,.29],[1.42,0],[0,0]].map(n=>new Ge(...n)),56),new ie({color:13160147,metalness:.75,roughness:.32,side:He})),O=Et(e),z=Math.floor(f/2),U=["flat","block"].map(n=>{const s=_t(n);s.setAttribute("layer",new Ft(new Float32Array(z),1));const m=new Me(s,O,z);return m.frustumCulled=!1,m});U.forEach((n,s)=>{for(let m=0;m<z;m++){const b=m*2+s,w=b*2.39996,N=1.2*Math.sqrt((b+.5)/(z*2)),j=.055+.085*se(b+.5)**2,H=.06+.42*Math.exp(-N*N*1.5)*se(b*3.1)+j*.4;P.set(se(b*1.7)*1.1-.55+(s?se(b)*3:Math.PI/2),se(b*2.3)*6,se(b*4.1)*1.1),n.setMatrixAt(m,q.compose(y.set(Math.cos(w)*N,H,Math.sin(w)*N),l.setFromEuler(P),I.setScalar(j)))}}),g.add(_,...U);const R=new K(new Pt(46,46).rotateX(-Math.PI/2),new ve({vertexShader:"varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",uniforms:{dishAt:{value:new Ge}},fragmentShader:`uniform vec2 dishAt; varying vec2 q; void main() {
      vec2 e = max(abs(q) - vec2(${(d/2-.3).toFixed(2)}, ${(M/2-.3).toFixed(2)}), 0.0); float a = 1.0 - 0.72 * exp(-length(e) * 1.9);
      a *= 1.0 - 0.7 * (1.0 - smoothstep(1.2, 2.1, length(q - dishAt)));
      vec3 c = mix(vec3(0.052, 0.062, 0.073), vec3(0.008, 0.011, 0.015), smoothstep(2.0, 15.0, length(q))) * a; gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
}`}));a.add(C,p,u,g,R,lt(60,1054236,527376));const i={unit:-1};return{group:a,state:i,set(n){if(i.unit===n)return;i.unit=n;const s=Ne[n],m=C.geometry;C.geometry=Lo(s.i),m.dispose(),v.uniforms.layer.value=s.i,v.uniforms.tilt.value=ne[s.i].id==="basement"?0:Yt((s.from+s.to)/2),v.uniforms.from.value=s.i*1.37%3.4,U.forEach((b,w)=>{const N=b.geometry.attributes.layer;for(let j=0;j<z;j++)N.array[j]=n>0&&se(j*7.7+w*3+n)<.1?Ne[n-1].i:s.i;N.needsUpdate=!0})},setTall(n){g.position.set(n?0:5.55,0,n?4:.1),R.material.uniforms.dishAt.value.set(g.position.x,g.position.z)}}}const T=.07,he=Kt*T,Oe=e=>(e-ae)*T,_o={whole:{pos:[-33,18,58],target:[-5,-17,-5],w:86,h:71,tall:4},section:{pos:[-4,-15,76],target:[-5,-15.5,0],w:76,h:62,tall:4},well:{pos:[-20,-5,50],target:[-6,-13,0],w:24,h:44}};function Co(){const{yellow:e,steel:o,green:f,white:a,blue:v}=$t,C=10234404,F=3752266,S=2047836,h=qt(({bar:d,box:p,v:q})=>{const l=(t,c,$)=>q($*T,Oe(c),-t*T),P=(t,c,$,B,r,x,k,L)=>{const D=(E,G)=>l(t+Math.cos(E*2*Math.PI/3)*$,G,c+Math.sin(E*2*Math.PI/3)*$);for(let E=0;E<3;E++){d(D(E,B),D(E,r),k,L);for(let G=0;G<x;G++){const Q=B+(r-B)*G/x,V=B+(r-B)*(G+1)/x;d(D(E,Q),D(E+1,V),k*.45,L),d(D(E+1,Q),D(E,V),k*.45,L)}}};for(const[t,c]of eo){P(t,c,no,ae-3,48,14,.09,a);const $=l(t,ae,c);p($.x,.02,$.z,.95,.14,.95,F)}const y=(t,c,$,B,r,x,k)=>{const L=l(t,c,$);p(L.x,L.y,L.z,x*T,r*T,B*T,k)};y(66,5,0,12,10,34,a);for(let t=0;t<3;t++)y(66,2.2+t*3,0,12.3,1,34.3,S);y(82,12,0,18,.8,18,f);for(const t of[-6,6])y(12,2,t,40,3.4,2,o);y(0,7,0,13,1,13,o),y(-4,9.4,6,4,4,3,a);const I=5,A=1.5,u=7.5,g=52,_=(t,c)=>{const $=I+(A-I)*(c-u)/(g-u);return l([-1,1,1,-1][t%4]*$,c,[-1,-1,1,1][t%4]*$)};for(let t=0;t<4;t++){d(_(t,u),_(t,g),.06,a);for(let c=0;c<7;c++){const $=u+(g-u)*c/7,B=u+(g-u)*(c+1)/7;d(_(t,$),_(t+1,B),.026,a),d(_(t,B),_(t+1,B),.026,a)}}for(const t of[12,40])for(let c=0;c<4;c++){const $=_(c,t),B=_(c+1,t);for(const r of[0,.09,.18])d($.clone().setY($.y+r),B.clone().setY(B.y+r),.09,v)}y(0,53,0,4,2,4,e),d(l(0,ae,0),l(0,7,0),.075,F);for(const[t,c,$]of[[30,-30,1],[44,30,-1]])d(l(t,0,c),l(t,9,c),.14,e),d(l(t,9,c),l(t-24,24,c-$*6),.07,e);const[O,z]=to,U=(Ee.minX+Ee.maxX)/2,R=Ee.maxZ,i=(t,c)=>{const $=.72+.34*((z-c)/(z-ae));return l(U+(t===1||t===2?11:-11)*$,c,(t>1?11:-11)*$)};for(const t of[O,z])y(U,t-.5,0,Ee.maxX-Ee.minX,.9,R*2,t===z?f:o);for(let t=0;t<4;t++){d(i(t,ae),i(t,z),.1,e);for(const[c,$]of[[ae,-52],[-52,-34],[-34,-17]])d(i(t,c),i(t+1&3,$),.045,e),d(i(t,$),i(t+1&3,$),.045,e)}for(const[t,c]of oo)(t||c)&&d(l(t,ae,c),l(t,O,c),.045,F);const n=5.4,s=-1.35,m=(t,c,$)=>q(n-t*T,Oe(c),s-$*T);for(const t of[-.9,.9])for(const c of[0,2.4])d(q(R*T,Oe(c),.35+t*T),q(n-26*T,Oe(c),s+.9+t*T),.04,e);const b=(t,c,$,B,r,x,k)=>{const L=m(t,c,$);p(L.x,L.y,L.z,B*T,r*T,x*T,k)},w=t=>(-15.5-t)/(-15.5-ae),N=(t,c,$)=>m(t*(1+.36*w($)),$,c*(9+7.5*w($))),j=[-18,-6,6,18],H=[ae,-52,-34,-15.5];for(const t of[-1,1])for(const[c,$]of j.entries()){d(N($,t,ae),N($,t,0),.12,e);for(let B=0;B<3;B++)c<3&&(d(N($,t,H[B]),N(j[c+1],t,H[B+1]),.05,e),d(N($,t,H[B+1]),N(j[c+1],t,H[B+1]),.05,e)),t>0&&d(N($,-1,H[B]),N($,1,H[B+1]),.05,e)}for(const t of ao){b(0,t-.6,0,54,1.2,30,o);for(const c of[-1,1])for(const $ of[-26,-13,0,13,26])t<14&&d(m($,t,c*14.4),m($,t+7,c*14.4),.045,e)}b(19,19.5,0,14,11,24,a);for(let t=0;t<3;t++)b(19,16.6+t*3.4,0,14.3,1,24.3,S);b(20,26.2,0,20,.8,20,f);for(let t=0;t<3;t++)b(-16+t*9,3,6,6,3.4,5,t%2?a:v),b(-18+t*9,10,5,6,3.4,6,t%2?f:a);d(m(-27,13,-8),m(-58,44,-14),.09,e),d(m(-6,14,13),m(-6,25,13),.16,e),d(m(-6,25,13),m(8,36,34),.075,e);for(const t of[-10,-7,-4])d(m(t,ae,0),m(t,0,0),.05,F);const Z=s-45*T,{half:Y,beam:te}=so;p(n,he-.02,Z,(Y*2-14)*T,5.5*T,te*2*T,S),p(n+(Y-4)*T,he+.06,Z,9*T,6*T,te*1.1*T,S),p(n+(Y-17)*T,he+.42,Z,14*T,9*T,te*1.7*T,a);for(let t=0;t<4;t++)p(n+(t*9-30)*T,he+.28,Z,6*T,2.6*T,5*T,[C,v,e,f][t]);d(m(-16,ae+1,12),q(34.6,.06,s-3.2),.09,F)}),M=new Zt(Qt.map(([d,p])=>new Ge(p*T,d*T)));for(const[d,p,q]of[[-8,3,C],[-5,4.8,S],[-.2,.3,f]]){const l=new K(new Jt(M,{depth:p*T,bevelEnabled:!1}).rotateX(-Math.PI/2),new ie({color:q,roughness:.55,metalness:.15}));l.position.y=Oe(d),h.add(l)}return h}function To(){const e=new ve({transparent:!0,depthWrite:!1,uniforms:{clock:{value:0},amount:{value:1}},vertexShader:"varying vec3 vP; varying vec3 vN; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }",fragmentShader:`
      uniform float clock, amount; varying vec3 vP; varying vec3 vN;
      float wave(vec2 p) { // crossing waves, bent so that no pattern repeats
        p += vec2(1.7 * sin(p.y * 0.31 + clock * 0.05), 1.3 * sin(p.x * 0.27 - clock * 0.04));
        return sin(dot(p, vec2(0.9, 1.7)) + clock * 0.7) + 0.8 * sin(dot(p, vec2(-1.6, 2.1)) - clock * 0.55) + 0.5 * sin(dot(p, vec2(3.7, 1.3)) + clock * 1.1) + 0.35 * sin(dot(p, vec2(-2.9, 5.1)) - clock * 1.6);
      }
      void main() {
        vec3 v = normalize(cameraPosition - vP);
        vec3 c; float a;
        if (vN.y > 0.5) {
          vec2 e = vec2(0.05, 0.0);
          float far = 1.0 + 9.0 * max(fwidth(vP.x), fwidth(vP.z)); // calmer where waves are smaller than pixels
          vec3 n = normalize(vec3(wave(vP.xz - e.xy) - wave(vP.xz + e.xy), 1.5 * far, wave(vP.xz - e.yx) - wave(vP.xz + e.yx)));
          float f = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
          float s = pow(max(dot(n, normalize(normalize(vec3(-0.46, 0.52, 0.72)) + v)), 0.0), 60.0);
          c = mix(vec3(0.016, 0.115, 0.16), vec3(0.34, 0.50, 0.60), f) + vec3(0.55, 0.60, 0.60) * s;
          a = mix(0.62, 0.95, f);
        } else {
          float h = clamp(vP.y / ${he.toFixed(2)}, 0.0, 1.0);
          float along = abs(vN.x) > 0.5 ? vP.z : vP.x;
          float shaft = 0.5 + 0.5 * sin(along * 1.3 + vP.y * 0.7 + 1.4 * sin(along * 0.37 + clock * 0.12));
          c = mix(vec3(0.010, 0.085, 0.125), vec3(0.055, 0.33, 0.39), h * h) * (0.86 + 0.28 * shaft * h);
          a = mix(0.72, 0.5, h);
          float line = smoothstep(${(he-.09).toFixed(3)}, ${(he-.05).toFixed(3)}, vP.y);
          c = mix(c, vec3(0.55, 0.78, 0.82), line * 0.8);
          a = mix(a, 0.95, line);
        }
        gl_FragColor = vec4(c, a * amount);
        ${Ie}
      }`}),o=new K(new Ue(1,1,1),e);return o.name="water",o.renderOrder=2,o}function Oo(){const e=To();return{top:Co(),at:[at.x,0],ground:"sea",extras:[e],relief:(f,a)=>2.5*Math.sin(f*.0061+a*.004)-2.5+1.2*Math.sin(f*.017-a*.011),shape(f,a){const C=W.x0/50,F=W.x1/50,S=-900/50,h=-f/50+.02;e.scale.set(F-C,he,h-S),e.position.set((C+F)/2,he/2,(S+h)/2),e.material.uniforms.amount.value=Math.max(0,1-a*2),e.visible=a<.5},update(f){e.material.uniforms.clock.value+=f}}}const rt=Ne.slice(1).map(e=>ro(e.from));function Ro({rocks:e,rich:o=!0}){return new ve({side:He,defines:o?{RICH:1}:{},uniforms:{rocks:{value:e},edges:{value:rt}},vertexShader:`
      attribute float layer; varying vec3 vP; varying vec3 vN; varying float vLayer;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; vLayer = layer; gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:`
      precision highp float; precision highp int; precision highp sampler2DArray;
      uniform sampler2DArray rocks; uniform float edges[${rt.length}];
      varying vec3 vP; varying vec3 vN; varying float vLayer;
      ${We}
      vec4 rockAt(vec2 q, float l) { return texture(rocks, vec3(q / 6.2, l)); }
      void main() {
        float l = floor(vLayer + 0.5);
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
        if (dot(n, v) < 0.0) n = -n;
        vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
        vec2 front = vP.xy + vec2(0.0, 0.05 * vP.z);
        vec4 a = rockAt(front, l) * w.z + rockAt(vP.zy + 1.7, l) * w.x + rockAt(vP.xz + 3.1, l) * w.y;
        vec3 c = a.rgb;
        #ifdef RICH
          vec4 b = texture(rocks, vec3(front / 23.0 + 0.31, l));
          c *= 0.70 + 0.52 * b.a;
          float base = rockAt(front, l).a;
          n = geoTilt(vP, n, rockAt(front + dFdx(front), l).a - base, rockAt(front + dFdy(front), l).a - base, 0.16 * w.z);
        #endif
        float px = fwidth(vP.y), seam = 0.0;
        for (int i = 0; i < ${rt.length}; i++) seam = max(seam, 1.0 - smoothstep(0.02 + px, 0.05 + 2.5 * px, abs(vP.y - edges[i])));
        c *= 1.0 - 0.6 * seam;
        float hole = step(length(vP.xz), 1.72) * step(vP.z, -0.01); // inside the bore it gets darker to the back
        float ao = mix(mix(0.55, 1.0, smoothstep(0.1, 0.75, a.a)), 0.42 + 0.3 * smoothstep(-1.6, 0.0, vP.z), hole);
        // the wall of rock fades out at the sides, the well stays in the light
        c *= mix(0.30, 1.0, 1.0 - smoothstep(7.0, 24.0, abs(vP.x)));
        gl_FragColor = vec4(geoLight(c, n, v, ao, 0.08 + 0.3 * hole), 1.0);
        ${Ie}
      }`})}const Do={high:{tile:512,rich:!0,cells:[160,40],chips:170,dish:320},medium:{tile:512,rich:!0,cells:[112,28],chips:120,dish:240},low:{tile:256,rich:!1,cells:[80,20],chips:80,dish:160},minimal:{tile:256,rich:!1,cells:[64,16],chips:40,dish:100}},Go={geo:{minY:-48,near:9,far:170,side:1.45,polar:[.35,Math.PI*.6]},bit:{minY:-2,near:4.6,far:30,side:.95,polar:[.55,Math.PI*.56]},core:{minY:0,near:2.6,far:24,side:1.3,polar:[.15,1.35]},well:{minY:-35,near:3.4,far:120,side:.95,polar:[.7,Math.PI*.6]}};async function Uo({tier:e="medium",anisotropy:o=4,sea:f=!1}={}){const a=Do[e],v=new io,C=async A=>(await v.parseAsync(co(new Uint8Array(await Mt(kt(`geology/bit_${A}.glb`)))).buffer,"")).scene,[F,S,h]=await Promise.all([uo(a.tile,o),C("pdc"),C("cone")]);for(const A of[S,h])A.traverse(u=>{u.isMesh&&(u.material.vertexColors=!0,a.rich&&/^Bit_(Steel|Body|Dark)$/.test(u.material.name)&&Lt(u.material),u.material.name==="Bit_Steel"&&(u.material.roughness=.56,u.material.metalness=.72,u.material.color.multiplyScalar(.72)),u.material.name==="Carbide"&&(u.material.roughness=.42))});const M=F.texture,d=bo({rocks:M,rich:a.rich,cells:a.cells,...f&&{place:Oo()}}),p=$o({rocks:M,bits:{pdc:S,cone:h},rich:a.rich,chips:a.chips}),q=Eo({rocks:M,rich:a.rich,chips:a.dish});q.setTall(!1),q.set(0);const l={geo:d.group,bit:p.group,core:q.group};for(const A of Object.values(l))A.visible=!1;let P=null;const y=new At,I=new Ge;return{groups:l,block:d,bit:p,core:q,wellRock:Ro({rocks:M,rich:a.rich}),water:f?he:0,atlas:F.small,views:{geo:f?{...gt,..._o}:gt,bit:Ao,core:qo},setDrill(A){P=A,p.reset()},show(A){for(const[u,g]of Object.entries(l))g.visible=u===A},update(A,u){A==="geo"&&d.update(u),A==="bit"&&P&&p.update(lo(P),P,u)},pick(A,u,g){return y.setFromCamera(I.set(u,g),A),d.pick(y.ray.origin,y.ray.direction)}}}export{Go as GEO_REACH,Do as GEO_TIERS,Uo as createGeologyScene};
