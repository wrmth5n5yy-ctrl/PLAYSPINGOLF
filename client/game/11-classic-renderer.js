// ---------------- GPU ground + water (WebGL2) ----------------
const GLG = { ok: null, cv: null, gl: null, prog: null, u: {} };
const GLG_VS = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); gl_Position = vec4(p*2.-1., 0., 1.); }`;
const GLG_FS = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uTex;
uniform vec3 uView; uniform float uYaw, uPitch, uF, uCy, uW, uScale, uGLH, uTime;
uniform vec3 uOut, uSea, uHaze, uTint, uSunDir, uSunCol, uSkyTop, uSkyMid, uSkyHor;
uniform float uSeaX, uSeaSide, uFogD, uSnow, uWet, uSunVis, uNight, uCover, uPXY, uX0, uY1;
uniform vec2 uTexSize, uStripe;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
float ripple(vec2 p, float t){
  vec2 s=p*.9;
  float w1=sin(s.x*1.7+t*1.6+sin(s.y*.9+t*.7)*1.5), w2=sin(s.y*2.3-t*1.9+sin(s.x*1.1)*1.2), w3=sin((s.x+s.y)*3.9+t*2.7);
  return w1*.5+w2*.35+w3*.15;
}
void main(){
  vec2 sp = vec2(gl_FragCoord.x, uGLH - gl_FragCoord.y)/uScale;
  float up=(uCy-sp.y)/uF, a=(sp.x-uW*.5)/uF;
  float sP=sin(uPitch), cP=cos(uPitch);
  float rz=-sP+cP*up;
  if(rz>=-1e-4){ o=vec4(0.); return; }
  float t=min(-uView.z/rz,3500.);
  float K=cP+sP*up;
  vec2 f=vec2(sin(uYaw),cos(uYaw)), r=vec2(f.y,-f.x);
  vec2 hd=f*K+r*a;
  vec2 w=uView.xy+t*hd;
  vec2 uv=vec2((w.x-uX0)*uPXY/uTexSize.x,(uY1-w.y)*uPXY/uTexSize.y);
  vec3 c0; float isW=0.;
  if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){
    vec4 tx=texture(uTex,uv); c0=tx.rgb; isW=smoothstep(.9999,.9961,tx.a);
  } else if(uSeaSide!=0. && (w.x-uSeaX)*uSeaSide>0.){ c0=uSea; isW=1.; } else c0=uOut;
  vec3 col=c0;
  float nearF=1.-smoothstep(6.,75.,t), midF=1.-smoothstep(40.,420.,t);
  if(isW<.5){
    float roughW=1.-smoothstep(.05,.17,distance(c0,uOut));
    float sandW=smoothstep(.10,.18,c0.r-c0.b)*step(c0.g,c0.r+.07);
    float mownW=(1.-roughW)*(1.-sandW);
    float d1=fbm(w*.22), d2=vn(w*2.6), d3=vn(w*13.), d4=h21(floor(w*38.));
    float pv=(d1-.5)*.11*midF+(d2-.5)*.13*midF+(d3-.5)*.22*nearF+(d4-.5)*.2*nearF;
    col*=1.+pv*mix(1.,.65,mownW);
    col+=vec3(.035,.025,-.02)*(d1-.5)*roughW*midF*2.;
    float blade=vn(vec2(w.x*34.,w.y*7.))-.5;
    col*=1.+blade*.28*roughW*nearF;
    float tri=abs(fract(dot(w,uStripe)/8.)*2.-1.);
    col*=1.+(smoothstep(.38,.62,tri)-.5)*.085*mownW*(1.-smoothstep(120.,480.,t));
    col*=1.+(h21(floor(w*70.))-.5)*.24*sandW*nearF+(vn(w*3.1)-.5)*.1*sandW*midF;
    vec2 sh=normalize(uSunDir.xy+1e-4);
    float hh0=fbm(w*.03), dh=fbm((w+sh*1.6)*.03)-hh0;
    col*=1.+clamp(-dh*7.,-.07,.07)*(1.-smoothstep(150.,600.,t))*uSunVis;
    col=mix(col,col*vec3(.9,.95,1.)-.015,uWet*.5);
    col=mix(col,vec3(.93,.95,.99)*(.9+d2*.1),uSnow);
  } else {
    float e=.06, rp=ripple(w,uTime);
    float amp=.55/(1.+t/55.);
    vec3 n=normalize(vec3(-(ripple(w+vec2(e,0.),uTime)-rp)/e*amp, -(ripple(w+vec2(0.,e),uTime)-rp)/e*amp, 1.));
    vec3 v=normalize(vec3(uView.xy-w,uView.z));
    float ct=max(dot(n,v),0.);
    float fr=.03+.97*pow(1.-ct,5.);
    vec3 R=reflect(-v,n);
    vec3 sky=mix(uSkyHor,uSkyMid,smoothstep(0.,.3,R.z)); sky=mix(sky,uSkyTop,smoothstep(.25,.9,R.z));
    vec3 base=c0*.82;
    col=mix(base,sky,clamp(fr*1.15+.1,0.,.92));
    float sd=max(dot(R,uSunDir),0.);
    col+=uSunCol*(pow(sd,700.)*5.+pow(sd,70.)*.22)*uSunVis;
    col+=(vn(w*5.+uTime*.3)-.5)*.04*nearF;
  }
  col*=uTint;
  col=mix(col,col*col*(3.-2.*col),.14);
  float fog=1.-exp(-t/uFogD);
  vec3 hz=uHaze;
  vec2 hdn=normalize(hd);
  float sc=pow(max(dot(hdn,normalize(uSunDir.xy+1e-4)),0.),5.);
  hz+=uSunCol*sc*.16*uSunVis*(1.-uNight);
  col=mix(col,hz,fog);
  col+=(h21(gl_FragCoord.xy)-.5)/255.;
  o=vec4(clamp(col,0.,1.),1.);
}`;
function glgInit() {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
    if (!gl) throw 0;
    const sh = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); throw 1; } return s; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, GLG_VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, GLG_FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw 2;
    gl.useProgram(p); GLG.cv = c; GLG.gl = gl; GLG.prog = p; GLG.vao = gl.createVertexArray(); gl.bindVertexArray(GLG.vao);
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; GLG.u[nm] = gl.getUniformLocation(p, nm); }
    GLG.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); GLG.ok = true;
    c.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      if (GLG.cv === c) GLG.ok = false;
    });
    c.addEventListener('webglcontextrestored', () => {
      if (GLG.cv === c) { GLG.ok = null; GLG.u = {}; }
    });
  } catch (e) { GLG.ok = false; }
  return GLG.ok;
}
function glgTexture(T) {
  const gl = GLG.gl; if (T.gl && T.glOwner === gl) return T.gl;
  T.glOwner = gl;
  const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, T.w, T.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(T.d.buffer, T.d.byteOffset, T.w * T.h * 4));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (GLG.aniso) gl.texParameterf(gl.TEXTURE_2D, GLG.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(GLG.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  T.gl = tx; return tx;
}
function glgRender() {
  if (GLG.ok === null) glgInit(); if (!GLG.ok) return false;
  const gl = GLG.gl, u = GLG.u, h = S.hole, T = h.tex, sc = S.quality === 2 ? .6 : 1, gw = Math.max(2, Math.round(W * sc)), gh = Math.max(2, Math.round(H * sc));
  if (GLG.cv.width !== gw || GLG.cv.height !== gh) { GLG.cv.width = gw; GLG.cv.height = gh; }
  gl.viewport(0, 0, gw, gh); gl.useProgram(GLG.prog); gl.bindVertexArray(GLG.vao);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, glgTexture(T)); gl.uniform1i(u.uTex, 0);
  const c3 = a => [a[0] / 255, a[1] / 255, a[2] / 255], tm = LK.tm, el = tm.sunEl, sunD = [-Math.cos(el), 0, Math.sin(el)];
  const rg = s => { const n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const pa = h.path, ax = pa[pa.length - 1][0] - pa[0][0], ay = pa[pa.length - 1][1] - pa[0][1], al = Math.hypot(ax, ay) || 1;
  gl.uniform3f(u.uView, V.x, V.y, V.z); gl.uniform1f(u.uYaw, V.yaw); gl.uniform1f(u.uPitch, V.pitch); gl.uniform1f(u.uF, Fx()); gl.uniform1f(u.uCy, CYv()); gl.uniform1f(u.uW, W); gl.uniform1f(u.uScale, sc); gl.uniform1f(u.uGLH, gh); gl.uniform1f(u.uTime, S.time);
  gl.uniform3fv(u.uOut, rg(TH.rough)); gl.uniform3fv(u.uSea, h.sea ? rg(TH.seaC[0]) : [0, 0, 0]); gl.uniform1f(u.uSeaX, h.sea ? h.sea.x : 0); gl.uniform1f(u.uSeaSide, h.sea ? h.sea.side : 0);
  gl.uniform3fv(u.uHaze, c3(LK.haze)); gl.uniform3fv(u.uTint, LK.tint); gl.uniform1f(u.uFogD, LK.fogD); gl.uniform1f(u.uSnow, LK.snowG || 0); gl.uniform1f(u.uWet, LK.wet || 0);
  gl.uniform3fv(u.uSunDir, sunD); gl.uniform3fv(u.uSunCol, c3(tm.sunCol)); gl.uniform1f(u.uSunVis, LK.sunVis * (tm.id === 'dusk' ? .2 : 1)); gl.uniform1f(u.uNight, LK.night || 0); gl.uniform1f(u.uCover, LK.cover || 0);
  gl.uniform3fv(u.uSkyTop, c3(LK.sky[0])); gl.uniform3fv(u.uSkyMid, c3(LK.sky[1])); gl.uniform3fv(u.uSkyHor, c3(LK.sky[2]));
  gl.uniform1f(u.uPXY, PXY); gl.uniform1f(u.uX0, T.x0); gl.uniform1f(u.uY1, T.y1); gl.uniform2f(u.uTexSize, T.w, T.h); gl.uniform2f(u.uStripe, -ay / al, ax / al);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(GLG.cv, 0, 0, W, H);
  return true;
}

function renderGround() {
  if (!window.__noGL && glgRender()) return;
  const h = S.hole, T = h.tex, F = Fx(), cy = CYv();
  const sinP = Math.sin(V.pitch), cosP = Math.cos(V.pitch), fx = Math.sin(V.yaw), fy = Math.cos(V.yaw), rx = fy, ry = -fx;
  const yH = cy - F * Math.tan(V.pitch), j0 = clamp(Math.floor(yH / GS) + 1, 0, bh);
  g32.fill(0, 0, j0 * bw);
  const aStart = (GS / 2 - W / 2) / F, stepA = GS / F, hr = HAZE[0], hg = HAZE[1], hb = HAZE[2];
  const nzK = LK.wx.snow ? .3 : 1, tr = (LK.tint[0] * 256) | 0, tg = (LK.tint[1] * 256) | 0, tb = (LK.tint[2] * 256) | 0, snow = LK.snowG, tmS = S.time, sunK = LK.sunVis * (LK.tm.id === 'dusk' ? .2 : 1);
  const rf = mix3(LK.sky[1], LK.sky[2], .55), rR = rf[0], rG = rf[1], rB = rf[2];
  for (let j = j0; j < bh; j++) {
    const sy = j * GS + GS / 2, up = (cy - sy) / F, rz = -sinP + cosP * up, idx0 = j * bw;
    if (rz >= -1e-4) { g32.fill(0, idx0, idx0 + bw); continue; }
    let t = -V.z / rz; if (t > 3500) t = 3500;
    const K = cosP + sinP * up;
    let wx = V.x + t * (fx * K + rx * aStart), wy = V.y + t * (fy * K + ry * aStart);
    const dx = t * rx * stepA, dy = t * ry * stepA, fog = 1 - Math.exp(-t / LK.fogD), fi = (fog * 256) | 0;
    const nearAmp = t < 90 ? (1 - t / 90) * 17 * nzK : 0, bil = t < 70;
    let idx = idx0;
    for (let i = 0; i < bw; i++, idx++, wx += dx, wy += dy) {
      const fxp = (wx - T.x0) * PXY, fyp = (T.y1 - wy) * PXY; let c;
      const px = fxp | 0, py = fyp | 0; let isW = false;
      if (px >= 0 && px < T.w - 1 && py >= 0 && py < T.h - 1) {
        isW = (T.d[py * T.w + px] >>> 24) === 254;
        if (bil) {
          const ax = fxp - px, ay = fyp - py, i0 = py * T.w + px, c00 = T.d[i0], c10 = T.d[i0 + 1], c01 = T.d[i0 + T.w], c11 = T.d[i0 + T.w + 1];
          const w00 = (1 - ax) * (1 - ay), w10 = ax * (1 - ay), w01 = (1 - ax) * ay, w11 = ax * ay;
          const r = (c00 & 255) * w00 + (c10 & 255) * w10 + (c01 & 255) * w01 + (c11 & 255) * w11;
          const g = ((c00 >> 8) & 255) * w00 + ((c10 >> 8) & 255) * w10 + ((c01 >> 8) & 255) * w01 + ((c11 >> 8) & 255) * w11;
          const b = ((c00 >> 16) & 255) * w00 + ((c10 >> 16) & 255) * w10 + ((c01 >> 16) & 255) * w01 + ((c11 >> 16) & 255) * w11;
          c = 0xff000000 | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0);
        } else c = T.d[py * T.w + px];
      } else if (h.sea && (wx - h.sea.x) * h.sea.side > 0) { c = SEA32; isW = true; } else c = OUT32;
      let r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
      if (isW) {
        const sx = wx * .9, sy = wy * .9, w1 = Math.sin(sx * 1.7 + tmS * 1.6 + Math.sin(sy * .9 + tmS * .7) * 1.5), w2 = Math.sin(sy * 2.3 - tmS * 1.9 + Math.sin(sx * 1.1) * 1.2), w3 = Math.sin((sx + sy) * 3.9 + tmS * 2.7);
        const rip = w1 * .5 + w2 * .35 + w3 * .15, am = 1 / (1 + t / 70), fr = Math.min(.8, .16 + t / 240 + LK.wet * .1);
        r += (rR - r) * fr; g += (rG - g) * fr; b += (rB - b) * fr;
        const k = rip * 16 * am; r += k * .8; g += k; b += k * 1.1;
        if (rip > .84 && t > 5 && t < 200) { const sp = (rip - .84) * 6 * sunK * (1 - t / 200) * 200; r += sp; g += sp; b += sp * .9; }
        r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
      } else if (nearAmp) {
        let hsh = Math.imul((wx * 14) | 0, 374761393) + Math.imul((wy * 14) | 0, 668265263); hsh = Math.imul(hsh ^ (hsh >>> 13), 1274126177);
        let h2 = Math.imul((wx * 55) | 0, 73856093) ^ Math.imul((wy * 55) | 0, 19349663); h2 = Math.imul(h2 ^ (h2 >>> 15), 2246822519);
        const n = (((hsh >>> 28) - 8) * .6 + ((h2 >>> 28) - 8) * .4) * nearAmp / 8;
        r += n; g += n * 1.2; b += n * .6; r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
      }
      r = (r * tr) >> 8; g = (g * tg) >> 8; b = (b * tb) >> 8;
      if (snow && !isW) { const sn = snow * (.88 + ((Math.imul((wx * 9) | 0, 73856093) ^ Math.imul((wy * 9) | 0, 19349663)) >>> 29) * .015); r += (238 * (tr / 256) - r) * sn; g += (242 * (tg / 256) - g) * sn; b += (252 * (tb / 256) - b) * sn; }
      r += ((hr - r) * fi) >> 8; g += ((hg - g) * fi) >> 8; b += ((hb - b) * fi) >> 8;
      r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
      g32[idx] = 0xff000000 | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0);
    }
  }
  gctx.putImageData(gimg, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(gcv, 0, 0, bw * GS, bh * GS);
}
// tree sprites (per theme)
function mkSprite(fn) { const c = document.createElement('canvas'); c.width = 160; c.height = 200; fn(c.getContext('2d')); return c; }
function blob(g, x, y, r, c0, c1) { const gr = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }

// ---- realistic tree sprites (2x resolution) ----
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function lerpRgb(a, b, t) { return `rgb(${(a[0] + (b[0] - a[0]) * t) | 0},${(a[1] + (b[1] - a[1]) * t) | 0},${(a[2] + (b[2] - a[2]) * t) | 0})`; }
function bigSprite(fn) { const c = document.createElement('canvas'); c.width = 320; c.height = 400; fn(c.getContext('2d')); return c; }
function trunk(g, R, x0, yb, yt, w0, w1, dark) {
  const lg = g.createLinearGradient(x0 - w0, 0, x0 + w0, 0); lg.addColorStop(0, '#7a5a3c'); lg.addColorStop(.45, '#5a3f28'); lg.addColorStop(1, dark || '#2c1c10');
  g.fillStyle = lg; g.beginPath(); g.moveTo(x0 - w0, yb); g.quadraticCurveTo(x0 - w0 * .55, (yb + yt) / 2, x0 - w1, yt); g.lineTo(x0 + w1, yt); g.quadraticCurveTo(x0 + w0 * .55, (yb + yt) / 2, x0 + w0, yb); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(20,10,4,.35)'; g.lineWidth = 1.6; for (let i = 0; i < 9; i++) { const xx = x0 - w0 * .8 + R() * w0 * 1.6; g.beginPath(); g.moveTo(xx, yb); g.lineTo(xx + (R() - .5) * 6, yb - (yb - yt) * (.4 + R() * .5)); g.stroke(); }
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x0 + w0 * .1, yb - 2, w0 * 1.9, 7, 0, 0, 7); g.fill();
}
function leafCanopy(g, R, cx, cy, rx, ry, c0, c1, n) {
  const A = hexRgb(c0), B = hexRgb(c1), L = [-.55, -.75], parts = [];
  for (let i = 0; i < n; i++) { const a = R() * 6.283, d = Math.sqrt(R()), px = cx + Math.cos(a) * d * rx, py = cy + Math.sin(a) * d * ry * (Math.sin(a) > 0 ? .85 : 1); parts.push([px, py, 16 + R() * 26 * (1 - d * .35)]); }
  parts.sort((p, q) => p[1] - q[1] * 1.0 + (R() - .5) * 20);
  for (const [px, py, r] of parts) {
    const nx = (px - cx) / rx, ny = (py - cy) / ry, lit = clamp(.5 + (nx * L[0] + ny * L[1]) * .55 + (R() - .5) * .25, 0, 1);
    const gr = g.createRadialGradient(px + L[0] * r * .35, py + L[1] * r * .35, r * .08, px, py, r);
    gr.addColorStop(0, lerpRgb(B, A, Math.min(1, lit + .28))); gr.addColorStop(.6, lerpRgb(B, A, lit * .8)); gr.addColorStop(1, lerpRgb([8, 30, 14], B, .35 + lit * .3));
    g.fillStyle = gr; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
  }
  // leaf texture
  for (let i = 0; i < n * 9; i++) {
    const a = R() * 6.283, d = Math.sqrt(R()), px = cx + Math.cos(a) * d * rx * .98, py = cy + Math.sin(a) * d * ry * .92, nx = (px - cx) / rx, ny = (py - cy) / ry, lit = .5 + (nx * L[0] + ny * L[1]) * .5;
    g.fillStyle = R() < lit * .85 ? `rgba(${200 + R() * 50 | 0},${235 + R() * 20 | 0},${120 + R() * 50 | 0},${.16 + R() * .2})` : `rgba(4,28,12,${.18 + R() * .2})`;
    g.beginPath(); g.ellipse(px, py, 2 + R() * 4.5, 1.2 + R() * 2.6, R() * 3.14, 0, 7); g.fill();
  }
  // soft shading over the whole crown: dark underside, light top-left
  g.save(); g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(cx - rx * .4, cy - ry, cx + rx * .5, cy + ry); sh.addColorStop(0, 'rgba(255,255,200,.16)'); sh.addColorStop(.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,18,10,.5)');
  g.fillStyle = sh; g.fillRect(0, 0, 320, 400); g.restore();
}
function buildBroadSprite(cols, v) {
  return bigSprite(g => {
    const R = rng(60 + v * 7); trunk(g, R, 160, 400, 215, 14, 8);
    g.strokeStyle = '#4a321e'; g.lineWidth = 7; g.lineCap = 'round'; for (const dx of [-48, 40, -14]) { g.beginPath(); g.moveTo(160, 262); g.quadraticCurveTo(160 + dx * .4, 220, 160 + dx, 176); g.stroke(); }
    leafCanopy(g, R, 160, 150, 138, 118, cols[0], cols[1], 150);
  });
}
function buildPineSprite(cols, v) {
  return bigSprite(g => {
    const R = rng(70 + v * 5), A = hexRgb(cols[0]), B = hexRgb(cols[1]); trunk(g, R, 160, 400, 330, 9, 6, '#24160c');
    const tiers = 8; for (let i = 0; i < tiers; i++) {
      const by = 360 - i * 40, hw = 150 - i * 17, top = by - 76;
      const n = 90 + (tiers - i) * 6;
      for (let k = 0; k < n; k++) {
        const t = R(), side = R() < .5 ? -1 : 1, y = top + t * (by - top), w = hw * t, x = 160 + side * w * (.35 + R() * .65), len = 14 + R() * 26, lit = clamp(.5 - side * .38 + (R() - .5) * .3 - t * .08, 0, 1);
        g.strokeStyle = lerpRgb(B, A, lit); g.lineWidth = 3 + R() * 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(160 + side * w * .1, y - 2); g.quadraticCurveTo(x, y - len * .3, x + side * len * .5, y + len * .55); g.stroke();
      }
    }
    for (let i = 0; i < 520; i++) { const t = R(), y = 270 - t * 215 + 90, w = 12 + (y - 55) * .38, x = 160 + (R() - .5) * 2 * w; g.fillStyle = R() < .5 ? 'rgba(190,230,150,.18)' : 'rgba(0,20,10,.22)'; g.beginPath(); g.ellipse(x, y, 2 + R() * 3, 1 + R() * 1.5, R() * 3, 0, 7); g.fill(); }
    g.save(); g.globalCompositeOperation = 'source-atop'; const sh = g.createLinearGradient(100, 0, 240, 0); sh.addColorStop(0, 'rgba(255,255,200,.12)'); sh.addColorStop(1, 'rgba(0,15,10,.4)'); g.fillStyle = sh; g.fillRect(0, 0, 320, 400); g.restore();
  });
}
function buildSprites(tt) {
  const pal = v => tt.cols[v % tt.cols.length]; // themes may list fewer than three colour pairs (obsidian has two)
  if (tt.kind === 'broad') return [0, 1, 2].map(v => dressSprite(buildBroadSprite(pal(v), v)));
  if (tt.kind === 'pine') return [0, 1, 2].map(v => dressSprite(buildPineSprite(pal(v), v)));
  return [0, 1, 2].map(v => dressSprite(mkSprite(g => {
    const R = rng(50 + v), cols = pal(v);
    if (tt.kind === 'broad') {
      g.fillStyle = '#4b3523'; g.fillRect(74, 120, 12, 80);
      for (const [x, y, r] of [[80, 70, 56], [52, 92, 40], [108, 92, 40], [80, 108, 38], [60, 56, 34], [102, 56, 34]]) blob(g, x, y, r, cols[0], cols[1]);
      g.fillStyle = 'rgba(0,30,10,.18)'; g.beginPath(); g.ellipse(86, 128, 52, 22, 0, 0, 7); g.fill();
      for (let i = 0; i < 70; i++) { g.fillStyle = R() < .5 ? 'rgba(255,250,170,.2)' : 'rgba(0,30,10,.2)'; const a = R() * 6.28, d = Math.sqrt(R()) * 58; g.beginPath(); g.arc(80 + Math.cos(a) * d, 80 + Math.sin(a) * d * .9, 3 + R() * 5, 0, 7); g.fill(); }
    } else if (tt.kind === 'pine') {
      g.fillStyle = '#4b3523'; g.fillRect(75, 168, 10, 32);
      for (let i = 0; i < 6; i++) {
        const by = 184 - i * 27, hw = 72 - i * 11, lg = g.createLinearGradient(80 - hw, 0, 80 + hw, 0); lg.addColorStop(0, cols[0]); lg.addColorStop(1, cols[1]);
        g.fillStyle = lg; g.beginPath(); g.moveTo(80, by - 52); g.lineTo(80 + hw, by); g.lineTo(80 - hw, by); g.closePath(); g.fill();
        g.fillStyle = 'rgba(235,245,255,.28)'; g.beginPath(); g.moveTo(80, by - 52); g.lineTo(80 + hw * .45, by - 28); g.lineTo(80 - hw * .45, by - 28); g.closePath(); g.fill();
      }
    } else if (tt.kind === 'cactus') {
      if (v === 2) { // palm
        g.strokeStyle = '#7a5a34'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(78, 200); g.quadraticCurveTo(70, 130, 84, 72); g.stroke();
        for (let i = 0; i < 8; i++) { const a = -2.9 + i * .42; g.save(); g.translate(84, 70); g.rotate(a); const lg = g.createLinearGradient(0, 0, 60, 0); lg.addColorStop(0, '#2f7a34'); lg.addColorStop(1, '#6cc050'); g.fillStyle = lg; g.beginPath(); g.ellipse(34, 6, 38, 9, 0, 0, 7); g.fill(); g.restore(); }
      } else {
        const lg = g.createLinearGradient(60, 0, 100, 0); lg.addColorStop(0, cols[0]); lg.addColorStop(.5, '#7cc060'); lg.addColorStop(1, cols[1]); g.fillStyle = lg;
        g.beginPath(); g.roundRect(66, 26, 28, 174, 14); g.fill();
        if (v === 0) { g.beginPath(); g.roundRect(32, 112, 40, 14, 7); g.fill(); g.beginPath(); g.roundRect(32, 66, 15, 60, 7); g.fill(); g.beginPath(); g.roundRect(88, 90, 40, 14, 7); g.fill(); g.beginPath(); g.roundRect(113, 48, 15, 56, 7); g.fill(); }
        else { g.beginPath(); g.roundRect(88, 70, 40, 14, 7); g.fill(); g.beginPath(); g.roundRect(113, 30, 15, 54, 7); g.fill(); }
        g.strokeStyle = 'rgba(0,50,10,.25)'; g.lineWidth = 2; for (const x of [73, 80, 87]) { g.beginPath(); g.moveTo(x, 34); g.lineTo(x, 196); g.stroke(); }
      }
    } else { // bush
      for (const [x, y, r] of [[80, 125, 60], [38, 150, 42], [122, 150, 42], [80, 162, 40]]) blob(g, x, y, r, cols[0], cols[1]);
      for (let i = 0; i < 50; i++) { g.fillStyle = R() < .5 ? 'rgba(255,250,170,.2)' : 'rgba(0,30,10,.2)'; g.beginPath(); g.arc(30 + R() * 100, 100 + R() * 90, 3 + R() * 5, 0, 7); g.fill(); }
    }
  })));
}
function drawBillboards(t) {
  const h = S.hole, F = Fx(), items = [];
  for (const tr of h.trees) { const q = P3(tr.x, tr.y, 0); if (q[2] > 3 && q[2] < 650) items.push({ d: q[2], k: 't', tr, q }); }
  if (h.decor) for (const o of h.decor) { const q = P3(o.x, o.y, 0); if (q[2] > 4 && q[2] < 700) items.push({ d: q[2], k: 'dc', o, q }); }
  const pq = P3(h.px, h.py, 0); if (!h.targets && pq[2] > .8) items.push({ d: pq[2], k: 'pin', q: pq });
  if (h.targets) for (const t of h.targets) { const q = P3(t.x, t.y, 0); if (q[2] > 1) items.push({ d: q[2], k: 'flag', q, t }); }
  const bp = ballPos(), bx = bp.x, by = bp.y, bz = bp.z;
  const bq = P3(bx, by, bz); if (bq[2] > .8) items.push({ d: bq[2] - .01, k: 'ball', q: bq, bz });
  items.sort((a, b) => b.d - a.d);
  for (const it of items) {
    if (it.k === 't') {
      const tr = it.tr, sc = F / it.d, w = tr.r * TH.tree.tw * sc, hh = tr.h * sc * 1.05, x = it.q[0], y = it.q[1];
      if (x < -w || x > W + w || y < -hh || y - hh > H) continue; if (w < 2) continue;
      const spr = SPR[tr.v], sw0 = Math.sin(t * (1.3 + S.mph * .04) + tr.x * .31 + tr.y * .17) * (.012 + Math.min(S.mph, 25) * .0016) * (LK.wx.id === 'storm' ? 2.2 : 1) * w * (TH.tree.kind === 'cactus' ? .15 : 1), cut = TH.tree.kind === 'bush' ? .5 : .46, sh = spr.height, sy2 = sh * cut;
      ctx.drawImage(spr, 0, sy2, spr.width, sh - sy2, x - w / 2 + sw0 * .15, y - hh + hh * cut, w, hh * (1 - cut));
      ctx.drawImage(spr, 0, 0, spr.width, sy2, x - w / 2 + sw0, y - hh, w, hh * cut + .5);
      const fog = 1 - Math.exp(-it.d / LK.fogD); if (fog > .06) { ctx.globalAlpha = fog * .9; ctx.fillStyle = `rgb(${HAZE})`; ctx.beginPath(); ctx.ellipse(x, y - hh * .6, w * .42, hh * .45, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    } else if (it.k === 'dc') { drawDecor(it, t);
    } else if (it.k === 'flag') {
      const sc = F / it.d, x = it.q[0], y = it.q[1], ph = 3.2 * sc; ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = Math.max(1.2, .05 * sc); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - ph); ctx.stroke();
      ctx.fillStyle = '#ffd54a'; ctx.beginPath(); ctx.moveTo(x, y - ph); ctx.lineTo(x + 1.2 * sc, y - ph + .35 * sc); ctx.lineTo(x, y - ph + .7 * sc); ctx.fill();
      const txt = String(it.t.d); ctx.font = '600 14px Fredoka,sans-serif'; ctx.textAlign = 'center'; const tw = ctx.measureText(txt).width + 12, ty = y - ph - 8; ctx.fillStyle = 'rgba(10,30,20,.78)'; ctx.beginPath(); ctx.roundRect(x - tw / 2, ty - 13, tw, 20, 10); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(txt, x, ty + 2);
    } else if (it.k === 'pin') {
      const sc = F / it.d, x = it.q[0], y = it.q[1], ph = 2.5 * sc;
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(x, y, Math.max(2, .17 * sc), Math.max(1, .06 * sc), 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = Math.max(1.2, .05 * sc); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - ph); ctx.stroke();
      const wd = Math.hypot(S.wind.x, S.wind.y) || 1, wx = S.wind.x / wd, wy = S.wind.y / wd, len = (0.6 + S.mph * .05), fl = Math.sin(t * 8 + S.mph) * .08 * (1 + S.mph * .1);
      const tipP = P3(h.px + wx * len, h.py + wy * len, 2.5 - .22 + fl), botP = P3(h.px + wx * len * .15, h.py + wy * len * .15, 2.5 - .55);
      ctx.fillStyle = '#e8362e'; ctx.beginPath(); ctx.moveTo(x, y - ph); ctx.lineTo(tipP[0], tipP[1]); ctx.lineTo(botP[0], botP[1]); ctx.lineTo(x, y - ph + .5 * sc); ctx.fill();
      // yardage tag
      const d = Math.round(Math.hypot(h.px - S.ball.x, h.py - S.ball.y)); const txt = String(d), ty = y - ph - 10 - Math.min(10, 3);
      ctx.font = '600 15px Fredoka,sans-serif'; ctx.textAlign = 'center'; const tw = ctx.measureText(txt).width + 14;
      if (S.state !== 'flight') { ctx.fillStyle = 'rgba(10,30,20,.78)'; ctx.beginPath(); ctx.roundRect(x - tw / 2, ty - 14, tw, 22, 11); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(txt, x, ty + 2); }
    } else {
      const sc = F / it.d, r = Math.max(2.4, .085 * sc * (1 + it.bz / 120)), x = it.q[0], y = it.q[1];
      if (it.bz > .2) { const g = P3(bx, by, 0); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(g[0], g[1], r * 1.1, r * .4, 0, 0, 7); ctx.fill(); }
      else { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x + r * .3, y + r * .5, r * 1.1, r * .45, 0, 0, 7); ctx.fill(); }
      const gr = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#cfd6da');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
  }
}
function drawGreenGrid() {
  const h = S.hole, c = curClub(), d = Math.hypot(h.px - S.ball.x, h.py - S.ball.y);
  if (!(c.putter || d < 40) || S.state === 'flight') return;
  for (let gx = -h.gr; gx <= h.gr; gx += 2.8) for (let gy = -h.gr; gy <= h.gr; gy += 2.8) {
    const x = h.gx + gx, y = h.gy + gy; if (Math.hypot(gx, gy) > h.gr - 1) continue;
    const q = P3(x, y, 0); if (q[2] < 1.5 || q[2] > 70) continue;
    const s = slopeAt(h, x, y), m = Math.max(.00001, Math.hypot(s.x, s.y)), ux = s.x / m, uy = s.y / m, L = .45 + m * 2.6;
    const a = [x - ux * L / 2, y - uy * L / 2, 0], b = [x + ux * L / 2, y + uy * L / 2, 0];
    const hd1 = [b[0] - ux * .35 + uy * .22, b[1] - uy * .35 - ux * .22, 0], hd2 = [b[0] - ux * .35 - uy * .22, b[1] - uy * .35 + ux * .22, 0];
    const col = m > .4 ? '#ff8a5c' : m > .25 ? '#ffe27a' : '#bfe9ff';
    for (const [dx,dy] of [[2.8,0],[0,2.8]]) {
      if (Math.hypot(gx+dx,gy+dy)<h.gr) line3([[x,y,.02],[x+dx,y+dy,.02]],col,1.5,null,.46);
    }
    line3([a, b], col, 2, null, .75); line3([hd1, b, hd2], col, 2, null, .75);
  }
}
function drawAim3(t) {
  const pv = S.preview; if (!pv || (pv.putt && S.assist !== 0)) return;
  const bx = S.ball.x, by = S.ball.y, ax = Math.sin(S.aim * RAD), ay = Math.cos(S.aim * RAD);
  const L = pv.putt ? Math.max(8, pv.carry + 4) : Math.max(60, pv.carry + 20);
  const seg = []; for (let d = 1.5; d < L; d += pv.putt ? .8 : 3) seg.push([bx + ax * d, by + ay * d, 0]);
  for (let i = 0; i < seg.length - 1; i += 2) line3([seg[i], seg[i + 1]], 'rgba(255,255,255,.55)', 2.2);
  if (S.assist === 2 && !pv.putt) return;
  const end = pv.pts[pv.pts.length - 1];
  if (pv.putt) { if (S.assist === 0) line3(pv.pts, 'rgba(255,255,255,.95)', 3.4, [3, 7]); else line3([[bx, by, 0], [bx + ax * pv.carry, by + ay * pv.carry, 0]], 'rgba(255,255,255,.7)', 3, [3, 7]); }
  else {
    line3(pv.pts, 'rgba(255,215,90,.98)', 3.2);
    line3(pv.pts.map(p => [p[0], p[1], 0]), 'rgba(0,0,0,.28)', 2);
    const col = pv.end === 'water' ? 'rgba(110,210,255,.95)' : pv.end === 'tree' ? 'rgba(255,120,90,.95)' : pv.end === 'sand' ? 'rgba(255,225,130,.95)' : 'rgba(255,255,255,.95)';
    const disp = 2.2 + pv.carry * .035 * (lieMod(terrain(bx, by)).err);
    ring3(end[0], end[1], disp, col, 2.6, 'rgba(255,255,255,.12)');
    const q = P3(end[0], end[1], 0);
    if (q[2] > 1) { const lab = `${Math.round(pv.carry)}${pv.end === 'water' ? ' 💦' : pv.end === 'tree' ? ' 🌲' : ''}`; ctx.font = '600 14px Fredoka,sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeText(lab, q[0], q[1] + 22); ctx.fillStyle = '#fff'; ctx.fillText(lab, q[0], q[1] + 22); }
  }
}
function drawTracer() {
  const b = S.flying;
  if (S.state === 'flight' && b) { const tr = b.trail.concat([[b.x, b.y, Math.max(0, b.z)]]); line3(tr, 'rgba(255,255,255,.95)', 3.2); line3(tr, 'rgba(255,120,40,.5)', 6, null, .5); }
  else if (S.lastTrail && S.trailA > 0) { line3(S.lastTrail, `rgba(255,255,255,${S.trailA})`, 3); }
}
// ---- Three.js engine (falls back to the classic renderer on Low graphics or without WebGL2) ----
const G3 = { tried: false, on: false };
function use3D() {
  if (!G3.tried) { G3.tried = true; try { G3.on = !window.__noGL && !!window.G3D && G3D.init($('cv3'), { mobile: matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 600 }); } catch (e) { G3.on = false; } }
  if (G3.on && S.quality === 0 && !G3.fellBack && G3D.perf().slow) { G3.fellBack = true; toast('Switched to Classic graphics so the game runs smoothly on this device. You can change it under Graphics.', 5000); }
  if (G3.on) G3D.setQuality(S.quality); if (G3.on && !G3.labeled) { G3.labeled = true; gfxLabel(); gfxOpts(); }
  const on = G3.on && G3D.ok() && S.quality !== 2 && !(G3.fellBack && S.quality === 0); document.body.classList.toggle('g3', on); window.__g3on = on; return on;
}
function outfit3() { if (!G3.on) return; try { const w = SAVE.wear || {}, it = s => { const a = APPAREL_BY[w[s]]; return a && SAVE.owned[a.id] ? a : null; }, c = s => it(s) ? it(s).c : null, tone = SKIN_TONES[(SAVE.look || {}).skin ?? 1] || SKIN_TONES[1]; G3D.setOutfit({ hat: c('hat'), hatKind: it('hat') ? it('hat').kind || 'cap' : 'cap', polo: c('polo'), polo2: it('polo') ? it('polo').c2 : null, pat: it('polo') ? it('polo').pat || '' : '', pants: c('pants'), shorts: !!(it('pants') && it('pants').id === 'ap:pants3'), hat2: it('hat') ? it('hat').c2 : null, shoes: c('shoes'), glove: c('glove'), skin: tone[1], headTint: tone[2] }); } catch (e) { } }
// the 3D golfer at the ball (engine/src/golfer.js poses it from the swing state and the last shot)
function golfer3(st, c) {
  if (S.golferOn === false || S.menu || !S.ball || !S.hole || !['aim', 'power', 'acc', 'flight', 'holeover', 'wait'].includes(st)) return null;
  return { show: true, x: S.ball.x, y: S.ball.y, aim: S.aim * RAD, club: c.id, state: st, v: S.meter ? S.meter.v : 0, pw: S.meter ? S.meter.pw : 0, tap: S.swingMode === 'tap', left: !!S.lefty, swing: S.swingFx || null };
}
function drawLabels3() {
  const h = S.hole;
  if (h.targets) for (const t of h.targets) { const q = P3(t.x, t.y, 3.2); if (q[2] < 1) continue; const txt = String(t.d); ctx.font = '600 14px Fredoka,sans-serif'; ctx.textAlign = 'center'; const tw = ctx.measureText(txt).width + 12, ty = q[1] - 8; ctx.fillStyle = 'rgba(10,30,20,.78)'; ctx.beginPath(); ctx.roundRect(q[0] - tw / 2, ty - 14, tw, 22, 11); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(txt, q[0], ty + 2); }
  else if (S.state !== 'flight') { const q = P3(h.px, h.py, 2.5); if (q[2] > 1) { const d = Math.round(Math.hypot(h.px - S.ball.x, h.py - S.ball.y)), txt = String(d), ty = q[1] - 12; ctx.font = '600 15px Fredoka,sans-serif'; ctx.textAlign = 'center'; const tw = ctx.measureText(txt).width + 14; ctx.fillStyle = 'rgba(10,30,20,.78)'; ctx.beginPath(); ctx.roundRect(q[0] - tw / 2, ty - 14, tw, 22, 11); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(txt, q[0], ty + 2); } }
  // ball locator when the ball is far away and tiny
  const bp = ballPos(), bq = P3(bp.x, bp.y, bp.z); if (bq[2] > 60 && S.state !== 'flight') { ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bq[0], bq[1], 7, 0, 7); ctx.stroke(); }
}
function render3dG() {
  const h = S.hole; ctx.clearRect(0, 0, W, H);
  buildTerrain(h); G3D.setHole(h, TH, LK, terrainFor); if (window.__camOv) Object.assign(V, window.__camOv);
  const st = S.state, b = S.flying, c = curClub(), bp = ballPos(), R = S.react && S.react.hole === S.hi ? S.react : null;
  G3D.frame({ W, H, DPR, F: Fx(), cy: CYv(), V, time: S.time, dt: Math.min(.05, S.dt3 || .016), wind: S.wind, ball: bp, focus: st === 'flight' ? bp : S.ball,
    pin: h.targets ? null : { x: h.px, y: h.py }, state: st, putter: !!c.putter, club: c.id, back: S.meter ? (st === 'acc' ? S.meter.pw : S.meter.v) : 0,
    golfer: golfer3(st, c) });
  if (R && st === 'power') S.react = null;
}
let last3 = 0;
function render3d(dt) {
  const F = Fx(), cy = CYv(), yH = cy - F * Math.tan(V.pitch);
  if (use3D()) {
    S.dt3 = dt; render3dG();
    drawGreenGrid(); if (S.state === 'aim' || S.state === 'power' || S.state === 'acc') drawAim3(S.time);
    drawLabels3(); drawTracer(); drawWeatherFX(dt);
    const ld = !S.menu && G3D.loading && G3D.loading(); if (ld && ld.total) { const txt = `Loading course details… ${Math.round(ld.done / ld.total * 100)}%`; ctx.font = '600 13px Fredoka,sans-serif'; ctx.textAlign = 'center'; const tw = ctx.measureText(txt).width + 22, y0 = CYv() + (H - CYv()) * .35; ctx.fillStyle = 'rgba(10,30,20,.72)'; ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, y0 - 14, tw, 26, 13); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(txt, W / 2, y0 + 4); }
    return;
  }
  drawSky(S.time, yH); renderGround();
  drawGreenGrid(); if (S.state === 'aim' || S.state === 'power' || S.state === 'acc') drawAim3(S.time);
  drawBillboards(S.time); drawTracer(); drawParticles3(); drawWeatherFX(dt);
}
function drawParticles3() {
  for (const p of S.particles) { const q = P3(p.x, p.y, p.z); if (q[2] < 1) continue; ctx.globalAlpha = Math.max(0, 1 - p.t / p.life); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(1.5, p.r * Fx() / q[2] * .35), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
}
function stepParticles(dt) {
  S.particles = S.particles.filter(p => (p.t += dt) < p.life);
  for (const p of S.particles) { p.vz -= 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z = Math.max(0, p.z + p.vz * dt); }
}
function puff(x, y, col, n, z = 0) { for (let i = 0; i < n; i++) S.particles.push({ x, y, z, vx: (Math.random() - .5) * 8, vy: (Math.random() - .5) * 8, vz: 3 + Math.random() * 6, life: .5 + Math.random() * .5, t: 0, col, r: 1 + Math.random() * 1.2 }); }
function splash(x, y) { for (let i = 0; i < 26; i++) S.particles.push({ x, y, z: 0, vx: (Math.random() - .5) * 10, vy: (Math.random() - .5) * 10, vz: 5 + Math.random() * 10, life: .9, t: 0, col: '#bfeaff', r: 1.3 }); }

