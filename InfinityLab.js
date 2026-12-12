// ===== INFINITY LAB: 3D metal infinity (three.js r128) =====
// Ye Revolspace.js ka techStage() helper use karta hai (wahi jo chip aur GPU ke liye hai):
//   hawa mein tairta hai (halka upar-neeche + tilt), koi floor/glow nahi, sirf haath se drag karne par ghumta hai.
// Script ka order HTML mein zaroori hai: three.js -> Revolspace.js -> InfinityLab.js
// (scroll reveal aur navbar ka code Revolspace.js se hi aata hai, isliye yahan dobara nahi likha.)
(() => {
  const canvas = document.getElementById('infinity');
  if (!canvas) return;
  const fig = canvas.closest('.lab-fig');
  const showFallback = () => { if (fig) fig.classList.add('no-gl'); };   // WebGL na chale to simple SVG infinity dikhega

  const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl'); } catch (e) { return false; } })();
  if (!hasGL || typeof THREE === 'undefined' || typeof techStage !== 'function') { showFallback(); return; }

  try {
    techStage(canvas, ({ model, camera }) => {
      camera.position.set(0, 1.5, 9.2); camera.lookAt(0, 0, 0);
      const G = new THREE.Group(); G.rotation.set(.12, 0, -.05); model.add(G);

      // infinity (lemniscate) curve: dono strands z mein thode alag, taaki beech mein cross hote waqt takraye nahi
      const SIZE = 2.7, DEPTH = .4, TUBE = .22;
      const curve = new THREE.Curve();
      curve.arcLengthDivisions = 800;
      curve.getPoint = (u, target) => {
        const t = u * Math.PI * 2, s = Math.sin(t), c = Math.cos(t), d = 1 + s * s;
        return (target || new THREE.Vector3()).set(SIZE * c / d, SIZE * s * c / d, DEPTH * s);
      };

      // polished silver metal (neutral, koi neeli roshni nahi)
      const metal = new THREE.MeshStandardMaterial({ color: 0xd4d8de, metalness: 1, roughness: .2 });
      G.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 720, TUBE, 48, true), metal));

      // hawa mein tairna
      return t => {
        G.position.y = Math.sin(t * 1.1) * .14;
        G.rotation.x = .12 + Math.sin(t * .9) * .035;
        G.rotation.z = -.05 + Math.sin(t * .7) * .03;
      };
    });
  } catch (e) {
    console.error(e);
    showFallback();
  }
})();
