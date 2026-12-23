// Hero signature: the wordmark FERA sits huge at the bottom of the screen with its E missing.
// The E's three bars float loose as chrome objects, passing in front of and behind the letters.
// Scrolling pulls them back into place, until the bars become the E and the logo is whole.
// Without WebGL, without the library or with reduced motion, the plain SVG wordmark stays.
const hero = document.querySelector('.hero3d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

if (hero && !reduced.matches) {
  const plain = () => hero.classList.remove('is-3d');
  const tooSlow = setTimeout(plain, 8000);
  try {
    const [THREE, { RoomEnvironment }, { SVGLoader }] = await Promise.all([
      import('three'),
      import('three/addons/environments/RoomEnvironment.js'),
      import('three/addons/loaders/SVGLoader.js')
    ]);
    start(THREE, RoomEnvironment, SVGLoader);
    hero.classList.add('is-3d');
  } catch (e) {
    plain();
  } finally {
    clearTimeout(tooSlow);
  }
}

function start(THREE, RoomEnvironment, SVGLoader) {
  const stage = hero.querySelector('.h3-stage');
  const scroller = hero.querySelector('.h3-scroll');
  const canvas = hero.querySelector('.h3-canvas');
  const mark = hero.querySelector('.h3-mark');
  const css = getComputedStyle(document.documentElement);
  const ink = css.getPropertyValue('--paper').trim() || '#111111';

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMappingExposure = 0.92;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  const camera = new THREE.PerspectiveCamera(18, 1, 10, 20000);

  // Letters F, R, A: flat, extruded a little so the bars can pass through them.
  const svgSrc = '<svg xmlns="http://www.w3.org/2000/svg">' +
    [...mark.querySelectorAll('[data-letter]')].map((p) => `<path d="${p.getAttribute('d')}"/>`).join('') + '</svg>';
  const letterMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(ink) });
  const letters = new THREE.Group();
  for (const p of new SVGLoader().parse(svgSrc).paths) {
    const geo = new THREE.ExtrudeGeometry(SVGLoader.createShapes(p), { depth: 36, bevelEnabled: false, curveSegments: 24 });
    geo.translate(0, 0, -18);
    letters.add(new THREE.Mesh(geo, letterMat));
  }
  scene.add(letters);

  // One bar of the symbol, bevelled so its edges catch the light, sized to the logo's 446 x 63 bar.
  // A domed lens instead of a flat extrusion: the curved surface is what makes chrome read as chrome.
  // Each slice along the length is an ellipse; the outline follows the logo's pointed bar shape.
  const barGeo = (() => {
    const NU = 180, NT = 56, L = 446, HH = 31.5, D = 22;
    const pos = [], idx = [];
    for (let i = 0; i <= NU; i++) {
      const u = i / NU, w = 1 - (2 * u - 1) ** 2;          // 0 at the tips, 1 in the middle
      const h = HH * Math.pow(w, 0.85), d = D * Math.pow(w, 0.6);
      for (let j = 0; j < NT; j++) {
        const th = (j / NT) * Math.PI * 2;
        pos.push((u - 0.5) * L, h * Math.cos(th), d * Math.sin(th));
      }
    }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NT; j++) {
      const a = i * NT + j, b = i * NT + (j + 1) % NT, c = a + NT, dd = b + NT;
      idx.push(a, c, b, b, c, dd);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  })();

  const BAR_Y = [44.5, 225.5, 414.5], BAR_X = 560;
  // settled: a darker, graphite chrome so the E sits with the black letters but still reads as metal
  const chrome = new THREE.Color('#d6d6d6'), settled = new THREE.Color('#b4b4b4');
  const bars = BAR_Y.map(() => {
    const m = new THREE.MeshPhysicalMaterial({ color: chrome.clone(), metalness: 1, roughness: 0.09, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 1.15 });
    const mesh = new THREE.Mesh(barGeo, m);
    scene.add(mesh);
    return mesh;
  });

  // Where the bars float before you scroll (fractions of the stage; len is the bar length / width).
  const POSES = {
    wide: [
      { fx: 0.34, fy: 0.70, len: 0.46, rx: 1.05, ry: 0.15, rz: -0.36, z: 30, spin: 0.22 },
      { fx: 0.64, fy: 0.78, len: 0.54, rx: -0.75, ry: 0.5, rz: 0.22, z: -12, spin: -0.17 },
      { fx: 0.86, fy: 0.68, len: 0.30, rx: 0.45, ry: -0.3, rz: -0.5, z: 22, spin: 0.27 }
    ],
    narrow: [
      { fx: 0.30, fy: 0.70, len: 0.74, rx: 1.0, ry: 0.2, rz: -0.42, z: 20, spin: 0.22 },
      { fx: 0.62, fy: 0.80, len: 0.86, rx: -0.8, ry: 0.5, rz: 0.26, z: -10, spin: -0.17 },
      { fx: 0.76, fy: 0.60, len: 0.56, rx: 0.5, ry: -0.3, rz: -0.6, z: 15, spin: 0.27 }
    ]
  };

  let W = 1, H = 1, k = 1, ox = 0, oy = 0, poses = POSES.wide, pinned = true;
  const toWorld = (x, y) => [ox + x * k - W / 2, H / 2 - (oy + y * k)];
  function layout() {
    const sr = stage.getBoundingClientRect(), mr = mark.getBoundingClientRect();
    W = sr.width; H = sr.height;
    k = mr.width / 1681;
    ox = mr.left - sr.left; oy = mr.top - sr.top;
    poses = W >= 768 ? POSES.wide : POSES.narrow;
    pinned = getComputedStyle(stage).position === 'sticky';
    renderer.setPixelRatio(Math.min(devicePixelRatio, W < 768 ? 1.5 : 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const d = (H / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0, d);
    camera.near = Math.max(10, d - 3000); camera.far = d + 3000;
    camera.updateProjectionMatrix();
    const [lx, ly] = toWorld(0, 0);
    letters.position.set(lx, ly, 0);
    letters.scale.set(k, -k, k);
  }

  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), e = new THREE.Euler(), rest = new THREE.Quaternion();
  const smooth = (x) => x * x * (3 - 2 * x);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let p = 0, fresh = true, last = performance.now(), t = 0;
  // Loading screen handoff: the bars start exactly where the loader's three bars sit, then fly out to their floating poses.
  const ldEl = document.querySelector('.ld');
  let intro = ldEl ? 1 : 0, introT = -1, ldPose = null;
  const INTRO_DUR = 1.7;
  const easeIO = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const readLoader = () => {
    const sr = stage.getBoundingClientRect();
    ldPose = [...document.querySelectorAll('.ld-bars i')].map((el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2 - sr.left - W / 2, y: H / 2 - (r.top + r.height / 2 - sr.top), s: r.width / 446 }; });
    if (ldPose.length !== 3) { ldPose = null; intro = 0; }
  };
  if (ldEl) { readLoader(); addEventListener('fera:ld-handoff', () => { readLoader(); introT = 0; }, { once: true }); }
  const qL = new THREE.Quaternion();
  const pointer = { x: 0, y: 0 }, pv = { x: 0, y: 0 };
  addEventListener('pointermove', (ev) => { pointer.x = ev.clientX / innerWidth * 2 - 1; pointer.y = ev.clientY / innerHeight * 2 - 1; }, { passive: true });

  function frame(now) {
    if (!visible) { running = false; return; }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; t += dt;
    // pinned (desktop): progress through the tall wrapper. Phone: the hero scrolls normally and the
    // bars are home once about 40% of it has gone by, while the logo is still on screen.
    const r = scroller.getBoundingClientRect();
    const target = pinned ? clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1) : clamp(-r.top / (H * 0.4), 0, 1);
    p = fresh ? target : p + (target - p) * (1 - Math.exp(-6 * dt));
    fresh = false;
    if (introT < 0 && intro > 0) readLoader();
    if (introT >= 0 && intro > 0) { introT += dt; intro = 1 - clamp((introT - 0.05) / (INTRO_DUR + 0.3), 0, 1); }
    pv.x += (pointer.x - pv.x) * (1 - Math.exp(-3 * dt));
    pv.y += (pointer.y - pv.y) * (1 - Math.exp(-3 * dt));

    bars.forEach((mesh, i) => {
      const P = poses[i];
      const a = smooth(clamp((p - i * 0.1) / 0.62, 0, 1));    // 0 = floating, 1 = in the E
      const free = 1 - a;
      // floating pose, with a slow spin around the bar's long axis and the pointer nudging it
      const fx = P.fx * W - W / 2 + pv.x * 18 * (i + 1), fy = H / 2 - P.fy * H + Math.sin(t * 0.8 + i * 2) * 8 - pv.y * 10;
      const fs = (P.len * W) / 446;
      e.set(P.rx + t * P.spin + pv.y * 0.15, P.ry + pv.x * 0.2, P.rz);
      qA.setFromEuler(e);
      let px = fx, py = fy, ps = fs, pz = P.z;
      if (intro > 0 && ldPose) {
        // each bar peels off a beat after the one above it, on one long ease-in-out
        const L = ldPose[i], u = introT < 0 ? 0 : clamp((introT - 0.05 - i * 0.15) / INTRO_DUR, 0, 1), b = 1 - easeIO(u);
        qL.identity();
        qA.slerp(qL, b);
        px = fx + (L.x - fx) * b; py = fy + (L.y - fy) * b; ps = fs + (L.s - fs) * b; pz = P.z * (1 - b) + Math.sin(Math.PI * (1 - b)) * 120; // arcs toward the camera mid-flight
      }
      // resting pose: exactly the logo's bar
      const [tx, ty] = toWorld(BAR_X, BAR_Y[i]);
      // once in place the bar stays chrome: a slow rock around its long axis keeps light running over it
      const settle = smooth(clamp((a - 0.6) / 0.4, 0, 1));
      rest.setFromEuler(e.set(Math.sin(t * 0.9 + i * 1.3) * 0.22 + pv.y * 0.12, pv.x * 0.08, 0));
      qB.copy(qA).slerp(rest, a);
      mesh.quaternion.copy(qB);
      mesh.position.set(px + (tx - px) * a, py + (ty - py) * a, pz * free);
      mesh.scale.setScalar(ps + (k - ps) * a);
      mesh.material.color.copy(chrome).lerp(settled, Math.max(settle, intro));
      mesh.material.roughness = 0.09 + 0.06 * settle;
    });
    renderer.render(scene, camera);
    if (!readySent) { readySent = true; window.__feraHeroReady = true; dispatchEvent(new Event('fera:hero-ready')); }
    requestAnimationFrame(frame);
  }

  let visible = false, running = false, readySent = false;
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible && !running) { running = true; fresh = true; last = performance.now(); requestAnimationFrame(frame); }
  }).observe(scroller);
  new ResizeObserver(layout).observe(stage);
  layout();
}
