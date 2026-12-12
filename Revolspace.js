// Realistic Earth (WebGL2): relief, day/night, city lights, clouds + shadows, ocean glint, atmosphere
// Earth textures load from the internet (Solar System Scope, CC BY 4.0, via the three.js repository)
const RS_PATH = 'mrdoob/three.js@b0de39fe2f7710777c0a4185a1f52bcc71ebc100/examples/textures/planets/';
const RS_BASE = 'https://cdn.jsdelivr.net/gh/' + RS_PATH;
const RS_BACKUP = 'https://raw.githubusercontent.com/' + RS_PATH.replace('@', '/');
const RS_TEX = {
  day: 'earth_day_4096.jpg',
  night: 'earth_night_4096.jpg',
  surface: 'earth_bump_roughness_clouds_4096.jpg'
};

(() => {
  const canvas = document.getElementById('earth');
  if (!canvas) return;
  const gl = canvas.getContext('webgl2', { antialias: false });
  const fallback = () => { // devices without WebGL2
    canvas.style.background = `url(${RS_BASE + RS_TEX.day}) center / cover`;
    canvas.style.opacity = .45;
  };
  if (!gl) return fallback();

  const vs = `#version 300 es
  in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;

  const fs = `#version 300 es
  precision highp float;
  uniform vec2 center, view; uniform float radius, spin, drift, scale, time;
  uniform sampler2D dayT, nightT, surfT;   // surfT: r = height, g = roughness, b = clouds
  out vec4 outColor;
  const float PI = 3.14159265;

  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

  // view space <-> planet space: centre of the disc looks at ~18 degrees north, axis slightly rolled
  mat3 tilt(){
    float a = .32, b = -.2;
    mat3 pitch = mat3(1.,0.,0.,  0.,cos(a),-sin(a),  0.,sin(a),cos(a));
    mat3 roll  = mat3(cos(b),sin(b),0.,  -sin(b),cos(b),0.,  0.,0.,1.);
    return pitch * roll;
  }
  vec2 uvOf(vec3 q, float turn){
    return vec2((atan(q.x, q.z) + turn) / (2.*PI) + .5, .5 - asin(clamp(q.y,-1.,1.)) / PI);
  }
  // sample without a mipmap seam where longitude wraps
  vec3 tex(sampler2D t, vec2 uv){
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
    return textureGrad(t, uv, dx, dy).rgb;
  }
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }

  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3. - 2.*f);
    return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x), mix(hash(i + vec2(0.,1.)), hash(i + 1.), f.x), f.y);
  }
  float fbm(vec2 p){
    float v = 0., a = .5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.6,1.2,-1.2,1.6) * p + 7.3; a *= .5; }
    return v;
  }

  // one layer of stars; sizes are in screen (CSS) pixels
  vec3 stars(vec2 px, float cellSize, float amount, float size, float power, float speed){
    px += vec2(time * speed, time * speed * .12);                   // slow drift, each layer at its own pace
    vec2 cell = floor(px / cellSize);
    if (hash(cell + cellSize) > amount) return vec3(0.);
    vec2 pos = (cell + .2 + .6 * vec2(hash(cell + 3.), hash(cell + 5.))) * cellSize;
    float dist = length(px - pos);
    float mag = .08 + .92 * pow(hash(cell + 7.), 5.);              // many faint, few bright
    mag *= .78 + .22 * sin(time * (.5 + 1.6 * hash(cell + 11.)) + 6.2831 * hash(cell + 13.));  // gentle twinkle
    float core = exp(-dist*dist / (size*size));
    float halo = exp(-dist / (size * 2.5)) * .035 * step(.55, mag);  // soft glow on bright ones
    float temp = hash(cell + 9.);
    vec3 tint = temp < .5 ? mix(vec3(.62,.74,1.), vec3(1.), temp * 2.) : mix(vec3(1.), vec3(1.,.76,.52), temp * 2. - 1.);
    return tint * (core + halo) * mag * power;
  }

  // deep space: star layers plus a faint Milky Way with dust lanes
  vec3 space(vec2 px){
    vec2 v = (px - .5 * view) / view.y;
    vec2 dir = normalize(vec2(1., .55));
    float along = dot(v, dir);
    float across = dot(v, vec2(-dir.y, dir.x)) - .08;
    across += (fbm(vec2(along * 2.2, 3.1)) - .5) * .16;

    float band = exp(-across*across / .028);
    float core = exp(-across*across / .006) * exp(-pow(along + .15, 2.) / .5);
    float clumps = fbm(v * 5.5 + 11.);
    float grain = fbm(v * 34.);
    float dust = smoothstep(.42, .72, fbm(vec2(along * 4., across * 13.) + 2.)) * exp(-across*across / .009);

    vec3 milky = mix(vec3(.30,.40,.72), vec3(.95,.74,.55), core)
               * (band * clumps * clumps + core * .8) * (.35 + 1.3 * grain * grain)
               * (1. - dust * .82) * .032;

    float crowd = band * (1. - dust * .7);
    vec3 st = stars(px, 4., .05 + .28 * crowd, .55, .16, 1.5)
            + stars(px, 11., .11, .7, .45, 2.5)
            + stars(px, 37., .16, .85, 1.1, 4.)
            + stars(px, 150., .22, 1.2, 2.4, 7.);
    return vec3(.0001,.00015,.0004) + milky + st;
  }

  void main(){
    vec2 p = (gl_FragCoord.xy - center) / radius;
    float r = length(p);
    vec3 sun = normalize(vec3(-.9, .3, .3));
    mat3 M = tilt();

    // surface lookups run for every pixel so screen derivatives stay valid at the limb
    vec3 n = vec3(p / max(r, 1.), sqrt(max(1. - r*r, 0.)));
    vec3 q = M * n;
    vec2 uv = uvOf(q, spin);
    vec2 cuv = uvOf(q, spin + drift);
    vec3 surf = tex(surfT, uv);
    float cloud = smoothstep(.12, .95, tex(surfT, cuv).b);
    float shade = smoothstep(.12, .95, tex(surfT, uvOf(normalize(q + M * sun * .012), spin + drift)).b);
    vec3 dayTex = lin(tex(dayT, uv));
    vec3 nightTex = lin(tex(nightT, uv));

    // relief: compare height with a point a little way towards the sun
    vec3 flatSun = sun - n * dot(n, sun);
    float hSun = tex(surfT, uvOf(normalize(q + M * flatSun * .0025), spin)).r;
    float relief = clamp((surf.r - hSun) * 1.1, -.18, .18);

    float d = dot(n, sun);
    float soft = pow(clamp((d + .22) / 1.22, 0., 1.), 2.);   // gradual twilight
    float lit = max(soft + relief * smoothstep(-.05, .25, d), 0.);
    float water = 1. - smoothstep(.1, .45, surf.g);

    vec3 base = mix(vec3(dot(dayTex, vec3(.21,.72,.07))), dayTex, .86);
    vec3 day = base * (lit * 1.9 + .004) * (1. - shade * .45);
    vec3 h = normalize(sun + vec3(0.,0.,1.));
    float nh = max(dot(n, h), 0.);
    day += vec3(1.,.82,.6) * (pow(nh, 90.) * .12 + pow(nh, 14.) * .035) * water * (1. - cloud) * smoothstep(0., .2, d);
    vec3 cloudCol = mix(vec3(1.,.55,.32), vec3(1.), smoothstep(-.05, .35, d)) * (soft * 1.35 + .004);
    day = mix(day, cloudCol, cloud * .92);

    vec3 night = nightTex * vec3(2.6,2.0,1.35) * (1. - cloud * .8) + dayTex * vec3(.006,.009,.018) + cloud * vec3(.002,.003,.006);
    vec3 planet = day + night * (1. - smoothstep(-.25, .18, d));

    // air seen through: blue haze thickening towards the limb, warm at the terminator
    float haze = pow(1. - n.z, 2.8);
    vec3 air = mix(vec3(.9,.28,.08), vec3(.09,.3,.9), smoothstep(-.05, .45, d));
    planet = mix(planet, air * smoothstep(-.2, .6, d) * 1.15, haze * smoothstep(-.2, .3, d));
    planet += vec3(.004,.012,.035) * max(d, 0.);

    // sky
    vec3 sky = r > .99 ? space(gl_FragCoord.xy / scale) : vec3(0.);
    float edgeSun = dot(vec3(p / max(r, .001), 0.), sun);
    float out_ = max(r - 1., 0.);
    vec3 glowCol = mix(vec3(.9,.3,.1), vec3(.12,.4,1.), smoothstep(-.15, .4, edgeSun));
    vec3 glow = glowCol * (exp(-out_ * 85.) * .7 + exp(-out_ * 24.) * .1) * smoothstep(-.4, .55, edgeSun);

    vec3 col = mix(sky + glow, planet, smoothstep(-1., 1., (1. - r) * radius));
    col = 1. - exp(-col * 1.35);                       // soft highlight roll-off
    col = pow(col, vec3(1./2.2));
    col += (hash(gl_FragCoord.xy) - .5) / 255.;        // dither against banding
    outColor = vec4(col, 1.);
  }`;

  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const prog = gl.createProgram();
  try {
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) {
    console.error(e);
    return fallback();
  }
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = name => gl.getUniformLocation(prog, name);
  const uCenter = U('center'), uRadius = U('radius'), uSpin = U('spin'), uDrift = U('drift');
  const uView = U('view'), uScale = U('scale'), uTime = U('time');
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);

  const loads = ['day', 'night', 'surface'].map((key, i) => new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => {
      let source = img;
      if (img.width > maxSize) { // shrink for older GPUs
        source = document.createElement('canvas');
        source.width = maxSize;
        source.height = maxSize / 2;
        source.getContext('2d').drawImage(img, 0, 0, source.width, source.height);
      }
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      gl.uniform1i(U(['dayT', 'nightT', 'surfT'][i]), i);
      done();
    };
    img.crossOrigin = 'anonymous';
    img.onerror = () => { // try the backup server once
      img.onerror = fail;
      img.src = RS_BACKUP + RS_TEX[key];
    };
    img.src = RS_BASE + RS_TEX[key];
  }));

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const mobile = w <= 800;
    const R = mobile ? Math.min(w * .44, h * .25) : Math.min(h * .41, w * .27);
    const cx = mobile ? w * .5 : w * .71;
    const cy = mobile ? h * .68 : h * .5; // from the bottom
    gl.uniform2f(uCenter, cx * dpr, cy * dpr);
    gl.uniform1f(uRadius, R * dpr);
    gl.uniform2f(uView, w, h);
    gl.uniform1f(uScale, dpr);
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let turn = 1.0;      // starting longitude: India in view
  let tm = 0, clouds = 0, visible = true, dragX = null, last = 0;
  const draw = () => {
    gl.uniform1f(uSpin, turn);
    gl.uniform1f(uDrift, clouds);
    gl.uniform1f(uTime, tm);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  canvas.addEventListener('pointerdown', e => { dragX = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (dragX === null) return;
    turn -= (e.clientX - dragX) * .004;
    dragX = e.clientX;
    if (still) draw();
  });
  ['pointerup', 'pointercancel'].forEach(type => canvas.addEventListener(type, () => dragX = null));

  Promise.all(loads).then(() => {
    resize();
    draw();
    canvas.classList.add('ready');
    addEventListener('resize', () => { resize(); draw(); });
    new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(canvas);
    if (still) return;
    requestAnimationFrame(function loop(t) {
      const dt = Math.min((t - (last || t)) / 1000, .1);
      last = t;
      if (visible) {
        if (dragX === null) turn -= dt * .015;
        clouds += dt * .003;
        tm += dt;
        draw();
      }
      requestAnimationFrame(loop);
    });
  }).catch(fallback);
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
function techStage(canvas, build) {
  if (!canvas || typeof THREE === 'undefined') return;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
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
  key.position.set(-4, 9, 5); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  key.shadow.bias = -.0005;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fc0ff, 1.8); rim.position.set(6, 3, -6); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .5 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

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
  pool.rotation.x = -Math.PI / 2; pool.position.y = .01; scene.add(pool);

  const model = new THREE.Group(); scene.add(model);
  const tick = build({ model, camera, tex, glowTex, key, scene }) || (() => {});
  model.traverse(o => { if (o.isMesh && !o.userData.noShadow) { o.castShadow = true; o.receiveShadow = true; } });

  // sirf drag se ghumna, chhodne par thoda slide karke rukta hai
  let yaw = -.5, vel = 0, dragX = null, visible = true, last = 0;
  canvas.addEventListener('pointerdown', e => { dragX = e.clientX; vel = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (dragX === null) return;
    const d = (e.clientX - dragX) * .008; dragX = e.clientX; yaw += d; vel = d * 60;
  });
  ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => dragX = null));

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
    if (visible) {
      if (dragX === null) { yaw += vel * dt; vel *= Math.pow(.04, dt); }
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

// ---------- ABOUT: humanoid robot (Optimus jaisa look, concept model) ----------
const rsRobot = () => techStage(document.getElementById('robot3d'), ({ model, camera, tex }) => {
  camera.position.set(0, 4.4, 15.8); camera.lookAt(0, 3.1, 0);
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xe8ebf0, metalness: .2, roughness: .3, clearcoat: 1, clearcoatRoughness: .12 });
  // panel lines + bump for torso / limbs (real armour plates jaisa)
  const panel = bump => tex(512, 512, (g, w, h) => {
    g.fillStyle = bump ? '#808080' : '#e9ecf1'; g.fillRect(0, 0, w, h);
    g.strokeStyle = bump ? '#2c2c2c' : 'rgba(70,78,92,.5)'; g.lineWidth = bump ? 5 : 2;
    for (let y = 0; y <= h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let x = 0; x <= w; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    if (!bump) for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(60,66,76,${Math.random() * .045})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 40, 1); }
  }, !bump);
  const plated = new THREE.MeshPhysicalMaterial({ map: panel(false), bumpMap: panel(true), bumpScale: .7, metalness: .25, roughness: .3, clearcoat: 1, clearcoatRoughness: .14 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14161a, metalness: .65, roughness: .36 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xaab1bb, metalness: 1, roughness: .22 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: .1, roughness: .85 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x020304, metalness: .9, roughness: .05 });
  const led = new THREE.MeshStandardMaterial({ color: 0x0b1a2e, emissive: 0x57a6ff, emissiveIntensity: 1.6 });
  const G = new THREE.Group(); G.position.y = .12; model.add(G);
  const seg = (a, b, r1, r2, mat) => rsSeg(G, a, b, r1, r2, mat);
  const ball = (p, r, mat) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat); m.position.set(...p); G.add(m); return m; };
  const box = (w, h, d, p, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(...p); G.add(m); return m; };
  const ell = (geo, mat, sx, sy, sz, p) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(...p); G.add(m); return m; };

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

  // head: face visor, camera, ear pieces
  ell(new THREE.SphereGeometry(1, 56, 40), shell, .42, .5, .46, [0, 5.5, 0]);
  ell(new THREE.SphereGeometry(1, 56, 40, Math.PI / 2 - .95, 1.9, .78, 1.15), glass, .425, .505, .465, [0, 5.5, 0]);
  { const lens = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .02, 20), chrome); lens.rotation.x = Math.PI / 2; lens.position.set(0, 5.83, .38); G.add(lens); }
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .07, 24), dark); e.rotation.z = Math.PI / 2; e.position.set(s * .43, 5.48, 0); G.add(e);
    const e2 = new THREE.Mesh(new THREE.TorusGeometry(.07, .012, 8, 24), chrome); e2.rotation.y = Math.PI / 2; e2.position.set(s * .47, 5.48, 0); G.add(e2); }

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
    // arms
    const sh = [s * .98, 4.55, 0], el = [s * 1.14, 3.55, .18], wr = [s * 1.2, 2.7, .34];
    ball(sh, .3, shell); ball(sh, .22, chrome); seg(sh, el, .21, .16, plated); ball(el, .18, dark); seg(el, wr, .16, .12, dark); ball(wr, .13, chrome);
    { const cap = new THREE.Mesh(new THREE.SphereGeometry(.345, 36, 20, 0, Math.PI * 2, 0, Math.PI * .56), shell); cap.position.set(sh[0], sh[1] + .02, sh[2]); cap.scale.set(1.05, .92, 1.02); G.add(cap); }   // shoulder pauldron
    const ringArm = (a, b, f, r1, r2) => rsRing(G, a.map((v, i) => v + (b[i] - v) * f), b.map((v, i) => v - a[i]), r1 + (r2 - r1) * f + .012, .02, rubber);
    ringArm(sh, el, .84, .21, .16); ringArm(el, wr, .16, .16, .12); ringArm(el, wr, .88, .16, .12);
    seg([s * 1.28, 4.25, -.12], [s * 1.34, 3.7, -.02], .05, .05, dark); seg([s * 1.34, 3.75, -.02], [s * 1.28, 3.55, .08], .03, .03, chrome);   // upper-arm actuator
    rsCable(G, [[s * 1.0, 4.4, -.2], [s * 1.2, 3.8, -.12], [s * 1.22, 3.1, .1]], .016, rubber);
    box(.24, .3, .14, [s * 1.2, 2.5, .34], dark);                                             // palm
    for (let i = 0; i < 4; i++) {                                                            // 3-joint fingers
      const x = s * 1.2 + (i - 1.5) * .056, L = [.95, 1, .9, .75][i], p = [[x, 2.38, .34], [x, 2.38 - .1 * L, .35], [x, 2.38 - .19 * L, .385], [x, 2.38 - .25 * L, .435]];
      for (let k = 0; k < 3; k++) { seg(p[k], p[k + 1], .026 - k * .004, .023 - k * .004, dark); ball(p[k + 1], .022 - k * .003, chrome); }
    }
    seg([s * 1.1, 2.55, .34], [s * 1.06, 2.4, .4], .032, .026, dark); seg([s * 1.06, 2.4, .4], [s * 1.03, 2.28, .46], .026, .021, dark);   // thumb
  }
  return t => { led.emissiveIntensity = 1.4 + Math.sin(t * 2) * .4; };
});

// fonts load hone ke baad banao (rocket aur robot par likhai ke liye)
Promise.all(['700 64px Orbitron', '600 40px Orbitron', '30px "Share Tech Mono"'].map(f => document.fonts ? document.fonts.load(f).catch(() => {}) : 0))
  .then(() => { rsRocket(); rsRobot(); });
