// ===== HOME: realistic deep-space background (Milky Way, nebula, dhool, taare) - sirf code, koi image download nahi =====
(() => {
  const c = document.getElementById('space');
  const g = c && c.getContext('2d');
  if (!g) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0, h = 0, dpr = 1, sky = null, twinkle = [], shoot = null, wait = 3, visible = true, last = 0, time = 0;

  // Milky Way ki gas aur dust: GPU par ek hi baar render hoti hai
  const nebula = (W, H) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const gl = cv.getContext('webgl', { preserveDrawingBuffer: true });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform vec2 res;
      float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<6;i++){ v+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return v; }
      void main(){
        vec2 uv = gl_FragCoord.xy/res;
        float asp = res.x/res.y;
        vec2 p = vec2((uv.x-.5)*asp, uv.y-.5);
        float s = max(asp, 1.);
        vec2 cen = vec2((asp > 1. ? .22 : 0.)*asp, asp > 1. ? .04 : .16);
        float an = asp > 1. ? 1.0 : .75;
        mat2 rot = mat2(cos(an),-sin(an),sin(an),cos(an));
        vec2 q = rot*(p-cen);
        vec2 warp = vec2(fbm(p*3.+1.7), fbm(p*3.+8.3)) - .5;
        float d = q.y + warp.x*.16;
        float band = exp(-d*d/(.030*s));
        float core = exp(-d*d/(.006*s)) * exp(-q.x*q.x*1.6);
        float cloud = fbm(q*vec2(3.5,6.) + warp*2.2);
        float fine = fbm(q*16. + warp*4.);
        float dust = smoothstep(.44,.72, fbm(q*vec2(4.,11.) + warp*3. + 5.)) * exp(-d*d/.008);
        vec3 col = vec3(.004,.006,.014);
        col += vec3(.10,.14,.27) * band * pow(cloud,1.6) * 1.5;
        col += vec3(.52,.40,.33) * core * pow(cloud,1.4) * (.45 + fine) * 1.1;
        col += vec3(.22,.20,.24) * band * pow(fine,3.) * 1.3;
        float n1 = fbm(p*2.3 + warp*1.5 + 3.), n2 = fbm(p*2.8 + warp*2. + 11.);
        col += vec3(.20,.05,.13) * smoothstep(.52,.85,n1) * band * .9;
        col += vec3(.02,.11,.17) * smoothstep(.50,.86,n2) * (.25 + band*.6);
        col *= 1. - dust*.82;
        col *= 1. - .35*dot(p/vec2(asp,1.), p/vec2(asp,1.));
        if (asp > 1.) col *= mix(.45, 1., smoothstep(.18,.62,uv.x));   // text ke peeche thoda andhera
        col += (hash(gl_FragCoord.xy)-.5)/200.;
        gl_FragColor = vec4(col,1.);
      }`));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(gl.getUniformLocation(pr, 'res'), W, H); gl.viewport(0, 0, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const out = document.createElement('canvas'); out.width = W; out.height = H; out.getContext('2d').drawImage(cv, 0, 0);
    const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    return out;
  };

  // asli taaron ke rang (neela-safed se narangi)
  const tint = () => { const r = Math.random(); return r < .2 ? '170,198,255' : r < .68 ? '236,242,255' : r < .88 ? '255,236,205' : '255,196,150'; };

  const build = () => {
    sky = document.createElement('canvas'); sky.width = c.width; sky.height = c.height;
    const s = sky.getContext('2d');
    const neb = nebula(c.width, c.height);
    if (neb) s.drawImage(neb, 0, 0); else { s.fillStyle = '#02030a'; s.fillRect(0, 0, c.width, c.height); }
    s.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dot = (x, y, r, rgb, a) => { s.fillStyle = `rgba(${rgb},${a.toFixed(3)})`; s.beginPath(); s.arc(x, y, r, 0, 6.2832); s.fill(); };
    const area = w * h;
    for (let i = 0, n = Math.min(3200, area / 420); i < n; i++) { const m = Math.random(); dot(Math.random() * w, Math.random() * h, .25 + m * m * m * .8, tint(), .12 + m * m * .7); }
    // Milky Way ki patti mein ghane, bareek taare
    const asp = w / h, an = asp > 1 ? 1.0 : .75, cx = w * (asp > 1 ? .72 : .5), cy = h * (asp > 1 ? .46 : .34), dx = Math.cos(an), dy = -Math.sin(an);
    const L = Math.hypot(w, h), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    for (let i = 0, n = Math.min(5200, area / 260); i < n; i++) {
      const u = gauss() * L * .75, v = gauss() * h * .2;
      dot(cx + dx * u - dy * v, cy + dy * u + dx * v, .2 + Math.random() * .45, tint(), .1 + Math.random() * .45);
    }
    twinkle = Array.from({ length: Math.round(Math.min(90, Math.max(30, area / 16000))) }, (_, i) => ({
      x: Math.random() * w, y: Math.random() * h, r: .7 + Math.pow(Math.random(), 3) * 1.1, a: .5 + Math.random() * .5, p: Math.random() * 6.28, sp: .5 + Math.random() * 1.6, rgb: tint(), spike: i < 6
    }));
  };

  const draw = dt => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    // bahut halka camera drift
    const z = 1.04, ox = Math.sin(time * .025) * .012 * c.width, oy = Math.cos(time * .019) * .012 * c.height;
    g.drawImage(sky, -(z - 1) * c.width / 2 + ox, -(z - 1) * c.height / 2 + oy, c.width * z, c.height * z);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const s of twinkle) {
      const al = s.a * (.75 + .25 * Math.sin(time * s.sp * 2 + s.p));
      const halo = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 5);
      halo.addColorStop(0, `rgba(${s.rgb},${al.toFixed(3)})`); halo.addColorStop(.18, `rgba(${s.rgb},${(al * .45).toFixed(3)})`); halo.addColorStop(1, `rgba(${s.rgb},0)`);
      g.fillStyle = halo; g.fillRect(s.x - s.r * 5, s.y - s.r * 5, s.r * 10, s.r * 10);
      if (s.spike) {                                   // chamakdar taaron ki telescope wali kirne
        const l = s.r * 11;
        for (const [ax, ay] of [[1, 0], [0, 1]]) {
          const gr = g.createLinearGradient(s.x - ax * l, s.y - ay * l, s.x + ax * l, s.y + ay * l);
          gr.addColorStop(0, `rgba(${s.rgb},0)`); gr.addColorStop(.5, `rgba(${s.rgb},${(al * .6).toFixed(3)})`); gr.addColorStop(1, `rgba(${s.rgb},0)`);
          g.strokeStyle = gr; g.lineWidth = .8; g.beginPath(); g.moveTo(s.x - ax * l, s.y - ay * l); g.lineTo(s.x + ax * l, s.y + ay * l); g.stroke();
        }
      }
    }
    if (dt && shoot) {                                  // kabhi kabhi toot-ta tara
      const p = shoot; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      const gr = g.createLinearGradient(p.x, p.y, p.x - p.vx * .14, p.y - p.vy * .14);
      gr.addColorStop(0, `rgba(255,255,255,${Math.max(0, Math.min(1, p.life * 2)).toFixed(2)})`); gr.addColorStop(1, 'rgba(160,200,255,0)');
      g.strokeStyle = gr; g.lineWidth = 1.4; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .14, p.y - p.vy * .14); g.stroke();
      if (p.life <= 0) shoot = null;
    }
  };

  const resize = () => {
    const nw = c.clientWidth, nh = c.clientHeight;
    if (!nw || !nh) return;
    if (sky && nw === w && Math.abs(nh - h) < 120) return;   // phone par address bar hilne se dobara na bane
    w = nw; h = nh; dpr = Math.min(devicePixelRatio || 1, 1.5);
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    build(); draw(0);
  };
  let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(resize, 150); }); resize();
  if (still || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(c);
  requestAnimationFrame(function loop(t) {
    const dt = Math.min((t - (last || t)) / 1000, .1); last = t;
    if (visible && !document.hidden && sky) {
      time += dt; wait -= dt;
      if (wait <= 0 && !shoot) { shoot = { x: Math.random() * w * .8 + w * .2, y: Math.random() * h * .4, vx: -(520 + Math.random() * 300), vy: 220 + Math.random() * 160, life: .9 }; wait = 6 + Math.random() * 7; }
      draw(dt);
    }
    requestAnimationFrame(loop);
  });
})();

// Scroll karne par sections dheere se dikhte hain
(() => {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.remove('hidden');
    seen.unobserve(e.target);
  }), { threshold: .12 });
  document.querySelectorAll('.reveal').forEach(el => { el.classList.add('hidden'); seen.observe(el); });
})();

// Home page se What We Do tak scroll transition
(() => {
  const hero = document.getElementById('home');
  const next = document.getElementById('what-we-do');
  if (!hero || !next || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const clamp = v => Math.min(Math.max(v, 0), 1);
  let waiting = false;
  const update = () => {
    waiting = false;
    hero.style.setProperty('--p', clamp(scrollY / hero.offsetHeight).toFixed(3));
    next.style.setProperty('--enter', clamp((innerHeight - next.getBoundingClientRect().top) / (innerHeight * .7)).toFixed(3));
  };
  const queue = () => { if (!waiting) { waiting = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
})();
// Navbar: scroll karne par background aata hai (navbar hamesha upar dikhta hai)
(() => {
  const nav = document.querySelector('.nav');
  if (!nav) return;
  const update = () => nav.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', update, { passive: true });
  update();
})();

// ===== 3D TECH MODELS (three.js r128) =====
// What We Do = processor chip, About = circuit board. Dono sirf haath se drag karke ghumte hain.
function techStage(canvas, build, opts = {}) {
  if (!canvas || typeof THREE === 'undefined') return;
  const small = matchMedia('(max-width:800px)').matches, shadows = !opts.lite;   // lite = shadow/floor nahi (hero ke liye)
  const selfShadow = shadows || !!opts.selfShadow;                                 // hero: floor nahi, par parts par shadow
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (e) { console.warn('WebGL nahi chala:', e); return; }                      // site phir bhi khulti rahe
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));             // phone par halka
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = selfShadow;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
  const aniso = renderer.capabilities.getMaxAnisotropy();

  // studio reflections: andhera kamra, safed aur neeli softbox lights
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.MeshBasicMaterial({ color: 0x06080c, side: THREE.BackSide })));
  [[0, 30, 0, 34, 34, 0xffffff, 1.2], [-28, 10, 14, 10, 26, 0xffffff, .9], [28, 6, -10, 8, 26, 0x8fc0ff, 1.2], [0, 5, 30, 34, 5, 0xffffff, .6]]
    .forEach(([x, y, z, w, h, c, k]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    });
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, .02).texture;

  scene.add(new THREE.HemisphereLight(0xdfeaff, 0x0a0d12, .35));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(-4, 9, 5); key.castShadow = selfShadow;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  key.shadow.bias = -.0005;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fc0ff, 1.8); rim.position.set(6, 3, -6); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .5 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; if (shadows) scene.add(floor);

  // canvas se texture banane ka helper
  const tex = (w, h, draw, srgb = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = aniso;
    if (srgb) t.encoding = THREE.sRGBEncoding;
    return t;
  };
  const glowTex = tex(128, 128, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(160,210,255,.55)'); r.addColorStop(1, 'rgba(60,140,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, s, s);
  });
  // neeche halki neeli roshni (jaise object glow kar raha ho)
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.5), new THREE.MeshBasicMaterial({ map: glowTex, color: 0x2f6fd8, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = .01; if (shadows) scene.add(pool);

  const model = new THREE.Group(); scene.add(model);
  const tick = build({ model, camera, tex, glowTex, key, scene, renderer }) || (() => {});
  model.traverse(o => { if (o.isMesh && !o.userData.noShadow) { o.castShadow = true; o.receiveShadow = true; } });

  // sirf drag se ghumna, chhodne par thoda slide karke rukta hai
  let yaw = model.userData.yaw0 !== undefined ? model.userData.yaw0 : -.5, vel = 0, dragX = null, visible = true, last = 0;
  canvas.addEventListener('pointerdown', e => { dragX = e.clientX; vel = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (dragX === null) return;
    if (!e.buttons) { dragX = null; return; }                  // button/ungli chhod di -> drag band (bina pakde nahi ghumna chahiye)
    const d = (e.clientX - dragX) * .008; dragX = e.clientX; yaw += d; vel = Math.max(-2.2, Math.min(2.2, d * 60));   // inertia ki speed limit
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => canvas.addEventListener(t, () => dragX = null));

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    if (camera.userData.fit) camera.userData.fit(w, h);   // model chahe to apni framing laga sakta hai (rocket full-screen flight)
    camera.updateProjectionMatrix();
  };
  camera.userData.resize = resize;
  addEventListener('resize', resize); resize();
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(canvas);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(function loop(t) {
    const dt = Math.min((t - (last || t)) / 1000, .1); last = t;
    if (visible || (model.userData.forceRun && model.userData.forceRun())) {   // forceRun: rocket home page par bhi launch ho sake
      if (dragX === null) { yaw += vel * dt; vel *= Math.pow(.003, dt); if (Math.abs(vel) < .02) vel = 0; if (!still && model.userData.spin) yaw += model.userData.spin * dt; }   // chhodte hi jaldi ruk jaye; spin = apne aap dheere ghumna
      model.rotation.y = yaw;
      if (!still) tick(t / 1000, dt);
      renderer.render(scene, camera);
      canvas.classList.add('ready');
    }
    requestAnimationFrame(loop);
  });
}

const RS_FONT = '"Orbitron", "Share Tech Mono", monospace';
const rsInst = (geo, mat, list) => {   // ek jaise chhote parts (pins, resistors) ek saath
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach(([x, y, z, ry = 0], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  return m;
};
const rsGold = () => new THREE.MeshStandardMaterial({ color: 0xe0b45a, metalness: 1, roughness: .22 });



// ---------- shared helpers ----------
const rsV = (...a) => new THREE.Vector3(...a);
const rsSeg = (parent, a, b, r1, r2, mat, n = 28) => {   // do points ke beech tapered cylinder
  const A = rsV(...a), B = rsV(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, A.distanceTo(B), n), mat);
  m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(rsV(0, 1, 0), B.clone().sub(A).normalize());
  parent.add(m); return m;
};
const rsRing = (parent, c, d, R, t, mat) => {   // limb ke around rubber ring (axis = d)
  const m = new THREE.Mesh(new THREE.TorusGeometry(R, t, 10, 36), mat);
  m.position.set(...c); m.quaternion.setFromUnitVectors(rsV(0, 0, 1), rsV(...d).normalize());
  parent.add(m); return m;
};
const rsCable = (parent, pts, r, mat) => {
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => rsV(...p))), 24, r, 8), mat);
  parent.add(m); return m;
};
const rsEmblem = (g, x, y, s) => {   // Saturn-ring logo jaisa chhota nishaan
  g.save(); g.translate(x, y); g.lineWidth = s * .09;
  g.beginPath(); g.arc(0, 0, s * .32, 0, 7); g.fill();
  g.rotate(-.35); g.beginPath(); g.ellipse(0, 0, s * .62, s * .17, 0, 0, 7); g.stroke(); g.restore();
};

// ---------- WHAT WE DO: realistic rocket ----------
const rsRocket = () => techStage(document.getElementById('rocket3d'), ({ model, camera, tex, glowTex, key }) => {
  camera.position.set(0, 4.6, 21); camera.lookAt(0, 3.7, 0);
  key.position.set(-3, 15, 5);
  const R = new THREE.Group(); R.position.y = 1.6; R.rotation.z = -.04; model.add(R);
  const r = .42;

  // body skin: colour + bump (panel seams aur rivets)
  const skin = (h, text, soot, bump) => tex(1024, h, (g, w, hh) => {
    if (bump) {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, hh); g.fillStyle = '#2a2a2a';
      for (let y = 0; y < hh; y += 170) g.fillRect(0, y, w, 2);
      for (let x = 0; x < w; x += 256) g.fillRect(x, 0, 2, hh);
      g.fillStyle = '#e0e0e0';
      
      return;
    }
    g.fillStyle = '#f0f2f5'; g.fillRect(0, 0, w, hh);
    g.strokeStyle = 'rgba(90,98,110,.4)'; g.lineWidth = 2;
    for (let y = 0; y < hh; y += 170) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let x = 0; x < w; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hh); g.stroke(); }
    for (let i = 0; i < 450; i++) { g.fillStyle = `rgba(70,60,50,${Math.random() * .035})`; g.fillRect(Math.random() * w, Math.random() * hh, 2 + Math.random() * 3, 50 + Math.random() * 300); }
    if (soot) {
      const s = g.createLinearGradient(0, hh * .62, 0, hh); s.addColorStop(0, 'rgba(25,22,20,0)'); s.addColorStop(1, 'rgba(20,17,15,.95)'); g.fillStyle = s; g.fillRect(0, hh * .62, w, hh * .38);
      for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(20,17,15,${Math.random() * .25})`; g.fillRect(Math.random() * w, hh * .55 + Math.random() * hh * .3, 3, 40 + Math.random() * 200); }
    }
    if (text) for (const u of [.08, .58]) {
      g.save(); g.translate(w * u, hh * .52); g.rotate(-Math.PI / 2); g.scale(1, .68); g.fillStyle = '#12151a'; g.strokeStyle = '#12151a';
      g.textAlign = 'center'; g.font = `700 112px ${RS_FONT}`; g.fillText('REVOLSPACE', 0, 38);
      rsEmblem(g, 560, 0, 96); g.restore();
      g.fillStyle = '#12151a'; g.fillRect(w * u + 62, hh * .52 - 420, 5, 840);   // seedhi patti
    }
  }, !bump);
  const white = h => new THREE.MeshStandardMaterial({ map: skin(h, h > 1800, h > 1800), bumpMap: skin(h, 0, 0, true), bumpScale: .5, metalness: .1, roughness: .42 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: .5, roughness: .45 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8e949c, metalness: 1, roughness: .32 });
  const part = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; R.add(m); return m; };

  part(new THREE.CylinderGeometry(r, r, 3.6, 72), white(2048), 2.1);                       // stage 1
  part(new THREE.CylinderGeometry(r * 1.012, r * 1.012, .36, 72), dark, 4.08);             // interstage
  part(new THREE.CylinderGeometry(r, r, 1.6, 72), white(910), 5.06);                       // stage 2
  const prof = []; for (let i = 0; i <= 28; i++) { const t = i / 28; prof.push(new THREE.Vector2(r * Math.pow(1 - Math.pow(t, 2.1), .62), t * 1.5)); }
  part(new THREE.LatheGeometry(prof, 72), new THREE.MeshStandardMaterial({ map: skin(830, 0, 0), bumpMap: skin(830, 0, 0, true), bumpScale: .5, metalness: .2, roughness: .33 }), 5.86);
  part(new THREE.CylinderGeometry(r * 1.02, r * 1.02, .05, 72), dark, 5.88);               // fairing seam ring
  part(new THREE.CylinderGeometry(r * .95, r * .98, .32, 48), dark, .36);                  // thrust structure
  for (let i = 0; i < 7; i++) { const rb = new THREE.Mesh(new THREE.TorusGeometry(r * 1.014, .01, 8, 72), steel); rb.rotation.x = Math.PI / 2; rb.position.y = 3.93 + i * .052; R.add(rb); }   // interstage ribs
  { const a = Math.PI * .72, rw = new THREE.Mesh(new THREE.BoxGeometry(.05, 4.9, .08), new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: .35, roughness: .5 }));   // cable raceway
    rw.position.set(Math.cos(a) * (r + .018), 2.85, Math.sin(a) * (r + .018)); rw.rotation.y = -a; R.add(rw); }

  // engine skirt + 9 engines: realistic bell nozzle (narrow throat, fast flare, rolled lip)
  part(new THREE.CylinderGeometry(r * .985, r * .955, .15, 72, 1, true), dark, .3);
  const bell = []; for (let i = 0; i <= 20; i++) { const t = i / 20; bell.push(new THREE.Vector2(.048 + .1 * (1 - Math.pow(1 - t, 2.6)), .38 - t * .38)); }
  const bg = new THREE.LatheGeometry(bell, 36), bm = new THREE.MeshStandardMaterial({ color: 0x5b5044, metalness: 1, roughness: .34, side: THREE.DoubleSide });
  const lipG = new THREE.TorusGeometry(.148, .008, 8, 36), inner = new THREE.MeshStandardMaterial({ color: 0x1a1613, metalness: .6, roughness: .6 });
  for (let i = 0; i < 9; i++) {
    const a = i / 8 * Math.PI * 2, x = i ? Math.cos(a) * .26 : 0, z = i ? Math.sin(a) * .26 : 0, m = new THREE.Mesh(bg, bm); m.position.set(x, .14, z); R.add(m);
    const lip = new THREE.Mesh(lipG, steel); lip.rotation.x = Math.PI / 2; lip.position.set(x, .14, z); R.add(lip);
    const throat = new THREE.Mesh(new THREE.CylinderGeometry(.052, .052, .05, 16), inner); throat.position.set(x, .5, z); R.add(throat);
    rsSeg(R, [x, .5, z], [x * .8, .62, z * .8], .026, .026, steel, 8);
  }

  // grid fins
  const lattice = tex(128, 128, (g, s) => { g.clearRect(0, 0, s, s); g.strokeStyle = '#a3a9b1'; g.lineWidth = 8; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, s); g.moveTo(0, i * 32); g.lineTo(s, i * 32); g.stroke(); } });
  const fin = new THREE.MeshStandardMaterial({ map: lattice, transparent: true, alphaTest: .4, metalness: 1, roughness: .4, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, g = new THREE.Group();
    const f = new THREE.Mesh(new THREE.PlaneGeometry(.34, .42), fin); f.rotation.y = Math.PI / 2; f.position.set(.2, 0, 0); g.add(f);
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .44, 10), steel); hinge.position.set(.02, 0, 0); g.add(hinge);
    g.position.set(Math.cos(a) * (r + .02), 3.78, Math.sin(a) * (r + .02)); g.rotation.y = -a; R.add(g);
  }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const m = new THREE.Mesh(new THREE.BoxGeometry(.08, .1, .08), dark); m.position.set(Math.cos(a) * r, 6.5, Math.sin(a) * r); R.add(m); }   // RCS

  // flame
  const flame = new THREE.Group(); flame.position.y = .1; R.add(flame);
  const plumeTex = tex(8, 256, (g, w, h) => {   // top = tip (fades out), bottom = nozzle (bright)
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.4, 'rgba(255,255,255,.3)'); gr.addColorStop(.85, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const cone = (rad, len, color, op) => {
    const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector2(rad * (1 + .35 * Math.sin(t * Math.PI * .8)) * Math.pow(1 - t, .9) + .002, -t * len)); }
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshBasicMaterial({ color, map: plumeTex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.userData.noShadow = true; flame.add(m); return m;
  };
  const fl = [cone(.5, 3.6, 0xff5a10, .5), cone(.34, 2.8, 0xffa040, .62), cone(.19, 2.1, 0xfff0c8, .8), cone(.08, 1.4, 0xffffff, 1)];
  const diamonds = [-.7, -1.2, -1.7, -2.15].map((y, i) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(.16 - i * .025, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }));
    d.scale.y = 1.6; d.position.y = y; d.userData.noShadow = true; flame.add(d); return d;
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa050, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(3.8); halo.position.y = -.3; flame.add(halo);
  const lamp = new THREE.PointLight(0xff9a40, 3.2, 9); lamp.position.y = -.5; flame.add(lamp);

  // ================= SEMICONDUCTOR CHIP (rocket jaane ke baad yahan aati hai) =================
  const SUB = 4.5, LID = 3.3;
  const chipG = new THREE.Group(), chipT = new THREE.Group();
  chipG.position.y = 4.1; chipG.scale.setScalar(.0001);
  chipT.rotation.order = 'YXZ'; chipT.rotation.x = 1.15; chipG.add(chipT); model.add(chipG);

  // package ke upar ka metal lid: REVOLSPACE engraved
  const lidTex = bump => tex(1024, 1024, (g, w, h) => {
    if (bump) { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); }
    else {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#c9ced6'); gr.addColorStop(.5, '#9ca3ae'); gr.addColorStop(1, '#bfc5ce');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '40,46,56'},${Math.random() * .06})`; g.fillRect(0, Math.random() * h, w, 1 + Math.random() * 1.5); }   // brushed metal
    }
    const ink = bump ? '#1c1c1c' : '#14171d';
    g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 4; g.strokeRect(56, 56, w - 112, h - 112);
    g.beginPath(); g.arc(112, 112, 16, 0, 7); g.fill();                                   // pin-1 marker
    rsEmblem(g, w / 2, h * .30, 190);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 98px ${RS_FONT}`; g.fillText('REVOLSPACE', w / 2, h * .53);
    g.fillRect(w * .2, h * .62, w * .6, 4);
    g.font = '44px "Share Tech Mono", monospace'; g.fillText('SEMICONDUCTOR', w / 2, h * .70);
    g.font = '30px "Share Tech Mono", monospace'; g.fillText('SPACE  ·  SCIENCE  ·  TECH', w / 2, h * .84);
  }, !bump);

  // substrate: copper traces + gold pads
  const subTex = bump => tex(1024, 1024, (g, w, h) => {
    g.fillStyle = bump ? '#808080' : '#0b1713'; g.fillRect(0, 0, w, h);
    for (let side = 0; side < 4; side++) {
      g.save(); g.translate(w / 2, h / 2); g.rotate(side * Math.PI / 2); g.translate(-w / 2, -h / 2);
      for (let x = 150; x < w - 150; x += 11) {
        const y0 = 36 + Math.random() * 44; g.fillStyle = bump ? '#b0b0b0' : 'rgba(176,132,56,.85)'; g.fillRect(x, y0, 4, 136 - y0);
      }
      for (let x = 100; x < w - 100; x += 22) { g.fillStyle = bump ? '#d0d0d0' : '#d9b058'; g.fillRect(x, 10, 12, 20); }
      g.restore();
    }
  }, !bump);

  const subSide = new THREE.MeshStandardMaterial({ color: 0x0f2a20, metalness: .2, roughness: .6 });
  const subTop = new THREE.MeshStandardMaterial({ map: subTex(false), bumpMap: subTex(true), bumpScale: .8, metalness: .3, roughness: .5 });
  const subBot = new THREE.MeshStandardMaterial({ color: 0x0a1612, metalness: .2, roughness: .65 });
  const sub = new THREE.Mesh(new THREE.BoxGeometry(SUB, .16, SUB), [subSide, subSide, subTop, subBot, subSide, subSide]); chipT.add(sub);

  const lidMetal = new THREE.MeshStandardMaterial({ color: 0xb8bec8, metalness: 1, roughness: .38 });
  const lidTop = new THREE.MeshStandardMaterial({ map: lidTex(false), bumpMap: lidTex(true), bumpScale: 1.2, metalness: 1, roughness: .34 });
  const lid = new THREE.Mesh(new THREE.BoxGeometry(LID, .2, LID), [lidMetal, lidMetal, lidTop, lidMetal, lidMetal, lidMetal]); lid.position.y = .19; chipT.add(lid);

  const ledM = new THREE.MeshStandardMaterial({ color: 0x0b1a2e, emissive: 0x57a6ff, emissiveIntensity: 1.6 });
  const rimLed = new THREE.Mesh(new THREE.BoxGeometry(LID + .06, .03, LID + .06), ledM); rimLed.position.y = .1; rimLed.userData.noShadow = true; chipT.add(rimLed);   // lid ke neeche neeli roshni

  // chhote SMD capacitors (kinaron par) + neeche solder balls (BGA)
  const caps = [];
  for (let i = -3; i <= 3; i++) { const p = i * .5; caps.push([p, .13, 1.95, 0], [p, .13, -1.95, 0], [1.95, .13, p, Math.PI / 2], [-1.95, .13, p, Math.PI / 2]); }
  chipT.add(rsInst(new THREE.BoxGeometry(.22, .1, .12), new THREE.MeshStandardMaterial({ color: 0x8d7a52, metalness: .7, roughness: .4 }), caps));
  const balls = []; for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) balls.push([(i - 9.5) * .21, -.125, (j - 9.5) * .21]);
  chipT.add(rsInst(new THREE.SphereGeometry(.052, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 1, roughness: .3 }), balls));
  const chipLight = new THREE.PointLight(0x57a6ff, 0, 10); chipLight.position.set(0, 4.1, 2.8); model.add(chipLight);

  // ================= LAUNCH SEQUENCE =================
  // ignition -> lift-off -> rocket poore page ke upar se gujar kar screen ke top se bahar -> uski jagah floating chip
  const cv = document.getElementById('rocket3d'), wrap = cv.parentElement, hint = wrap.querySelector('.tech3d-hint');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BASE_Y = 1.6, IGNITE = 2.2, FLIGHT = 4.4, MAX_FLIGHT = 9;
  const DIST = camera.position.distanceTo(rsV(0, 3.7, 0)), VIS_H = 2 * Math.tan(camera.fov * Math.PI / 360) * DIST;   // screen par kitna world dikhta hai

  // rocket ke flight ke time canvas poori screen par fail jata hai (clicks neeche ke page ko jate hain)
  let full = false, ph = null, BW = 1, BH = 1;
  const fitCam = () => {
    if (!full) return;
    const r = ph.getBoundingClientRect();
    camera.aspect = BW / BH;                                           // pixel-scale wahi rehta hai jo dabbe mein tha
    camera.setViewOffset(BW, BH, -r.left, -r.top, cv.clientWidth, cv.clientHeight);
  };
  camera.userData.fit = fitCam;
  const goFull = () => {
    const r = cv.getBoundingClientRect(); BW = r.width; BH = r.height;
    ph = document.createElement('div'); ph.style.cssText = 'flex:none;width:' + BW + 'px;height:' + BH + 'px'; wrap.insertBefore(ph, cv);   // jagah khaali na ho
    document.body.appendChild(cv);
    Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: document.documentElement.clientWidth + 'px', height: innerHeight + 'px', maxWidth: 'none', aspectRatio: 'auto', zIndex: '40', pointerEvents: 'none' });
    full = true; camera.userData.resize();
  };
  const goNormal = () => {
    full = false; camera.clearViewOffset();
    ['position', 'left', 'top', 'width', 'height', 'maxWidth', 'aspectRatio', 'zIndex', 'pointerEvents'].forEach(p => cv.style[p] = '');
    wrap.insertBefore(cv, ph); ph.remove(); ph = null; camera.userData.resize();
  };

  // launch ka dhuan / dust: zameen ke paas phailta hai
  const cloudTex = tex(128, 128, (g, sz) => {
    const gr = g.createRadialGradient(sz / 2, sz / 2, 0, sz / 2, sz / 2, sz / 2);
    gr.addColorStop(0, 'rgba(235,238,245,.9)'); gr.addColorStop(.5, 'rgba(200,206,218,.4)'); gr.addColorStop(1, 'rgba(180,190,205,0)');
    g.fillStyle = gr; g.fillRect(0, 0, sz, sz);
  });
  const puffs = Array.from({ length: 20 }, (_, k) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0xb9c1cd, transparent: true, opacity: 0, depthWrite: false }));
    sp.userData = { a: k / 20 * Math.PI * 2 + Math.random() * .5, d: .7 + Math.random() * .9, delay: Math.random() * 2.4 };
    model.add(sp); return sp;
  });

  let phase = 'ready', go = false, ign0 = 0, fly0 = 0, c0 = 0, accel = 2.6, P = 1;
  const replay = () => {
    chipG.scale.setScalar(.0001); chipLight.intensity = 0;
    if (hint) hint.textContent = 'Drag to rotate';
    R.position.set(0, BASE_Y, 0); phase = 'ready'; go = true;
  };
  if (!reduced) {
    go = true;   // home page par hi launch shuru (What We Do tak scroll karne ka wait nahi)
    model.userData.forceRun = () => go || phase === 'ignite' || phase === 'fly';   // canvas screen ke neeche ho tab bhi chalta rahe
    new IntersectionObserver(([e]) => { if (e.isIntersecting && e.intersectionRatio >= .25) go = true; }, { threshold: [.25, .5] }).observe(cv);
    let pd = null;   // chip par click (drag nahi) = launch dobara
    cv.addEventListener('pointerdown', e => { pd = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    cv.addEventListener('pointerup', e => { if (pd && phase === 'done' && Math.hypot(e.clientX - pd.x, e.clientY - pd.y) < 6 && performance.now() - pd.t < 400) replay(); pd = null; });
  }

  return (t, dt) => {
    if (phase === 'ready' && go && !reduced) { phase = 'ignite'; ign0 = t; go = false; }
    let k = 0, y = BASE_Y, shake = 0;                                    // k = flame strength
    if (phase === 'ignite') {
      const e = t - ign0, u = Math.min(e / IGNITE, 1);
      k = u * u * .6; shake = u * .014;
      if (e >= IGNITE) {                                                 // lift-off: canvas full-screen, itna chadhna hai ki screen ke top se bahar ho jaye
        phase = 'fly'; fly0 = t; goFull();
        P = BH / VIS_H; const topY = 3.7 + (ph.getBoundingClientRect().top + BH / 2) / P;
        accel = 2 * (Math.max(topY + 4.4, 14) - BASE_Y) / (FLIGHT * FLIGHT);
      }
    } else if (phase === 'fly') {
      const f = t - fly0;
      y = BASE_Y + .5 * accel * f * f;
      k = .6 + Math.min(f / 1.6, 1) * .65; shake = .008 * Math.max(0, 1 - f / 3);
      fitCam();
      const topY = 3.7 + (ph.getBoundingClientRect().top + BH / 2) / P;   // screen ke top ki height (scroll ke saath badalti hai)
      if (y - 4.4 > topY || f > MAX_FLIGHT) { phase = 'done'; c0 = t; goNormal(); if (hint) hint.textContent = 'Drag to rotate · Click to replay launch'; y = 80; k = 0; }
    } else if (phase === 'done') { y = 80; }
    else if (reduced) k = 1;                                              // reduced-motion: rocket jaisa tha waisa

    R.position.set((Math.random() - .5) * shake, y + (Math.random() - .5) * shake, (Math.random() - .5) * shake);
    flame.scale.set(Math.max(Math.min(1, k * 1.2), .0001), Math.max(k, .0001), Math.max(Math.min(1, k * 1.2), .0001));
    fl.forEach((m, i) => m.scale.set(1 + Math.sin(t * 40 + i * 2) * .06, 1 + Math.sin(t * 31 + i) * .1, 1 + Math.sin(t * 37 + i * 3) * .06));
    diamonds.forEach((d, i) => d.material.opacity = (.55 + .35 * Math.sin(t * 28 + i * 1.7)) * Math.min(1, k * 2));
    lamp.intensity = (3.2 + Math.sin(t * 45) * .4) * Math.min(1, k * 1.5);
    halo.material.opacity = Math.min(1, k * 1.5);

    // dhuan: ignition ke 1 sec baad se phailna shuru
    const T = phase === 'ignite' ? t - ign0 : phase === 'fly' ? IGNITE + (t - fly0) : phase === 'done' ? 99 : -1;
    puffs.forEach(p => {
      const age = T - (1 + p.userData.delay), life = 3.4;
      if (age < 0 || age > life) { p.material.opacity = 0; return; }
      const q = age / life, rad = .35 + q * 2.8 * p.userData.d;
      p.position.set(Math.cos(p.userData.a) * rad, .3 + q * .6, Math.sin(p.userData.a) * rad * .85);
      p.scale.setScalar(.8 + q * 3.4); p.material.opacity = .5 * (1 - q) * Math.min(1, age * 2.5);
    });

    // chip: rocket jaane ke baad pop-in + spin, phir hawa mein floating
    if (phase === 'done') {
      const u = Math.min((t - c0) / 1.9, 1), e1 = 1 + 2.70158 * Math.pow(u - 1, 3) + 1.70158 * Math.pow(u - 1, 2);
      chipG.scale.setScalar(Math.max(e1, .0001));
      chipG.position.y = 4.1 + Math.sin(t * 1.3) * .16;
      chipT.rotation.set(1.15 + Math.sin(t * .8) * .04, Math.sin(t * .45) * .22 - Math.pow(1 - u, 3) * Math.PI * 2, Math.sin(t * .9) * .05);
      chipLight.intensity = 5 * Math.min(1, u * 1.5);
      ledM.emissiveIntensity = 1.5 + Math.sin(t * 2.2) * .45;
    }
  };
});

// ---------- HOME HERO: quantum computer (dilution refrigerator "chandelier": gold plates, coax loops, qubit chip) ----------
const rsQuantum = () => techStage(document.getElementById('quantum'), ({ model, camera, tex, glowTex, key, scene, renderer }) => {
  const small = matchMedia('(max-width:800px)').matches;
  camera.position.set(0, 1.5, 19); const LOOK = rsV(0, .35, 0);
  model.userData.yaw0 = .5; model.userData.spin = .12;
  renderer.toneMappingExposure = 1.05;

  // ---- lab jaisi reflections: andhera kamra + lambi softbox strips (metal asli dikhta hai) ----
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.MeshBasicMaterial({ color: 0x0b0e15, side: THREE.BackSide })));
  [[-24, 8, 18, 7, 40, 0xfff1dc, 2.6], [26, 6, 10, 4, 40, 0xdfe9ff, 2.2], [12, 4, -26, 10, 30, 0x5f8fff, 1.5], [-18, -2, -20, 3, 30, 0xffb870, 1.3],
   [0, 32, 4, 30, 24, 0xffe6c0, .6], [0, -28, 6, 40, 30, 0x4a3820, 1], [6, 6, 30, 16, 5, 0xffffff, .7], [-32, 0, -2, 2, 34, 0xffffff, 1.6]]
    .forEach(([x, y, z, w, h, c, k]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    });
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, .015).texture;
  key.color.set(0xfff0da); key.intensity = 1.5; key.position.set(-6, 8, 8);
  key.shadow.bias = -.0008; key.shadow.normalBias = .02;

  // ---- brushed / machined metal textures ----
  const brushed = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const v = 120 + Math.random() * 120 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 8 + Math.random() * 120, 1); }
    for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h, R = 20 + Math.random() * 70, r = g.createRadialGradient(x, y, 0, x, y, R); r.addColorStop(0, 'rgba(90,90,90,.22)'); r.addColorStop(1, 'rgba(90,90,90,0)'); g.fillStyle = r; g.fillRect(x - R, y - R, R * 2, R * 2); }
  }, false);
  brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
  const metal = (color, roughness, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, metalness: 1, roughness, envMapIntensity: 1.1 }, extra));
  const brush = { roughnessMap: brushed, bumpMap: brushed, bumpScale: .004 };
  const gold = metal(0xdc9a32, .34, brush), goldS = metal(0xf2b84e, .22), copper = metal(0xc4673a, .3), steel = metal(0xc3c9d1, .28);
  const flange = metal(0xaeb5bf, .48, brush), black = metal(0x17191e, .5, { metalness: .7 });
  const coax = metal(0x9ea6b2, .3), wire = new THREE.MeshStandardMaterial({ color: 0x1b2f6b, metalness: .2, roughness: .45 });
  const teflon = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, metalness: 0, roughness: .55 });
  const led = new THREE.MeshStandardMaterial({ color: 0x08142a, emissive: 0x57a6ff, emissiveIntensity: 1.6 });

  const Q = new THREE.Group(); Q.position.y = -.45; model.add(Q);
  const parts = new Map();   // material -> geometries (baad mein ek mesh: phone par bhi smooth)
  const obj = new THREE.Object3D();
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    obj.position.set(x, y, z); obj.rotation.set(rx, ry, rz); obj.updateMatrix();
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(obj.matrix);
    if (!parts.has(mat)) parts.set(mat, []); parts.get(mat).push(g);
  };
  const cylG = (r1, r2, h, n = 24, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
  const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const torG = (R, t, n = 96) => new THREE.TorusGeometry(R, t, 8, n);
  const around = (n, R, a0, fn) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; fn(Math.cos(a) * R, Math.sin(a) * R, -a, i); } };
  const bolt = (x, y, z, r, mat = steel) => { add(cylG(r * 1.5, r * 1.5, r * .35, 14), mat, x, y + r * .18, z); add(cylG(r, r, r * 1.3, 6), mat, x, y + r * .9, z); add(cylG(r * .45, r * .45, r * .1, 6), black, x, y + r * 1.57, z); };
  const sma = (x, y, z, dir) => {   // coax connector: hex nut + pin
    add(cylG(.052, .052, .05, 6), goldS, x, y + dir * .025, z); add(cylG(.038, .038, .07, 12), steel, x, y + dir * .08, z); add(cylG(.045, .045, .018, 12), goldS, x, y + dir * .12, z);
  };
  const tube = (pts, r, mat, seg = 40) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), seg, r, 8), mat);

  // plate: mota machined disc, chamfer, bolts aur chhed
  const plate = (y, r, mat, h = .13) => {
    const prof = [[0, -h / 2], [r - .03, -h / 2], [r, -h / 2 + .03], [r, h / 2 - .03], [r - .03, h / 2], [0, h / 2]].map(([a, b]) => new THREE.Vector2(a, b));
    add(new THREE.LatheGeometry(prof, 96), mat, 0, y, 0);
    add(torG(r * .93, .008), mat, 0, y + h / 2, 0, Math.PI / 2); add(torG(r * .42, .008), mat, 0, y + h / 2, 0, Math.PI / 2);
    around(Math.round(r * 18), r - .09, 0, (x, z) => bolt(x, y + h / 2, z, .026));
    around(Math.round(r * 9), r * .66, .17, (x, z) => { add(cylG(.075, .075, .006, 20), black, x, y + h / 2 + .002, z); add(torG(.078, .012, 24), mat, x, y + h / 2 + .006, z, Math.PI / 2); });
  };

  // ---- room-temperature flange + upar jaati support rods ----
  plate(3.3, 2.28, flange, .24);
  add(torG(2.29, .025), black, 0, 3.3, 0, Math.PI / 2);
  add(cylG(1.0, 1.12, .34, 64), flange, 0, 3.59, 0); add(cylG(1.02, 1.02, .06, 64), steel, 0, 3.78, 0);
  around(16, .9, 0, (x, z) => bolt(x, 3.81, z, .04));
  add(cylG(.5, .5, .42, 48), steel, 0, 4.0, 0); add(cylG(.6, .6, .07, 48), flange, 0, 4.24, 0);
  around(3, 1.55, .5, (x, z) => { add(cylG(.07, .07, 1.5, 16), steel, x, 4.15, z); add(cylG(.13, .13, .1, 20), flange, x, 3.47, z); });
  around(3, .28, 0, (x, z, ry, i) => { add(cylG(.1, .1, .9, 20), i ? steel : copper, x, 4.65, z); add(cylG(.14, .14, .08, 20), flange, x, 4.32, z); });
  around(10, 1.72, .1, (x, z) => { add(cylG(.11, .11, .14, 20), steel, x, 3.49, z); add(cylG(.075, .075, .09, 6), goldS, x, 3.6, z); tube([rsV(x, 3.63, z), rsV(x * 1.02, 3.95, z * 1.02), rsV(x * 1.14, 4.35, z * 1.14), rsV(x * 1.18, 4.9, z * 1.18)], .022, black, 24); });

  // ---- cold stages: 50K, 4K, still, cold plate, mixing chamber ----
  const PL = [{ y: 2.3, r: 2.02 }, { y: 1.12, r: 1.78 }, { y: -.02, r: 1.52 }, { y: -1.02, r: 1.26 }, { y: -2.04, r: 1.04 }];
  PL.forEach(p => plate(p.y, p.r, gold));
  const lv = [{ y: 3.3, r: 2.28 }].concat(PL);
  for (let i = 0; i < lv.length - 1; i++) {
    const a = lv[i], b = lv[i + 1], dy = a.y - b.y, mid = (a.y + b.y) / 2;
    around(3, b.r * .8, i * .9, (x, z) => {                                     // patli stainless posts + clamps
      add(cylG(.032, .032, dy, 12), steel, x, mid, z);
      add(cylG(.075, .075, .07, 16), goldS, x, a.y - .1, z); add(cylG(.075, .075, .07, 16), goldS, x, b.y + .1, z);
    });
  }

  // ---- coax lines: har stage ke beech "U" service loop, dono taraf connector ----
  const N = 12;
  for (let i = 0; i < lv.length - 1; i++) {
    const a = lv[i], b = lv[i + 1], R = b.r * .84, y0 = a.y - (i ? .065 : .12), y1 = b.y + .065, gap = y0 - y1;
    for (let k = 0; k < N; k++) {
      const th = k / N * Math.PI * 2 + .11 + (k % 2) * .05, th2 = th + .16, out = 1.06 + (k % 3) * .035;
      const at = (ang, rr, y) => rsV(Math.cos(ang) * rr, y, Math.sin(ang) * rr);
      const mat = i < 2 ? coax : k % 4 === 0 ? copper : coax;
      tube([at(th, R, y0 - .1), at(th, R, y0 - gap * .26), at(th + .08, R * out, y0 - gap * .5), at(th2, R, y0 - gap * .74), at(th2, R, y1 + .1)], .021, mat, small ? 30 : 44);
      sma(Math.cos(th) * R, y0, Math.sin(th) * R, -1); sma(Math.cos(th2) * R, y1, Math.sin(th2) * R, 1);
    }
    // neele twisted-pair DC wires
    for (let k = 0; k < 3; k++) {
      const th = k * 2.1 + i * .7, pts = [];
      for (let j = 0; j <= 8; j++) { const t = j / 8, q = th + t * .9, rr = b.r * (.5 + .08 * Math.sin(t * Math.PI)); pts.push(rsV(Math.cos(q) * rr, y0 - gap * t, Math.sin(q) * rr)); }
      tube(pts, .011, wire, 30);
    }
  }

  // ---- components: attenuators, circulators, filters ----
  PL.forEach((p, i) => {
    around(8, p.r * .5, i * .39 + .2, (x, z, ry) => {                             // attenuators (plate ke neeche latke)
      if (i === 4) return;
      add(cylG(.05, .05, .2, 6), goldS, x, p.y - .17, z); add(cylG(.072, .072, .17, 20), i % 2 ? steel : copper, x, p.y - .35, z); add(cylG(.05, .05, .09, 6), goldS, x, p.y - .48, z);
    });
    around(3, p.r * .5, i * 1.3 + 1, (x, z, ry) => {                              // circulator boxes
      add(boxG(.26, .15, .2), i < 2 ? steel : goldS, x, p.y + .14, z, 0, ry);
      add(boxG(.18, .012, .13), black, x, p.y + .222, z, 0, ry); add(cylG(.03, .03, .09, 6), goldS, x, p.y + .26, z);
      add(boxG(.06, .02, .206), teflon, x, p.y + .11, z, 0, ry);
    });
  });
  // still pot, heat exchanger coils, mixing chamber
  add(cylG(.34, .34, .5, 48), copper, 0, -.34, 0); add(cylG(.4, .4, .06, 48), goldS, 0, -.1, 0); add(cylG(.4, .4, .06, 48), goldS, 0, -.58, 0);
  const helix = (y0, y1, R, turns, r, mat) => { const pts = []; for (let i = 0; i <= turns * 12; i++) { const t = i / (turns * 12), a = t * turns * Math.PI * 2; pts.push(rsV(Math.cos(a) * R, y0 + (y1 - y0) * t, Math.sin(a) * R)); } tube(pts, r, mat, turns * 32); };
  helix(-.62, -1.95, .27, 10, .034, copper);
  add(cylG(.09, .09, 3.0, 20), steel, 0, 1.7, 0); helix(2.9, .25, .17, 9, .016, steel);
  add(cylG(.09, .09, 1.6, 20), steel, 0, -1.24, 0);
  add(cylG(.36, .36, .34, 48), copper, 0, -2.29, 0); add(cylG(.44, .44, .07, 48), goldS, 0, -2.15, 0); add(cylG(.4, .4, .05, 48), goldS, 0, -2.47, 0);

  // ---- cold finger + qubit chip (sample box khula, chip saamne) ----
  around(4, .34, .78, (x, z) => add(cylG(.022, .022, .72, 10), goldS, x, -2.82, z));
  add(cylG(.11, .11, .42, 24), goldS, 0, -2.7, 0);
  add(cylG(.56, .56, .09, 64), gold, 0, -3.19, 0); add(torG(.5, .014), led, 0, -3.14, 0, Math.PI / 2);
  add(boxG(.6, .08, .6), goldS, 0, -3.02, 0); add(boxG(.42, .03, .42), black, 0, -3.07, 0);
  const die = tex(256, 256, (g, s) => {
    g.fillStyle = '#071127'; g.fillRect(0, 0, s, s); g.strokeStyle = '#8fd0ff'; g.lineWidth = 3;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = 40 + i * 58, y = 40 + j * 58;
      if (i < 3) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 58, y); g.stroke(); }
      if (j < 3) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 58); g.stroke(); }
      g.fillStyle = '#d8efff'; g.fillRect(x - 3, y - 13, 6, 26); g.fillRect(x - 13, y - 3, 26, 6);
    }
    g.strokeRect(10, 10, s - 20, s - 20);
  });
  add(boxG(.34, .012, .34), new THREE.MeshBasicMaterial({ map: die }), 0, -3.245, 0);
  around(8, .25, .2, (x, z) => { tube([rsV(x, -3.06, z), rsV(x * 1.7, -2.9, z * 1.7), rsV(x * 1.9, -2.5, z * 1.9), rsV(x * 1.5, -2.1, z * 1.5)], .013, coax, 24); sma(x, -3.07, z, 1); });

  // sab parts jodo
  parts.forEach((list, mat) => {
    const out = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const arr = new Float32Array(list.reduce((n, g) => n + g.attributes[name].array.length, 0));
      let o = 0; list.forEach(g => { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; });
      out.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    list.forEach(g => g.dispose());
    const m = new THREE.Mesh(out, mat); if (mat.isMeshBasicMaterial) m.userData.noShadow = true; Q.add(m);
  });

  // chip ki thandi neeli roshni
  const light = new THREE.PointLight(0x57a6ff, 1.6, 4.5); light.position.set(0, -3.6, .4); Q.add(light);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x4f9bff, transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(1.7, 1.1, 1); glow.position.set(0, -3.33, 0); Q.add(glow);

  // screen par jagah: desktop par right side, phone par text ke upar
  camera.userData.fit = (w, h) => {
    const asp = w / h, mobile = w <= 800, D = camera.position.distanceTo(LOOK), visH = mobile ? 14 : 11.6, visW = visH * asp;
    camera.fov = 2 * Math.atan(visH / 2 / D) * 180 / Math.PI;
    model.scale.setScalar(mobile ? .64 : Math.min(1, visW * .4 / 4.6));
    model.position.set(mobile ? 0 : (.73 - .5) * visW, mobile ? 2.9 : -.15, 0);
    camera.lookAt(LOOK);
  };

  return t => {
    light.intensity = 1.6 + Math.sin(t * 2) * .3; led.emissiveIntensity = 1.5 + Math.sin(t * 2.4) * .4; glow.material.opacity = .45 + Math.sin(t * 2) * .08;
  };
}, { lite: true, selfShadow: true });

// ---------- ABOUT: humanoid robot (Tesla Optimus Gen-2 jaisa look, concept model) ----------
const rsRobot = () => techStage(document.getElementById('robot3d'), ({ model, camera, tex }) => {
  camera.position.set(0, 4.5, 16.8); camera.lookAt(0, 3.4, 0);
  model.userData.yaw0 = .16;
  // brushed silver shell + black anodised joints + black glass face
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xc9cdd4, metalness: .85, roughness: .3, clearcoat: .5, clearcoatRoughness: .3 });
  const panel = bump => tex(512, 512, (g, w, h) => {
    g.fillStyle = bump ? '#808080' : '#d3d7de'; g.fillRect(0, 0, w, h);
    g.strokeStyle = bump ? '#2c2c2c' : 'rgba(70,78,92,.5)'; g.lineWidth = bump ? 5 : 2;
    for (let y = 0; y <= h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let x = 0; x <= w; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    if (!bump) for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(60,66,76,${Math.random() * .045})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 40, 1); }
  }, !bump);
  const plated = new THREE.MeshPhysicalMaterial({ map: panel(false), bumpMap: panel(true), bumpScale: .7, metalness: .85, roughness: .32, clearcoat: .5, clearcoatRoughness: .3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14161a, metalness: .7, roughness: .38 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xaab1bb, metalness: 1, roughness: .22 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: .1, roughness: .85 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x030405, metalness: .5, roughness: .06, clearcoat: 1, clearcoatRoughness: .03 });
  const led = new THREE.MeshStandardMaterial({ color: 0x0b1a2e, emissive: 0x57a6ff, emissiveIntensity: 1.6 });
  const G = new THREE.Group(); G.position.y = .12; model.add(G);
  const put = (parent, m, p) => { m.position.set(...p); parent.add(m); return m; };
  const sph = (parent, p, r, mat) => put(parent, new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat), p);
  const bx = (parent, w, h, d, p, mat) => put(parent, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), p);
  const seg = (a, b, r1, r2, mat) => rsSeg(G, a, b, r1, r2, mat);
  const ball = (p, r, mat) => sph(G, p, r, mat);
  const box = (w, h, d, p, mat) => bx(G, w, h, d, p, mat);
  const ell = (geo, mat, sx, sy, sz, p) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); return put(G, m, p); };

  // plinth: kinare par REVOLSPACE likha hua
  const rim = tex(2048, 64, (g, w, h) => {
    g.fillStyle = '#1b1e24'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9ced6'; g.font = `600 34px ${RS_FONT}`; g.textBaseline = 'middle';
    for (let i = 0; i < 2; i++) g.fillText('REVOLSPACE   ·   REVOLSPACE   ·   REVOLSPACE   ·   ', i * 1024 + 20, h / 2 + 2);
  });
  const pm = new THREE.MeshStandardMaterial({ color: 0x1b1e24, metalness: .8, roughness: .35 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.1, .12, 96), [new THREE.MeshStandardMaterial({ map: rim, metalness: .6, roughness: .4 }), pm, pm]); base.position.y = -.06; G.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, .02, 12, 96), led); ring.rotation.x = Math.PI / 2; ring.position.y = .01; ring.userData.noShadow = true; G.add(ring);

  // torso
  const torsoProf = [[.001, -.95], [.5, -.95], [.54, -.85], [.6, -.55], [.66, -.15], [.72, .25], [.77, .55], [.8, .78], [.76, .9], [.62, .96], [.4, .98], [.001, .98]].map(([x, y]) => new THREE.Vector2(x, y));
  const chest = ell(new THREE.LatheGeometry(torsoProf, 64), plated, 1, 1, .58, [0, 3.85, 0]);
  ell(new THREE.CylinderGeometry(.82, .82, .05, 56), dark, 1, 1, .58, [0, 4.55, 0]);           // collar seam
  ell(new THREE.CylinderGeometry(.62, .6, .05, 56), dark, 1, 1, .58, [0, 3.2, 0]);             // lower seam
  for (let i = 0; i < 7; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(.5, .05, 10, 44), i % 2 ? rubber : dark); w.rotation.x = Math.PI / 2; w.scale.set(1, .64, 1); w.position.y = 2.86 + i * .072; G.add(w); }   // flexible waist
  { const pv = ell(new THREE.CylinderGeometry(.58, .52, .46, 40), dark, 1, 1, .64, [0, 2.7, 0]); }
  const label = (text, sub) => tex(768, 524, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0a0c10'); gr.addColorStop(.5, '#181c24'); gr.addColorStop(1, '#07090c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d6dbe3'; g.textAlign = 'center'; g.font = `700 78px ${RS_FONT}`; g.fillText(text, w / 2 + 28, h * .5);
    rsEmblem(g, w / 2 - 330, h * .5 - 26, 60); g.strokeStyle = g.fillStyle;
    g.font = '34px "Share Tech Mono", monospace'; g.fillStyle = '#7fb4ff'; g.fillText(sub, w / 2, h * .5 + 70);
    g.fillStyle = '#57a6ff'; g.fillRect(w * .2, h * .78, w * .6, 4);
  });
  const faceMats = tx => [glass, glass, glass, glass, new THREE.MeshStandardMaterial({ map: tx, metalness: .6, roughness: .12 }), glass];
  const front = box(.82, .56, .06, [0, 4.1, .4], glass); front.material = faceMats(label('REVOLSPACE', 'HUMANOID  RX-01'));
  const back = box(.82, .56, .06, [0, 4.1, -.4], glass); back.material = faceMats(label('REVOLSPACE', 'MADE IN INDIA')); back.rotation.y = Math.PI;
  const chestLed = box(.3, .04, .02, [0, 4.46, .465], led); chestLed.userData.noShadow = true;
  box(.7, .9, .22, [0, 3.95, -.55], dark);                                                   // battery pack
  for (let i = 0; i < 6; i++) box(.5, .02, .02, [0, 3.65 + i * .1, -.67], chrome);          // vents
  seg([0, 4.8, 0], [0, 5.1, 0], .2, .16, dark);                                              // neck
  for (let i = 0; i < 3; i++) rsRing(G, [0, 4.86 + i * .09, 0], [0, 1, 0], .2 - i * .017, .024, rubber);   // neck flex rings
  for (const x of [-.07, .07]) rsCable(G, [[x, 4.85, -.12], [x * 1.6, 4.95, -.3], [x * 2, 4.5, -.4]], .02, rubber);


  // head: round silver skull + black glass face (Optimus jaisa), neck ke upar pivot (halka sa ghoomta/nod karta hai)
  const headG = new THREE.Group(); headG.position.set(0, 5.08, 0); G.add(headG);
  const hs = (geo, mat, sx, sy, sz, p) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); return put(headG, m, p); };
  hs(new THREE.SphereGeometry(1, 56, 40), shell, .42, .5, .46, [0, .42, 0]);                                                  // skull
  hs(new THREE.SphereGeometry(1, 56, 40, Math.PI / 2 - 1.05, 2.1, .62, 1.5), glass, .428, .508, .468, [0, .42, 0]);            // black glass face
  { const lens = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .02, 20), chrome); lens.rotation.x = Math.PI / 2; put(headG, lens, [0, .76, .36]); }

  for (const s of [-1, 1]) {
    // legs + actuators
    const hip = [s * .34, 2.75, 0], knee = [s * .36, 1.5, .08], ank = [s * .36, .42, 0];
    ball(hip, .27, dark); seg(hip, knee, .25, .2, plated); ball(knee, .22, chrome); seg(knee, ank, .2, .14, dark); ball(ank, .17, dark);
    const ringOn = (a, b, f, r1, r2) => rsRing(G, a.map((v, i) => v + (b[i] - v) * f), b.map((v, i) => v - a[i]), r1 + (r2 - r1) * f + .012, .022, rubber);
    ringOn(hip, knee, .84, .25, .2); ringOn(knee, ank, .14, .2, .14); ringOn(knee, ank, .9, .2, .14);
    const kc = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .06, 28), dark); kc.rotation.z = Math.PI / 2; kc.position.set(s * .36, 1.5, .26); G.add(kc);   // knee cap
    seg([s * .36, 2.62, -.24], [s * .38, 1.9, -.14], .07, .07, dark); seg([s * .38, 1.95, -.14], [s * .38, 1.62, -.06], .035, .035, chrome);   // thigh actuator
    seg([s * .36, 1.35, -.2], [s * .36, .75, -.12], .06, .06, dark); seg([s * .36, .8, -.12], [s * .36, .55, -.08], .03, .03, chrome);           // shin actuator
    rsCable(G, [[s * .3, 2.6, -.3], [s * .45, 2.0, -.28], [s * .42, 1.45, -.24]], .018, rubber);
    box(.44, .2, .88, [s * .36, .12, .2], dark); box(.4, .1, .5, [s * .36, .27, .32], shell); box(.46, .05, .9, [s * .36, .025, .2], rubber);
  }

  // ===== ARMS: har arm ek rig hai (shoulder -> elbow -> wrist -> 5 ungliyan), taaki haath hila sake =====
  const L1 = 1.0, L2 = .88;
  const mkFinger = (parent, pos, lens, r) => {
    const base = new THREE.Group(); base.position.set(...pos); parent.add(base);
    const joints = []; let p = base;
    lens.forEach((len, k) => {
      const j = new THREE.Group(); if (k) j.position.y = -lens[k - 1]; p.add(j); joints.push(j);
      sph(j, [0, 0, 0], r * 1.08, chrome);
      rsSeg(j, [0, -.004, 0], [0, -len, 0], r, r * .86, k === 2 ? chrome : dark, 12);
      p = j;
    });
    return { base, joints };
  };
  const FING = [[.15, .11, .085, .025], [.165, .12, .09, .026], [.15, .11, .085, .025], [.12, .09, .07, .021]];
  const arms = [-1, 1].map(s => {
    // shoulder: static dark ball + silver pauldron (torso ke saath rehta hai)
    ball([s * .98, 4.55, 0], .3, dark);
    { const cap = new THREE.Mesh(new THREE.SphereGeometry(.345, 36, 20, 0, Math.PI * 2, 0, Math.PI * .56), shell); cap.position.set(s * .98, 4.57, 0); cap.scale.set(1.05, .92, 1.02); G.add(cap); }
    // upper arm
    const ua = new THREE.Group(); ua.position.set(s * .98, 4.55, 0); G.add(ua);
    sph(ua, [0, 0, 0], .23, chrome);
    rsSeg(ua, [0, -.1, 0], [0, -L1 + .08, 0], .2, .155, plated).scale.z = .9;
    rsRing(ua, [0, -.18, 0], [0, 1, 0], .2, .02, rubber); rsRing(ua, [0, -.84, 0], [0, 1, 0], .17, .02, rubber);
    rsSeg(ua, [s * .09, -.22, -.17], [s * .1, -.62, -.15], .055, .055, dark, 12); rsSeg(ua, [s * .1, -.62, -.15], [s * .1, -.9, -.13], .028, .028, chrome, 10);   // actuator
    rsCable(ua, [[s * .05, -.1, -.18], [s * .14, -.5, -.2], [s * .12, -.95, -.12]], .015, rubber);
    // elbow + forearm (upar silver, neeche black)
    const el = new THREE.Group(); el.position.set(0, -L1, 0); ua.add(el);
    sph(el, [0, 0, 0], .17, dark);
    rsSeg(el, [0, -.08, 0], [0, -.48, 0], .15, .14, plated).scale.z = .9;
    rsSeg(el, [0, -.48, 0], [0, -L2 + .04, 0], .14, .105, dark).scale.z = .9;
    rsRing(el, [0, -.49, 0], [0, 1, 0], .15, .02, chrome);
    rsSeg(el, [s * .08, -.14, -.14], [s * .08, -.5, -.12], .045, .045, dark, 10); rsSeg(el, [s * .08, -.5, -.12], [s * .08, -.74, -.1], .024, .024, chrome, 8);
    // hand: wrist + palm + 4 fingers + thumb (palm normal = +z, ungliyan -y)
    const hd = new THREE.Group(); hd.position.set(0, -L2, 0); el.add(hd);
    sph(hd, [0, 0, 0], .115, chrome);
    bx(hd, .26, .3, .12, [0, -.2, 0], dark); bx(hd, .24, .27, .035, [0, -.2, -.075], shell);
    const fingers = FING.map(([a, b, c, r], i) => mkFinger(hd, [(i - 1.5) * .062, -.35, 0], [a, b, c], r));
    const thumbBase = new THREE.Group(); thumbBase.position.set(s * .15, -.12, .02); hd.add(thumbBase);
    const th = mkFinger(thumbBase, [0, 0, 0], [.13, .1, .08], .03);
    return { s, ua, el, hd, fingers, thumb: th, thumbBase };
  });
  model.userData.rig = arms;

  // ===== POSE: k = haath uthne ka (0..1), wv/wv2 = hilane ka oscillation =====
  const lerp = (a, b, k) => a + (b - a) * k, ease = u => u * u * (3 - 2 * u);
  const REST = [[.22, .38, .3], [.24, .4, .32], [.26, .42, .34], [.3, .44, .36]], WAVE = [[.03, .06, .05], [.03, .05, .04], [.04, .07, .05], [.07, .1, .08]];
  const poseArm = (A, k, wv, wv2, t) => {
    const s = A.s, sway = Math.sin(t * 1.1 + s) * .012;
    A.ua.rotation.set(sway * .6, 0, s * lerp(.06, 1.9, k) + sway);                                  // kandha se bahar/upar
    A.el.rotation.set(lerp(-.28, -.14, k), 0, s * k * (1.24 + .5 * wv));                            // kohni: forearm seedha upar + hilna
    A.hd.rotation.set(0, lerp(-s * Math.PI / 2, 0, k), .16 * wv2 * k);                              // hatheli saamne
    A.fingers.forEach((f, i) => { f.joints.forEach((j, n) => j.rotation.x = -lerp(REST[i][n], WAVE[i][n], k)); f.base.rotation.z = (i - 1.5) * .09 * k; });
    A.thumbBase.rotation.set(-lerp(.35, .1, k), 0, s * lerp(.55, .9, k));
    A.thumb.joints.forEach((j, n) => j.rotation.x = -lerp([.15, .22, .18][n], [.05, .08, .06][n], k));
  };
  const wave = arms[0], other = arms[1];                                                             // robot ka seedha haath (screen par left) hilta hai
  poseArm(wave, 0, 0, 0, 0); poseArm(other, 0, 0, 0, 0);

  // About section screen par aate hi haath uthakar "hi" karta hai; robot par click = dobara
  const cv = document.getElementById('robot3d'), hint = cv.parentElement.querySelector('.tech3d-hint');
  if (hint) hint.textContent = 'Drag to rotate · Click to wave';
  const RAISE = 1.1, HOLD = 3.4, LOWER = 1.2;
  let st = 'idle', want = false, w0 = 0;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    new IntersectionObserver(([e]) => { if (e.isIntersecting && e.intersectionRatio >= .4) want = true; }, { threshold: [.4] }).observe(cv);
    let pd = null;
    cv.addEventListener('pointerdown', e => { pd = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    cv.addEventListener('pointerup', e => { if (pd && st === 'idle' && Math.hypot(e.clientX - pd.x, e.clientY - pd.y) < 6 && performance.now() - pd.t < 400) want = true; pd = null; });
  }

  return t => {
    led.emissiveIntensity = 1.4 + Math.sin(t * 2) * .4;
    if (st === 'idle' && want) { st = 'wave'; w0 = t; want = false; }
    let k = 0, wv = 0, wv2 = 0;
    if (st === 'wave') {
      const e = t - w0;
      if (e < RAISE) k = ease(e / RAISE);
      else if (e < RAISE + HOLD) {
        const h = e - RAISE, amp = Math.min(1, h / .4) * Math.min(1, (HOLD - h) / .4), ph = h * Math.PI * 2 * 2;
        k = 1; wv = Math.sin(ph) * amp; wv2 = Math.sin(ph - .9) * amp;
      } else if (e < RAISE + HOLD + LOWER) k = 1 - ease((e - RAISE - HOLD) / LOWER);
      else st = 'idle';
    }
    poseArm(wave, k, wv, wv2, t); poseArm(other, 0, 0, 0, t);
    headG.rotation.set(Math.sin(t * .7) * .015 + k * .03 * Math.sin(t * 4), Math.sin(t * .5) * .08 * (1 - k), k * .05);   // idle sway / wave ke time halka nod + tilt
    chest.scale.y = 1 + Math.sin(t * 1.6) * .006;                                                    // saans
  };
});

// ---------- HOME HERO: quantum computer, ray-traced (photo jaisa) 360 degree frames. Drag karke ghumao ----------
const rsQuantumPhoto = () => {
  const c = document.getElementById('quantum');
  if (!c) return;
  const N = 120, small = matchMedia('(max-width:800px)').matches, step = small ? 2 : 1;   // phone par aadhe frames = kam data
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const src = i => `quantum-frames/q${String(i).padStart(3, '0')}.webp`;
  const frames = [];
  const load = i => new Promise(res => {
    const im = new Image();
    im.onload = () => { frames[i] = im; res(true); };
    im.onerror = () => res(false);
    im.src = src(i);
  });

  load(0).then(ok => {
    if (!ok) { console.warn('quantum-frames folder nahi mila, live 3D model dikha rahe hain'); rsQuantum(); return; }
    const g = c.getContext('2d');
    let angle = 0, vel = 0, dragX = null, w = 0, h = 0, dpr = 1, visible = true, last = 0, shown = '';

    // baaki frames: pehle mote steps, phir beech wale (jaldi drag chalne lage)
    const order = [];
    for (const s of [30, 10, 4, 2, 1]) if (s >= step) for (let i = 0; i < N; i += s) if (i && !order.includes(i) && i % step === 0) order.push(i);
    let next = 0;
    const pump = () => { if (next < order.length) load(order[next++]).then(() => { shown = ''; pump(); }); };
    for (let i = 0; i < 4; i++) pump();

    const nearest = a => {                             // jo sabse paas wala frame load ho chuka hai
      const k = ((Math.round(a / (Math.PI * 2) * N) % N) + N) % N;
      for (let d = 0; d <= N / 2; d++) { const p = frames[(k + d) % N], m = frames[(k - d + N) % N]; if (p) return p; if (m) return m; }
      return frames[0];
    };
    const draw = t => {
      const im = nearest(angle), ratio = im.naturalWidth / im.naturalHeight, mobile = w <= 800;
      let ih, cx, cy;
      if (mobile) { ih = Math.min(h * .50, w * .96 / ratio); cx = w * .5; cy = h * .065 + ih / 2; }
      else { ih = Math.min(h * .87, w * .42 / ratio); cx = w * .73; cy = h * .50 + 14; }
      const iw = ih * ratio, bob = still ? 0 : Math.sin(t * .0007) * ih * .006;   // halka tairna
      const key = im.src + Math.round((cy + bob) * dpr * 2);
      if (key === shown) return;
      shown = key;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      g.imageSmoothingQuality = 'high';
      g.drawImage(im, cx - iw / 2, cy - ih / 2 + bob, iw, ih);
    };
    const resize = () => {
      w = c.clientWidth; h = c.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
      if (!w || !h) return;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); shown = ''; draw(last);
    };
    addEventListener('resize', resize); resize();
    c.classList.add('ready');

    c.addEventListener('pointerdown', e => { dragX = e.clientX; vel = 0; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => {
      if (dragX === null) return;
      if (!e.buttons) { dragX = null; return; }
      const d = (e.clientX - dragX) * .008; dragX = e.clientX; angle += d; vel = Math.max(-2.2, Math.min(2.2, d * 60));
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => c.addEventListener(n, () => dragX = null));
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(c);
    requestAnimationFrame(function loop(t) {
      const dt = Math.min((t - (last || t)) / 1000, .1); last = t;
      if (visible && !document.hidden) {
        if (dragX === null) { angle += vel * dt; vel *= Math.pow(.003, dt); if (Math.abs(vel) < .02) vel = 0; }
        draw(t);
      }
      requestAnimationFrame(loop);
    });
  });
};

// Hero (quantum computer) turant banta hai. Rocket aur robot tab bante hain jab screen ke paas aate hain (phone par site halki rehti hai)
try { rsQuantumPhoto(); } catch (e) { console.warn(e); }
const rsLazy = (id, init) => {
  const c = document.getElementById(id);
  if (!c) return;
  const run = () => { try { init(); } catch (e) { console.warn(e); } };
  if (!('IntersectionObserver' in window)) return run();
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run(); } }, { rootMargin: '600px 0px' });
  io.observe(c);
};
// fonts (rocket/robot par likhai ke liye) - slow net par bhi 2.5 sec se zyada nahi rukte
Promise.race([
  Promise.all(['700 64px Orbitron', '600 40px Orbitron', '30px "Share Tech Mono"'].map(f => document.fonts ? document.fonts.load(f).catch(() => {}) : 0)),
  new Promise(r => setTimeout(r, 2500))
]).then(() => { try { rsRocket(); } catch (e) { console.warn(e); } rsLazy('robot3d', rsRobot); });
