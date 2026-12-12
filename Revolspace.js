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
// What We Do = processor chip, About = RTX 5090 style graphics card (dono hawa mein tairte hain). Dono sirf haath se drag karke ghumte hain.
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
  [[0, 30, 0, 34, 34, 0xffffff, 1.2], [-28, 10, 14, 10, 26, 0xffffff, .9], [28, 6, -10, 8, 26, 0xe6ebf2, 1.2], [0, 5, 30, 34, 5, 0xffffff, .6]]
    .forEach(([x, y, z, w, h, c, k]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    });
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, .02).texture;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x0a0d12, .35));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(-4, 9, 5); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  key.shadow.bias = -.0005;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 1.4); rim.position.set(6, 3, -6); scene.add(rim);
  // canvas se texture banane ka helper
  const tex = (w, h, draw, srgb = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = aniso;
    if (srgb) t.encoding = THREE.sRGBEncoding;
    return t;
  };

  const model = new THREE.Group(); scene.add(model);
  const tick = build({ model, camera, tex }) || (() => {});
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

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

// ---------- WHAT WE DO: processor chip ----------
const rsChip = () => techStage(document.getElementById('chip3d'), ({ model, camera, tex }) => {
  camera.position.set(0, 6.4, 8.6); camera.lookAt(0, .9, 0);
  const chip = new THREE.Group(); chip.position.y = 1.5; chip.rotation.set(.1, 0, -.08); model.add(chip);

  // substrate (hara base)
  const subTop = tex(512, 512, (g, s) => {
    g.fillStyle = '#123a26'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '40,90,60' : '8,30,18'},.35)`; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
    g.fillStyle = '#d8b25a'; g.beginPath(); g.moveTo(14, 14); g.lineTo(44, 14); g.lineTo(14, 44); g.fill();   // pin-1 marker
  });
  const subSide = new THREE.MeshStandardMaterial({ color: 0x0f2e1e, roughness: .6 });
  const subMat = new THREE.MeshStandardMaterial({ map: subTop, roughness: .5, metalness: .1 });
  chip.add(new THREE.Mesh(new THREE.BoxGeometry(4.2, .16, 4.2), [subSide, subSide, subMat, subSide, subSide, subSide]));

  // heat spreader (metal ka dhakkan) + likhai
  const top = tex(1024, 1024, (g, s) => {
    g.fillStyle = '#c7cbd1'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '90,96,106'},${Math.random() * .12})`; g.fillRect(0, Math.random() * s, s, 1); }  // brushed metal
    g.fillStyle = 'rgba(60,66,76,.85)'; g.textAlign = 'left';
    g.font = `700 96px ${RS_FONT}`; g.fillText('REVOLSPACE', 120, 390);
    g.font = `500 52px ${RS_FONT}`; g.fillText('RX-01 NEURAL CORE', 124, 480);
    g.font = '40px "Share Tech Mono", monospace';
    ['16C/32T  5.2 GHz  AI ENGINE', 'DESIGNED IN INDIA  2026', 'SN 7X41-0926-RVS'].forEach((l, i) => g.fillText(l, 126, 580 + i * 56));
    g.strokeStyle = 'rgba(60,66,76,.6)'; g.lineWidth = 3; g.strokeRect(100, 300, 824, 470);
    g.beginPath(); g.moveTo(70, 70); g.lineTo(130, 70); g.lineTo(70, 130); g.closePath(); g.fillStyle = 'rgba(60,66,76,.7)'; g.fill();
  });
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9cdd3, metalness: 1, roughness: .3 });
  const ihs = new THREE.Mesh(new THREE.BoxGeometry(3.05, .22, 3.05), [metal, metal, new THREE.MeshStandardMaterial({ map: top, metalness: 1, roughness: .32 }), metal, metal, metal]);
  ihs.position.y = .27; chip.add(ihs);
  const flange = new THREE.Mesh(new THREE.BoxGeometry(3.4, .08, 3.4), metal); flange.position.y = .12; chip.add(flange);

  // chhote capacitors substrate par
  const caps = [];
  for (let i = 0; i < 9; i++) for (const x of [-1.92, 1.92]) caps.push([x, .11, -1.6 + i * .4, Math.PI / 2]);
  for (let i = 0; i < 9; i++) caps.push([-1.6 + i * .4, .11, 1.92]);
  chip.add(rsInst(new THREE.BoxGeometry(.18, .07, .09), new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: .5 }), caps));

  // neeche ke golden pins
  const pins = [];
  for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) pins.push([-1.875 + i * .15, -.22, -1.875 + j * .15]);
  chip.add(rsInst(new THREE.CylinderGeometry(.025, .025, .3, 6), rsGold(), pins));
  return t => {                                  // hawa mein tairna: upar-neeche + halka jhukna
    chip.position.y = 1.5 + Math.sin(t * 1.1) * .16;
    chip.rotation.x = .1 + Math.sin(t * .9) * .03; chip.rotation.z = -.08 + Math.sin(t * .7) * .03;
  };
});

// ---------- ABOUT: RTX 5090 style graphics card (hawa mein tairta hua) ----------
const rsGPU = () => techStage(document.getElementById('gpu3d'), ({ model, camera, tex }) => {
  camera.position.set(0, 2.6, 9.8); camera.lookAt(0, 0, 0);
  const G = new THREE.Group(); G.rotation.set(.05, 0, 0); model.add(G);
  const L = 5.9, H = 2.5, T = .62;

  const brushed = base => { const t = tex(512, 512, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2400; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * .1})`; g.fillRect(0, Math.random() * s, s, 1); }
  }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const silver = new THREE.MeshStandardMaterial({ map: brushed('#b9bdc4'), metalness: 1, roughness: .34 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14161a, metalness: .8, roughness: .45 });
  const matte = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: .6, metalness: .3 });
  const fins = new THREE.MeshStandardMaterial({ roughness: .5, metalness: .9, map: tex(256, 256, (g, s) => {   // heatsink ke fins
    g.fillStyle = '#16181c'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 5) { g.fillStyle = '#2d3036'; g.fillRect(x, 0, 2, s); }
  }) });

  // andar ka heatsink block + peeche ki plate + upar/neeche ke rails
  G.add(new THREE.Mesh(new THREE.BoxGeometry(L, H - .1, T), [dark, dark, dark, dark, fins, dark]));
  const back = new THREE.Mesh(new THREE.BoxGeometry(L, H, .08), silver); back.position.z = -T / 2 - .04; G.add(back);
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(L, .06, T + .1), silver); r.position.y = s * H / 2; G.add(r); }

  // samne ka shell: do gol khidkiyan (fans ke liye)
  const sh = new THREE.Shape(), r = .16, x0 = -L / 2, y0 = -H / 2;
  sh.moveTo(x0 + r, y0); sh.lineTo(x0 + L - r, y0); sh.quadraticCurveTo(x0 + L, y0, x0 + L, y0 + r);
  sh.lineTo(x0 + L, y0 + H - r); sh.quadraticCurveTo(x0 + L, y0 + H, x0 + L - r, y0 + H);
  sh.lineTo(x0 + r, y0 + H); sh.quadraticCurveTo(x0, y0 + H, x0, y0 + H - r);
  sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0);
  for (const fx of [-1.45, 1.45]) { const h = new THREE.Path(); h.absarc(fx, 0, 1.0, 0, Math.PI * 2, true); sh.holes.push(h); }
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 3, curveSegments: 56 }), silver);
  shell.position.z = T / 2; G.add(shell);

  // fans: 9 blades + hub + ring
  for (const fx of [-1.45, 1.45]) {
    const f = new THREE.Group(); f.position.set(fx, 0, T / 2 + .05); G.add(f);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .1, 40), dark); hub.rotation.x = Math.PI / 2; f.add(hub);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .12, 32), silver); cap.rotation.x = Math.PI / 2; cap.position.z = .02; f.add(cap);
    for (let i = 0; i < 9; i++) {
      const arm = new THREE.Group(); arm.rotation.z = i / 9 * Math.PI * 2; f.add(arm);
      const bl = new THREE.Mesh(new THREE.BoxGeometry(.62, .27, .022), matte); bl.position.x = .62; bl.rotation.x = .55; arm.add(bl);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.96, .028, 12, 72), silver); ring.position.z = .08; f.add(ring);
  }

  // beech ki patti par "RTX 5090" likhai (sirf naam, logo nahi)
  const lab = tex(256, 512, (g, w, h) => {
    g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#1b1d21'; g.font = `700 74px ${RS_FONT}`; g.fillText('RTX 5090', 0, -16);
    g.font = `500 30px ${RS_FONT}`; g.fillStyle = '#3a3e45'; g.fillText('G E F O R C E', 0, 44);
  });
  const lp = new THREE.Mesh(new THREE.PlaneGeometry(.85, 1.9), new THREE.MeshBasicMaterial({ map: lab, transparent: true })); lp.position.z = T / 2 + .236; G.add(lp);

  // I/O bracket: 3 DisplayPort + 1 HDMI + vent slots
  const br = new THREE.Mesh(new THREE.BoxGeometry(.06, 2.9, T + .02), silver); br.position.set(-L / 2 - .08, 0, 0); G.add(br);
  [[1.1, .14, .34], [.8, .14, .34], [.5, .14, .34], [.18, .17, .42]].forEach(([y, h, d]) => { const p = new THREE.Mesh(new THREE.BoxGeometry(.05, h, d), matte); p.position.set(-L / 2 - .1, y, 0); G.add(p); });
  for (let i = 0; i < 7; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .5), matte); v.position.set(-L / 2 - .1, -.3 - i * .15, 0); G.add(v); }

  // 12V-2x6 power connector (upar) + gold pins
  const conn = new THREE.Mesh(new THREE.BoxGeometry(.95, .2, .34), matte); conn.position.set(1.9, H / 2 + .1, .02); G.add(conn);
  const pins = []; for (let i = 0; i < 6; i++) for (const z of [-.06, .06]) pins.push([1.9 - .3 + i * .12, H / 2 + .205, .02 + z]);
  G.add(rsInst(new THREE.BoxGeometry(.05, .012, .05), rsGold(), pins));

  // PCIe golden fingers (neeche)
  const tail = new THREE.Mesh(new THREE.BoxGeometry(2.3, .04, .4), new THREE.MeshStandardMaterial({ color: 0x0e2a1a, roughness: .6 })); tail.position.set(-1.7, -H / 2 - .03, 0); G.add(tail);
  const fg = []; for (let i = 0; i < 36; i++) fg.push([-2.75 + i * .06, -H / 2 - .055, 0]);
  G.add(rsInst(new THREE.BoxGeometry(.035, .02, .3), rsGold(), fg));

  return t => {                                  // hawa mein tairna
    G.position.y = Math.sin(t * 1.1) * .14;
    G.rotation.x = .05 + Math.sin(t * .9) * .035; G.rotation.z = Math.sin(t * .7) * .03;
  };
});

// fonts load hone ke baad banao, taaki chip par likhai sahi font mein aaye
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { rsChip(); rsGPU(); });
