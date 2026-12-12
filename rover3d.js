// Realistic 3D rover (Perseverance-style) for the home hero. Needs three.js r128 (loaded from CDN in the HTML).
// Asli NASA model chahiye to "Perseverance.glb" isi folder me rakh do (server par), woh automatically load ho jayega.
(() => {
  const canvas = document.getElementById('rover3d');
  const hero = document.getElementById('home');
  if (!canvas || !hero || typeof THREE === 'undefined') return;   // CDN na mile to purani image dikhti rahegi

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1.5, .1, 100);
  const target = new THREE.Vector3(0, 1.15, 0);
  const rnd = Math.random;

  // ---------- environment reflections (metal ko asli chamak dene ke liye) ----------
  const envScene = new THREE.Scene();
  {
    const g = new THREE.SphereGeometry(50, 48, 24), p = g.attributes.position, col = [], c = new THREE.Color();
    const top = new THREE.Color(0xa9c3e8), hor = new THREE.Color(0xe0b48a), bot = new THREE.Color(0x7a4326);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 50;
      c.copy(hor); y > 0 ? c.lerp(top, Math.pow(y, .6)) : c.lerp(bot, Math.min(1, -y * 2.5));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    envScene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const soft = new THREE.Mesh(new THREE.PlaneGeometry(40, 18), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    soft.position.set(-25, 30, 25); soft.lookAt(0, 0, 0); envScene.add(soft);
  }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(envScene, .03).texture;

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x8a4a2a, .3));
  const sun = new THREE.DirectionalLight(0xfff1dd, 2.4);
  sun.position.set(-4, 7, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
  sun.shadow.bias = -.0004;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x7fb8ff, 1.0);
  rim.position.set(5, 3, -5);
  scene.add(rim);

  // ---------- procedural textures (dust, scratches, crinkled foil) ----------
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const mk = (size, draw, srgb = true) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c); t.anisotropy = maxAniso;
    if (srgb) t.encoding = THREE.sRGBEncoding;
    return t;
  };
  const speck = (g, s, n, a, max = 2) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = rnd() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
      g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * max, 1 + rnd() * max);
    }
  };
  const blobs = (g, s, n, rgb, a, rmin, rmax) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * s, y = rnd() * s, r = rmin + rnd() * (rmax - rmin);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };
  const paint = (base, dust) => mk(256, (g, s) => {            // dhool lagi painted/metal surface
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    speck(g, s, 4500, .07);
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1;
    for (let i = 0; i < 14; i++) { g.beginPath(); const x = rnd() * s, y = rnd() * s; g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 60, y + (rnd() - .5) * 20); g.stroke(); }
    blobs(g, s, 14, '60,35,20', .12, 14, 40);
    const gr = g.createLinearGradient(0, s, 0, s * .35);        // neeche zyada dhool
    gr.addColorStop(0, `rgba(150,86,52,${dust})`); gr.addColorStop(1, 'rgba(150,86,52,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  });
  const crinkle = (size = 256, n = 500, rmax = 16) => mk(size, (g, s) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
    blobs(g, s, n, '255,255,255', .35, 3, rmax); blobs(g, s, n, '0,0,0', .35, 3, rmax);
    speck(g, s, s * 40, .08);
  }, false);

  // ---------- sirf soft shadow (koi mitti ya patthar nahi) ----------
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: .4 }));
  shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.receiveShadow = true; scene.add(shadowPlane);
  const aoTex = mk(256, (g, s) => {                                // wheels ke neeche halka andhera (contact shadow)
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.6, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }, false);
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.4), new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false }));
  ao.rotation.x = -Math.PI / 2; ao.position.y = .003; scene.add(ao);

  // ---------- rover ----------
  const rover = new THREE.Group();
  scene.add(rover);

  const panelBump = mk(256, (g, sz) => {                          // panel seams + rivets
    g.fillStyle = '#808080'; g.fillRect(0, 0, sz, sz);
    g.strokeStyle = '#303030'; g.lineWidth = 2;
    g.strokeRect(6, 6, sz - 12, sz - 12); g.beginPath(); g.moveTo(sz / 2, 6); g.lineTo(sz / 2, sz - 6); g.stroke();
    g.fillStyle = '#e0e0e0';
    for (let i = 0; i < 12; i++) for (const y of [14, sz - 14]) { g.beginPath(); g.arc(14 + i * 20, y, 2.2, 0, 6.3); g.fill(); }
    speck(g, sz, 3000, .06);
  }, false);
  const M = {
    body:  new THREE.MeshStandardMaterial({ map: paint('#e6e2da', .5), color: 0xffffff, roughness: .65, metalness: .1, bumpMap: panelBump, bumpScale: 1.2 }),
    foil:  new THREE.MeshStandardMaterial({ color: 0xd2a84a, roughness: .3, metalness: .9, bumpMap: crinkle(), bumpScale: 2.5 }),
    dark:  new THREE.MeshStandardMaterial({ color: 0x25272b, roughness: .7, metalness: .4 }),
    metal: new THREE.MeshStandardMaterial({ map: paint('#b9bcc2', .3), color: 0xffffff, roughness: .4, metalness: .85 }),
    wheel: new THREE.MeshStandardMaterial({ map: paint('#a9acb1', .6), color: 0xffffff, roughness: .5, metalness: .8, side: THREE.DoubleSide }),
    lens:  new THREE.MeshStandardMaterial({ color: 0x05060a, roughness: .05, metalness: 1 })
  };
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const strut = (parent, a, b, r = .045, mat = M.metal) => {   // do points ke beech tube
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 14), mat);
    m.position.copy(A.clone().add(B).multiplyScalar(.5));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.castShadow = true; parent.add(m); return m;
  };

  // chassis (warm electronics box)
  const WARM_Y = 1.25;
  add(rover, new THREE.BoxGeometry(2.5, .62, 1.55), M.body, 0, WARM_Y, 0);
  add(rover, new THREE.BoxGeometry(2.55, .06, 1.6), M.foil, 0, WARM_Y - .3, 0);           // neeche ki gold foil
  add(rover, new THREE.BoxGeometry(2.3, .1, 1.4), M.metal, -.05, WARM_Y + .36, 0);         // upar ka deck
  add(rover, new THREE.BoxGeometry(1.1, .2, .9), M.body, -.4, WARM_Y + .5, 0);             // equipment box
  add(rover, new THREE.BoxGeometry(.5, .14, .5), M.dark, .5, WARM_Y + .46, -.3);           // sample cache panel
  for (let i = 0; i < 6; i++)                                                              // sample tubes
    add(rover, new THREE.CylinderGeometry(.035, .035, .07, 14), M.metal, .35 + (i % 3) * .14, WARM_Y + .55, -.43 + Math.floor(i / 3) * .26);
  for (let i = 0; i < 5; i++)                                                              // deck panel lines
    add(rover, new THREE.BoxGeometry(.012, .005, 1.3), M.dark, -.85 + i * .5, WARM_Y + .415, 0);
  for (const s of [-1, 1]) {
    add(rover, new THREE.BoxGeometry(2.3, .06, .02), M.dark, 0, WARM_Y + .1, s * .79);
    add(rover, new THREE.BoxGeometry(1.0, .3, .02), M.foil, .5, WARM_Y - .02, s * .785);
    add(rover, new THREE.BoxGeometry(.5, .22, .02), M.dark, -.65, WARM_Y - .02, s * .785);   // vent panel
    for (const z of [-.45, .45]) {                                                        // hazard cameras (aage + peeche)
      add(rover, new THREE.BoxGeometry(.06, .09, .09), M.dark, 1.3, WARM_Y - .12, z);
      add(rover, new THREE.CylinderGeometry(.025, .025, .03, 12), M.lens, 1.34, WARM_Y - .12, z).rotation.z = Math.PI / 2;
      add(rover, new THREE.BoxGeometry(.06, .09, .09), M.dark, -1.3, WARM_Y - .12, z * s);
    }
  }
  add(rover, new THREE.BoxGeometry(.04, .5, 1.3), M.foil, 1.27, WARM_Y, 0);                // front face

  // RTG (peeche, thoda neeche jhuka hua)
  const rtg = new THREE.Group(); rtg.position.set(-1.55, WARM_Y - .05, 0); rtg.rotation.z = .22; rover.add(rtg);
  add(rtg, new THREE.CylinderGeometry(.21, .21, 1.05, 28), M.dark, -.35, 0, 0).rotation.z = Math.PI / 2;
  for (let i = 0; i < 8; i++)                                                              // radiator fins
    add(rtg, new THREE.CylinderGeometry(.33, .33, .018, 28), M.metal, -.05 - i * .1, 0, 0).rotation.z = Math.PI / 2;

  // mast + camera head
  const mast = new THREE.Group(); mast.position.set(.85, WARM_Y + .4, .5); rover.add(mast);
  add(mast, new THREE.CylinderGeometry(.06, .075, 1.0, 16), M.metal, 0, .5, 0);
  add(mast, new THREE.CylinderGeometry(.1, .1, .12, 16), M.dark, 0, .02, 0);
  const head = new THREE.Group(); head.position.set(0, 1.12, 0); mast.add(head);
  add(head, new THREE.BoxGeometry(.38, .26, .72), M.body, 0, 0, 0);
  for (const s of [-1, 1]) {
    add(head, new THREE.CylinderGeometry(.085, .085, .1, 20), M.dark, .2, .02, s * .2).rotation.z = Math.PI / 2;
    add(head, new THREE.CylinderGeometry(.065, .065, .06, 20), M.lens, .25, .02, s * .2).rotation.z = Math.PI / 2;
    add(head, new THREE.TorusGeometry(.09, .014, 8, 24), M.metal, .245, .02, s * .2).rotation.y = Math.PI / 2;
  }
  add(head, new THREE.CylinderGeometry(.06, .06, .2, 16), M.dark, 0, .2, 0);               // SuperCam
  add(head, new THREE.CylinderGeometry(.03, .045, .1, 16), M.metal, 0, .3, 0);

  // high-gain antenna + low-gain antenna
  const hga = new THREE.Group(); hga.position.set(-.7, WARM_Y + .5, -.6); rover.add(hga);
  strut(hga, [0, 0, 0], [0, .55, 0], .03);
  add(hga, new THREE.CylinderGeometry(.3, .3, .03, 6), M.metal, 0, .62, 0).rotation.set(.55, 0, .3);
  add(rover, new THREE.CylinderGeometry(.035, .035, .85, 12), M.metal, -.95, WARM_Y + .85, .55);
  add(rover, new THREE.CylinderGeometry(.07, .05, .14, 14), M.dark, -.95, WARM_Y + 1.33, .55);

  // robotic arm (aage, jhuka hua)
  const arm = new THREE.Group(); arm.position.set(1.28, WARM_Y - .1, -.45); rover.add(arm);
  add(arm, new THREE.SphereGeometry(.1, 20, 16), M.metal, 0, 0, 0);
  strut(arm, [0, 0, 0], [.55, .35, 0], .045, M.body);
  add(arm, new THREE.SphereGeometry(.075, 16, 12), M.metal, .55, .35, 0);
  strut(arm, [.55, .35, 0], [1.0, -.18, .12], .04, M.body);
  add(arm, new THREE.SphereGeometry(.07, 16, 12), M.metal, 1.0, -.18, .12);
  strut(arm, [.02, .06, .08], [.55, .4, .08], .012, M.dark);                                // cable
  const turret = new THREE.Group(); turret.position.set(1.02, -.3, .13); arm.add(turret);
  add(turret, new THREE.CylinderGeometry(.19, .19, .17, 24), M.body, 0, 0, 0);
  add(turret, new THREE.CylinderGeometry(.045, .03, .5, 12), M.dark, 0, -.2, 0);           // drill
  for (let i = 0; i < 3; i++) { const a = i * 2.094; add(turret, new THREE.BoxGeometry(.1, .09, .1), M.dark, Math.cos(a) * .15, .02, Math.sin(a) * .15); }

  // rocker-bogie + 6 wheels
  const WR = .27, WY = WR;
  const wheel = () => {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(WR, WR, .28, 48, 1, true), M.wheel).rotation.x = Math.PI / 2;
    add(g, new THREE.CylinderGeometry(WR - .03, WR - .03, .27, 48, 1, true), M.dark).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) add(g, new THREE.TorusGeometry(WR, .014, 8, 48), M.metal, 0, 0, s * .14);
    add(g, new THREE.CylinderGeometry(.075, .075, .31, 18), M.dark).rotation.x = Math.PI / 2;
    for (let i = 0; i < 10; i++) {                                                          // spokes
      const a = i / 10 * 6.283;
      add(g, new THREE.BoxGeometry(.012, WR - .09, .02), M.metal, Math.cos(a) * (WR + .075) / 2, Math.sin(a) * (WR + .075) / 2, 0).rotation.z = a - Math.PI / 2 + .25;
    }
    for (let i = 0; i < 24; i++) {                                                          // chevron (V) grousers
      const ring = new THREE.Group(); ring.rotation.z = i / 24 * 6.283; g.add(ring);
      for (const s of [-1, 1]) add(ring, new THREE.BoxGeometry(.04, .028, .095), M.wheel, WR + .006, 0, s * .05).rotation.x = -s * .55;
    }
    return g;
  };
  for (const s of [-1, 1]) {
    const z = s * 1.05;
    const wf = [1.1, WY, z], wm = [-.1, WY, z], wr = [-1.25, WY, z];
    [wf, wm, wr].forEach(p => { const w = wheel(); w.position.set(...p); rover.add(w); });
    const body = [.1, WARM_Y - .25, s * .78], diff = [-.3, .78, z], front = [1.1, .62, z];
    strut(rover, body, [body[0], body[1], z], .04);
    strut(rover, [body[0], body[1], z], front, .05);
    strut(rover, front, wf, .04);
    strut(rover, [body[0], body[1], z], diff, .05);
    strut(rover, diff, wm, .04); strut(rover, diff, wr, .04);
    add(rover, new THREE.SphereGeometry(.07, 14, 12), M.dark, ...diff);
    add(rover, new THREE.SphereGeometry(.07, 14, 12), M.dark, body[0], body[1], z);
  }

  // ---------- optional: asli NASA model ----------
  let custom = null;
  const useCustom = obj => {
    const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
    obj.scale.setScalar(3.4 / Math.max(size.x, size.z));
    const b2 = new THREE.Box3().setFromObject(obj);
    obj.position.y -= b2.min.y; obj.position.x -= (b2.min.x + b2.max.x) / 2; obj.position.z -= (b2.min.z + b2.max.z) / 2;
    obj.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    scene.remove(rover); custom = new THREE.Group(); custom.add(obj); scene.add(custom);
  };
  if (typeof THREE.GLTFLoader === 'function' && location.protocol !== 'file:') {
    new THREE.GLTFLoader().load('Perseverance.glb', g => useCustom(g.scene), undefined, () => {});
  }

  // ---------- interaction: drag to rotate, slow auto-rotate ----------
  let yaw = -.55, pitch = .2, vel = 0, dragX = null, dragY = null, visible = true, lastT = 0;
  canvas.addEventListener('pointerdown', e => { dragX = e.clientX; dragY = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (dragX === null) return;
    vel = (e.clientX - dragX) * .008; yaw += vel; pitch = Math.min(.55, Math.max(.02, pitch + (e.clientY - dragY) * .004));
    dragX = e.clientX; dragY = e.clientY;
  });
  const end = () => { dragX = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(hero);

  const resize = () => {
    const w = canvas.clientWidth || 800, h = canvas.clientHeight || 530;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w < 520 ? 40 : 32; camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  const frame = t => {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min((t - lastT) / 1000, .05); lastT = t;
    if (dragX === null && Math.abs(vel) > 1e-4) { yaw += vel; vel *= .93; }   // chhodne par thoda sa slide, phir ruk jata hai (auto-rotate band)
    const R = 8.2, cy = target.y;
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * R, cy + Math.sin(pitch) * R, Math.cos(yaw) * Math.cos(pitch) * R);
    camera.lookAt(target);
    renderer.render(scene, camera);
  };
  requestAnimationFrame(t => { lastT = t; frame(t); });
  hero.classList.add('has3d');
  canvas.classList.add('ready');
})();