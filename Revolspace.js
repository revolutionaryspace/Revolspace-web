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
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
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
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; rsSeg(R, [Math.cos(a) * r * .97, .2, Math.sin(a) * r * .97], [Math.cos(a) * r * .97, .52, Math.sin(a) * r * .97], .012, .012, steel, 6); }

  // 9 engines: bell + pipes
  const bell = []; for (let i = 0; i < 14; i++) { const t = i / 13; bell.push(new THREE.Vector2(.045 + .1 * Math.pow(t, 2.2), .32 - t * .32)); }
  const bg = new THREE.LatheGeometry(bell, 28), bm = new THREE.MeshStandardMaterial({ color: 0x4a4339, metalness: 1, roughness: .38, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const a = i / 8 * Math.PI * 2, x = i ? Math.cos(a) * .26 : 0, z = i ? Math.sin(a) * .26 : 0, m = new THREE.Mesh(bg, bm); m.position.set(x, .22, z); R.add(m);
    rsSeg(R, [x, .22, z], [x * .8, .45, z * .8], .03, .03, steel, 8);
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
  // landing legs + piston strut
  R.updateMatrixWorld(true);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, p = new THREE.Group(); p.position.set(Math.cos(a) * r, 1.15, Math.sin(a) * r); p.rotation.y = -a; p.rotation.z = .42;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.09, 1.25, .16), dark); leg.position.y = -.6; p.add(leg);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.15, .17, .05, 20), steel); foot.position.y = -1.25; p.add(foot);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .2, 12), steel); pin.rotation.x = Math.PI / 2; p.add(pin);
    R.add(p); p.updateMatrixWorld(true);
    const mid = R.worldToLocal(p.localToWorld(rsV(0, -.5, 0)));
    rsSeg(R, [Math.cos(a) * r, 2.0, Math.sin(a) * r], [mid.x, mid.y, mid.z], .035, .035, steel, 10);
    rsSeg(R, [Math.cos(a) * r, 2.0, Math.sin(a) * r], [(Math.cos(a) * r + mid.x) / 2, (2.0 + mid.y) / 2, (Math.sin(a) * r + mid.z) / 2], .06, .06, dark, 10);
  }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const m = new THREE.Mesh(new THREE.BoxGeometry(.08, .1, .08), dark); m.position.set(Math.cos(a) * r, 6.5, Math.sin(a) * r); R.add(m); }   // RCS

  // flame
  const flame = new THREE.Group(); flame.position.y = .1; R.add(flame);
  const cone = (rad, len, color, op) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(rad, len, 36, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = Math.PI; m.position.y = -len / 2; m.userData.noShadow = true; flame.add(m); return m;
  };
  const fl = [cone(.45, 3, 0xff6a14, .42), cone(.3, 2.4, 0xffb347, .55), cone(.16, 1.8, 0xfff0c8, .75), cone(.07, 1.2, 0xffffff, .95)];
  const diamonds = [-.7, -1.2, -1.7, -2.15].map((y, i) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(.16 - i * .025, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }));
    d.scale.y = 1.6; d.position.y = y; d.userData.noShadow = true; flame.add(d); return d;
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa050, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(3.8); halo.position.y = -.3; flame.add(halo);
  const lamp = new THREE.PointLight(0xff9a40, 3.2, 9); lamp.position.y = -.5; flame.add(lamp);

  return t => {
    R.position.y = 1.6 + Math.sin(t * 1.2) * .07;
    fl.forEach((m, i) => m.scale.set(1 + Math.sin(t * 40 + i * 2) * .06, 1 + Math.sin(t * 31 + i) * .1, 1 + Math.sin(t * 37 + i * 3) * .06));
    diamonds.forEach((d, i) => d.material.opacity = .55 + .35 * Math.sin(t * 28 + i * 1.7));
    lamp.intensity = 3.2 + Math.sin(t * 45) * .4;
  };
});

// ---------- ABOUT: humanoid robot (Optimus jaisa look, concept model) ----------
const rsRobot = () => techStage(document.getElementById('robot3d'), ({ model, camera, tex }) => {
  camera.position.set(0, 4.4, 15.8); camera.lookAt(0, 3.1, 0);
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xe8ebf0, metalness: .2, roughness: .3, clearcoat: 1, clearcoatRoughness: .12 });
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
  const chest = ell(new THREE.CylinderGeometry(.8, .58, 1.75, 56), shell, 1, 1, .58, [0, 3.85, 0]);
  ell(new THREE.CylinderGeometry(.82, .82, .05, 56), dark, 1, 1, .58, [0, 4.55, 0]);           // collar seam
  ell(new THREE.CylinderGeometry(.62, .6, .05, 56), dark, 1, 1, .58, [0, 3.2, 0]);             // lower seam
  for (let i = 0; i < 5; i++) ell(new THREE.CylinderGeometry(.5, .5, .05, 40), i % 2 ? chrome : dark, 1, 1, .66, [0, 2.9 + i * .06 - .06, 0]);   // abdomen rings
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
  const chestLed = box(.3, .04, .02, [0, 4.46, .43], led); chestLed.userData.noShadow = true;
  box(.7, .9, .22, [0, 3.95, -.55], dark);                                                   // battery pack
  for (let i = 0; i < 6; i++) box(.5, .02, .02, [0, 3.65 + i * .1, -.67], chrome);          // vents
  seg([0, 4.8, 0], [0, 5.1, 0], .2, .16, dark);                                              // neck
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
    ball(hip, .27, dark); seg(hip, knee, .25, .2, shell); ball(knee, .22, chrome); seg(knee, ank, .2, .14, dark); ball(ank, .17, dark);
    const kc = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .06, 28), dark); kc.rotation.z = Math.PI / 2; kc.position.set(s * .36, 1.5, .26); G.add(kc);   // knee cap
    seg([s * .36, 2.62, -.24], [s * .38, 1.9, -.14], .07, .07, dark); seg([s * .38, 1.95, -.14], [s * .38, 1.62, -.06], .035, .035, chrome);   // thigh actuator
    seg([s * .36, 1.35, -.2], [s * .36, .75, -.12], .06, .06, dark); seg([s * .36, .8, -.12], [s * .36, .55, -.08], .03, .03, chrome);           // shin actuator
    rsCable(G, [[s * .3, 2.6, -.3], [s * .45, 2.0, -.28], [s * .42, 1.45, -.24]], .018, rubber);
    box(.44, .2, .88, [s * .36, .12, .2], dark); box(.4, .1, .5, [s * .36, .27, .32], shell); box(.46, .05, .9, [s * .36, .025, .2], rubber);
    // arms
    const sh = [s * .98, 4.55, 0], el = [s * 1.14, 3.55, .18], wr = [s * 1.2, 2.7, .34];
    ball(sh, .3, shell); ball(sh, .22, chrome); seg(sh, el, .21, .16, shell); ball(el, .18, dark); seg(el, wr, .16, .12, dark); ball(wr, .13, chrome);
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
