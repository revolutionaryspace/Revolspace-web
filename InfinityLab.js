// Scroll karne par sections dheere se dikhte hain (Revolspace.js jaisa hi)
(() => {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.remove('hidden');
    seen.unobserve(e.target);
  }), { threshold: .12 });
  document.querySelectorAll('.reveal').forEach(el => { el.classList.add('hidden'); seen.observe(el); });
})();

// Realistic 3D infinity: polished metal tube, studio-light reflections (raw WebGL, koi library nahi)
(() => {
  const canvas = document.getElementById('infinity');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return;   // WebGL nahi to simple SVG infinity dikhega

  const VERT = `
    attribute vec3 aPos; attribute vec3 aNor;
    uniform mat3 uRot; uniform mat4 uProj; uniform float uScale, uDist;
    varying vec3 vN, vW;
    void main() {
      vec3 w = uRot * (aPos * uScale);
      vW = w; vN = uRot * aNor;
      gl_Position = uProj * vec4(w.x, w.y, w.z - uDist, 1.0);
    }`;
  const FRAG = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec3 vN, vW;
    uniform vec3 uCam;
    // studio lighting: ek upar ka softbox, left key strip, right neeli rim light
    vec3 env(vec3 r) {
      vec3 c = mix(vec3(.008,.011,.02), vec3(.07,.1,.17), r.y * .5 + .5);
      c += vec3(1.7,1.8,2.0) * smoothstep(.55,.78,r.y) * smoothstep(1.0,.35,abs(r.x));
      c += vec3(2.3,2.15,1.95) * smoothstep(.80,.90, dot(r, normalize(vec3(-.75,.25,.6))));
      c += vec3(.30,.65,1.7) * smoothstep(.78,.90, dot(r, normalize(vec3(.85,.1,-.45))));
      c += vec3(.5,.55,.65) * smoothstep(.93,.99, dot(r, normalize(vec3(.1,-.2,1.0)))) * .6;
      c += exp(-abs(r.y) * 24.) * vec3(.14,.18,.26);
      c += vec3(.02,.04,.08) * smoothstep(0.,-.8,r.y);
      return c;
    }
    void main() {
      vec3 N = normalize(vN);
      vec3 V = normalize(uCam - vW);
      float ndv = max(dot(N, V), 0.);
      vec3 R = reflect(-V, N);
      vec3 F0 = vec3(.80,.84,.92);
      vec3 F = F0 + (1. - F0) * pow(1. - ndv, 5.);
      vec3 col = env(R) * F;
      col += env(N) * .10 * (1. - F);            // halka soft bounce
      col += vec3(.006,.01,.02);
      col = col / (1. + col);                    // tone map
      col = pow(col, vec3(1. / 2.2));
      gl_FragColor = vec4(col, 1.);
    }`;

  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);

  // tube mesh: lemniscate (infinity) curve, dono strands z mein thode alag taaki cross hote waqt takraye nahi
  const SEG = 360, RAD = 40, TUBE = .085, ZAMP = .2;
  const P = t => { const s = Math.sin(t), c = Math.cos(t), d = 1 + s * s; return [c / d, s * c / d, ZAMP * s]; };
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const pos = [], nor = [], idx = [];
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG * Math.PI * 2, e = 1e-3;
    const p = P(t), a = P(t - e), b = P(t + e);
    const T = norm([b[0]-a[0], b[1]-a[1], b[2]-a[2]]);
    const N0 = norm(cross(T, [0, 0, 1]));
    const B = cross(T, N0);
    for (let j = 0; j <= RAD; j++) {
      const f = j / RAD * Math.PI * 2, cf = Math.cos(f), sf = Math.sin(f);
      const n = [cf*N0[0] + sf*B[0], cf*N0[1] + sf*B[1], cf*N0[2] + sf*B[2]];
      pos.push(p[0] + TUBE*n[0], p[1] + TUBE*n[1], p[2] + TUBE*n[2]);
      nor.push(n[0], n[1], n[2]);
    }
  }
  const row = RAD + 1;
  for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
    const a = i * row + j, b = a + row;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const buf = (target, data) => { gl.bindBuffer(target, gl.createBuffer()); gl.bufferData(target, data, gl.STATIC_DRAW); };
  buf(gl.ARRAY_BUFFER, new Float32Array(pos));
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
  buf(gl.ARRAY_BUFFER, new Float32Array(nor));
  const aNor = gl.getAttribLocation(prog, 'aNor');
  gl.enableVertexAttribArray(aNor); gl.vertexAttribPointer(aNor, 3, gl.FLOAT, false, 0, 0);
  buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx));

  const uRot = gl.getUniformLocation(prog, 'uRot'), uProj = gl.getUniformLocation(prog, 'uProj');
  const uScale = gl.getUniformLocation(prog, 'uScale'), uDist = gl.getUniformLocation(prog, 'uDist');
  const uCam = gl.getUniformLocation(prog, 'uCam');
  const DIST = 4.2, FOV = 34 * Math.PI / 180;
  gl.uniform1f(uScale, 1.5); gl.uniform1f(uDist, DIST); gl.uniform3f(uCam, 0, 0, DIST);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let drag = 0, dragX = null, visible = true, last = 0, time = still ? 2.2 : 0;

  const draw = () => {
    const yaw = drag + (still ? .5 : .55 * Math.sin(time * .45));
    const pitch = .26 + (still ? 0 : .07 * Math.sin(time * .31));
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    // R = Rx(pitch) * Ry(yaw), column-major
    const m = [
      [cy,      0,   sy],
      [sx*sy,   cx, -sx*cy],
      [-cx*sy,  sx,  cx*cy]
    ];
    gl.uniformMatrix3fv(uRot, false, new Float32Array([m[0][0],m[1][0],m[2][0], m[0][1],m[1][1],m[2][1], m[0][2],m[1][2],m[2][2]]));
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
  };
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(Math.round(canvas.clientWidth * dpr), 1);
    canvas.height = Math.max(Math.round(canvas.clientHeight * dpr), 1);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const f = 1 / Math.tan(FOV / 2), asp = canvas.width / canvas.height, n = .1, fa = 20;
    gl.uniformMatrix4fv(uProj, false, new Float32Array([f/asp,0,0,0, 0,f,0,0, 0,0,(fa+n)/(n-fa),-1, 0,0,2*fa*n/(n-fa),0]));
    draw();
  };

  resize();
  canvas.classList.add('ready');
  canvas.parentElement.classList.add('gl');
  new ResizeObserver(resize).observe(canvas);
  canvas.addEventListener('pointerdown', e => { dragX = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (dragX === null) return;
    drag += (e.clientX - dragX) * .008;
    dragX = e.clientX;
    if (still) draw();
  });
  ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => dragX = null));
  if (still) return;
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(canvas);
  requestAnimationFrame(function loop(t) {
    const dt = Math.min((t - (last || t)) / 1000, .1);
    last = t;
    if (visible) { time += dt; draw(); }
    requestAnimationFrame(loop);
  });
})();

// Navbar: scroll karne par background aata hai (navbar hamesha upar dikhta hai)
(() => {
  const nav = document.querySelector('.nav');
  if (!nav) return;
  const update = () => nav.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', update, { passive: true });
  update();
})();