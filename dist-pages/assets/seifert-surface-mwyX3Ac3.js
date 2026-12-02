import{S as b,d as M,P as g}from"./random-snEs3fSd.js";import{c as z}from"./overlay-C4HGl0Du.js";import{P as p}from"./singularities-R8q9_cVN.js";import{c as x,j as F}from"./polynomial-jJSQWty7.js";import{s as u}from"./link-DRHbB0xZ.js";import{s as y}from"./stereographic-DjWLwvdp.js";import{a as C,s as I}from"./meshPanel-BMPZQ44g.js";import"./algebra-DBHHwKI_.js";import"./point-DvQ2Hso2.js";import"./_newton-h38ObKYP.js";const r=new b,h=new M({transparent:!0,depthWrite:!1,vertexColors:!0,uniforms:{baseSize:{value:.012},opacity:{value:.95}},vertexShader:`
    attribute float aSize;
    varying vec3 vColor;
    uniform float baseSize;
    void main() {
      vColor = color;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * baseSize * 300.0 / -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,fragmentShader:`
    varying vec3 vColor;
    uniform float opacity;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      if (d > 1.0) discard;
      float alpha = opacity * smoothstep(1.0, 0.4, d);
      gl_FragColor = vec4(vColor, alpha);
    }
  `});function w(t,i,c){const o=Math.ceil(c/2),s=u(t,{numPoints:o,radius:1,theta:i}),e=u(t,{numPoints:o,radius:1,theta:i+Math.PI});return[...s,...e]}let f=0,v=0,S=8e4,a=null;function n(){a&&(r.remove(a),a.dispose()),A?.clearMesh();const t=p[f].F,i=w(t,v,S);a=new g({capacity:i.length,material:h,extraAttributes:[{name:"aSize",itemSize:1}]}),r.add(a);const c=a.getAttribute("aSize");let o=0;for(const s of i){const e=y(s);if(!e||!isFinite(e[0])||!isFinite(e[1])||!isFinite(e[2]))continue;const P=Math.sqrt(x(F(t,s))),d=Math.sqrt(e[0]*e[0]+e[1]*e[1]+e[2]*e[2]);a.positions[o*3]=e[0],a.positions[o*3+1]=e[1],a.positions[o*3+2]=e[2];const m=P*3%1*2*Math.PI;a.colors[o*3]=.72+.28*Math.cos(m-.3),a.colors[o*3+1]=.58+.25*Math.cos(m-2.4),a.colors[o*3+2]=.65+.28*Math.cos(m-4.2),c[o]=1+d*d,o++}a.setVisibleCount(o),a.markUpdated(),h.uniforms.baseSize.value=3/Math.sqrt(Math.max(1,i.length))}const l=z({title:"Seifert Surface",collapsed:!0});l.addDropdown(p.map((t,i)=>({value:i,label:t.label})),0,t=>{f=t,n()});l.addSlider("θ",{min:0,max:Math.PI,step:.05,initial:0,format:t=>`${(t*180/Math.PI).toFixed(0)}°`},t=>{v=t,n()});l.addSlider("Points",{min:5e3,max:5e5,step:5e3,initial:8e4,format:t=>`${(t/1e3).toFixed(0)}k`},t=>{S=t,n()});const A=C({scene:r,panel:l,getPoints:()=>a?.visiblePositions()??new Float32Array(0),fileName:()=>`seifert-${I(p[f].label)}`});n();r.start();
