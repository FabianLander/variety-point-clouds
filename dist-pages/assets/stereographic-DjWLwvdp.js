function i(n){if(n.length!==2)return null;const r=n[0].re,s=n[0].im,o=n[1].re,e=1-n[1].im;if(Math.abs(e)<1e-6)return null;const t=1/e;return[r*t,s*t,o*t]}export{i as s};
