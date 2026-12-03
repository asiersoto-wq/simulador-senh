/* Simulador SENH · Taller 3D: máquinas y automatismos reales que se controlan con el esquema o con el montaje 3D.
   Máquina 1: puerta enrollable motorizada del taller (motor, finales de carrera, fotocélula, baliza y sirena).
   Unidades en metros. */
(function () {
  const S = window.SENH;
  const T = window.THREE;
  const tal = { ready: false, src: 'esq', machine: 'puerta', st: {}, t0: 0, sim: null, door: 0, obst: false, crash: false, warn: '', sel: {}, dirty: true, info: {},
    boxes: [], delivered: 0, fallen: 0, msg: '', msgT: 0, pres: 0, pHigh: false, pieces: 0, wasDown: false };
  S.tal = tal;
  const DOOR = { w: 4, h: 3.5, z: -6, top: 3.6, travel: 7 };
  const BELT = { L: 4, v: 0.4, box: 0.34 };
  const OBST_H = 0.8;
  let renderer, scene, camera, controls, host, ray, mouse, last = 0, acc = 0;
  const O = {};

  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.05 }, o || {}));
  function box(w, h, d, m, x, y, z, parent) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x || 0, y || 0, z || 0); (parent || scene).add(o); return o; }
  function cyl(r1, r2, h, m, x, y, z, axis, parent) {
    const o = new T.Mesh(new T.CylinderGeometry(r1, r2, h, 28), m);
    if (axis === 'z') o.rotation.x = Math.PI / 2; if (axis === 'x') o.rotation.z = Math.PI / 2;
    o.position.set(x || 0, y || 0, z || 0); (parent || scene).add(o); return o;
  }
  // rótulo con texto que se puede cambiar
  function plate(text, w, h, x, y, z, opt, parent) {
    opt = opt || {};
    const c = document.createElement('canvas'); c.width = opt.pw || 160; c.height = opt.ph || 60;
    const tex = new T.CanvasTexture(c);
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true }));
    m.position.set(x, y, z); if (opt.ry) m.rotation.y = opt.ry;
    m.userData.draw = t => {
      const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = opt.bg || '#f8f9fa'; g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = '#222'; g.lineWidth = 4; g.strokeRect(2, 2, c.width - 4, c.height - 4);
      g.fillStyle = opt.fg || '#16191c'; g.font = `700 ${opt.size || 46}px "Barlow Condensed", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(S.tr(t), c.width / 2, c.height / 2 + 3); tex.needsUpdate = true;
    };
    m.userData.draw(text); (parent || scene).add(m); return m;
  }
  function canvasTex(w, h, paint, rx, ry) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 4; return t;
  }

  // ---------- escena del taller ----------
  function build() {
    scene.add(new T.HemisphereLight('#ffffff', '#6d675d', 0.75));
    const sun = new T.DirectionalLight('#ffffff', 0.55); sun.position.set(4, 9, 6); scene.add(sun);
    const fill = new T.PointLight('#fff5e0', 0.35, 30); fill.position.set(0, 5.5, 1); scene.add(fill);

    // suelo de hormigón con juntas
    const floorTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#9a9b96'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},0.04)`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
      g.strokeStyle = '#7f807b'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
    }, 8, 7);
    const floor = new T.Mesh(new T.PlaneGeometry(16, 14), mat('#ffffff', { map: floorTex, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 1); scene.add(floor);
    // exterior: asfalto y cielo
    const out = new T.Mesh(new T.PlaneGeometry(30, 14), mat('#7d8285', { roughness: 1 })); out.rotation.x = -Math.PI / 2; out.position.set(0, -0.005, -13.1); scene.add(out);
    const sky = new T.Mesh(new T.PlaneGeometry(40, 16), new T.MeshBasicMaterial({ color: '#bcd9ef' })); sky.position.set(0, 7, -18); scene.add(sky);
    box(6, 2.2, 0.3, mat('#6b8f5a'), -6, 1.1, -15); box(4, 3, 3, mat('#c7b9a3'), 6, 1.5, -15);

    // paredes con el hueco de la puerta
    const wall = mat('#e7e2d7', { roughness: 0.95 }), W = DOOR.w / 2 + 0.1;
    box(8 - W, 5, 0.25, wall, -(8 + W) / 2, 2.5, DOOR.z - 0.12);
    box(8 - W, 5, 0.25, wall, (8 + W) / 2, 2.5, DOOR.z - 0.12);
    box(2 * W, 5 - DOOR.top, 0.25, wall, 0, (5 + DOOR.top) / 2, DOOR.z - 0.12);
    box(0.25, 5, 13, wall, -8, 2.5, 0.5); box(0.25, 5, 13, wall, 8, 2.5, 0.5);
    // franja de seguridad bajo la puerta
    const stripe = canvasTex(128, 32, (g, w, h) => { g.fillStyle = '#f2c200'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1b'; for (let x = -h; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, 0); g.lineTo(x + 32, 0); g.lineTo(x + 16, h); g.fill(); } }, 4, 1);
    const st = new T.Mesh(new T.PlaneGeometry(DOOR.w, 0.5), mat('#ffffff', { map: stripe })); st.rotation.x = -Math.PI / 2; st.position.set(0, 0.004, DOOR.z + 0.5); scene.add(st);

    // guías, cajón y cortina
    const steel = mat('#9aa3ab', { metalness: 0.6, roughness: 0.4 });
    [-1, 1].forEach(s => box(0.12, DOOR.top, 0.16, steel, s * (DOOR.w / 2 + 0.04), DOOR.top / 2, DOOR.z + 0.05));
    box(DOOR.w + 0.5, 0.55, 0.55, mat('#b8c0c6', { metalness: 0.4, roughness: 0.5 }), 0, DOOR.top + 0.27, DOOR.z + 0.2);
    const slats = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#c9d0d6'; g.fillRect(0, 0, w, h); g.fillStyle = '#9aa3ab'; g.fillRect(0, h - 10, w, 6); g.fillStyle = '#e1e6ea'; g.fillRect(0, 6, w, 6); }, 8, 30);
    O.curtain = new T.Mesh(new T.PlaneGeometry(DOOR.w, 1), mat('#ffffff', { map: slats, metalness: 0.3, roughness: 0.5, side: T.DoubleSide }));
    O.curtain.position.z = DOOR.z + 0.02; scene.add(O.curtain); O.slats = slats;
    O.bar = box(DOOR.w, 0.1, 0.1, mat('#5c6670', { metalness: 0.5 }), 0, 0, DOOR.z + 0.03);

    // motor M1 junto al cajón
    const mblue = mat('#3f6e8f', { metalness: 0.3, roughness: 0.5 });
    O.motor = new T.Group(); O.motor.position.set(DOOR.w / 2 + 0.55, DOOR.top + 0.27, DOOR.z + 0.2); scene.add(O.motor);
    cyl(0.18, 0.18, 0.5, mblue, 0, 0, 0, 'x', O.motor); box(0.16, 0.12, 0.16, mblue, 0, 0.2, 0, O.motor);
    for (let i = -2; i <= 2; i++) cyl(0.2, 0.2, 0.02, mblue, i * 0.08, 0, 0, 'x', O.motor);
    O.fan = new T.Group(); O.fan.position.set(0.27, 0, 0); O.motor.add(O.fan);
    box(0.02, 0.3, 0.05, mat('#ec6a1e'), 0, 0, 0, O.fan); box(0.02, 0.05, 0.3, mat('#ec6a1e'), 0, 0, 0, O.fan);
    O.motorLbl = plate('M1', 0.36, 0.14, 0, -0.32, 0.2, {}, O.motor);

    // finales de carrera (abierta arriba, cerrada abajo) en la guía izquierda
    const sq = (y, name) => {
      const g = new T.Group(); g.position.set(-DOOR.w / 2 - 0.22, y, DOOR.z + 0.14); scene.add(g);
      box(0.12, 0.16, 0.08, mat('#e0a800'), 0, 0, 0, g);
      const lev = new T.Group(); lev.position.set(0.06, 0, 0.02); g.add(lev);
      box(0.12, 0.015, 0.015, mat('#c3c8cd', { metalness: 0.6 }), 0.06, 0, 0, lev); cyl(0.025, 0.025, 0.02, mat('#222'), 0.12, 0, 0, 'z', lev);
      g.userData.lev = lev; g.userData.lbl = plate(name, 0.36, 0.14, -0.3, 0, 0.05, {}, g); return g;
    };
    O.sqOpen = sq(DOOR.top - 0.15, 'SQ1'); O.sqClosed = sq(0.12, 'SQ2');

    // fotocélula: emisor y receptor a 0,5 m
    const cell = (x, name) => {
      const g = new T.Group(); g.position.set(x, 0.5, DOOR.z + 0.35); scene.add(g);
      box(0.1, 0.16, 0.08, mat('#3a3f44'), 0, 0, 0, g); box(0.06, 0.06, 0.01, mat('#111', { metalness: 0.5, roughness: 0.1 }), Math.sign(-x) * 0.051, 0, 0, g).rotation.y = Math.PI / 2;
      box(0.03, 0.5, 0.03, mat('#9aa3ab'), 0, -0.33, 0, g);
      g.userData.led = box(0.03, 0.02, 0.01, mat('#333', { emissive: '#ffb000', emissiveIntensity: 0 }), 0, 0.05, 0.041, g);
      g.userData.lbl = plate(name, 0.36, 0.14, 0, 0.2, 0.0, {}, g); return g;
    };
    O.cellE = cell(-DOOR.w / 2 - 0.25, 'B1 emisor'); O.cellR = cell(DOOR.w / 2 + 0.25, 'B1');
    O.beam = cyl(0.008, 0.008, DOOR.w + 0.4, new T.MeshBasicMaterial({ color: '#ff2a2a', transparent: true, opacity: 0.55 }), 0, 0.5, DOOR.z + 0.35, 'x');

    // obstáculo (palé con caja) bajo la puerta
    O.obst = new T.Group(); O.obst.position.set(0.4, 0, DOOR.z + 0.15); scene.add(O.obst);
    box(1.2, 0.14, 0.8, mat('#b08a55'), 0, 0.07, 0, O.obst); box(0.9, 0.66, 0.6, mat('#c49a6c'), 0, 0.47, 0, O.obst);
    box(0.9, 0.05, 0.61, mat('#d9c39e'), 0, 0.6, 0, O.obst);
    O.obst.traverse(o => o.userData.obst = true); O.obst.visible = false;

    // baliza y sirena sobre la puerta
    O.beacon = new T.Group(); O.beacon.position.set(DOOR.w / 2 + 0.6, DOOR.top + 0.75, DOOR.z + 0.12); scene.add(O.beacon);
    cyl(0.09, 0.1, 0.06, mat('#222'), 0, 0, 0, null, O.beacon);
    O.dome = cyl(0.08, 0.08, 0.18, mat('#f08c00', { transparent: true, opacity: 0.75, emissive: '#f08c00', emissiveIntensity: 0.05 }), 0, 0.12, 0, null, O.beacon);
    O.mirror = new T.Group(); O.mirror.position.y = 0.12; O.beacon.add(O.mirror); box(0.1, 0.1, 0.01, mat('#ffffff', { metalness: 1, roughness: 0 }), 0.03, 0, 0, O.mirror);
    O.bLight = new T.SpotLight('#ff9a1f', 0, 9, 0.5, 0.6); O.bLight.position.set(0, 0, 0); O.mirror.add(O.bLight); O.bLight.target.position.set(3, -1, 0); O.mirror.add(O.bLight.target);
    O.beaconLbl = plate('H1', 0.22, 0.09, 0, -0.1, 0.1, {}, O.beacon);

    O.siren = new T.Group(); O.siren.position.set(-DOOR.w / 2 - 0.6, DOOR.top + 0.75, DOOR.z + 0.1); scene.add(O.siren);
    box(0.22, 0.22, 0.05, mat('#222'), 0, 0, 0, O.siren);
    O.horn = cyl(0.15, 0.07, 0.16, mat('#d63333', { emissive: '#ff5a00', emissiveIntensity: 0, side: T.DoubleSide }), 0, 0, 0.1, 'z', O.siren);
    O.sirenLbl = plate('HA1', 0.24, 0.09, 0, -0.18, 0.03, {}, O.siren);
    O.waves = [1, 2, 3].map(i => { const r = new T.Mesh(new T.TorusGeometry(0.12 + i * 0.07, 0.006, 6, 32), new T.MeshBasicMaterial({ color: '#ff6b00', transparent: true, opacity: 0 })); r.position.z = 0.22 + i * 0.04; O.siren.add(r); return r; });

    // botonera junto a la puerta y cuadro eléctrico (decorado)
    const pend = new T.Group(); pend.position.set(DOOR.w / 2 + 0.9, 1.4, DOOR.z + 0.08); scene.add(pend);
    box(0.2, 0.36, 0.12, mat('#f2c200'), 0, 0, 0, pend);
    [['#2f9e44', 0.1], ['#1c7ed6', 0], ['#e03131', -0.1]].forEach(([c, y]) => cyl(0.03, 0.03, 0.04, mat(c), 0, y, 0.07, 'z', pend));
    plate('Botonera', 0.32, 0.1, 0, 0.26, 0, {}, pend);
    const cab = new T.Group(); cab.position.set(-7.75, 1.3, -3); cab.rotation.y = Math.PI / 2; scene.add(cab);
    box(1.0, 1.4, 0.35, mat('#d0d4d8', { metalness: 0.3 }), 0, 0, 0, cab); box(0.04, 0.2, 0.04, mat('#333'), 0.4, 0, 0.19, cab);
    plate('Cuadro eléctrico', 0.8, 0.16, 0, 0.5, 0.18, { pw: 384 }, cab);
    // canaleta desde el cuadro hasta la puerta
    box(0.08, 0.08, 3.1, mat('#80878d'), -7.82, 4.3, -4.45); box(5.3, 0.08, 0.08, mat('#80878d'), -5.2, 4.3, DOOR.z + 0.05);

    // otras zonas del taller, para próximas prácticas
    const bench = new T.Group(); bench.position.set(-5, 0, 2.6); scene.add(bench);
    box(2.4, 0.06, 0.9, mat('#8b6a45'), 0, 0.9, 0, bench); [[-1.1, -0.4], [1.1, -0.4], [-1.1, 0.4], [1.1, 0.4]].forEach(([x, z]) => box(0.06, 0.9, 0.06, mat('#555'), x, 0.45, z, bench));
    box(0.5, 0.3, 0.3, mat('#2a6fd1'), -0.6, 1.08, 0, bench); box(0.3, 0.2, 0.25, mat('#c92a2a'), 0.5, 1.03, 0.1, bench);
    buildConveyor(); buildPress();
  }

  // ---------- cinta transportadora ----------
  function buildConveyor() {
    const g = new T.Group(); g.position.set(5.4, 0, -1.6); scene.add(g); O.cv = g;
    const steel = mat('#9aa3ab', { metalness: 0.6, roughness: 0.4 }), H = 0.9, L2 = BELT.L / 2;
    [-1, 1].forEach(sx => box(0.06, 0.14, BELT.L + 0.3, mat('#4f6b7a', { metalness: 0.4 }), sx * 0.36, H - 0.02, 0, g));
    [-L2, 0, L2].forEach(z => [-1, 1].forEach(sx => box(0.06, H - 0.08, 0.06, steel, sx * 0.33, (H - 0.08) / 2, z, g)));
    [-L2 - 0.1, L2 + 0.1].forEach(z => cyl(0.06, 0.06, 0.66, steel, 0, H, z, 'x', g));
    const tex = canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#2b2f33'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a3f44'; c.fillRect(0, 0, w, 10); }, 1, 24);
    O.belt = new T.Mesh(new T.PlaneGeometry(0.62, BELT.L + 0.2), mat('#ffffff', { map: tex, roughness: 0.9 })); O.belt.rotation.x = -Math.PI / 2; O.belt.position.set(0, H + 0.065, 0); g.add(O.belt); O.beltTex = tex;
    // motor en la cabeza de la cinta
    const mblue = mat('#3f6e8f', { metalness: 0.3, roughness: 0.5 });
    O.motorC = new T.Group(); O.motorC.position.set(0.58, H, -L2 - 0.1); g.add(O.motorC);
    cyl(0.13, 0.13, 0.36, mblue, 0, 0, 0, 'x', O.motorC); box(0.12, 0.1, 0.12, mblue, 0, 0.15, 0, O.motorC);
    O.fanC = new T.Group(); O.fanC.position.set(0.2, 0, 0); O.motorC.add(O.fanC); box(0.02, 0.22, 0.04, mat('#ec6a1e'), 0, 0, 0, O.fanC); box(0.02, 0.04, 0.22, mat('#ec6a1e'), 0, 0, 0, O.fanC);
    O.motorCLbl = plate('M2', 0.3, 0.12, 0, -0.22, 0.14, {}, O.motorC);
    // sensores en postes laterales
    const post = (z, name) => {
      const p = new T.Group(); p.position.set(-0.5, 0, z); g.add(p);
      box(0.04, H + 0.15, 0.04, steel, 0, (H + 0.15) / 2, 0, p);
      box(0.09, 0.07, 0.07, mat('#495057'), 0.06, H + 0.16, 0, p);
      p.userData.beam = cyl(0.006, 0.006, 0.7, new T.MeshBasicMaterial({ color: '#ff2a2a', transparent: true, opacity: 0.45 }), 0.45, H + 0.16, 0, 'x', p);
      p.userData.led = box(0.03, 0.02, 0.01, mat('#333', { emissive: '#ffb000', emissiveIntensity: 0 }), 0.06, H + 0.21, 0.036, p);
      p.userData.lbl = plate(name, 0.3, 0.12, 0, H + 0.34, 0.03, {}, p); return p;
    };
    O.cvIni = post(-L2 + 0.25, 'B inicio'); O.cvFin = post(L2 - 0.25, 'B final');
    // columna de señalización al final
    const tw = new T.Group(); tw.position.set(0.5, 0, L2 + 0.05); g.add(tw);
    box(0.04, 1.5, 0.04, steel, 0, 0.75, 0, tw);
    O.towerLamp = cyl(0.06, 0.06, 0.14, mat('#f2b705', { transparent: true, opacity: 0.8, emissive: '#f2b705', emissiveIntensity: 0.05 }), 0, 1.57, 0, null, tw);
    O.towerLbl = plate('H', 0.24, 0.1, 0, 1.36, 0.04, {}, tw);
    plate('Cinta transportadora', 1.2, 0.22, -0.9, 1.9, -L2, { pw: 384, bg: '#fff3bf' }, g).rotation.y = Math.PI / 2;
    O.boxMat = mat('#c49a6c'); O.boxGeo = new T.BoxGeometry(BELT.box, BELT.box, BELT.box);
    O.fallenGroup = new T.Group(); g.add(O.fallenGroup);
  }
  // ---------- compresor y prensa ----------
  function buildPress() {
    const g = new T.Group(); g.position.set(-4.8, 0, -3.5); scene.add(g); O.pr = g;
    const steel = mat('#5c6670', { metalness: 0.5, roughness: 0.45 }), red = mat('#c0392b', { metalness: 0.2 });
    box(1.1, 0.8, 0.8, steel, 0, 0.4, 0, g);
    [[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]].forEach(([x, z]) => cyl(0.04, 0.04, 1.5, mat('#c3c8cd', { metalness: 0.8, roughness: 0.2 }), x, 1.55, z, null, g));
    box(1.1, 0.16, 0.8, red, 0, 2.3, 0, g);
    cyl(0.13, 0.13, 0.62, mat('#c3c8cd', { metalness: 0.6, roughness: 0.3 }), 0, 2.69, 0, null, g);
    plate('1A1', 0.3, 0.12, 0, 2.7, 0.15, {}, g); O.cylLbl = g.children[g.children.length - 1];
    O.rod = cyl(0.03, 0.03, 1, mat('#e4e7ea', { metalness: 0.9, roughness: 0.15 }), 0, 0, 0, null, g);
    O.ram = box(0.42, 0.12, 0.42, red, 0, 1.9, 0, g);
    O.piece = box(0.3, 0.1, 0.3, mat('#adb5bd', { metalness: 0.7, roughness: 0.3 }), 0, 0.85, 0, g);
    // mando a dos manos (decorado)
    const ped = new T.Group(); ped.position.set(0, 0, 0.75); g.add(ped);
    box(0.06, 1.0, 0.06, mat('#555'), 0, 0.5, 0, ped); box(0.7, 0.12, 0.2, mat('#f2c200'), 0, 1.05, 0, ped);
    [-0.22, 0.22].forEach(x => cyl(0.045, 0.045, 0.05, mat('#2f9e44'), x, 1.13, 0, null, ped));
    plate('Mando a dos manos', 0.7, 0.13, 0, 1.25, 0.1, { pw: 384 }, ped);
    plate('Prensa neumática', 0.8, 0.15, 0, 2.3, 0.41, { pw: 384, bg: '#fff3bf' }, g);
    // compresor con calderín
    const c = new T.Group(); c.position.set(-6.5, 0, -1.0); scene.add(c); O.comp = c;
    cyl(0.32, 0.32, 1.3, mat('#c0392b', { metalness: 0.3, roughness: 0.4 }), 0, 0.45, 0, 'x', c);
    [-0.45, 0.45].forEach(x => box(0.08, 0.14, 0.5, mat('#333'), x, 0.07, 0, c));
    const mblue = mat('#3f6e8f', { metalness: 0.3, roughness: 0.5 });
    O.motorP = new T.Group(); O.motorP.position.set(-0.25, 0.92, 0); c.add(O.motorP);
    cyl(0.14, 0.14, 0.38, mblue, 0, 0, 0, 'x', O.motorP);
    O.fanP = new T.Group(); O.fanP.position.set(0.21, 0, 0); O.motorP.add(O.fanP); box(0.02, 0.24, 0.04, mat('#ec6a1e'), 0, 0, 0, O.fanP); box(0.02, 0.04, 0.24, mat('#ec6a1e'), 0, 0, 0, O.fanP);
    box(0.3, 0.26, 0.26, mat('#444'), 0.25, 0.9, 0, c);
    O.motorPLbl = plate('M3', 0.3, 0.12, -0.25, 0.92, 0.16, {}, c);
    // manómetro
    const gauge = new T.Group(); gauge.position.set(0.55, 1.0, 0.05); c.add(gauge);
    cyl(0.12, 0.12, 0.04, mat('#ffffff'), 0, 0, 0, 'z', gauge); cyl(0.02, 0.02, 0.32, MATB(), 0, -0.2, -0.02, null, gauge);
    O.needle = new T.Group(); O.needle.position.z = 0.025; gauge.add(O.needle); box(0.01, 0.1, 0.005, mat('#e03131'), 0, 0.045, 0, O.needle);
    O.presLbl = plate('0,0 bar', 0.34, 0.12, 0, 0.2, 0, {}, gauge);
    O.presostato = plate('SP1', 0.26, 0.1, 0.25, 0.62, 0.33, {}, c);
    box(0.14, 0.14, 0.08, mat('#3a3f44'), 0.25, 0.62, 0.29, c);
    plate('Compresor', 0.7, 0.18, 0, 1.35, 0, { pw: 256, bg: '#fff3bf' }, c);
    // manguera hasta la prensa
    const hose = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-5.85, 0.45, -1.0), new T.Vector3(-5.75, 0.03, -1.6), new T.Vector3(-5.5, 0.03, -3.9), new T.Vector3(-5.0, 0.05, -4.05), new T.Vector3(-4.95, 2.0, -4.0), new T.Vector3(-4.85, 2.95, -3.6)]), 30, 0.025, 8), mat('#3d8fe0'));
    scene.add(hose);
  }
  function MATB() { return mat('#b08d3c', { metalness: 0.7, roughness: 0.4 }); }

  // ---------- aparatos de las máquinas ----------
  const isMotor = t => t === 'm3' || t === 'm6';
  const isCyl = t => !!(S.DEV[t] && S.DEV[t].cyl);
  function machineDevs() {
    if (tal.src === 'm3d') {
      const inp = S.m3.simInput(stOf);
      return { devs: inp.devs, wires: inp.wires, errors: [], unmounted: inp.unmounted, ready: inp.ready };
    }
    const { devs, errors } = S.devicesFromDoc(); const d = {};
    Object.entries(devs).forEach(([tag, v]) => d[tag] = { type: v.type, st: stOf(tag, v.type), p: v.p });
    return { devs: d, wires: S.schemWires(), errors, unmounted: [], ready: true };
  }
  function stOf(tag, type) { if (!tal.st[tag]) tal.st[tag] = Object.assign({}, (S.DEV[type] && S.DEV[type].init) || {}); return tal.st[tag]; }
  function bind(devs) {
    const of = f => Object.entries(devs).filter(([, v]) => f(v)).map(([t]) => t);
    // la máquina que se está viendo toma el primero que haya; las demás solo su etiqueta habitual o la elegida
    const pick = (list, key, pref, mach) => {
      let v = tal.sel[key];
      if (!list.includes(v)) v = list.includes(pref) ? pref : (tal.machine === mach ? list[0] || '' : '');
      if (tal.machine === mach) tal.sel[key] = v;
      return v;
    };
    const at = a => of(v => v.p && v.p.at === a);
    const motors = of(v => isMotor(v.type)), lamps = of(v => v.type === 'h'), sirens = of(v => v.type === 'ha'), cyls = of(v => isCyl(v.type));
    return {
      motors, lamps, sirens, cyls,
      motor: pick(motors, 'motor', 'M1', 'puerta'), lamp: pick(lamps, 'lamp', 'H1', 'puerta'), siren: pick(sirens, 'siren', 'HA1', 'puerta'),
      open: at('@puerta+').filter(t => devs[t].type === 'fc'), closed: at('@puerta-').filter(t => devs[t].type === 'fc'), cell: at('@obst').filter(t => S.DEV[devs[t].type].sensor),
      motorC: pick(motors, 'motorC', 'M2', 'cinta'), lampC: pick(lamps, 'lampC', 'H2', 'cinta'), cIni: at('@cinta_ini'), cFin: at('@cinta_fin'),
      motorP: pick(motors, 'motorP', 'M3', 'prensa'), cyl: pick(cyls, 'cyl', '1A1', 'prensa'), pres: at('@presion')
    };
  }

  // ---------- simulación ----------
  const say = t => { tal.msg = t; tal.msgT = 4; };
  function step(dt) {
    const m = machineDevs(); tal.info = m;
    const b = tal.bind = bind(m.devs);
    const L = BELT.L, near = BELT.box / 2 + 0.08;
    const w = { puerta: tal.door, obst: tal.obst, cinta_ini: tal.boxes.some(x => x.s <= 0.25 + near && x.s >= 0.25 - near), cinta_fin: tal.boxes.some(x => Math.abs(x.s - (L - 0.25)) <= near),
      pHigh: tal.pHigh, air: tal.pres >= 2.5 };
    tal.sim = S.simulate(m.devs, m.wires, (performance.now() - tal.t0) / 1000, dt, w);
    const sim = tal.sim, runOf = t => (t && sim.run[t]) || 0;
    tal.warn = ''; tal.msgT = Math.max(0, tal.msgT - dt); if (!tal.msgT) tal.msg = '';
    // puerta
    const run = runOf(b.motor); tal.run = run;
    let f = tal.door + run * dt / DOOR.travel, wd = '';
    if (f > 1) { f = 1; if (run > 0) wd = 'El motor sigue subiendo con la puerta arriba del todo: el final de carrera de puerta abierta no lo para.'; }
    if (f < 0) { f = 0; if (run < 0) wd = 'El motor sigue bajando con la puerta cerrada: el final de carrera de puerta cerrada no lo para.'; }
    const fo = OBST_H / DOOR.h;
    if (tal.obst && f < fo && run < 0) { f = Math.max(f, Math.min(tal.door, fo)); tal.crash = true; }
    if (run > 0) tal.crash = false;
    if (tal.crash && tal.obst) wd = '¡La puerta ha golpeado el obstáculo! La fotocélula tiene que parar o invertir el cierre.';
    tal.door = f;
    // cinta
    const rc = runOf(b.motorC); tal.runC = rc; let wc = '';
    if (rc) {
      tal.beltPos = (tal.beltPos || 0) + rc * BELT.v * dt;
      tal.boxes.forEach(x => x.s += rc * BELT.v * dt);
      const fell = tal.boxes.filter(x => x.s > L + 0.05);
      if (fell.length) { tal.fallen += fell.length; tal.boxes = tal.boxes.filter(x => x.s <= L + 0.05); say('¡Una caja se ha caído al final de la cinta! El sensor del final tiene que parar el motor.'); }
      tal.boxes.forEach(x => { if (x.s < 0) x.s = 0; });
      if (rc < 0) wc = 'La cinta gira al revés: cambia dos fases del motor.';
    }
    // compresor y prensa
    const rp = runOf(b.motorP); tal.runP = rp;
    const cy = b.cyl && m.devs[b.cyl] ? m.devs[b.cyl].st : null;
    tal.pres += (rp ? 1.1 : 0) * dt - (cy && ((cy.dir > 0 && cy.x < 1) || (cy.dir < 0 && cy.x > 0) || cy.x !== tal.lastX) ? 0.9 : 0) * dt - 0.02 * dt;
    let wp = '';
    if (tal.pres > 10) { tal.pres = 10; if (rp) wp = 'El calderín ha llegado a 10 bar y salta la válvula de seguridad: el presostato no para el compresor.'; }
    tal.pres = Math.max(0, tal.pres);
    if (tal.pres >= 8) tal.pHigh = true; if (tal.pres <= 6) tal.pHigh = false;
    tal.lastX = cy ? cy.x : 0;
    if (cy) { const down = (cy.x || 0) >= 0.98; if (down && !tal.wasDown) tal.pieces++; if (down) tal.wasDown = true; if ((cy.x || 0) < 0.3) tal.wasDown = false; }
    if (cy && !wp && tal.pres < 2.5 && Object.entries(m.devs).some(([, v]) => ['v52', 'v32'].includes(v.type) && (v.st.y14 || v.st.y12))) wp = 'No hay aire suficiente en el calderín: pon en marcha el compresor.';
    tal.warn = { puerta: wd, cinta: wc, prensa: wp }[tal.machine] || '';
    S.siren('tal', !!b.siren && !!sim.lit[b.siren]);
  }
  tal.reset = () => {
    Object.assign(tal, { st: {}, t0: performance.now(), door: 0, crash: false, boxes: [], delivered: 0, fallen: 0, msg: '', msgT: 0, pres: 0, pHigh: false, pieces: 0, wasDown: false, dirty: true });
    if (O.fallenGroup) O.fallenGroup.clear();
    step(0); paint(); renderCtl();
  };

  // ---------- dibujo ----------
  const setTxt = (pl, t) => { if (pl.userData.txt !== t) { pl.userData.txt = t; pl.userData.draw(t); } };
  const boxMeshes = [];
  function paint() {
    if (!tal.ready) return;
    const f = tal.door, h = Math.max(0.12, DOOR.h * (1 - f) + 0.02);
    O.curtain.scale.y = h; O.curtain.position.y = DOOR.top - h / 2; O.slats.repeat.set(8, h / 0.12);
    O.bar.position.y = DOOR.top - h;
    const b = tal.bind || {}, sim = tal.sim, devs = tal.info.devs || {};
    O.sqOpen.userData.lev.rotation.z = f >= 0.985 ? 0.45 : 0; O.sqClosed.userData.lev.rotation.z = f <= 0.015 ? -0.45 : 0;
    O.obst.visible = tal.obst;
    const cellTag = (b.cell || [])[0], cellSt = cellTag && tal.st[cellTag];
    O.beam.visible = !!(cellSt && cellSt.pw);
    O.beam.material.opacity = tal.obst ? 0.15 : 0.55;
    O.cellR.userData.led.material.emissiveIntensity = cellSt && cellSt.pw && cellSt.det ? 1.6 : 0;
    const lit = t => !!(sim && t && sim.lit[t]);
    O.lampOn = lit(b.lamp); O.sirenOn = lit(b.siren);
    const lp = b.lamp && devs[b.lamp] ? devs[b.lamp].p : {};
    const col = S.COLORS[lp.color || 'amarillo'] || '#f08c00';
    O.dome.material.color.set(col); O.dome.material.emissive.set(col); O.bLight.color.set(col);
    O.dome.material.emissiveIntensity = O.lampOn ? 1.3 : 0.05; O.bLight.intensity = O.lampOn ? 2.2 : 0;
    O.horn.material.emissiveIntensity = O.sirenOn ? 0.8 : 0;
    setTxt(O.motorLbl, b.motor || 'motor ?'); setTxt(O.beaconLbl, b.lamp || '—'); setTxt(O.sirenLbl, b.siren || '—');
    setTxt(O.sqOpen.userData.lbl, (b.open || [])[0] || 'SQ ?'); setTxt(O.sqClosed.userData.lbl, (b.closed || [])[0] || 'SQ ?'); setTxt(O.cellR.userData.lbl, cellTag || 'B ?');
    // cinta
    const L2 = BELT.L / 2;
    while (boxMeshes.length < tal.boxes.length) { const mm = new T.Mesh(O.boxGeo, O.boxMat); O.cv.add(mm); boxMeshes.push(mm); }
    boxMeshes.forEach((mm, i) => { const x = tal.boxes[i]; mm.visible = !!x; if (x) mm.position.set(0, 0.97 + BELT.box / 2, -L2 + x.s); });
    while (O.fallenGroup.children.length < Math.min(6, tal.fallen)) { const i = O.fallenGroup.children.length, mm = new T.Mesh(O.boxGeo, O.boxMat); mm.position.set((i % 3 - 1) * 0.38, BELT.box / 2, L2 + 0.45 + Math.floor(i / 3) * 0.38); mm.rotation.y = 0.3 * i; O.fallenGroup.add(mm); }
    O.beltTex.offset.y = -(tal.beltPos || 0) / (BELT.L + 0.2) * 24;
    const sensorLed = (post, tags) => { const t = (tags || [])[0], st = t && tal.st[t]; post.userData.led.material.emissiveIntensity = st && (st.pw ? st.det : st.act) ? 1.6 : 0; post.userData.beam.visible = !!(st && st.pw); setTxt(post.userData.lbl, t || 'B ?'); };
    sensorLed(O.cvIni, b.cIni); sensorLed(O.cvFin, b.cFin);
    const lc = b.lampC && devs[b.lampC] ? devs[b.lampC].p : {}, colC = S.COLORS[lc.color || 'amarillo'];
    O.towerLamp.material.color.set(colC); O.towerLamp.material.emissive.set(colC); O.towerLamp.material.emissiveIntensity = lit(b.lampC) ? 1.4 : 0.05;
    setTxt(O.towerLbl, b.lampC || '—'); setTxt(O.motorCLbl, b.motorC || 'motor ?');
    // prensa
    const cy = b.cyl && devs[b.cyl] ? devs[b.cyl].st : null, x = cy ? cy.x || 0 : 0;
    const ramY = 1.9 - 0.85 * x;
    O.ram.position.y = ramY; O.rod.position.y = (2.4 + ramY) / 2; O.rod.scale.y = 2.4 - ramY;
    const sq = Math.max(0.45, Math.min(1, (ramY - 0.06 - 0.8) / 0.1));
    O.piece.scale.y = sq; O.piece.position.y = 0.8 + 0.05 * sq;
    setTxt(O.cylLbl, b.cyl || 'cilindro ?'); setTxt(O.motorPLbl, b.motorP || 'motor ?'); setTxt(O.presostato, (b.pres || [])[0] || 'SP ?');
    setTxt(O.presLbl, tal.pres.toFixed(1).replace('.', ',') + ' bar');
    O.needle.rotation.z = 2.2 - tal.pres / 10 * 4.4;
  }
  function animate(dt, t) {
    if (!tal.ready) return;
    O.fan.rotation.x += (tal.run || 0) * dt * 14;
    O.fanC.rotation.x += (tal.runC || 0) * dt * 14;
    O.fanP.rotation.x += (tal.runP ? 1 : 0) * dt * 20;
    if (tal.runP) O.comp.position.y = 0.004 * Math.sin(t * 60);
    if (O.lampOn) O.mirror.rotation.y += dt * 7;
    O.waves.forEach((r, i) => { r.material.opacity = O.sirenOn ? 0.15 + 0.6 * Math.max(0, Math.sin(t * 8 - i * 0.9)) : 0; });
  }

  // ---------- máquinas: textos, acciones y requisitos ----------
  const esc = s => S.esc(String(s));
  const MACH = {
    puerta: { name: 'Puerta del taller', desc: 'Automatiza la puerta enrollable: S1 abre, S2 cierra y S0 para. Los finales de carrera paran el motor arriba y abajo, la fotocélula impide cerrar con un obstáculo y la baliza y la sirena avisan mientras se mueve.',
      actions: [['obst', () => tal.obst ? 'Quitar obstáculo' : 'Poner obstáculo', () => { tal.obst = !tal.obst; if (!tal.obst) tal.crash = false; }]] },
    cinta: { name: 'Cinta transportadora', desc: 'Pon cajas al principio de la cinta. Con la marcha, la cinta las lleva hasta el final; el sensor del final debe parar el motor hasta que el operario retire la caja. Si no para, la caja se cae.',
      actions: [['add', () => 'Poner caja', () => { if (tal.boxes.some(x => x.s < BELT.box + 0.1)) return S.toast('Ya hay una caja al principio de la cinta.'); tal.boxes.push({ s: 0.25 }); tal.boxes.sort((a, c) => c.s - a.s); }],
        ['take', () => 'Retirar caja del final', () => { const i = tal.boxes.findIndex(x => x.s > BELT.L - 0.8); if (i < 0) return S.toast('No hay ninguna caja al final de la cinta.'); tal.boxes.splice(i, 1); tal.delivered++; }]] },
    prensa: { name: 'Compresor y prensa', desc: 'El compresor llena el calderín y el presostato lo para a 8 bar (vuelve a arrancar a 6 bar). La prensa baja con el mando a dos manos (pulsar a la vez los dos pulsadores) y sube sola al llegar abajo, con el final de carrera del cilindro. Sin aire en el calderín la prensa no se mueve.',
      actions: [['vent', () => 'Vaciar calderín', () => { tal.pres = 0; tal.pHigh = false; }]] }
  };
  function actionable(tag, v) {
    const a = S.DEV[v.type].action(v.p); if (!a) return null;
    if (v.p.at && v.p.at[0] === '@') return null; // lo mueve la propia máquina
    if (v.p.at && v.type === 'fc') return null; // lo mueve un cilindro
    return a;
  }
  function renderCtl() {
    const el = document.getElementById('talCtl'); if (!el) return;
    const m = tal.info.devs ? tal.info : machineDevs();
    const items = Object.entries(m.devs).map(([t, v]) => [t, v, actionable(t, v)]).filter(x => x[2]);
    el.innerHTML = items.length ? items.map(([t, v, a]) => `<button class="ctl ${a === 'press' ? 'push' : ''}" data-ctl="${esc(t)}" data-act="${a}" ${v.p.color ? `style="--c:${S.COLORS[v.p.color]}"` : ''}><b>${esc(t)}</b><span>${esc(S.DEV[v.type].name)}</span><i></i></button>`).join('')
      : '<p class="muted small">El esquema no tiene pulsadores ni interruptores.</p>';
    el.querySelectorAll('[data-ctl]').forEach(btn => {
      const tag = btn.dataset.ctl, a = btn.dataset.act;
      const st = () => { const d = (tal.info.devs || {})[tag]; return d ? d.st : stOf(tag, ''); };
      if (a === 'press') {
        const up = () => { S.applyAction('press', st(), false); btn.classList.remove('down'); };
        btn.addEventListener('pointerdown', e => { e.preventDefault(); btn.setPointerCapture && btn.setPointerCapture(e.pointerId); S.applyAction('press', st(), true); btn.classList.add('down'); S.audioUnlock && S.audioUnlock(); });
        btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up);
      } else btn.onclick = () => { S.applyAction(a, st(), true); S.audioUnlock && S.audioUnlock(); updateCtl(); };
    });
    updateCtl();
  }
  function updateCtl() {
    document.querySelectorAll('#talCtl [data-ctl]').forEach(btn => {
      const d = (tal.info.devs || {})[btn.dataset.ctl]; if (!d) return; const s = d.st, a = btn.dataset.act;
      const txt = a === 'press' ? (s.pressed ? 'pulsado' : 'mantén pulsado') : a === 'toggle' ? (d.type === 'pse' ? (s.on ? 'enclavada' : 'sin pulsar') : s.on ? 'conectado' : 'desconectado') : a === 'toggle:trip' ? (s.trip ? 'disparado' : 'rearmado') :
        a === 'toggle:det' ? (s.man ? 'detecta' : 'no detecta') : a === 'cycle' ? ['centro', 'posición 1', 'centro', 'posición 2'][s.cyc || 0] : '';
      const i = btn.querySelector('i'); if (i.textContent !== txt) i.textContent = txt;
      btn.classList.toggle('on', !!(s.on || s.man || s.pressed) && !s.trip);
    });
  }
  function renderMachine() {
    const M = MACH[tal.machine];
    document.getElementById('talTitle').textContent = M.name;
    document.getElementById('talDesc').textContent = M.desc;
    const el = document.getElementById('talAct');
    el.innerHTML = M.actions.map(([id, lab]) => `<button data-tact="${id}">${esc(lab())}</button>`).join('');
    el.querySelectorAll('[data-tact]').forEach(btn => btn.onclick = () => { const a = M.actions.find(x => x[0] === btn.dataset.tact); a[2](); btn.textContent = a[1](); step(0); paint(); renderState(); });
    renderReq();
  }
  function renderReq() {
    const el = document.getElementById('talReq'); if (!el) return;
    const b = tal.bind = bind(machineDevs().devs);
    const sel = (key, list, none) => list.length > 1 ? `<select data-bsel="${key}">${list.map(t => `<option ${t === tal.sel[key] ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : list.length ? `<b>${esc(list[0])}</b>` : `<span class="bad">${none}</span>`;
    const row = (ok, opt, title, body) => `<li class="${ok ? 'ok' : opt ? 'opt' : 'no'}"><span class="mk">${ok ? '✓' : opt ? '·' : '✗'}</span><div><b>${title}</b><div class="small">${body}</div></div></li>`;
    const list = l => l.length ? l.map(t => `<b>${esc(t)}</b>`).join(', ') : '';
    const atHint = lab => `Falta: en sus propiedades elige "Lo acciona: Taller: ${lab}".`;
    let h = '';
    if (tal.machine === 'puerta') h =
      row(!!b.motor, false, 'Motor de la puerta', b.motor ? `${sel('motor', b.motors)} · giro a derechas sube, a izquierdas baja` : 'Falta: añade un motor trifásico al esquema (de 3 o de 6 bornes).') +
      row(b.open.length > 0, false, 'Final de carrera de puerta abierta', b.open.length ? list(b.open) : 'Falta: en un final de carrera elige "Lo acciona: Taller: puerta abierta".') +
      row(b.closed.length > 0, false, 'Final de carrera de puerta cerrada', b.closed.length ? list(b.closed) : 'Falta: en un final de carrera elige "Lo acciona: Taller: puerta cerrada".') +
      row(b.cell.length > 0, false, 'Fotocélula de seguridad', b.cell.length ? list(b.cell) + ' · detecta el obstáculo (salida BK activa)' : 'Falta: añade un sensor fotoeléctrico y elige "Lo acciona: Taller: obstáculo bajo la puerta".') +
      row(!!b.lamp, true, 'Baliza (opcional)', b.lamp ? sel('lamp', b.lamps) : 'Sin baliza: puedes usar un piloto.') +
      row(!!b.siren, true, 'Sirena (opcional)', b.siren ? sel('siren', b.sirens) : 'Sin sirena.');
    if (tal.machine === 'cinta') h =
      row(!!b.motorC, false, 'Motor de la cinta', b.motorC ? `${sel('motorC', b.motors)} · debe girar a derechas` : 'Falta: añade un motor trifásico al esquema.') +
      row(b.cFin.length > 0, false, 'Sensor del final de la cinta', b.cFin.length ? list(b.cFin) + ' · detecta la caja que llega al final' : atHint('caja al final de la cinta') + ' Sirve un sensor o un final de carrera.') +
      row(b.cIni.length > 0, true, 'Sensor del principio (opcional)', b.cIni.length ? list(b.cIni) : 'Para arrancar la cinta al poner una caja, por ejemplo.') +
      row(!!b.lampC, true, 'Piloto de la columna (opcional)', b.lampC ? sel('lampC', b.lamps) : 'Sin piloto.');
    if (tal.machine === 'prensa') h =
      row(!!b.motorP, false, 'Motor del compresor', b.motorP ? sel('motorP', b.motors) : 'Falta: añade un motor trifásico al esquema.') +
      row(b.pres.length > 0, false, 'Presostato del calderín', b.pres.length ? list(b.pres) + ' · actúa a 8 bar y se rearma a 6 bar' : atHint('calderín a presión máxima (8 bar)')) +
      row(!!b.cyl, false, 'Cilindro de la prensa', b.cyl ? `${sel('cyl', b.cyls)} · baja al salir el vástago (+)` : 'Falta: añade un cilindro con su electroválvula.') +
      row(b.cyl && Object.values(machineDevs().devs).some(v => v.type === 'fc' && v.p.at === b.cyl + '+'), true, 'Final de carrera de prensa abajo', b.cyl ? `Un final de carrera con "Lo acciona: Cilindro ${esc(b.cyl)} fuera (+)" hace que suba sola.` : '');
    el.innerHTML = '<ul class="req">' + h + '</ul>';
    el.querySelectorAll('[data-bsel]').forEach(s => s.onchange = () => { tal.sel[s.dataset.bsel] = s.value; step(0); paint(); renderReq(); });
  }
  function renderState() {
    const el = document.getElementById('talInfo'); if (!el) return;
    const sim = tal.sim, m = tal.info;
    let h = tal.machine === 'puerta' ? `Puerta: <b>${Math.round(tal.door * 100)} % abierta</b>${tal.run > 0 ? ' · subiendo' : tal.run < 0 ? ' · bajando' : ''}`
      : tal.machine === 'cinta' ? `Cinta: <b>${tal.runC ? 'en marcha' : 'parada'}</b> · cajas en la cinta ${tal.boxes.length} · retiradas ${tal.delivered} · caídas ${tal.fallen}`
        : `Calderín: <b>${tal.pres.toFixed(1).replace('.', ',')} bar</b> · compresor ${tal.runP ? 'en marcha' : 'parado'} · piezas prensadas ${tal.pieces}`;
    if (sim && sim.short) h = `<b class="bad">Cortocircuito</b> en ${esc(sim.short)}. ` + h;
    if (m.errors && m.errors.length) h += ` · <b class="bad">Revisa el esquema:</b> ${esc(m.errors[0])}`;
    if (tal.src === 'm3d' && !(m.wires || []).length) h += ' · <b class="bad">El montaje 3D no tiene cables.</b>';
    if (tal.src === 'm3d' && m.unmounted && m.unmounted.length) h += ` · Sin montar: ${esc(m.unmounted.join(', '))}`;
    if (tal.warn || tal.msg) h += ` · <b class="bad">${esc(tal.warn || tal.msg)}</b>`;
    else if (sim && sim.notes.length) h += ' · ' + esc(sim.notes[0]);
    if (el.innerHTML !== h) el.innerHTML = h;
    document.querySelectorAll('#talAct [data-tact]').forEach(btn => { const a = MACH[tal.machine].actions.find(x => x[0] === btn.dataset.tact); if (a) { const t = a[1](); if (btn.textContent !== t) btn.textContent = t; } });
  }

  // ---------- ciclo ----------
  function loop() {
    const now = performance.now();
    if (S.activeTab !== 'tal') { last = now; return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (tal.dirty) { tal.dirty = false; step(0); renderCtl(); renderReq(); }
    acc += dt; if (acc >= 0.05) { step(acc); acc = 0; paint(); updateCtl(); renderState(); }
    animate(dt, now / 1000);
    controls.update(); renderer.render(scene, camera);
  }
  function resize() { if (!host) return; const r = host.getBoundingClientRect(); if (!r.width) return; renderer.setSize(r.width, r.height); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); }
  const VIEWS = {
    general: [[0.5, 5.2, 6.4], [0, 1.0, -2.6]],
    puerta: { maq: [[3.6, 2.7, 0.6], [0, 1.9, -5.4]], det: [[0.8, 3.7, -4.1], [1.6, 3.6, -6]] },
    cinta: { maq: [[2.4, 2.4, 2.2], [5.4, 0.9, -1.6]], det: [[4.3, 1.7, 2.2], [5.4, 0.95, 0.2]] },
    prensa: { maq: [[-2.4, 2.2, 0.9], [-5.4, 1.1, -2.4]], det: [[-4.5, 1.8, -1.6], [-4.8, 1.3, -3.5]] }
  };
  tal.view = which => {
    const V = which === 'general' ? VIEWS.general : VIEWS[tal.machine][which];
    if (!V) return; camera.position.set(...V[0]); controls.target.set(...V[1]); controls.update();
  };
  tal.setMachine = k => { tal.machine = k; document.getElementById('talMachine').value = k; tal.dirty = true; step(0); renderMachine(); tal.view('maq'); };
  function onDown(e) {
    const r = renderer.domElement.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(scene.children, true)[0];
    if (hit && hit.object.userData.obst) { tal.obst = false; renderState(); }
  }
  S.initTaller = function () {
    host = document.getElementById('tal3d');
    renderer = new T.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    host.appendChild(renderer.domElement);
    scene = new T.Scene(); scene.background = new T.Color('#bcd9ef');
    camera = new T.PerspectiveCamera(52, 1, 0.05, 80);
    controls = new T.OrbitControls(camera, renderer.domElement); controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 0.5; controls.maxDistance = 16;
    ray = new T.Raycaster(); mouse = new T.Vector2();
    build();
    renderer.domElement.addEventListener('pointerdown', onDown);
    new ResizeObserver(resize).observe(host); resize();
    tal.ready = true; tal.t0 = performance.now();
    document.querySelectorAll('[data-tsrc]').forEach(b => b.onclick = () => {
      tal.src = b.dataset.tsrc; document.querySelectorAll('[data-tsrc]').forEach(x => x.setAttribute('aria-pressed', x === b));
      tal.reset(); renderReq();
    });
    document.querySelectorAll('[data-tview]').forEach(b => b.onclick = () => tal.view(b.dataset.tview));
    document.getElementById('talMachine').onchange = e => tal.setMachine(e.target.value);
    document.getElementById('talReset').onclick = tal.reset;
    S.on('doc', () => tal.dirty = true); S.on('asm', () => tal.dirty = true);
    renderer.setAnimationLoop(loop);
    tal.reset(); tal.setMachine(tal.machine);
  };
  tal.show = () => { if (!tal.ready) S.initTaller(); else { tal.dirty = true; resize(); } };
  // pruebas
  tal._press = (tag, down) => { const d = (tal.info.devs || {})[tag]; if (d) S.applyAction(S.DEV[d.type].action(d.p), d.st, down); };
  tal._act = id => { const a = MACH[tal.machine].actions.find(x => x[0] === id); if (a) a[2](); };
  tal._step = (n, dt) => { for (let i = 0; i < n; i++) step(dt || 0.05); paint(); renderState(); return { door: tal.door, run: tal.run, warn: tal.warn, msg: tal.msg, sim: tal.sim, boxes: tal.boxes.map(x => +x.s.toFixed(2)), delivered: tal.delivered, fallen: tal.fallen, pres: +tal.pres.toFixed(2), pieces: tal.pieces, runC: tal.runC, runP: tal.runP }; };
})();
