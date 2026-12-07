/* Interactive ink background: a small WebGL "stable fluids" simulation.
   Written for this site, following the approach of Pavel Dobryakov's WebGL Fluid Simulation (MIT licence,
   github.com/PavelDoGreat/WebGL-Fluid-Simulation). Move the mouse / drag a finger to stir it; click or tap for a burst.
   Turns itself off for "reduce motion" and when WebGL is missing. */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  canvas.className = "fluid";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const params = { alpha: true, depth: false, stencil: false, antialias: false, preserveDrawingBuffer: false };
  let gl = canvas.getContext("webgl2", params), isGL2 = !!gl;
  if (!gl) gl = canvas.getContext("webgl", params) || canvas.getContext("experimental-webgl", params);
  if (!gl) { canvas.remove(); return; }

  const mobile = matchMedia("(hover: none)").matches;
  const C = {
    SIM: mobile ? 96 : 128, DYE: mobile ? 512 : 1024,
    DENSITY_DISSIPATION: 0.55, VELOCITY_DISSIPATION: 0.6, PRESSURE: 0.8, PRESSURE_ITER: 18,
    CURL: 18, SPLAT_RADIUS: 0.22, SPLAT_FORCE: 5200,
    COLORS: [[0.12, 0.42, 1.0], [0.2, 0.6, 1.0], [0.42, 0.74, 1.0], [0.08, 0.32, 0.92], [0.28, 0.52, 0.98]],
  };

  // ---- formats ----
  let halfFloat, linear;
  if (isGL2) { gl.getExtension("EXT_color_buffer_float"); linear = gl.getExtension("OES_texture_float_linear"); }
  else { halfFloat = gl.getExtension("OES_texture_half_float"); linear = gl.getExtension("OES_texture_half_float_linear"); }
  const HF = isGL2 ? gl.HALF_FLOAT : halfFloat && halfFloat.HALF_FLOAT_OES;
  if (!HF) { canvas.remove(); return; }
  const fmt = (internal, format) => {
    if (!isGL2) return { internal: gl.RGBA, format: gl.RGBA };
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, 4, 4, 0, format, HF, null);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    return ok ? { internal, format } : { internal: gl.RGBA16F, format: gl.RGBA };
  };
  const RGBA = isGL2 ? fmt(gl.RGBA16F, gl.RGBA) : fmt();
  const RG = isGL2 ? fmt(gl.RG16F, gl.RG) : RGBA;
  const R = isGL2 ? fmt(gl.R16F, gl.RED) : RGBA;
  const FILTER = linear ? gl.LINEAR : gl.NEAREST;

  // ---- shaders ----
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const VS = sh(gl.VERTEX_SHADER, `precision highp float;attribute vec2 aPosition;varying vec2 vUv,vL,vR,vT,vB;uniform vec2 texelSize;
    void main(){vUv=aPosition*.5+.5;vL=vUv-vec2(texelSize.x,0.);vR=vUv+vec2(texelSize.x,0.);vT=vUv+vec2(0.,texelSize.y);vB=vUv-vec2(0.,texelSize.y);gl_Position=vec4(aPosition,0.,1.);}`);
  const prog = src => {
    const p = gl.createProgram(); gl.attachShader(p, VS); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, "precision highp float;precision highp sampler2D;" + src));
    gl.bindAttribLocation(p, 0, "aPosition"); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("fluid: " + gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
    return { p, u, bind() { gl.useProgram(p); } };
  };
  const P = {
    clear: prog(`varying highp vec2 vUv;uniform sampler2D uTexture;uniform float value;void main(){gl_FragColor=value*texture2D(uTexture,vUv);}`),
    splat: prog(`varying vec2 vUv;uniform sampler2D uTarget;uniform float aspectRatio;uniform vec3 color;uniform vec2 point;uniform float radius;
      void main(){vec2 p=vUv-point;p.x*=aspectRatio;vec3 s=exp(-dot(p,p)/radius)*color;gl_FragColor=vec4(texture2D(uTarget,vUv).xyz+s,1.);}`),
    advect: prog(`varying vec2 vUv;uniform sampler2D uVelocity,uSource;uniform vec2 texelSize;uniform float dt,dissipation;
      void main(){vec2 c=vUv-dt*texture2D(uVelocity,vUv).xy*texelSize;gl_FragColor=texture2D(uSource,c)/(1.+dissipation*dt);}`),
    divergence: prog(`varying highp vec2 vUv,vL,vR,vT,vB;uniform sampler2D uVelocity;
      void main(){float L=texture2D(uVelocity,vL).x,R=texture2D(uVelocity,vR).x,T=texture2D(uVelocity,vT).y,B=texture2D(uVelocity,vB).y;vec2 C=texture2D(uVelocity,vUv).xy;
      if(vL.x<0.)L=-C.x;if(vR.x>1.)R=-C.x;if(vT.y>1.)T=-C.y;if(vB.y<0.)B=-C.y;gl_FragColor=vec4(.5*(R-L+T-B),0.,0.,1.);}`),
    curl: prog(`varying highp vec2 vUv,vL,vR,vT,vB;uniform sampler2D uVelocity;
      void main(){float L=texture2D(uVelocity,vL).y,R=texture2D(uVelocity,vR).y,T=texture2D(uVelocity,vT).x,B=texture2D(uVelocity,vB).x;gl_FragColor=vec4(.5*(R-L-T+B),0.,0.,1.);}`),
    vorticity: prog(`varying vec2 vUv,vL,vR,vT,vB;uniform sampler2D uVelocity,uCurl;uniform float curl,dt;
      void main(){float L=texture2D(uCurl,vL).x,R=texture2D(uCurl,vR).x,T=texture2D(uCurl,vT).x,B=texture2D(uCurl,vB).x,C=texture2D(uCurl,vUv).x;
      vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L));f/=length(f)+.0001;f*=curl*C;f.y*=-1.;vec2 v=texture2D(uVelocity,vUv).xy+f*dt;gl_FragColor=vec4(clamp(v,-1000.,1000.),0.,1.);}`),
    pressure: prog(`varying highp vec2 vUv,vL,vR,vT,vB;uniform sampler2D uPressure,uDivergence;
      void main(){float L=texture2D(uPressure,vL).x,R=texture2D(uPressure,vR).x,T=texture2D(uPressure,vT).x,B=texture2D(uPressure,vB).x,d=texture2D(uDivergence,vUv).x;gl_FragColor=vec4((L+R+B+T-d)*.25,0.,0.,1.);}`),
    gradient: prog(`varying highp vec2 vUv,vL,vR,vT,vB;uniform sampler2D uPressure,uVelocity;
      void main(){float L=texture2D(uPressure,vL).x,R=texture2D(uPressure,vR).x,T=texture2D(uPressure,vT).x,B=texture2D(uPressure,vB).x;vec2 v=texture2D(uVelocity,vUv).xy-vec2(R-L,T-B);gl_FragColor=vec4(v,0.,1.);}`),
    display: prog(`varying vec2 vUv;uniform sampler2D uTexture;
      void main(){vec3 c=texture2D(uTexture,vUv).rgb;c=c/(1.+c*.35);float a=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c,clamp(a,0.,1.));}`),
  };

  // ---- geometry ----
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(0);
  const blit = target => {
    if (target) { gl.viewport(0, 0, target.w, target.h); gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo); }
    else { gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  };

  // ---- framebuffers ----
  const fbo = (w, h, f) => {
    gl.activeTexture(gl.TEXTURE0); const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, FILTER); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, FILTER);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, f.internal, w, h, 0, f.format, HF, null);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo: fb, w, h, tx: 1 / w, ty: 1 / h, attach(id) { gl.activeTexture(gl.TEXTURE0 + id); gl.bindTexture(gl.TEXTURE_2D, tex); return id; } };
  };
  const dbl = (w, h, f) => { let a = fbo(w, h, f), b = fbo(w, h, f);
    return { w, h, tx: a.tx, ty: a.ty, get read() { return a; }, get write() { return b; }, swap() { [a, b] = [b, a]; } }; };
  const res = n => { const ar = gl.drawingBufferWidth / gl.drawingBufferHeight, mn = Math.round(n), mx = Math.round(n * (ar < 1 ? 1 / ar : ar));
    return gl.drawingBufferWidth > gl.drawingBufferHeight ? [mx, mn] : [mn, mx]; };
  let dye, vel, div, curl, pres;
  const init = () => { const [sw, sh2] = res(C.SIM), [dw, dh] = res(C.DYE);
    dye = dbl(dw, dh, RGBA); vel = dbl(sw, sh2, RG); div = fbo(sw, sh2, R); curl = fbo(sw, sh2, R); pres = dbl(sw, sh2, R); };
  const resize = () => { const dpr = Math.min(devicePixelRatio || 1, 1.5), w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; init(); } };
  resize(); addEventListener("resize", resize);

  // ---- interaction ----
  const color = (k = 1) => { const c = C.COLORS[(Math.random() * C.COLORS.length) | 0]; return [c[0] * .18 * k, c[1] * .18 * k, c[2] * .18 * k]; };
  const splat = (x, y, dx, dy, c, r = C.SPLAT_RADIUS) => {
    const ar = canvas.width / canvas.height;
    P.splat.bind(); gl.uniform1i(P.splat.u.uTarget, vel.read.attach(0)); gl.uniform1f(P.splat.u.aspectRatio, ar);
    gl.uniform2f(P.splat.u.point, x, y); gl.uniform3f(P.splat.u.color, dx, dy, 0); gl.uniform1f(P.splat.u.radius, r / 100 * (ar > 1 ? ar : 1));
    blit(vel.write); vel.swap();
    gl.uniform1i(P.splat.u.uTarget, dye.read.attach(0)); gl.uniform3f(P.splat.u.color, c[0], c[1], c[2]); blit(dye.write); dye.swap();
  };
  const burst = (x, y, n = 8) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, f = 240 + Math.random() * 320;
    splat(x, y, Math.cos(a) * f, Math.sin(a) * f, color(1.75), C.SPLAT_RADIUS * 1.35); } };
  const pos = e => [e.clientX / innerWidth, 1 - e.clientY / innerHeight];
  // only a click or tap stirs the ink; moving or dragging the mouse does nothing
  // (taps on the empty parts of cards and panels count too, so the lower sections react like the top)
  addEventListener("pointerdown", e => { if (e.target.closest("a,button,input,label,video,dialog,summary")) return; const [x, y] = pos(e); burst(x, y); }, { passive: true });
  // a few soft bursts when the page opens, then an occasional drift so it never looks dead, wherever you are on the page
  for (let i = 0; i < 5; i++) setTimeout(() => burst(.15 + Math.random() * .7, .35 + Math.random() * .5, 3), 150 + i * 260);
  setInterval(() => { if (!document.hidden) { const x = Math.random(), y = .2 + Math.random() * .7;
    splat(x, y, (Math.random() - .5) * 900, (Math.random() - .5) * 900, color(.9)); } }, 2600);
  // scrolling into a new part of the page lets a soft wisp of ink in from the side (at most about once a second)
  let lastY = scrollY, lastWisp = 0;
  addEventListener("scroll", () => { const now = performance.now();
    if (Math.abs(scrollY - lastY) > innerHeight * 0.45 && now - lastWisp > 1100) { lastY = scrollY; lastWisp = now;
      const left = Math.random() < .5, x = left ? .04 + Math.random() * .12 : .84 + Math.random() * .12, y = .25 + Math.random() * .55;
      splat(x, y, (left ? 1 : -1) * (380 + Math.random() * 300), (Math.random() - .5) * 400, color(1.1)); } }, { passive: true });

  // ---- loop ----
  let last = performance.now();
  const step = dt => {
    gl.disable(gl.BLEND);
    P.curl.bind(); gl.uniform2f(P.curl.u.texelSize, vel.tx, vel.ty); gl.uniform1i(P.curl.u.uVelocity, vel.read.attach(0)); blit(curl);
    P.vorticity.bind(); gl.uniform2f(P.vorticity.u.texelSize, vel.tx, vel.ty); gl.uniform1i(P.vorticity.u.uVelocity, vel.read.attach(0));
    gl.uniform1i(P.vorticity.u.uCurl, curl.attach(1)); gl.uniform1f(P.vorticity.u.curl, C.CURL); gl.uniform1f(P.vorticity.u.dt, dt); blit(vel.write); vel.swap();
    P.divergence.bind(); gl.uniform2f(P.divergence.u.texelSize, vel.tx, vel.ty); gl.uniform1i(P.divergence.u.uVelocity, vel.read.attach(0)); blit(div);
    P.clear.bind(); gl.uniform1i(P.clear.u.uTexture, pres.read.attach(0)); gl.uniform1f(P.clear.u.value, C.PRESSURE); blit(pres.write); pres.swap();
    P.pressure.bind(); gl.uniform2f(P.pressure.u.texelSize, vel.tx, vel.ty); gl.uniform1i(P.pressure.u.uDivergence, div.attach(0));
    for (let i = 0; i < C.PRESSURE_ITER; i++) { gl.uniform1i(P.pressure.u.uPressure, pres.read.attach(1)); blit(pres.write); pres.swap(); }
    P.gradient.bind(); gl.uniform2f(P.gradient.u.texelSize, vel.tx, vel.ty); gl.uniform1i(P.gradient.u.uPressure, pres.read.attach(0));
    gl.uniform1i(P.gradient.u.uVelocity, vel.read.attach(1)); blit(vel.write); vel.swap();
    P.advect.bind(); gl.uniform2f(P.advect.u.texelSize, vel.tx, vel.ty); const v = vel.read.attach(0);
    gl.uniform1i(P.advect.u.uVelocity, v); gl.uniform1i(P.advect.u.uSource, v); gl.uniform1f(P.advect.u.dt, dt);
    gl.uniform1f(P.advect.u.dissipation, C.VELOCITY_DISSIPATION); blit(vel.write); vel.swap();
    gl.uniform1i(P.advect.u.uVelocity, vel.read.attach(0)); gl.uniform1i(P.advect.u.uSource, dye.read.attach(1));
    gl.uniform1f(P.advect.u.dissipation, C.DENSITY_DISSIPATION); blit(dye.write); dye.swap();
  };
  const frame = now => {
    const dt = Math.min((now - last) / 1000, 0.016666); last = now;
    if (!document.hidden) { resize(); step(dt);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.BLEND);
      P.display.bind(); gl.uniform1i(P.display.u.uTexture, dye.read.attach(0)); blit(null); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // the same full glow everywhere: the top of the page, lower sections and every page
})();
