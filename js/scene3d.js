/* Simulador SENH · entorno 3D de montaje, cableado y entubado (Three.js) */
(function () {
  const S = window.SENH;
  const T = window.THREE;
  const m3 = { ready: false, mode: 'mount', groups: {}, connMeshes: {}, screwIdx: new Map(), pending: null, selConn: null, st: {}, sim: null, helpObjs: [], color: 'marron' };
  S.m3 = m3;
  const RAILS = [14, 0, -14];
  const PANEL = { x0: -30, x1: 30, y0: -23.5, y1: 23.5 };
  const BOARD = { x0: -100, x1: -36, y0: -23.5, y1: 23.5 };
  const TRAY = { x0: 34, x1: 104, y0: -23.5, y1: 23.5 };
  S.CABLE = { marron: '#7a4a24', negro: '#1d1f21', gris: '#8e959b', azul: '#1f6fd1', rojo: '#d22d2d', 'verde-amarillo': '#5aa02c' };
  const TUBE = { p: { color: '#3d8fe0', r: 0.2, max: 3 }, h: { color: '#1b1b1b', r: 0.32, max: 3 }, e: { r: 0.15, max: 2 } };
  const PLACE = { kmaux: 'front', kt_front: 'front', kt_din: 'rail' };
  const placeOf = b => PLACE[b] || (S.DEV[b] ? S.DEV[b].place : 'free');

  let renderer, scene, camera, controls, ray, mouse, host, preview, planeZ, boardGroup, world, easel;
  const texCache = new Map();

  // ---------- materiales y piezas ----------
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.05 }, o || {}));
  const MAT = {
    white: mat('#eeeeea'), grey: mat('#8f959a'), light: mat('#c9cdd1'), dark: mat('#2f3337'), screw: mat('#b9bec4', { metalness: 0.8, roughness: 0.3 }),
    rail: mat('#aeb4ba', { metalness: 0.7, roughness: 0.35 }), plate: mat('#b9bdb9', { metalness: 0.2, roughness: 0.8 }), blue: mat('#2a6fd1'),
    duct: mat('#80878d'), table: mat('#a39a8c', { roughness: 0.9 }), orange: mat('#ec6a1e'), alu: mat('#c3c8cd', { metalness: 0.6, roughness: 0.35 }),
    chrome: mat('#e4e7ea', { metalness: 0.9, roughness: 0.15 }), brass: mat('#b08d3c', { metalness: 0.7, roughness: 0.4 }), vblue: mat('#3b6ea8'), hred: mat('#b3402e')
  };
  function box(w, h, d, m, x, y, z) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x || 0, y || 0, z || 0); return o; }
  function cyl(r, h, m, x, y, z, axis) {
    const o = new T.Mesh(new T.CylinderGeometry(r, r, h, 24), m);
    if (axis === 'z') o.rotation.x = Math.PI / 2; if (axis === 'x') o.rotation.z = Math.PI / 2;
    o.position.set(x || 0, y || 0, z || 0); return o;
  }
  function labelTex(text, opt) {
    const key = text + JSON.stringify(opt); if (texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas'); const W = opt.pw || 256, H = opt.ph || 128; c.width = W; c.height = H;
    const g = c.getContext('2d');
    if (opt.bg) { g.fillStyle = opt.bg; g.fillRect(0, 0, W, H); }
    g.fillStyle = opt.fg || '#111'; g.font = `700 ${opt.size || 72}px "Barlow Condensed", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(S.tr(text), W / 2, H / 2 + 4);
    const t = new T.CanvasTexture(c); t.anisotropy = 4; texCache.set(key, t); return t;
  }
  function label(text, w, h, x, y, z, opt) {
    const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: labelTex(String(text), opt || {}), transparent: !(opt && opt.bg) || /rgba/.test(opt.bg) }));
    o.position.set(x, y, z); return o;
  }
  // borne de tornillo (eléctrico) o racor (fluido)
  function screw(g, term, x, y, z, below, kind, inner) {
    let s;
    if (kind === 'p' || kind === 'h') {
      s = cyl(kind === 'h' ? 0.42 : 0.32, 0.5, (kind === 'h' ? MAT.brass : mat('#2f6fbf')).clone(), x, y, z + 0.25, 'z');
      s.add(cyl(kind === 'h' ? 0.2 : 0.16, 0.52, MAT.dark, 0, 0, 0));
    } else {
      s = cyl(0.27, 0.22, MAT.screw.clone(), x, y, z + 0.11, 'z');
      s.add(box(0.42, 0.06, 0.07, MAT.dark, 0, 0.11, 0));
    }
    s.userData = { screw: term };
    g.add(s); g.userData.screws[term] = s;
    // inner: rótulo hacia dentro y algo más pequeño (bloques frontales que no deben tapar los bornes del contactor)
    const n = String(term).length, lh = inner ? 0.44 : 0.62, lw = Math.max(lh, (0.34 * n + 0.22) * lh / 0.62), dy = inner ? -0.53 : 0.72;
    const tl = label(term, lw, lh, x, y + (below ? -dy : dy), z + 0.02, { size: 112, fg: '#111', bg: 'rgba(255,255,255,0.82)', pw: Math.round(128 * lw / lh), ph: 128 });
    tl.raycast = () => { }; g.add(tl);
  }

  // ---------- modelos ----------
  function breaker(g, top, bot, w) {
    g.add(box(w, 8.5, 6, MAT.white, 0, 0, 3.75));
    g.add(box(w - 0.6, 3.2, 1.4, MAT.white, 0, 0, 7.4));
    top.forEach((t, i) => screw(g, t, (i - (top.length - 1) / 2) * (w / top.length), 3.4, 6.75));
    bot.forEach((t, i) => screw(g, t, (i - (bot.length - 1) / 2) * (w / bot.length), -3.4, 6.75, true));
    const lev = box(w - 1.2, 0.9, 1.0, MAT.dark.clone(), 0, 0.6, 8.5); lev.userData.act = true; g.add(lev); g.userData.lever = lev;
    g.add(label(g.userData.tag, 1.8, 0.7, 0, -1.2, 8.11, { size: 76 }));
    return { w, h: 8.5 };
  }
  function operator(g, tag, terms, kind, color) {
    g.add(box(3.4, 5.6, 2.6, MAT.dark, 0, 0, 1.3));
    g.add(cyl(1.4, 0.4, MAT.screw, 0, 0, 2.8, 'z'));
    let head;
    if (kind === 'push') head = cyl(1.0, 0.8, mat(S.COLORS[color] || '#2f9e44'), 0, 0, 3.3, 'z');
    else { head = new T.Group(); head.position.set(0, 0, 3.2); head.add(cyl(1.0, 0.5, MAT.dark, 0, 0, 0, 'z')); head.add(box(0.45, 1.7, 0.7, mat('#111'), 0, 0, 0.4)); }
    g.add(head); g.userData.head = head;
    screw(g, terms[0], 0, 2.25, 2.6); screw(g, terms[1], 0, -2.25, 2.6, true);
    g.add(label(tag, 1.6, 0.7, -1.0, -1.65, 2.61, { size: 76, fg: '#f1f3f5' }));
    return { w: 3.4, h: 5.6 };
  }
  function solenoid(g, side, x, z) { // bobina de electroválvula con sus bornes
    const sx = side < 0 ? -1 : 1;
    g.add(box(2.4, 2.6, 2.4, MAT.dark, x, 0, z));
    const t = side < 0 ? ['A1', 'A2'] : ['B1', 'B2'];
    screw(g, t[0], x - 0.55 * sx, 0.5, z + 1.2); screw(g, t[1], x + 0.55 * sx, -0.5, z + 1.2, true);
    const led = box(0.4, 0.25, 0.1, mat('#552', { emissive: '#ffb000', emissiveIntensity: 0 }), x, 1.05, z + 1.22); g.add(led);
    g.userData['led' + (side < 0 ? 14 : 12)] = led;
  }
  function valveActuator(g, kind, x, side, z) { // side -1 izquierda, +1 derecha
    const d = side;
    if (kind === 'pulsador') { g.add(cyl(0.35, 1.2, MAT.dark, x + d * 0.6, 0, z, 'x')); const b = cyl(0.8, 0.5, mat('#2f9e44'), x + d * 1.4, 0, z, 'x'); g.add(b); g.userData.btn = b; return 1.7; }
    if (kind === 'palanca') { g.add(box(1, 1.4, 1.4, MAT.dark, x + d * 0.5, 0, z)); const l = new T.Group(); l.position.set(x + d * 0.5, 0.7, z); l.add(box(0.3, 3, 0.3, MAT.dark, 0, 1.5, 0)); l.add(cyl(0.45, 0.6, mat('#d22d2d'), 0, 3.1, 0)); g.add(l); g.userData.lev = l; return 1; }
    if (kind === 'rodillo') { g.add(box(1.2, 1, 1, MAT.dark, x + d * 0.6, 0, z)); const l = new T.Group(); l.position.set(x + d * 1.1, 0, z); l.add(box(1.8, 0.3, 0.3, MAT.alu, d * 0.9, 0, 0)); l.add(cyl(0.45, 0.4, MAT.dark, d * 1.8, 0, 0, 'z')); g.add(l); g.userData.roller = l; g.userData.wheel = new T.Vector3(x + d * 2.9, 0, z); return 2.8; }
    if (kind === 'piloto') { g.add(box(1, 2, 2, MAT.alu, x + d * 0.5, 0, z)); return 1; }
    if (kind === 'solenoide') { solenoid(g, d, x + d * 1.2, z); return 2.4; }
    if (kind === 'muelle') { g.add(cyl(0.7, 1.2, MAT.alu, x + d * 0.6, 0, z, 'x')); return 1.2; }
    return 0;
  }
  const BUILD = {
    red(g) {
      ['L1', 'L2', 'L3', 'N', 'PE'].forEach((t, i) => {
        const x = -2 + i; g.add(box(0.9, 4.6, 4.2, t === 'N' ? MAT.blue : t === 'PE' ? mat('#5aa02c') : MAT.light, x, 0, 2.5));
        g.add(box(0.7, 1.2, 0.3, MAT.dark, x, 0.9, 4.7)); screw(g, t, x, 1.5, 4.6);
        g.add(label(t, 0.85, 0.5, x, -0.9, 4.62, { bg: '#ffffff', size: 70 }));
      });
      return { w: 5, h: 5 };
    },
    fa(g, tag) { // ABB CP-E 24/5.0 (63,2 × 123,6 × 123,6 mm, medidas de la hoja de datos de ABB)
      const W = 6.32, H = 12.36, grey = mat('#5d6369'), dark = mat('#3e4348'), term = mat('#2b2f33');
      g.add(box(W, H, 9.6, grey, 0, 0, 4.8));                       // cuerpo
      g.add(box(W, 8.2, 2.76, grey, 0, -0.35, 10.98));              // frontal elevado
      g.add(box(W - 0.2, 7.9, 0.06, dark, 0, -0.35, 12.37));        // placa frontal
      g.add(box(W - 0.2, 0.55, 0.08, mat('#d22d2d'), 0, 2.7, 12.41)); // franja roja
      g.add(label('ABB', 1.2, 0.5, -1.9, 2.7, 12.46, { size: 80, fg: '#ffffff', pw: 160, ph: 64 }));
      g.add(label('CP-E 24/5.0', 2.6, 0.5, 1.4, 2.1, 12.42, { size: 64, fg: '#f1f3f5', pw: 320, ph: 64 }));
      g.add(label(tag, 1.6, 0.6, 1.5, -1.0, 12.42, { size: 70, fg: '#f1f3f5', pw: 192, ph: 72 }));
      // bloques de bornes: arriba salida (L- L- L+ L+ 13 14), abajo entrada (PE L N)
      g.add(box(W - 0.4, 1.9, 1.6, term, 0, 5.15, 10.0)); g.add(box(W - 0.4, 1.9, 1.6, term, 0, -5.15, 10.0));
      [['L-2', 'L-'], ['L-', 'L-'], ['L+', 'L+'], ['L+2', 'L+'], ['13', '13'], ['14', '14']].forEach(([t, lab], i) => {
        const x = -2.5 + i; screwSmall(g, t, x, 5.15, 10.8);
        g.add(label(lab, 0.85, 0.42, x, 6.0, 10.81, { size: 74, fg: '#f1f3f5', pw: 128, ph: 64 }));
      });
      [['PE', '⏚'], ['L', 'L'], ['N', 'N']].forEach(([t, lab], i) => {
        const x = -1.7 + i * 1.7; screwSmall(g, t, x, -5.15, 10.8);
        g.add(label(lab, 0.9, 0.45, x, -6.0, 10.81, { size: 74, fg: '#f1f3f5', pw: 128, ph: 64 }));
      });
      g.add(label('OUTPUT 24 VDC 5.0A', 3.6, 0.38, 0.9, 3.45, 12.43, { size: 48, fg: '#f1f3f5', pw: 512, ph: 56 }));
      g.add(label('INPUT 115-230 VAC', 3.8, 0.4, 0, -3.9, 12.42, { size: 50, fg: '#f1f3f5', pw: 512, ph: 56 }));
      // conmutador single / parallel, potenciómetro y LED
      g.add(box(0.35, 0.7, 0.15, mat('#1b1e21'), -2.65, 3.3, 12.45)); g.add(label('single / parallel', 1.6, 0.26, -1.7, 3.05, 12.43, { size: 40, fg: '#c9cdd1', pw: 384, ph: 56 }));
      g.add(cyl(0.3, 0.15, mat('#1f6fd1'), -2.2, 1.7, 12.45, 'z')); g.add(label('OUTPUT Adjust', 2, 0.3, -0.5, 1.75, 12.42, { size: 44, fg: '#f1f3f5', pw: 384, ph: 56 }));
      const low = cyl(0.17, 0.08, mat('#300', { emissive: '#ff2a2a', emissiveIntensity: 0 }), -2.2, 1.0, 12.45, 'z'); g.add(low);
      g.add(label('OUTPUT LOW', 1.9, 0.3, -0.6, 1.0, 12.42, { size: 44, fg: '#f1f3f5', pw: 384, ph: 56 }));
      const led = cyl(0.17, 0.08, mat('#030', { emissive: '#2bd94a', emissiveIntensity: 0 }), -2.2, 0.45, 12.45, 'z'); g.add(led); g.userData.led = led;
      g.add(label('OUTPUT OK', 1.9, 0.3, -0.6, 0.45, 12.42, { size: 44, fg: '#f1f3f5', pw: 384, ph: 56 }));
      return { w: W, h: H };
    },
    tr(g, tag) {
      g.add(box(7, 4.2, 5, MAT.dark, 0, 0, 2.5));
      g.add(cyl(1.5, 3.6, mat('#b5651d', { metalness: 0.6, roughness: 0.4 }), -1.7, 0, 3.2)); g.add(cyl(1.5, 3.6, mat('#b5651d', { metalness: 0.6, roughness: 0.4 }), 1.7, 0, 3.2));
      g.add(box(7, 1.2, 5.4, mat('#9aa1a7'), 0, 2.7, 2.7)); g.add(box(7, 1.2, 5.4, mat('#9aa1a7'), 0, -2.7, 2.7));
      screw(g, 'L', -2, 2.7, 5.4); screw(g, 'N', 2, 2.7, 5.4); screw(g, 'a', -2, -2.7, 5.4, true); screw(g, 'b', 2, -2.7, 5.4, true);
      g.add(label(tag + ' 230/24V', 3.4, 0.6, 0, 2.7, 5.41, { size: 50, pw: 384 }));
      return { w: 7, h: 6.6 };
    },
    q2: g => breaker(g, ['1', '3'], ['2', '4'], 3.6),
    q3: g => breaker(g, ['1', '3', '5'], ['2', '4', '6'], 4.5),
    q3m(g) { const d = breaker(g, ['1', '3', '5'], ['2', '4', '6'], 5.4); g.add(label('C16', 1.4, 0.6, 1.6, -2.1, 8.11, { size: 70 })); return d; },
    rcd2(g) { const d = breaker(g, ['1', 'N1'], ['2', 'N2'], 3.6); rcdTest(g, 1.0); return d; },
    rcd4(g) { const d = breaker(g, ['1', '3', '5', 'N1'], ['2', '4', '6', 'N2'], 7.2); rcdTest(g, 2.6); return d; },
    xb(g, tag) {
      S.XB_N.forEach((n, i) => {
        const x = (i - 5.5) * 0.62;
        g.add(box(0.56, 5.6, 4.2, i % 2 ? MAT.light : mat('#d6dadd'), x, 0, 2.6));
        g.add(box(0.56, 1.2, 0.5, mat('#f1f3f5'), x, 0, 4.9)); g.add(label(n, 0.5, 0.5, x, 0, 5.16, { size: 80 }));
        screwSmall(g, n + 'a', x, 2.1, 4.7); screwSmall(g, n + 'b', x, -2.1, 4.7, true);
      });
      g.add(box(0.5, 6.2, 4.6, MAT.dark, -3.9, 0, 2.6)); g.add(box(0.5, 6.2, 4.6, MAT.dark, 3.9, 0, 2.6));
      g.add(label(tag, 2, 0.6, 0, 3.6, 4.0, { size: 76 }));
      return { w: 8.4, h: 6.4 };
    },
    m6(g, tag) {
      const body = mat('#3f6e8f');
      g.add(cyl(2.7, 7, body, 0, 0, 3, 'x'));
      for (let i = -3; i <= 3; i++) g.add(cyl(2.9, 0.18, body, i * 0.9, 0, 3, 'x'));
      g.add(box(1.0, 6.2, 6.2, body, -3.6, 0, 3));
      g.add(cyl(0.35, 2.2, MAT.screw, 4.6, 0, 3, 'x'));
      const sp = new T.Group(); sp.position.set(4.6, 0, 3); g.add(sp); sp.add(box(0.8, 0.25, 0.25, MAT.orange, 0.4, 0.38, 0)); g.userData.spin = sp;
      g.add(box(4.2, 3.4, 1.2, body, 0, 0, 6.2)); g.add(box(3.8, 3.0, 0.1, MAT.white, 0, 0, 6.85));
      ['W2', 'U2', 'V2'].forEach((t, i) => screw(g, t, -1.2 + i * 1.2, 0.75, 6.8));
      ['U1', 'V1', 'W1'].forEach((t, i) => screw(g, t, -1.2 + i * 1.2, -0.75, 6.8, true));
      g.add(label(tag + ' · 6 bornes', 3.2, 0.8, 0, -3.6, 5.2, { size: 60, fg: '#1b1e21', bg: '#f1f3f5', pw: 384 }));
      return { w: 9, h: 6 };
    },
    ha(g, tag) {
      g.add(box(4, 4, 1, MAT.dark, 0, 0, 0.5));
      g.add(cyl(1.6, 2, mat('#c92a2a'), 0, 0, 2, 'z'));
      const horn = new T.Mesh(new T.CylinderGeometry(1.9, 0.9, 1.6, 24, 1, true), mat('#e03131', { side: T.DoubleSide, emissive: '#ff6b00', emissiveIntensity: 0 }));
      horn.rotation.x = Math.PI / 2; horn.position.set(0, 0, 3.8); g.add(horn); g.userData.horn = horn;
      screw(g, 'X1', -1.4, 1.5, 1.0); screw(g, 'X2', 1.4, 1.5, 1.0);
      g.add(label(tag, 1.8, 0.6, 0, -1.6, 1.01, { size: 76, fg: '#f1f3f5' }));
      return { w: 4, h: 4 };
    },
    prs(g, tag) {
      g.add(box(3.4, 4.4, 2.2, mat('#3a3f44'), 0, -0.6, 1.1));
      g.add(cyl(1.1, 0.4, MAT.white, 0, 2.2, 1.1, 'z')); g.add(cyl(0.3, 1.2, MAT.brass, 0, 2.2, 0.3));
      g.add(label('bar', 0.8, 0.4, 0, 2.2, 1.32, { size: 60 }));
      ['11', '13'].forEach((t, i) => screw(g, t, -0.8 + i * 1.6, 0.5, 2.2)); ['12', '14'].forEach((t, i) => screw(g, t, -0.8 + i * 1.6, -1.9, 2.2, true));
      g.add(label(tag, 1.6, 0.6, 0, -0.7, 2.21, { size: 70, fg: '#f1f3f5' }));
      return { w: 3.4, h: 6.6 };
    },
    usr(g, tag) { return usr10(g, tag); },
    // Siemens S7-1200 (1214C: 110 × 100 × 75 mm; 1215C: 130 mm de ancho). Se dibuja algo más ancho que el real para que se puedan
    // cablear con comodidad sus 20 bornes de arriba (alimentación, fuente de sensores, 1M e I0.0-I1.5) y los 12 de abajo (comunes y Q0.0-Q1.1)
    plc(g, tag, p) { // SIMATIC S7-1200: carcasa gris azulada, bornes extraíbles arriba y abajo, franja de LEDs y tapa central
      p = p || {}; const cpu = p.cpu || '1214dc', W = cpu === '1215dc' ? 15.5 : 14, H = 10.4, D = 7.5;
      const shell = mat('#8e9aa3', { roughness: 0.75 }), shellD = mat('#7b868f', { roughness: 0.75 }), band = mat('#a3adb5', { roughness: 0.6 }),
        conn = mat('#3b4045', { roughness: 0.7 }), groove = mat('#5d666e'), vent = mat('#2d3237');
      // cuerpo y frente escalonado (la parte de los bornes queda más atrás)
      g.add(box(W, H, D - 1.4, shellD, 0, 0, (D - 1.4) / 2));
      g.add(box(W - 0.2, 6.2, 1.4, shell, 0, 0, D - 0.7));
      // rejilla de ventilación en la cara superior
      for (let k = 0; k < 14; k++) g.add(box(0.28, 0.08, D - 2.2, vent, -W / 2 + 0.9 + k * (W - 1.8) / 13, H / 2 + 0.01, (D - 1.4) / 2));
      // franja de LEDs (con tapa abatible) y franja de la tarjeta de memoria
      g.add(box(W - 0.15, 1.45, 0.18, band, 0, 0.55, D + 0.09));
      g.add(box(W - 0.15, 0.06, 0.22, groove, 0, 1.28, D + 0.1)); g.add(box(W - 0.15, 0.06, 0.22, groove, 0, -0.18, D + 0.1));
      g.add(box(W - 0.15, 0.06, 0.22, groove, 0, -1.55, D + 0.1));
      g.add(box(3.6, 2.75, 0.12, band, -W / 2 + 3.9, -0.1, D + 0.13)); // tapa de la tarjeta SD
      g.add(box(0.06, 2.75, 0.2, groove, -W / 2 + 2.1, -0.1, D + 0.12)); g.add(box(0.06, 2.75, 0.2, groove, -W / 2 + 5.7, -0.1, D + 0.12));
      // bornes extraíbles: regleta oscura arriba y abajo con los tornillos de frente
      const strip = y => { g.add(box(W - 0.5, 1.6, 1.0, conn, 0, y, D - 1.45)); g.add(box(W - 0.5, 0.35, 1.2, shell, 0, y + (y > 0 ? 0.95 : -0.95), D - 1.35)); };
      strip(4.05); strip(-4.05);
      const lbl = (t, x, y, lw, opt, z) => { const l = label(t, lw, 0.34, x, y, z || D + 0.23, Object.assign({ size: 76, fg: '#1d2226', pw: Math.round(128 * lw / 0.34), ph: 128 }, opt || {})); l.raycast = () => { }; g.add(l); return l; };
      const row = (terms, y, below) => {
        const pitch = (W - 1.2) / (terms.length - 1), x0 = -(W - 1.2) / 2, xs = {};
        terms.forEach((t, k) => {
          const x = x0 + k * pitch; xs[t] = x; screwSmall(g, t, x, y, D - 0.95);
          const shown = t === 'L+S' ? 'L+' : t === 'MS' ? 'M' : t;
          lbl(shown, x, y + (k % 2 ? -0.55 : 0.55), Math.max(0.5, 0.2 * shown.length + 0.14), { fg: '#f1f3f5', bg: 'rgba(20,22,25,0.9)' }, D - 0.93);
        });
        return xs;
      };
      const top = row([...S.plcPower(cpu), 'L+S', 'MS', '1M', ...S.PLC_DI], 4.05, false);
      const bot = row([...S.plcCommons(cpu), ...S.PLC_DQ], -4.05, true);
      // logotipo y modelo
      lbl('SIEMENS', -W / 2 + 1.7, 2.55, 2.4, { size: 80, fg: '#ffffff', bg: '#009999' });
      lbl('SIMATIC', W / 2 - 1.6, 2.75, 2.4, { size: 70, fg: '#2b3238' }); lbl('S7-1200', W / 2 - 1.6, 2.35, 2.4, { size: 70, fg: '#2b3238' });
      lbl((S.PLC_NAME[cpu] || '').replace(/\s*\(.*$/, ''), W / 2 - 2.6, -1.0, 4.0, { size: 70, fg: '#2b3238' });
      lbl(tag, -W / 2 + 3.9, -0.9, 1.6, { size: 90, fg: '#1b1e21', bg: '#e9ecef' });
      // LED de entradas y salidas en la franja, con su número
      const ledM = c => mat('#30363b', { emissive: c, emissiveIntensity: 0 });
      g.userData.plcI = {}; g.userData.plcQ = {};
      const lx0 = -W / 2 + 6.4, lp = (W / 2 - 0.6 - lx0) / 14;
      S.PLC_DI.forEach((a, k) => { const x = lx0 + (k + (k > 7 ? 0.6 : 0)) * lp * 0.95; const l = box(0.26, 0.16, 0.1, ledM('#2bd94a'), x, 1.0, D + 0.24); g.add(l); g.userData.plcI[a] = l; lbl(a.slice(-1), x, 0.72, 0.3, { size: 60 }); });
      S.PLC_DQ.forEach((a, k) => { const x = lx0 + (k + (k > 7 ? 0.6 : 0)) * lp * 0.95; const l = box(0.26, 0.16, 0.1, ledM('#2bd94a'), x, -1.85, D + 0.24); g.add(l); g.userData.plcQ[a] = l; lbl(a.slice(-1), x, -2.13, 0.3, { size: 60 }); });
      lbl('DI a', lx0 + 3.3 * lp, 0.32, 1.0, { size: 60 }); lbl('DI b', lx0 + 10.6 * lp, 0.32, 1.0, { size: 60 });
      lbl(S.plcAC(cpu) ? 'DQ a (relé)' : 'DQ a', lx0 + 3.3 * lp, -2.55, 1.6, { size: 60 }); lbl('DQ b', lx0 + 8.9 * lp, -2.55, 1.0, { size: 60 });
      // estado de la CPU: RUN/STOP, ERROR, MAINT
      const sx = -W / 2 + 0.9;
      g.userData.plcRun = box(0.3, 0.18, 0.1, ledM('#2bd94a'), sx, 1.0, D + 0.24); g.add(g.userData.plcRun);
      g.userData.plcErr = box(0.3, 0.18, 0.1, ledM('#ff3b30'), sx + 0.45, 1.0, D + 0.24); g.add(g.userData.plcErr);
      g.add(box(0.3, 0.18, 0.1, ledM('#ffb000'), sx + 0.9, 1.0, D + 0.24));
      lbl('RUN  ERR  MAINT', sx + 0.45, 0.55, 1.9, { size: 54 });
      // puerto PROFINET (abajo, a la derecha)
      g.add(box(1.4, 0.5, 1.4, mat('#15171a'), W / 2 - 1.8, -H / 2 - 0.05, 3.2));
      return { w: W, h: H };
    },
    pse(g, tag) {
      g.add(box(4.4, 6.4, 3.4, mat('#f2c200'), 0, 0, 1.7));
      g.add(cyl(1.5, 0.3, mat('#f2c200'), 0, 0.4, 3.5, 'z'));
      const head = new T.Group(); head.position.set(0, 0.4, 3.9); g.add(head);
      head.add(cyl(0.5, 0.6, MAT.dark, 0, 0, 0, 'z')); const m = new T.Mesh(new T.SphereGeometry(1.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#d22d2d')); m.rotation.x = Math.PI / 2; m.position.z = 0.3; head.add(m);
      g.userData.head = head;
      screw(g, '11', -1.2, 2.5, 3.4); screw(g, '21', 1.2, 2.5, 3.4); screw(g, '12', -1.2, -2.5, 3.4, true); screw(g, '22', 1.2, -2.5, 3.4, true);
      g.add(label(tag, 1.6, 0.6, 0, -1.5, 3.41, { size: 70 }));
      return { w: 4.4, h: 6.4 };
    },
    sfe: (g, tag) => sensorBody(g, tag, 'fe'),
    sin: (g, tag) => sensorBody(g, tag, 'in'),
    sca: (g, tag) => sensorBody(g, tag, 'ca'),
    km(g, tag) {
      // Schneider TeSys D LC1D09BD (bobina 24 V DC): 45 × 77 × 93 mm, bornes como en el aparato
      const W = 4.5, blue = mat('#2d4a73'), white = MAT.white, cream = mat('#f1f0ea');
      g.add(box(W, 7.7, 6.0, cream, 0, 0, 3.0));
      g.add(box(W, 1.9, 1.6, cream, 0, 2.9, 6.8));            // arriba: 1/L1 3/L2 5/L3
      g.add(box(W, 1.9, 1.6, blue, 0, -2.9, 6.8));            // abajo (base azul): 2/T1 4/T2 6/T3
      g.add(box(W, 3.9, 2.6, white, 0, 0, 7.3));              // frontal con contactos auxiliares y bobina
      ['1', '3', '5'].forEach((t, i) => screw(g, t, -1.5 + i * 1.5, 2.9, 7.6));
      ['2', '4', '6'].forEach((t, i) => screw(g, t, -1.5 + i * 1.5, -2.9, 7.6, true));
      ['13', '21', 'A1'].forEach((t, i) => screw(g, t, -1.5 + i * 1.5, 1.45, 8.6));
      ['14', '22', 'A2'].forEach((t, i) => screw(g, t, -1.5 + i * 1.5, -1.45, 8.6, true));
      g.add(box(2.7, 1.55, 0.7, blue, -0.15, 0.0, 8.95));    // ventana azul del portacontactos
      g.add(box(1.3, 0.5, 0.1, MAT.dark, -0.15, 0.45, 9.31));
      const flag = box(1.0, 0.36, 0.2, MAT.white.clone(), -0.15, 0.45, 9.38); g.add(flag); g.userData.flag = flag; g.userData.flagY = 0.45;
      g.add(label(tag, 2.2, 0.55, -0.15, -0.35, 9.31, { bg: '#ffffff', size: 90, pw: 256, ph: 64 }));
      const side = label('Schneider  LC1D09BD  24V DC', 6.5, 0.7, -W / 2 - 0.01, 1.2, 4.2, { size: 70, fg: '#2d4a73', pw: 1024, ph: 110 }); side.rotation.y = -Math.PI / 2; g.add(side);
      g.add(label('+', 0.4, 0.4, 2.0, 2.15, 8.62, { size: 100, fg: '#333', pw: 64, ph: 64 }));
      g.add(label('−', 0.4, 0.4, 2.0, -2.15, 8.62, { size: 100, fg: '#333', pw: 64, ph: 64 }));
      return { w: 4.5, h: 7.7 };
    },
    kmaux(g, tag) {
      // bloque frontal LADN: cabe entre las filas 13/21/A1 y 14/22/A2 del contactor, que siguen accesibles
      g.add(box(4.4, 2.3, 1.6, MAT.light, 0, 0, 0.8));
      ['53', '61', '71', '83'].forEach((t, i) => screw(g, t, -1.5 + i, 0.8, 1.6, false, null, true));
      ['54', '62', '72', '84'].forEach((t, i) => screw(g, t, -1.5 + i, -0.8, 1.6, true, null, true));
      return { w: 4.4, h: 2.3 };
    },
    kt_front(g, tag, p) {
      // bloque frontal temporizado (tipo LADT/LADR): cabe entre las filas de bornes del contactor
      g.add(box(4.4, 2.3, 1.6, mat('#9aa1a7'), 0, 0, 0.8));
      g.add(cyl(0.5, 0.4, MAT.orange, 1.35, 0.35, 1.8, 'z'));
      ['55', '67'].forEach((t, i) => screw(g, t, -1.6 + i, 0.8, 1.6, false, null, true));
      ['56', '68'].forEach((t, i) => screw(g, t, -1.6 + i, -0.8, 1.6, true, null, true));
      g.add(label(`${p.mode === 'TONOFF' ? 'ON/OFF' : p.mode} ${p.T}s`, 1.5, 0.42, 1.3, -0.7, 1.61, { bg: '#f7f7f5', size: 64, pw: 320, ph: 90 }));
      const led = box(0.3, 0.3, 0.1, mat('#333', { emissive: '#2bd94a', emissiveIntensity: 0 }), 0.4, 0.8, 1.62); g.add(led); g.userData.led = led;
      return { w: 4.4, h: 2.3 };
    },
    kt_din(g, tag, p) {
      g.add(box(3.6, 8.5, 6, mat('#7f878e'), 0, 0, 3.75));
      g.add(box(3.0, 4.6, 1.0, MAT.light, 0, 0, 7.2));
      ['A1', '55', '67'].forEach((t, i) => screw(g, t, -1.15 + i * 1.15, 3.4, 6.75));
      ['A2', '56', '68'].forEach((t, i) => screw(g, t, -1.15 + i * 1.15, -3.4, 6.75, true));
      g.add(cyl(0.8, 0.4, MAT.orange, 0, 0.9, 7.8, 'z'));
      g.add(label(`${tag} ${p.mode === 'TONOFF' ? 'ON/OFF' : p.mode} ${p.T}s`, 2.8, 0.6, 0, -1.2, 7.71, { size: 54, pw: 384 }));
      const led = box(0.35, 0.35, 0.1, mat('#333', { emissive: '#2bd94a', emissiveIntensity: 0 }), -1.0, 2.0, 7.72); g.add(led); g.userData.led = led;
      return { w: 3.6, h: 8.5 };
    },
    ft(g, tag) {
      g.add(box(4.5, 7.2, 6, MAT.grey, 0, 0, 3.75));
      g.add(box(4.1, 4.0, 1.2, MAT.light, 0, 0, 7.3));
      ['1', '3', '5'].forEach((t, i) => screw(g, t, -1.4 + i * 1.4, 3.0, 6.75));
      ['2', '4', '6'].forEach((t, i) => screw(g, t, -1.4 + i * 1.4, -3.0, 6.75, true));
      ['95', '96', '97', '98'].forEach((t, i) => screw(g, t, -1.5 + i * 1.0, -1.1, 7.9, true));
      g.add(label(tag, 2.2, 0.9, -0.8, 1.2, 7.92, { bg: '#f7f7f5', size: 76 }));
      const b = cyl(0.42, 0.5, mat('#d22d2d'), 1.4, 1.2, 8.1, 'z'); g.add(b); g.userData.btn = b;
      return { w: 4.5, h: 7.2 };
    },
    pna: (g, tag, p) => operator(g, tag, ['13', '14'], 'push', p.color),
    pnc: (g, tag, p) => operator(g, tag, ['11', '12'], 'push', p.color),
    sel: (g, tag) => operator(g, tag, ['13', '14'], 'sel'),
    fc(g, tag) {
      g.add(box(3, 4.6, 2.4, mat('#d9a400'), 0, 0, 1.2));
      const l = new T.Group(); l.position.set(0, 2.3, 2.0); l.add(box(0.3, 2.2, 0.3, MAT.alu, 0, 1.1, 0)); l.add(cyl(0.5, 0.4, MAT.dark, 0, 2.3, 0, 'z')); g.add(l); g.userData.roller = l;
      ['13', '21'].forEach((t, i) => screw(g, t, -0.7 + i * 1.4, 1.0, 2.4)); ['14', '22'].forEach((t, i) => screw(g, t, -0.7 + i * 1.4, -1.4, 2.4, true));
      g.add(label(tag, 2, 0.6, 0, -0.2, 2.41, { size: 70 }));
      return { w: 3, h: 7 };
    },
    h(g, tag, p) {
      g.add(box(3.4, 5.6, 2.6, MAT.dark, 0, 0, 1.3));
      g.add(cyl(1.35, 0.4, MAT.screw, 0, 0, 2.8, 'z'));
      const c = S.COLORS[p.color || 'verde'];
      const lens = cyl(1.1, 0.6, new T.MeshStandardMaterial({ color: c, transparent: true, opacity: 0.85, emissive: c, emissiveIntensity: 0.05 }), 0, 0, 3.2, 'z');
      g.add(lens); g.userData.lens = lens;
      screw(g, 'X1', 0, 2.25, 2.6); screw(g, 'X2', 0, -2.25, 2.6, true);
      g.add(label(tag, 1.6, 0.7, -1.0, -1.65, 2.61, { size: 76, fg: '#f1f3f5' }));
      return { w: 3.4, h: 5.6 };
    },
    m3(g, tag) {
      const body = mat('#3f6e8f');
      g.add(cyl(2.7, 7, body, 0, 0, 3, 'x'));
      for (let i = -3; i <= 3; i++) g.add(cyl(2.9, 0.18, body, i * 0.9, 0, 3, 'x'));
      g.add(box(1.0, 6.2, 6.2, body, -3.6, 0, 3));
      g.add(cyl(0.35, 2.2, MAT.screw, 4.6, 0, 3, 'x'));
      const sp = new T.Group(); sp.position.set(4.6, 0, 3); g.add(sp); sp.add(box(0.8, 0.25, 0.25, MAT.orange, 0.4, 0.38, 0)); g.userData.spin = sp;
      g.add(box(3.4, 2.4, 1.2, body, 0, 0, 6.2));
      ['U', 'V', 'W'].forEach((t, i) => screw(g, t, -1 + i, 0.3, 6.8));
      g.add(label(tag, 1.8, 0.8, 0, -3.6, 5.2, { size: 76, fg: '#1b1e21', bg: '#f1f3f5' }));
      return { w: 9, h: 6 };
    },
    // ----- neumática e hidráulica -----
    src_p(g, tag) {
      g.add(box(5, 9, 0.6, MAT.alu, 0, 0, 0.3));
      g.add(cyl(1.1, 3.2, new T.MeshStandardMaterial({ color: '#cfe3f2', transparent: true, opacity: 0.6 }), -1.2, -2.2, 2.2));
      g.add(box(2.2, 2.4, 2.4, MAT.vblue, -1.2, 1.2, 2.2));
      g.add(cyl(1.0, 0.4, MAT.white, 1.4, 2.4, 1.6, 'z')); g.add(label('6 bar', 1.4, 0.5, 1.4, 2.4, 1.81, { size: 60 }));
      screw(g, '1', 1.4, -1.4, 0.6, false, 'p');
      g.add(label(tag, 2, 0.7, 1.2, -3.6, 0.61, { size: 70 }));
      return { w: 5, h: 9 };
    },
    v32(g, tag, p) {
      g.add(box(5, 3.2, 2.6, MAT.vblue, 0, 0, 1.3));
      screw(g, '2', -0.6, 0.85, 2.6, false, 'p'); screw(g, '1', -0.6, -0.85, 2.6, true, 'p');
      g.add(cyl(0.35, 1, MAT.brass, 1.2, -1.9, 1.3));
      const m = p.mando || 'pulsador';
      valveActuator(g, m, -2.5, -1, 1.3); valveActuator(g, 'muelle', 2.5, 1, 1.3);
      if (m === 'piloto') screw(g, '12', -3.0, -0.1, 2.3, true, 'p');
      g.add(label(tag, 1.6, 0.6, 1.2, 0.6, 2.61, { size: 70, fg: '#fff' }));
      return { w: 9, h: 4.2 };
    },
    v52(g, tag, p) {
      g.add(box(7, 3.2, 2.6, MAT.vblue, 0, 0, 1.3));
      screw(g, '4', -1.4, 0.85, 2.6, false, 'p'); screw(g, '2', 1.4, 0.85, 2.6, false, 'p'); screw(g, '1', 0, -0.85, 2.6, true, 'p');
      g.add(cyl(0.35, 1, MAT.brass, -1.4, -1.9, 1.3)); g.add(cyl(0.35, 1, MAT.brass, 1.4, -1.9, 1.3));
      const m = p.mando || 'piloto';
      const l = { 'biestable-piloto': 'piloto', 'biestable-solenoide': 'solenoide' }[m] || m;
      const r = m === 'biestable-piloto' ? 'piloto' : m === 'biestable-solenoide' ? 'solenoide' : 'muelle';
      valveActuator(g, l, -3.5, -1, 1.3); valveActuator(g, r, 3.5, 1, 1.3);
      if (l === 'piloto') screw(g, '14', -4.0, -0.1, 2.3, true, 'p');
      if (r === 'piloto') screw(g, '12', 4.0, -0.1, 2.3, true, 'p');
      g.add(label(tag, 1.6, 0.6, 0, 0.6, 2.61, { size: 70, fg: '#fff' }));
      return { w: 12, h: 4.2 };
    },
    vor(g, tag) { g.add(box(3.4, 2.4, 2, MAT.alu, 0, 0, 1)); screw(g, '2', 0, 0.5, 2, false, 'p'); screw(g, 'X', -1.1, -0.5, 2, true, 'p'); screw(g, 'Y', 1.1, -0.5, 2, true, 'p'); g.add(label(tag + ' O', 1.6, 0.5, -1.0, 0.9, 2.01, { size: 60 })); return { w: 3.4, h: 3.4 }; },
    vand(g, tag) { g.add(box(3.4, 2.4, 2, mat('#9aa1a7'), 0, 0, 1)); screw(g, '2', 0, 0.5, 2, false, 'p'); screw(g, 'X', -1.1, -0.5, 2, true, 'p'); screw(g, 'Y', 1.1, -0.5, 2, true, 'p'); g.add(label(tag + ' Y', 1.6, 0.5, -1.0, 0.9, 2.01, { size: 60 })); return { w: 3.4, h: 3.4 }; },
    vrc(g, tag) { g.add(box(2, 3.6, 2, MAT.alu, 0, 0, 1)); const kn = cyl(0.6, 0.8, MAT.dark, 0.9, 0, 1.3, 'x'); kn.add(box(0.85, 0.12, 1.25, mat('#f2c200'), 0, 0, 0)); g.add(kn); g.userData.knob = kn; screw(g, '2', 0, 1.0, 2, false, 'p'); screw(g, '1', 0, -1.0, 2, true, 'p'); g.add(label(tag, 1.4, 0.5, 0, 1.9, 0.1, { size: 60 })); return { w: 3, h: 4.6 }; },
    pdist(g, tag, p) { // línea de presión: regleta de aluminio con n tomas unidas por dentro
      const n = +((p && p.tomas) || 8), L = n * 1.3 + 0.2;
      g.add(box(L, 1.8, 1.6, MAT.alu, 0, 0, 0.8));
      g.add(box(L, 0.18, 0.05, mat('#2f6fbf'), 0, 0.72, 1.62));
      for (let i = 0; i < n; i++) screw(g, String(i + 1), -L / 2 + 0.75 + i * 1.3, -0.1, 1.6, true, 'p');
      return { w: L + 0.4, h: 2.6 };
    },
    mano: (g, tag) => gauge(g, tag, 'p', 10),
    manoh: (g, tag) => gauge(g, tag, 'h', 100),
    cse: (g, tag) => cylinder(g, tag, false, 'p'),
    cda: (g, tag) => cylinder(g, tag, true, 'p'),
    hcd: (g, tag) => cylinder(g, tag, true, 'h'),
    // ----- producción y tratamiento del aire -----
    comp: (g, tag) => compressor(g, tag, false),
    compv: (g, tag) => compressor(g, tag, true),
    frl(g, tag) {
      g.add(box(3.2, 3.4, 2.6, MAT.alu, 0, 1.2, 1.3));
      g.add(cyl(1.0, 2.6, new T.MeshStandardMaterial({ color: '#cfe3f2', transparent: true, opacity: 0.55 }), 0, -1.8, 1.3));
      g.add(cyl(0.7, 1.0, MAT.dark, 0, 3.4, 1.3));
      const rim = cyl(0.95, 0.4, MAT.dark, 1.9, 1.6, 1.6, 'z'); g.add(rim);
      { const fc = new T.Mesh(new T.CircleGeometry(0.8, 24), MAT.white); fc.position.set(1.9, 1.6, 1.81); g.add(fc); }
      const nd = new T.Group(); nd.position.set(1.9, 1.6, 1.85); nd.add(box(0.06, 0.7, 0.03, mat('#d22d2d'), 0, 0.3, 0)); g.add(nd);
      nd.rotation.z = 135 * Math.PI / 180; g.userData.needle = nd; g.userData.gaugeFull = 10;
      screw(g, '2', -0.8, 2.2, 2.6, false, 'p'); screw(g, '1', -0.8, 0.2, 2.6, true, 'p');
      g.add(label(tag + ' FRL', 2.2, 0.55, 0, -3.6, 0.1, { size: 60 }));
      return { w: 4.4, h: 8 };
    },
    fr: (g, tag) => airUnit(g, tag, 'FR', '#3b6ea8', true),
    dep_v(g, tag) {
      g.add(cyl(1.6, 6, mat('#5b7fa3', { metalness: 0.3 }), 0, 0, 1.8)); { const e = new T.Mesh(new T.SphereGeometry(1.6, 20, 12), mat('#5b7fa3', { metalness: 0.3 })); e.position.set(0, 3, 1.8); g.add(e); }
      { const e = new T.Mesh(new T.SphereGeometry(1.6, 20, 12), mat('#5b7fa3', { metalness: 0.3 })); e.position.set(0, -3, 1.8); g.add(e); }
      screw(g, '2', 0, 2.2, 3.4, false, 'p'); screw(g, '1', 0, -2.2, 3.4, true, 'p');
      g.add(label(tag, 1.6, 0.6, 0, 0, 3.42, { size: 70, fg: '#fff', bg: '#5b7fa3' }));
      return { w: 3.6, h: 9.4 };
    },
    dep_h(g, tag) {
      const m = mat('#5b7fa3', { metalness: 0.3 });
      g.add(cyl(1.6, 6, m, 0, 0, 1.8, 'x')); [-3, 3].forEach(x => { const e = new T.Mesh(new T.SphereGeometry(1.6, 20, 12), m); e.position.set(x, 0, 1.8); g.add(e); });
      screw(g, '2', 1.2, 0.6, 3.4, false, 'p'); screw(g, '1', -1.2, 0.6, 3.4, false, 'p');
      g.add(label(tag, 1.6, 0.6, 0, -0.6, 3.42, { size: 70, fg: '#fff', bg: '#5b7fa3' }));
      return { w: 9.6, h: 3.6 };
    },
    filtro: (g, tag) => airUnit(g, tag, 'F', '#8f959a', true),
    filtro_pm: (g, tag) => airUnit(g, tag, 'F', '#8f959a', true, 'm'),
    filtro_pa: (g, tag) => airUnit(g, tag, 'F', '#8f959a', true, 'a'),
    sep_m: (g, tag) => airUnit(g, tag, 'H₂O', '#6c8ead', true, 'm'),
    sep_a: (g, tag) => airUnit(g, tag, 'H₂O', '#6c8ead', true, 'a'),
    lubric: (g, tag) => airUnit(g, tag, 'L', '#c7a84a', true),
    enfri(g, tag) {
      g.add(box(4, 4, 2.2, MAT.alu, 0, 0, 1.1));
      for (let i = 0; i < 9; i++) g.add(box(0.12, 3.6, 0.3, MAT.dark, -1.7 + i * 0.42, 0, 2.35));
      screw(g, '2', 0, 2.6, 1.6, false, 'p'); screw(g, '1', 0, -2.6, 1.6, true, 'p');
      g.add(box(1.2, 1.4, 1.6, MAT.alu, 0, 2.6, 0.8)); g.add(box(1.2, 1.4, 1.6, MAT.alu, 0, -2.6, 0.8));
      g.add(label(tag, 1.6, 0.5, -2.8, 0, 0.1, { size: 60 }));
      return { w: 6.4, h: 7.2 };
    },
    secador: (g, tag) => airUnit(g, tag, 'SEC', '#4c6f8f', false),
    // ----- actuadores -----
    cse_r: (g, tag) => cylinder(g, tag, 'r', 'p'),
    cguia(g, tag) {
      const r = cylinder(g, tag, true, 'p'), rod = g.userData.rod;
      g.add(box(3.2, 4.4, 1.4, MAT.alu, -2 + 5.6, 0, 0.9));
      [-1.6, 1.6].forEach(y => rod.add(cyl(0.3, 9, MAT.chrome, -3.5, y, -0.4, 'x')));
      rod.add(box(0.7, 4.4, 3.2, MAT.dark, 1.2, 0, -0.2)); rod.userData.hw = 2.3;
      return r;
    },
    csv(g, tag) {
      g.add(cyl(1.0, 18, MAT.alu, 0, 0, 1.3, 'x'));
      g.add(box(1.2, 2.6, 2.6, MAT.dark, -9.4, 0, 1.3)); g.add(box(1.2, 2.6, 2.6, MAT.dark, 9.4, 0, 1.3));
      const car = new T.Group(); car.position.set(-4, 0, 1.3); g.add(car);
      car.add(box(3.4, 2.8, 3, mat('#3b6ea8'), 0, 0, 0.2)); car.add(box(3.6, 3.2, 0.3, MAT.alu, 0, 0, 1.85));
      g.userData.rod = car; car.userData.tip = 1.8; car.userData.hw = 1.5;
      screw(g, 'A', -9.4, 0, 2.6, false, 'p'); screw(g, 'B', 9.4, 0, 2.6, false, 'p');
      g.add(label(tag, 2, 0.8, 0, -2.2, 0.05, { size: 70 }));
      return { w: 20.4, h: 4.4 };
    },
    cmp(g, tag) {
      const R = 1.3, body = MAT.alu;
      g.add(cyl(R, 7, body, -10.5, 0, R + 0.3, 'x')); g.add(cyl(R, 9, body, -1, 0, R + 0.3, 'x'));
      [-14.5, -6.5, 4.0].forEach(x => g.add(box(1.0, R * 2 + 0.4, R * 2 + 0.4, MAT.dark, x, 0, R + 0.3)));
      const rod = new T.Group(); rod.position.set(4.0, 0, R + 0.3); g.add(rod);
      rod.add(cyl(0.4, 9, MAT.chrome, -3.5, 0, 0, 'x')); rod.add(cyl(0.7, 0.8, MAT.dark, 1.2, 0, 0, 'x'));
      g.userData.rod = rod; rod.userData.tip = 1.6; rod.userData.hw = 0.8;
      screw(g, 'A2', -13.2, 0, R * 2 + 0.6, false, 'p'); screw(g, 'B2', -7.8, 0, R * 2 + 0.6, false, 'p');
      screw(g, 'A1', -5.0, 0, R * 2 + 0.6, false, 'p'); screw(g, 'B1', 2.6, 0, R * 2 + 0.6, false, 'p');
      g.add(label(tag, 2, 0.8, -4, -R - 0.9, 0.05, { size: 70 }));
      return { w: 24, h: 4.4 };
    },
    semig(g, tag) {
      g.add(box(5, 3.4, 2.4, mat('#5d6b76'), 0, 0, 1.2));
      const rot = new T.Group(); rot.position.set(0, 0, 2.4); g.add(rot);
      rot.add(cyl(0.9, 0.6, MAT.dark, 0, 0, 0.3, 'z')); rot.add(box(3.4, 0.6, 0.3, MAT.orange, 1.6, 0, 0.7));
      g.userData.rot = rot;
      screw(g, 'A', -1.8, -1.0, 2.4, true, 'p'); screw(g, 'B', 1.8, -1.0, 2.4, true, 'p');
      g.add(label(tag, 1.6, 0.55, 0, 2.2, 0.05, { size: 70 }));
      return { w: 8, h: 5.4 };
    },
    motp(g, tag) {
      g.add(cyl(1.6, 4, mat('#3b6ea8'), -1, 0, 1.8, 'x')); g.add(box(1.2, 3.4, 3.4, MAT.dark, -3.4, 0, 1.8));
      const sp = new T.Group(); sp.position.set(1.0, 0, 1.8); g.add(sp);
      sp.add(cyl(0.3, 2.4, MAT.chrome, 1.2, 0, 0, 'x')); sp.add(box(0.3, 1.4, 0.3, MAT.orange, 2.2, 0, 0)); g.userData.spin = sp;
      screw(g, '1', -2, 0, 3.4, false, 'p'); screw(g, '2', 0, 0, 3.4, false, 'p');
      g.add(label(tag, 1.6, 0.55, -1, -2.2, 0.05, { size: 70 }));
      return { w: 9, h: 4.4 };
    },
    tobera(g, tag) {
      g.add(box(2.4, 4, 1.8, MAT.alu, 0, 0, 0.9));
      g.add(cyl(0.6, 2.2, MAT.dark, 2.2, -0.6, 0.9, 'x'));
      screw(g, 'V', 0, 1.1, 1.8, false, 'p'); screw(g, '1', 0, -1.1, 1.8, true, 'p');
      g.add(label(tag, 1.4, 0.5, 0, 2.4, 0.05, { size: 60 }));
      return { w: 5.4, h: 5 };
    },
    ventosa(g, tag) {
      g.add(box(1.6, 1.6, 1.4, MAT.brass, 0, 1.4, 0.7)); screw(g, '1', 0, 1.4, 1.4, false, 'p');
      const cup = new T.Mesh(new T.CylinderGeometry(0.5, 1.5, 1.0, 24), mat('#2f3337', { roughness: 0.9 })); cup.position.set(0, -0.6, 0.8); g.add(cup);
      const pc = box(4, 0.5, 3, mat('#d9a441'), 0, -1.4, 1.5); pc.visible = false; g.add(pc); g.userData.hold = pc;
      g.add(label(tag, 1.4, 0.5, 0, 2.8, 0.05, { size: 60 }));
      return { w: 4.2, h: 5.4 };
    },
    src_h(g, tag) {
      g.add(box(10, 6, 5, mat('#4c5a66'), 0, -1.5, 2.5));
      g.add(cyl(1.6, 4, mat('#3f6e8f'), -1.5, 3, 2.5, 'x'));
      g.add(box(2.4, 2.4, 2, MAT.dark, 2.2, 2.6, 2.5));
      screw(g, 'P', -2, -0.6, 5, false, 'h'); screw(g, 'T', 2, -0.6, 5, false, 'h');
      g.add(label(tag + ' · grupo hidráulico', 6, 0.8, 0, -3.2, 5.01, { size: 54, fg: '#fff', pw: 512 }));
      return { w: 10, h: 9 };
    },
    v42: (g, tag, p) => hvalve(g, tag, p, false),
    v43: (g, tag, p) => hvalve(g, tag, p, true),
    hcv(g, tag) { g.add(box(2.2, 3.6, 2.2, MAT.alu, 0, 0, 1.1)); screw(g, '2', 0, 1.0, 2.2, false, 'h'); screw(g, '1', 0, -1.0, 2.2, true, 'h'); g.add(label(tag, 1.4, 0.5, 0, 0, 2.21, { size: 60 })); return { w: 2.2, h: 4.6 }; },
    hlp(g, tag) { g.add(box(2.6, 3.6, 2.6, MAT.hred, 0, 0, 1.3)); g.add(cyl(0.5, 1.6, MAT.dark, 0, 2.4, 1.3)); screw(g, 'T', -0.6, 0.8, 2.6, false, 'h'); screw(g, 'P', -0.6, -1.0, 2.6, true, 'h'); g.add(label(tag, 1.2, 0.5, 0.7, 0, 2.61, { size: 60, fg: '#fff' })); return { w: 2.6, h: 6 }; }
  };
  // ---------- ABB Sentry USR10 a partir del modelo CAD del fabricante (mm → cm) ----------
  let usrGeos = null;
  function usrGeometries() {
    if (usrGeos) return usrGeos;
    const M = S.USR10_CAD; if (!M) return (usrGeos = []);
    const parts = M.parts.map(p => {
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p.p, 3)); geo.setIndex(p.f);
      const g2 = geo.toNonIndexed(), ntri = p.f.length / 3, c = new Float32Array(ntri * 9), cmap = {};
      for (let i = 0; i < p.cf.length; i += 2) cmap[p.cf[i]] = p.cf[i + 1];
      const base = p.c[0] + p.c[1] + p.c[2] === 0 ? [0.11, 0.12, 0.13] : p.c.map(v => v / 255);
      for (let t = 0; t < ntri; t++) {
        let cc = base; if (cmap[t] != null) { const v = p.cols[cmap[t]]; cc = [(v & 255) / 255, (v >> 8 & 255) / 255, (v >> 16 & 255) / 255]; }
        for (let k = 0; k < 3; k++) c.set(cc, t * 9 + k * 3);
      }
      g2.setAttribute('color', new T.BufferAttribute(c, 3)); g2.computeVertexNormals(); return g2;
    });
    usrGeos = M.inst.map(a => {
      const R = a.slice(1, 10), t = a.slice(10, 13), m = new T.Matrix4();
      m.set(R[0], R[3], R[6], t[0], R[1], R[4], R[7], t[1], R[2], R[5], R[8], t[2], 0, 0, 0, 1);
      return { geo: parts[a[0]], m };
    });
    return usrGeos;
  }
  const USR_MAT = mat('#ffffff', { vertexColors: true, roughness: 0.6 });
  // bornes tal y como están impresos en el aparato (de izquierda a derecha)
  const USR_TERMS = [['13', 'A1', 'A2', '23', 1, 'r'], ['33', 'X4', 'X1', '41', 1, 'f'], ['34', 'T1', 'R1', '42', -1, 'f'], ['14', 'T2', 'R2', '24', -1, 'r']];
  function usr10(g, tag) {
    const body = new T.Group(); body.scale.setScalar(0.1); body.position.z = 0.67; g.add(body);
    const geos = usrGeometries();
    if (geos.length) geos.forEach(({ geo, m }) => { const o = new T.Mesh(geo, USR_MAT); o.applyMatrix4(m); body.add(o); });
    else g.add(box(2.25, 11, 12, mat('#d6d12e'), 0, 0, 6.67));
    USR_TERMS.forEach(([a, b, c, d, sy, row]) => [a, b, c, d].forEach((t, i) => {
      const x = -0.75 + i * 0.5, y = 5.6 * sy, z = row === 'f' ? 8.87 : 6.47;
      const s = cyl(0.19, 0.14, MAT.screw.clone(), x, y + 0.05 * sy, z); s.rotation.x = sy > 0 ? -0.5 : Math.PI + 0.5;
      s.add(box(0.3, 0.05, 0.05, MAT.dark, 0, 0.075, 0));
      s.userData = { screw: t }; g.add(s); g.userData.screws[t] = s;
      const l = label(t, 0.46, 0.26, x, y + 0.42 * sy, z + 0.25, { size: 92, fg: '#1b1e21', bg: '#f1f3f5', pw: 160, ph: 90 });
      l.rotation.x = sy > 0 ? -0.9 : 0.9; g.add(l);
    }));
    // pantalla de 3 cifras, botones ▲ y SEL, y los LED CH1 / MODE / CH2
    const can = document.createElement('canvas'); can.width = 192; can.height = 96;
    const tex = new T.CanvasTexture(can);
    const disp = new T.Mesh(new T.PlaneGeometry(1.7, 0.85), new T.MeshBasicMaterial({ map: tex })); disp.position.set(0, 3.55, 12.04); g.add(disp);
    g.userData.usrDisp = { can, tex, last: null };
    g.add(label('ABB Sentry USR10', 1.7, 0.28, 0, 2.55, 12.04, { size: 48, pw: 384, ph: 60, fg: '#e9ecef' }));
    g.add(label(tag, 1.2, 0.42, 0, -4.2, 12.04, { size: 76, fg: '#1b1e21' }));
    const btn = (kind, y, txt) => {
      const b = cyl(0.3, 0.22, mat('#3a3f44'), 0, y, 12.1, 'z'); b.userData.usrBtn = kind; g.add(b);
      g.add(label(txt, 0.7, 0.36, 0.72, y, 12.04, { size: 72, fg: '#1b1e21' })); return b;
    };
    g.userData.usrBtns = { inc: btn('inc', 0.7, '▲'), sel: btn('sel', -0.65, 'SEL') };
    g.userData.usrLeds = ['CH1', 'MODE', 'CH2'].map((n, i) => {
      const y = [-1.97, -2.65, -3.32][i];
      const l = cyl(0.17, 0.1, mat('#15171a', { emissive: '#2bd94a', emissiveIntensity: 0 }), -0.5, y, 12.08, 'z'); g.add(l);
      g.add(label(n, 0.85, 0.3, 0.42, y, 12.09, { size: 56, fg: '#1b1e21', bg: '#d6d12e', pw: 192, ph: 64 })); return l;
    });
    return { w: 2.25, h: 12 };
  }
  function drawUsrDisplay(u, d, now) {
    const D = u.usrDisp, on = !(d.blink && Math.floor(now * 2.5) % 2), key = JSON.stringify([d.text, on, d.cur, d.label]);
    if (D.last === key) return; D.last = key;
    const g = D.can.getContext('2d'); g.fillStyle = '#16191b'; g.fillRect(0, 0, 192, 96);
    if (d.text && on) {
      g.font = '700 58px "DejaVu Sans Mono", Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = '#ff3020'; g.shadowBlur = 10; g.fillStyle = '#ff4a30'; g.fillText(d.text, 96, 52);
    }
    if (d.label) { g.shadowBlur = 0; g.font = '600 15px Arial, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#9aa3ab'; g.fillText(S.tr(d.label), 6, 12); }
    if (d.cur >= 0) { g.shadowBlur = 0; g.fillStyle = '#ff4a30'; g.fillRect(96 + (d.cur - 1) * 37 - 15, 84, 30, 6); }
    D.tex.needsUpdate = true;
  }
  // manómetro de esfera: la aguja (userData.needle) gira con la presión
  function gauge(g, tag, kind, full) {
    g.add(box(1.2, 1.2, 1.4, MAT.brass, 0, -2.1, 0.7));
    screw(g, '1', 0, -2.1, 1.4, true, kind);
    const rim = cyl(1.55, 0.6, MAT.dark, 0, 0.4, 1.6, 'z'); g.add(rim);
    const can = document.createElement('canvas'); can.width = can.height = 256; const c = can.getContext('2d');
    c.fillStyle = '#f7f7f2'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill();
    c.strokeStyle = '#222'; c.fillStyle = '#222'; c.lineWidth = 4; c.textAlign = 'center'; c.font = 'bold 26px sans-serif';
    for (let i = 0; i <= 10; i++) { const a = (-135 + 27 * i) * Math.PI / 180, s = Math.sin(a), k = -Math.cos(a); c.beginPath(); c.moveTo(128 + 100 * s, 128 + 100 * k); c.lineTo(128 + 116 * s, 128 + 116 * k); c.stroke(); if (i % 2 === 0) c.fillText(String(full * i / 10), 128 + 78 * s, 128 + 78 * k + 9); }
    c.font = 'bold 24px sans-serif'; c.fillText('bar', 128, 190);
    const face = new T.Mesh(new T.CircleGeometry(1.4, 40), new T.MeshBasicMaterial({ map: new T.CanvasTexture(can) })); face.position.set(0, 0.4, 1.92); g.add(face);
    const nd = new T.Group(); nd.position.set(0, 0.4, 1.96); nd.add(box(0.08, 1.15, 0.04, mat('#d22d2d'), 0, 0.5, 0)); nd.add(cyl(0.12, 0.06, MAT.dark, 0, 0, 0.02, 'z')); g.add(nd);
    nd.rotation.z = 135 * Math.PI / 180; g.userData.needle = nd; g.userData.gaugeFull = full;
    g.add(label(tag, 1.4, 0.55, 0, 2.4, 0.1, { size: 70 }));
    return { w: 3.4, h: 5.2 };
  }
  function screwSmall(g, term, x, y, z, below) {
    const s = cyl(0.22, 0.2, MAT.screw.clone(), x, y, z + 0.1, 'z'); s.add(box(0.34, 0.05, 0.06, MAT.dark, 0, 0.1, 0));
    s.userData = { screw: term }; g.add(s); g.userData.screws[term] = s;
  }
  function rcdTest(g, x) {
    const b = box(0.7, 0.7, 0.5, mat('#f2b705'), x, -1.6, 7.4); g.add(b);
    g.add(label('T', 0.5, 0.5, x, -1.6, 7.66, { size: 80 })); g.add(label('IΔ 30mA', 2.2, 0.5, -0.4, -2.4, 6.76, { size: 54, pw: 384 }));
  }
  // sensor cilíndrico M18 con su caja de conexión (BN +, BU −, BK salida)
  function sensorBody(g, tag, kind) {
    g.add(box(4.2, 3.2, 1.6, MAT.dark, 0, -1.2, 0.8));
    const col = kind === 'fe' ? '#7a7f84' : kind === 'in' ? '#b08d3c' : '#5c6bc0';
    if (kind === 'fe') { g.add(box(2.4, 2.6, 2.6, mat('#495057'), 0, 1.8, 1.3)); g.add(box(1.6, 1.6, 0.2, mat('#1b1e21', { metalness: 0.4, roughness: 0.1 }), 0, 1.8, 2.65)); }
    else { g.add(cyl(0.9, 3.2, mat(col, { metalness: 0.7, roughness: 0.3 }), 0, 2.2, 1.0)); g.add(cyl(0.95, 0.4, mat('#2b8a3e'), 0, 3.9, 1.0)); }
    const led = box(0.45, 0.3, 0.1, mat('#333', { emissive: '#ffb000', emissiveIntensity: 0 }), 1.4, -0.2, 1.65); g.add(led); g.userData.led = led;
    [['BN', '#7a4a24'], ['BU', '#1f6fd1'], ['BK', '#1d1f21']].forEach(([t, c], i) => { screw(g, t, -1.3 + i * 1.3, -1.9, 1.6, true); g.add(box(0.5, 0.2, 0.05, mat(c), -1.3 + i * 1.3, -1.25, 1.62)); });
    g.add(label(tag, 1.6, 0.55, -0.9, -0.35, 1.61, { size: 76, fg: '#f1f3f5' }));
    return { w: 4.2, h: 6.4 };
  }
  // unidades de tratamiento del aire: cuerpo con vaso, purga (m: manual, a: automática) y tomas 1 (abajo) y 2 (arriba)
  function airUnit(g, tag, txt, col, bowl, drain) {
    g.add(box(2.6, 2.6, 2.4, mat(col), 0, 1.0, 1.2));
    if (bowl) g.add(cyl(0.9, 2.4, new T.MeshStandardMaterial({ color: '#cfe3f2', transparent: true, opacity: 0.55 }), 0, -1.5, 1.2));
    else g.add(cyl(0.9, 2.4, mat(col), 0, -1.5, 1.2));
    if (drain === 'm') g.add(box(0.5, 0.7, 0.5, MAT.brass, 0, -3.0, 1.2));
    if (drain === 'a') g.add(cyl(0.5, 0.8, MAT.dark, 0, -3.0, 1.2));
    screw(g, '2', -0.6, 1.7, 2.4, false, 'p'); screw(g, '1', -0.6, 0.3, 2.4, true, 'p');
    g.add(label(txt, 1.0, 0.5, 0.75, 1.0, 2.41, { size: 60, fg: '#fff', bg: col }));
    g.add(label(tag, 1.6, 0.5, 0, 2.6, 0.05, { size: 60 }));
    return { w: 3.4, h: 7 };
  }
  function compressor(g, tag, adj) {
    g.add(box(8, 5, 0.6, MAT.alu, 0, 0, 0.3));
    g.add(cyl(1.6, 6, mat('#c0392b', { metalness: 0.3 }), 0, -0.8, 2.2, 'x'));
    g.add(box(2.4, 2.2, 2.2, MAT.dark, -1.8, 1.4, 4.0)); g.add(cyl(0.9, 1.6, mat('#5d6b76'), 1.4, 1.4, 4.0, 'x'));
    if (adj) { const k = cyl(0.45, 0.5, mat('#f2c200'), 3.2, 1.6, 1.2, 'z'); g.add(k); }
    screw(g, '1', 3.2, -1.8, 0.6, true, 'p');
    g.add(label(tag + (adj ? ' ⇗' : ''), 2.2, 0.7, -2.4, -2.0, 0.61, { size: 70 }));
    return { w: 8, h: 5 };
  }
  function cylinder(g, tag, double, dom) {
    const R = dom === 'h' ? 1.7 : 1.3, L = 14, body = dom === 'h' ? MAT.hred : MAT.alu;
    g.add(cyl(R, L, body, -2, 0, R + 0.3, 'x'));
    g.add(box(1.2, R * 2 + 0.4, R * 2 + 0.4, MAT.dark, -2 - L / 2, 0, R + 0.3)); g.add(box(1.2, R * 2 + 0.4, R * 2 + 0.4, MAT.dark, -2 + L / 2, 0, R + 0.3));
    const rod = new T.Group(); rod.position.set(-2 + L / 2, 0, R + 0.3); g.add(rod);
    rod.add(cyl(dom === 'h' ? 0.55 : 0.4, 9, MAT.chrome, -3.5 + 0.0, 0, 0, 'x')); rod.add(cyl(0.7, 0.8, MAT.dark, 1.2, 0, 0, 'x'));
    g.userData.rod = rod; rod.userData.tip = 1.6; rod.userData.hw = 0.8;
    if (double !== 'r') screw(g, 'A', -2 - L / 2 + 1.6, 0, R * 2 + 0.6, false, dom);
    if (double) screw(g, 'B', -2 + L / 2 - 1.6, 0, R * 2 + 0.6, false, dom);
    g.add(label(tag, 2, 0.8, -2, -R - 0.9, 0.05, { size: 70 }));
    return { w: 20, h: 4.4 };
  }
  function hvalve(g, tag, p, three) {
    const w = three ? 6 : 5;
    g.add(box(w, 4, 3, mat('#5d6b76'), 0, 0, 1.5));
    screw(g, 'A', -0.9, 1.1, 3, false, 'h'); screw(g, 'B', 0.9, 1.1, 3, false, 'h'); screw(g, 'P', -0.9, -1.1, 3, true, 'h'); screw(g, 'T', 0.9, -1.1, 3, true, 'h');
    if (p.mando === 'solenoide') { solenoid(g, -1, -w / 2 - 1.2, 1.5); if (three) solenoid(g, 1, w / 2 + 1.2, 1.5); else valveActuator(g, 'muelle', w / 2, 1, 1.5); }
    else { valveActuator(g, 'palanca', -w / 2 - 0.2, -1, 1.5); valveActuator(g, 'muelle', w / 2, 1, 1.5); }
    g.add(label(tag, 1.6, 0.6, 0, 0, 3.01, { size: 70, fg: '#fff' }));
    return { w: w + 5, h: 6 };
  }

  // ---------- escena ----------
  // ---------- canaletas ----------
  const DUCT_W = 2.5, DUCT_D = 3.5;
  // canaletas del armario: arriba y abajo, a los dos lados y entre las filas de carriles
  const FIXED_DUCTS = [
    { id: 'fix1', x0: -29, y0: 21.2, x1: 29, y1: 21.2, w: 3.4, d: 4 }, { id: 'fix2', x0: -29, y0: -21.2, x1: 29, y1: -21.2, w: 3.4, d: 4 },
    { id: 'fixL', x0: -27.75, y0: -19.5, x1: -27.75, y1: 19.5, w: DUCT_W, d: DUCT_D }, { id: 'fixR', x0: 27.75, y0: -19.5, x1: 27.75, y1: 19.5, w: DUCT_W, d: DUCT_D },
    { id: 'fixH1', x0: -26.5, y0: 7, x1: 26.5, y1: 7, w: DUCT_W, d: DUCT_D }, { id: 'fixH2', x0: -26.5, y0: -7, x1: 26.5, y1: -7, w: DUCT_W, d: DUCT_D }
  ].map(d => Object.assign(d, { fixed: true }));
  const sameDuct = (a, b) => ['x0', 'x1', 'y0', 'y1'].every(k => Math.abs(a[k] - b[k]) < 0.01);
  let ductGroup = null, ductPrev = null;
  const allDucts = () => FIXED_DUCTS.concat((S.asm.ducts || []).map(d => Object.assign({ w: DUCT_W, d: DUCT_D }, d)));
  function ductMesh(d, sel, ghost) {
    const g = new T.Group(), hz = d.y0 === d.y1, L = hz ? d.x1 - d.x0 : d.y1 - d.y0;
    const m = ghost ? new T.MeshStandardMaterial({ color: '#ff8a1f', transparent: true, opacity: 0.45 }) : mat(sel ? '#c98a3a' : '#80878d', { roughness: 0.8 });
    const along = (a, c) => hz ? [a, c] : [c, a];
    const base = box(...(hz ? [L, d.w] : [d.w, L]), 0.25, m, (d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2, 0.125); g.add(base);
    if (!ghost) {
      // paredes ranuradas (peine) como en una canaleta real
      const n = Math.max(2, Math.floor(L / 0.9)), fg = new T.BoxGeometry(...(hz ? [0.5, 0.18] : [0.18, 0.5]), d.d - 0.25);
      const im = new T.InstancedMesh(fg, m, n * 2), M = new T.Matrix4();
      for (let i = 0; i < n; i++) [-1, 1].forEach((sd, j) => {
        const t = (hz ? d.x0 : d.y0) + 0.45 + i * (L - 0.9) / (n - 1), c = (hz ? d.y0 : d.x0) + sd * (d.w / 2 - 0.09);
        const [x, y] = along(t, c); M.makeTranslation(x, y, 0.25 + (d.d - 0.25) / 2); im.setMatrixAt(i * 2 + j, M);
      });
      g.add(im);
    }
    if (!ghost && S.asm.covered) {
      // tapa de la canaleta
      g.add(box(...(hz ? [L + 0.1, d.w + 0.12] : [d.w + 0.12, L + 0.1]), 0.22, mat(sel ? '#c98a3a' : '#9aa1a7', { roughness: 0.7 }), (d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2, d.d + 0.11));
    }
    g.traverse(o => { o.userData.duct = d.id; if (d.fixed) o.userData.fixedDuct = true; });
    return g;
  }
  function buildDucts() {
    if (!ductGroup) return;
    ductGroup.children.slice().forEach(c => { ductGroup.remove(c); c.traverse(o => o.geometry && o.geometry.dispose()); });
    allDucts().forEach(d => ductGroup.add(ductMesh(d, m3.selDuct === d.id)));
  }
  m3.buildDucts = () => { buildDucts(); rebuildConns(); };
  const snapH = v => Math.round(v * 2) / 2;
  function ductFrom(a, b) {
    const clampX = x => Math.max(PANEL.x0 + 1, Math.min(PANEL.x1 - 1, x)), clampY = y => Math.max(PANEL.y0 + 1, Math.min(PANEL.y1 - 1, y));
    const ax = clampX(snapH(a.x)), ay = clampY(snapH(a.y)), bx = clampX(snapH(b.x)), by = clampY(snapH(b.y));
    return Math.abs(bx - ax) >= Math.abs(by - ay) ? { x0: Math.min(ax, bx), x1: Math.max(ax, bx), y0: ay, y1: ay } : { x0: ax, x1: ax, y0: Math.min(ay, by), y1: Math.max(ay, by) };
  }
  function ductPreview(d) {
    if (ductPrev) { world.remove(ductPrev); ductPrev.traverse(o => o.geometry && o.geometry.dispose()); ductPrev = null; }
    if (!d) return;
    ductPrev = ductMesh(Object.assign({ id: 'prev', w: DUCT_W, d: DUCT_D }, d, d.x0 === d.x1 && d.y0 === d.y1 ? { x1: d.x0 + 0.5 } : {}), false, true); world.add(ductPrev);
  }
  m3.setDuctMode = on => {
    if (on && S.asm.covered) { S.toast('Quita las tapas para añadir canaletas.'); on = false; }
    m3.ductMode = on; m3.ductStart = null; ductPreview(null);
    const b = document.getElementById('btnDuct'); if (b) b.setAttribute('aria-pressed', on);
    if (on) { if (m3.mode !== 'mount') m3.setMode('mount'); S.toast('Canaleta: haz clic donde empieza y otra vez donde acaba (horizontal o vertical). Esc para terminar.'); }
    if (renderer && renderer.xr.isPresenting) setTimeout(drawMenu);
  };
  m3.addDuct = d => { S.asm.ducts = S.asm.ducts || []; const id = 'd' + Math.random().toString(36).slice(2, 8); S.asm.ducts.push(Object.assign({ id }, d)); buildDucts(); rebuildConns(); S.emit('asm'); m3.renderSide(); return id; };
  m3.deleteDuct = id => { S.asm.ducts = (S.asm.ducts || []).filter(d => d.id !== id); if (m3.selDuct === id) m3.selDuct = null; buildDucts(); rebuildConns(); S.emit('asm'); m3.renderSide(); };
  m3.clearDucts = () => { S.asm.ducts = []; m3.selDuct = null; buildDucts(); rebuildConns(); S.emit('asm'); m3.renderSide(); };
  // tapas: el último paso del montaje
  m3.setCovered = on => {
    S.asm.covered = !!on; m3.selDuct = null; if (on) m3.setDuctMode(false);
    buildDucts(); rebuildConns(); S.emit('asm'); m3.renderSide();
    const b = document.getElementById('btnCover'); if (b) { b.setAttribute('aria-pressed', !!on); b.textContent = S.tr(on ? 'Quitar tapas' : 'Tapar canaletas'); }
    if (renderer && renderer.xr.isPresenting) setTimeout(drawMenu);
  };
  // recorrido de un cable por las canaletas: borne → canaleta más cercana → red de canaletas → borne
  function ductRoute(a, b, idx) {
    const D = allDucts(); if (!D.length) return null;
    if (Math.hypot(a.x - b.x, a.y - b.y) < 5) return null;
    const nodes = [], adj = [], segNodes = D.map(() => []);
    const addNode = (x, y, si) => { const i = nodes.length; nodes.push({ x, y }); adj.push([]); if (si != null) segNodes[si].push(i); return i; };
    const link = (i, j) => { const w = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y); adj[i].push([j, w]); adj[j].push([i, w]); };
    const hz = d => d.y0 === d.y1, cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    D.forEach((d, i) => { addNode(d.x0, d.y0, i); addNode(d.x1, d.y1, i); });
    for (let i = 0; i < D.length; i++) for (let j = i + 1; j < D.length; j++) {
      const p = D[i], q = D[j];
      if (hz(p) !== hz(q)) {
        const h = hz(p) ? p : q, v = hz(p) ? q : p, ih = h === p ? i : j, iv = v === p ? i : j, tx = v.w / 2 + 0.6, ty = h.w / 2 + 0.6;
        if (v.x0 >= h.x0 - tx && v.x0 <= h.x1 + tx && h.y0 >= v.y0 - ty && h.y0 <= v.y1 + ty) link(addNode(cl(v.x0, h.x0, h.x1), h.y0, ih), addNode(v.x0, cl(h.y0, v.y0, v.y1), iv));
      } else {
        const c = hz(p) ? [p.y0, q.y0, p.x0, p.x1, q.x0, q.x1] : [p.x0, q.x0, p.y0, p.y1, q.y0, q.y1];
        if (Math.abs(c[0] - c[1]) < (p.w + q.w) / 2 && Math.max(c[2], c[4]) - Math.min(c[3], c[5]) < 1.5) {
          const pe = [[p.x0, p.y0], [p.x1, p.y1]], qe = [[q.x0, q.y0], [q.x1, q.y1]]; let best = null;
          pe.forEach(u => qe.forEach(v => { const dd = Math.hypot(u[0] - v[0], u[1] - v[1]); if (!best || dd < best[0]) best = [dd, u, v]; }));
          link(addNode(best[1][0], best[1][1], i), addNode(best[2][0], best[2][1], j));
        }
      }
    }
    const entry = P => { let best = null; D.forEach((d, i) => { const x = cl(P.x, d.x0, d.x1), y = cl(P.y, d.y0, d.y1), dd = Math.hypot(P.x - x, P.y - y); if (dd < 14 && (!best || dd < best.dd)) best = { x, y, dd, i, d }; }); return best; };
    const ea = entry(a), eb = entry(b); if (!ea || !eb) return null;
    const na = addNode(ea.x, ea.y, ea.i), nb = addNode(eb.x, eb.y, eb.i);
    segNodes.forEach((list, i) => { const d = D[i], key = n => hz(d) ? nodes[n].x : nodes[n].y; list.sort((m, n) => key(m) - key(n)); for (let k = 1; k < list.length; k++) link(list[k - 1], list[k]); });
    const dist = nodes.map(() => Infinity), prev = nodes.map(() => -1), done = nodes.map(() => false); dist[na] = 0;
    for (;;) {
      let u = -1; dist.forEach((v, i) => { if (!done[i] && v < Infinity && (u < 0 || v < dist[u])) u = i; });
      if (u < 0 || u === nb) break; done[u] = true;
      adj[u].forEach(([v, w]) => { if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; } });
    }
    if (dist[nb] === Infinity) return null;
    const path = []; for (let u = nb; u >= 0; u = prev[u]) path.unshift(nodes[u]);
    const o = ((idx % 5) - 2) * 0.32, lz = 0.6 + (idx % 4) * 0.45;
    const edge = (e, P) => { const dx = P.x - e.x, dy = P.y - e.y, L = Math.hypot(dx, dy) || 1, r = Math.min(L, e.d.w / 2); return new T.Vector3(e.x + dx / L * r, e.y + dy / L * r, e.d.d - 0.45); };
    const pts = [a, a.clone().add(new T.Vector3(0, 0, 0.8)), edge(ea, a)];
    path.forEach(n => pts.push(new T.Vector3(n.x + o, n.y + o, lz)));
    pts.push(edge(eb, b), b.clone().add(new T.Vector3(0, 0, 0.8)), b);
    // quitar puntos repetidos y redondear las esquinas
    const P = pts.filter((p, i) => !i || p.distanceTo(pts[i - 1]) > 0.05), out = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const r1 = Math.min(0.7, P[i].distanceTo(P[i - 1]) / 2), r2 = Math.min(0.7, P[i].distanceTo(P[i + 1]) / 2);
      out.push(P[i].clone().lerp(P[i - 1], r1 / (P[i].distanceTo(P[i - 1]) || 1)), P[i], P[i].clone().lerp(P[i + 1], r2 / (P[i].distanceTo(P[i + 1]) || 1)));
    }
    out.push(P[P.length - 1]);
    return new T.CatmullRomCurve3(out.filter((p, i) => !i || p.distanceTo(out[i - 1]) > 0.02), false, 'centripetal');
  }
  m3._route = (a, b) => { const c = ductRoute(new T.Vector3(a[0], a[1], a[2]), new T.Vector3(b[0], b[1], b[2]), 0); return c && c.points.map(p => [p.x, p.y, p.z].map(v => +v.toFixed(2))); };

  function initScene() {
    host = document.getElementById('three');
    renderer = new T.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
    host.appendChild(renderer.domElement);
    scene = new T.Scene(); scene.background = new T.Color('#e7e9eb');
    camera = new T.PerspectiveCamera(30, 1, 0.5, 2500);
    scene.add(new T.HemisphereLight('#ffffff', '#8a939b', 0.55));
    const sun = new T.DirectionalLight('#ffffff', 0.6); sun.position.set(-30, 50, 80); scene.add(sun);
    const fill = new T.DirectionalLight('#ffffff', 0.25); fill.position.set(40, -20, 30); scene.add(fill);
    world = new T.Group(); scene.add(world);
    initWorkshop();
    // armario eléctrico
    world.add(box(PANEL.x1 - PANEL.x0 + 2, PANEL.y1 - PANEL.y0 + 2, 0.4, MAT.plate, 0, 0, -0.2));
    world.add(box(PANEL.x1 - PANEL.x0 + 6, PANEL.y1 - PANEL.y0 + 6, 3, mat('#b9bfc4'), 0, 0, -1.9));
    RAILS.forEach(y => { world.add(box(52, 3.5, 0.3, MAT.rail, 0, y, 0.15)); world.add(box(52, 2.5, 0.75, MAT.rail, 0, y, 0.4)); });
    ductGroup = new T.Group(); world.add(ductGroup); buildDucts();
    world.add(label('ARMARIO ELÉCTRICO', 14, 1.6, 0, 26.3, -0.38, { size: 60, fg: '#4a5056', pw: 1024 }));
    // panel de fluidos (perfil ranurado de aluminio)
    boardGroup = new T.Group(); world.add(boardGroup);
    const bw = BOARD.x1 - BOARD.x0, bx = (BOARD.x0 + BOARD.x1) / 2;
    boardGroup.add(box(bw + 2, BOARD.y1 - BOARD.y0 + 2, 1, MAT.alu, bx, 0, -0.5));
    for (let y = BOARD.y0 + 1.5; y < BOARD.y1; y += 2.5) boardGroup.add(box(bw + 1.6, 0.35, 0.1, mat('#7d848a'), bx, y, 0.02));
    boardGroup.add(label('PANEL DE NEUMÁTICA E HIDRÁULICA', 24, 1.6, bx, 26.3, -0.38, { size: 60, fg: '#4a5056', pw: 1536 }));
    // bandeja
    world.add(box(TRAY.x1 - TRAY.x0, TRAY.y1 - TRAY.y0 + 2, 0.4, MAT.table, (TRAY.x0 + TRAY.x1) / 2, (TRAY.y0 + TRAY.y1) / 2, -0.6));
    world.add(label('BANDEJA DE MATERIAL', 16, 1.6, (TRAY.x0 + TRAY.x1) / 2, TRAY.y1 + 2.3, -0.38, { size: 60, fg: '#5b554c', pw: 1024 }));
    planeZ = new T.Plane(new T.Vector3(0, 0, 1), 0);
    ray = new T.Raycaster(); mouse = new T.Vector2();
    const el = renderer.domElement;
    el.addEventListener('pointerdown', onDown, true);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointerleave', () => hover(null));
    controls = new T.OrbitControls(camera, el);
    controls.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.DOLLY, RIGHT: T.MOUSE.PAN };
    controls.enableDamping = true; controls.minDistance = 12; controls.maxDistance = 400;
    new ResizeObserver(resize).observe(host); resize();
    window.addEventListener('keydown', e => {
      if (S.activeTab !== 'm3d' || e.target.closest('input,select,textarea') || !document.getElementById('modal').hidden) return;
      if (e.key === 'Escape') { if (m3.ductMode && !m3.ductStart) m3.setDuctMode(false); else if (m3.ductStart) { m3.ductStart = null; ductPreview(null); } cancelPending(); }
      if ((e.key === 'r' || e.key === 'R') && m3.mode === 'mount' && !e.ctrlKey && !e.metaKey) m3.rotatePiece();
      if ((e.key === 'Delete' || e.key === 'Backspace') && m3.selConn) { e.preventDefault(); m3.deleteConn(m3.selConn); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && m3.selDuct) { e.preventDefault(); m3.deleteDuct(m3.selDuct); }
    });
    m3.ready = true;
    initEasel(); initXR();
    renderer.setAnimationLoop(loop);
  }
  // ---------- fondo: taller real (panorámica cilíndrica con las fotos del aula) ----------
  const BG_KEY = 'senh.bg';
  function initWorkshop() {
    const R = 700, FLOOR = -120, H = R * Math.PI / 2 * 825 / 1024, HZ = 30, top = HZ + H * 0.4;
    const g = new T.Group(); g.name = 'taller'; world.add(g); m3.bgGroup = g;
    const tex = new T.TextureLoader().load('img/taller.jpg', () => { m3.bgReady = true; });
    tex.wrapS = T.RepeatWrapping; tex.repeat.x = -1; tex.offset.x = 0.634;
    const cyl = new T.Mesh(new T.CylinderGeometry(R, R, H, 96, 1, true), new T.MeshBasicMaterial({ map: tex, side: T.BackSide, toneMapped: false, depthWrite: false }));
    cyl.position.y = top - H / 2; cyl.renderOrder = -3; g.add(cyl);
    const fc = document.createElement('canvas'); fc.width = fc.height = 256; const fx = fc.getContext('2d');
    const gr = fx.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(179,175,166,1)'); gr.addColorStop(0.72, 'rgba(179,175,166,1)'); gr.addColorStop(1, 'rgba(179,175,166,0)');
    fx.fillStyle = gr; fx.fillRect(0, 0, 256, 256);
    const floor = new T.Mesh(new T.CircleGeometry(R * 0.62, 64), new T.MeshBasicMaterial({ map: new T.CanvasTexture(fc), transparent: true, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; floor.renderOrder = -1; g.add(floor);
    const ceil = new T.Mesh(new T.CircleGeometry(R * 1.01, 64), new T.MeshBasicMaterial({ color: '#e9eae7', depthWrite: false }));
    ceil.renderOrder = -2; ceil.rotation.x = Math.PI / 2; ceil.position.y = top - 0.5; g.add(ceil);
    let on = true; try { on = localStorage.getItem(BG_KEY) !== '0'; } catch (e) { }
    m3.setBackdrop(on);
  }
  m3.setBackdrop = on => {
    if (!m3.bgGroup) return;
    m3.bgGroup.visible = on; scene.background = new T.Color(on ? '#e9eae7' : '#e7e9eb');
    try { localStorage.setItem(BG_KEY, on ? '1' : '0'); } catch (e) { }
    const b = document.getElementById('btnBg'); if (b) b.setAttribute('aria-pressed', on);
  };
  function resize() { const r = host.getBoundingClientRect(); if (!r.width) return; renderer.setSize(r.width, r.height); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); }
  m3.view = which => {
    if (which === 'easel' && easel) { const v = new T.Vector3(0, 0, 0); easel.getWorldPosition(v); const d = new T.Vector3(Math.sin(0.6), 0, Math.cos(0.6)).multiplyScalar(110); camera.position.copy(v).add(d); controls.target.copy(v); camera.lookAt(v); return; }
    const fluids = boardGroup && boardGroup.visible;
    let x0 = fluids ? BOARD.x0 : PANEL.x0, x1 = TRAY.x1, y0 = TRAY.y0, y1 = 27;
    if (which === 'panel') { x0 = PANEL.x0 - 2; x1 = PANEL.x1 + 2; y0 = PANEL.y0 - 2; y1 = 27; }
    if (which === 'board') { x0 = BOARD.x0 - 2; x1 = BOARD.x1 + 2; y0 = BOARD.y0 - 2; y1 = 27; }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, a = camera.aspect || 1.6, f = Math.tan(15 * Math.PI / 180);
    const d = Math.max((x1 - x0) / 2 / (f * a), (y1 - y0) / 2 / f) * 1.08 + 8;
    camera.position.set(cx, cy - d * 0.05, d); controls.target.set(cx, cy, 0); camera.lookAt(cx, cy, 0);
  };
  m3.front = () => m3.view('all');
  m3.zoomTo = (key, d) => { const g = m3.groups[key]; if (!g) return; const v = new T.Vector3(); g.getWorldPosition(v); camera.position.set(v.x, v.y - (d || 30) * 0.12, v.z + (d || 30)); controls.target.copy(v); camera.lookAt(v); };
  let lastT = performance.now(), simAcc = 0;
  function loop() {
    const xr = renderer.xr.isPresenting;
    if (S.activeTab !== 'm3d' && !xr) { lastT = performance.now(); return; }
    if (!xr) controls.update();
    const now = performance.now(), dt = Math.min(0.2, (now - lastT) / 1000); lastT = now;
    if (xr) xrFrame(dt);
    if (m3.mode === 'test' && m3.sim && m3.sim.pending) { simAcc += dt; if (simAcc > 0.05) { refreshState(simAcc); simAcc = 0; } }
    const t = now / 1000;
    Object.entries(m3.groups).forEach(([key, g]) => { if (g.userData.spin && m3.sim && m3.sim.run[g.userData.tag]) g.userData.spin.rotation.x += 0.18 * m3.sim.run[g.userData.tag]; });
    if (m3.mode === 'test') Object.values(m3.groups).forEach(g => { const u = g.userData; if (u.usrDisp) drawUsrDisplay(u, S.usrFw.display(u.tag, stOf(u.tag, 'usr'), (now - (m3.t0 || 0)) / 1000), (now - (m3.t0 || 0)) / 1000); });
    m3.helpObjs.forEach(o => { if (o.userData.blink) o.material.emissiveIntensity = 0.6 + 0.4 * Math.sin(t * 6); });
    renderer.render(scene, camera);
  }

  // ---------- lámina del esquema dentro de la escena ----------
  function initEasel() {
    easel = new T.Group(); easel.position.set(BOARD.x0 - 30, 0, 18); easel.rotation.y = 0.6; world.add(easel);
    easel.add(box(1.2, 70, 1.2, MAT.dark, -24, -12, -1.5)); easel.add(box(1.2, 70, 1.2, MAT.dark, 24, -12, -1.5));
    const plane = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#ffffff' }));
    easel.add(plane); easel.userData.plane = plane;
    easel.add(label('ESQUEMA', 12, 1.6, 0, 26, 0.1, { size: 60, fg: '#4a5056', pw: 1024 }));
  }
  let easelT;
  m3.updateEasel = function () {
    clearTimeout(easelT);
    easelT = setTimeout(() => {
      const ex = S.exportSVG && S.exportSVG(true); if (!ex) { easel.visible = false; return; }
      easel.visible = true;
      const img = new Image();
      img.onload = () => {
        const W = 2048, H = Math.round(W * ex.vb[3] / ex.vb[2]);
        const c = document.createElement('canvas'); c.width = W; c.height = Math.min(H, 2048);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const tex = new T.CanvasTexture(c); tex.anisotropy = 8;
        const pl = easel.userData.plane; if (pl.material.map) pl.material.map.dispose();
        pl.material.map = tex; pl.material.needsUpdate = true;
        const w = 50, h = Math.min(46, w * ex.vb[3] / ex.vb[2]);
        pl.scale.set(h < w * ex.vb[3] / ex.vb[2] ? h * ex.vb[2] / ex.vb[3] : w, h, 1); pl.position.y = 23 - h / 2;
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ex.svg);
    }, 250);
  };

  // ---------- realidad virtual (WebXR: Meta Quest, Pico) ----------
  const xr = { ctrls: [], menu: null, canvas: null, btns: [], text: 'Bienvenido. Apunta con el mando y pulsa el gatillo.' };
  const tmpM = new T.Matrix4();
  function initXR() {
    // menú flotante
    xr.canvas = document.createElement('canvas'); xr.canvas.width = 1280; xr.canvas.height = 360;
    xr.menu = new T.Mesh(new T.PlaneGeometry(64, 18), new T.MeshBasicMaterial({ map: new T.CanvasTexture(xr.canvas) }));
    xr.menu.position.set(0, -36, 16); xr.menu.rotation.x = -0.7; xr.menu.visible = false; world.add(xr.menu);
    // polímetro en las gafas: panel a la derecha del menú
    xr.mcanvas = document.createElement('canvas'); xr.mcanvas.width = S.meter.VRW; xr.mcanvas.height = S.meter.VRH;
    xr.meter = new T.Mesh(new T.PlaneGeometry(20, 20 * S.meter.VRH / S.meter.VRW), new T.MeshBasicMaterial({ map: new T.CanvasTexture(xr.mcanvas) }));
    xr.meter.position.set(46, -24, 18); xr.meter.rotation.set(-0.45, -0.45, 0); xr.meter.visible = false; world.add(xr.meter);
    S.meter.onDraw = () => { const on = S.meter.on && renderer.xr.isPresenting; xr.meter.visible = on; if (on) { S.meter.drawCanvas(xr.mcanvas); xr.meter.material.map.needsUpdate = true; } };
    for (let i = 0; i < 2; i++) {
      const c = renderer.xr.getController(i);
      const line = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, 0), new T.Vector3(0, 0, -1)]), new T.LineBasicMaterial({ color: '#ff8a1f' }));
      line.scale.z = 3; c.add(line); c.add(new T.Mesh(new T.SphereGeometry(0.01, 12, 8), new T.MeshBasicMaterial({ color: '#ff8a1f' })));
      c.addEventListener('connected', e => { c.userData.gp = e.data && e.data.gamepad; });
      c.addEventListener('selectstart', () => { m3.activeCtrl = c; rayFromCtrl(c); if (!menuHit(true) && !meterHit(true)) downAt(); c.userData.sel = true; });
      c.addEventListener('selectend', () => { rayFromCtrl(c); upAt(); c.userData.sel = false; });
      c.addEventListener('squeezestart', () => { cancelPending(); m3.vrSay('Conexión cancelada.'); });
      scene.add(c); xr.ctrls.push(c);
    }
    renderer.xr.addEventListener('sessionstart', () => {
      S.setTab && S.setTab('m3d');
      world.scale.setScalar(0.01); world.position.set(0, 1.2, -0.85); xr.menu.visible = true; drawMenu(); S.meter.onDraw();
    });
    renderer.xr.addEventListener('sessionend', () => { world.scale.setScalar(1); world.position.set(0, 0, 0); xr.menu.visible = false; xr.meter.visible = false; resize(); m3.front(); });
  }
  function rayFromCtrl(c) {
    tmpM.identity().extractRotation(c.matrixWorld);
    ray.ray.origin.setFromMatrixPosition(c.matrixWorld); ray.ray.direction.set(0, 0, -1).applyMatrix4(tmpM);
  }
  function drawMenu() {
    if (!xr.canvas) return;
    const g = xr.canvas.getContext('2d'), W = 1280;
    g.fillStyle = '#23272b'; g.fillRect(0, 0, W, 360);
    xr.btns = [];
    const btn = (id, label, x, y, w, h, on, color) => {
      g.fillStyle = color || (on ? '#e8590c' : '#3a4046'); g.fillRect(x, y, w, h);
      if (color && on) { g.strokeStyle = '#ff8a1f'; g.lineWidth = 8; g.strokeRect(x + 4, y + 4, w - 8, h - 8); }
      g.fillStyle = color ? (['negro', 'azul', 'marron'].includes(id.slice(4)) ? '#fff' : '#111') : '#fff';
      let fs = 44; g.font = `700 ${fs}px Arial`; while (fs > 24 && g.measureText(S.tr(label)).width > w - 14) g.font = `700 ${fs -= 2}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(S.tr(label), x + w / 2, y + h / 2 + 2);
      xr.btns.push({ id, x, y, w, h });
    };
    btn('mount', 'Montar', 10, 10, 220, 110, m3.mode === 'mount'); btn('test', 'Probar', 240, 10, 220, 110, m3.mode === 'test');
    btn('check', 'Comprobar', 470, 10, 220, 110, false);
    if (S.teacher || S.settings.helpEnabled) btn('help', 'Ayuda', 700, 10, 160, 110, false);
    btn('meter', 'Polímetro', 870, 10, 170, 110, !!S.meter.on);
    btn('exit', 'Salir VR', 1050, 10, 220, 110, false);
    Object.entries(S.CABLE).forEach(([k, c], i) => btn('col:' + k, k.split('-')[0], 10 + i * 148, 135, 140, 90, m3.color === k, c));
    btn('duct', 'Canaleta', 900, 135, 95, 90, !!m3.ductMode); btn('cover', 'Tapas', 1000, 135, 95, 90, !!S.asm.covered);
    btn('del', 'Borrar', 1100, 135, 80, 90, !!(m3.selConn || m3.selDuct)); btn('rot', 'Girar', 1185, 135, 85, 90, false);
    g.fillStyle = '#f1f3f5'; g.font = '500 38px Arial'; g.textAlign = 'left'; g.textBaseline = 'middle';
    const xt = String(S.tr(xr.text)); g.fillText(xt.slice(0, 62), 16, 290); if (xt.length > 62) g.fillText(xt.slice(62, 124), 16, 335);
    xr.menu.material.map.needsUpdate = true;
  }
  m3.vrSay = t => { xr.text = t; if (renderer && renderer.xr.isPresenting) drawMenu(); };
  function meterHit(click) {
    if (!xr.meter || !xr.meter.visible) return false;
    const h = ray.intersectObject(xr.meter)[0]; if (!h) return false;
    if (click) S.meter.clickAt(h.uv.x * S.meter.VRW, (1 - h.uv.y) * S.meter.VRH);
    return true;
  }
  m3._meterVR = { show: () => { xr.meter.visible = true; S.meter.drawCanvas(xr.mcanvas); }, click: (u, v) => S.meter.clickAt(u * S.meter.VRW, v * S.meter.VRH) };
  function menuHit(click) {
    if (!xr.menu.visible) return false;
    const h = ray.intersectObject(xr.menu)[0]; if (!h) return false;
    if (!click) return true;
    const px = h.uv.x * 1280, py = (1 - h.uv.y) * 360;
    const b = xr.btns.find(b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h); if (!b) return true;
    const el = id => document.getElementById(id);
    if (b.id === 'mount' || b.id === 'test') m3.setMode(b.id);
    else if (b.id === 'check') { el('btnCheck').click(); m3.vrSay(el('feedback').textContent.trim()); }
    else if (b.id === 'help') { el('btnHelp').click(); m3.vrSay(m3.last ? `${m3.last.wrong.length} conexiones mal (en rojo), ${m3.last.missing.length} que faltan (en naranja), ${m3.last.unmounted.length} aparatos sin montar.` : ''); }
    else if (b.id === 'exit') { const s = renderer.xr.getSession(); if (s) s.end(); }
    else if (b.id === 'del') { if (m3.selConn) m3.deleteConn(m3.selConn); else if (m3.selDuct) m3.deleteDuct(m3.selDuct); }
    else if (b.id === 'rot') m3.rotatePiece();
    else if (b.id === 'duct') m3.setDuctMode(!m3.ductMode);
    else if (b.id === 'cover') m3.setCovered(!S.asm.covered);
    else if (b.id === 'meter') S.meter.show(!S.meter.on);
    else if (b.id.startsWith('col:')) { m3.color = b.id.slice(4); document.querySelectorAll('[data-color]').forEach(x => x.setAttribute('aria-pressed', x.dataset.color === m3.color)); }
    drawMenu(); return true;
  }
  function xrFrame(dt) {
    xr.ctrls.forEach(c => {
      const gp = c.userData.gp; if (!gp || !gp.axes) return;
      const ax = gp.axes.length >= 4 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0], gp.axes[1]];
      if (Math.abs(ax[0]) > 0.15) world.position.x -= ax[0] * dt * 0.8;
      if (Math.abs(ax[1]) > 0.15) world.position.z -= ax[1] * dt * 0.8;
    });
    const c = m3.activeCtrl || xr.ctrls[1] || xr.ctrls[0]; if (!c) return;
    rayFromCtrl(c);
    if (!c.userData.sel && (menuHit(false) || meterHit(false))) { hover(null); return; }
    moveAt();
  }
  m3._xrTest = { show: () => { xr.menu.visible = true; drawMenu(); }, click: (cx, cy) => { rayFromMouse({ clientX: cx, clientY: cy }); return menuHit(true); }, text: () => xr.text, menuPos: () => { const v = new T.Vector3(); xr.menu.getWorldPosition(v); return v; } };
  S.xrSupported = () => navigator.xr ? navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : Promise.resolve(false);
  S.enterVR = async () => {
    if (!m3.ready) S.init3D();
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    await renderer.xr.setSession(session);
  };

  // ---------- piezas a partir del esquema ----------
  S.asm = S.asm || { pos: {}, cables: [], variant: {} };
  function pieces() {
    const { devs } = S.devicesFromDoc(); const out = [];
    Object.entries(devs).forEach(([tag, d]) => {
      if (S.DEV[d.type].noAsm) return;
      let build = d.type;
      if (d.type === 'kt') build = (S.asm.variant || {})[tag] === 'front' ? 'kt_front' : 'kt_din';
      out.push({ key: tag, tag, type: d.type, build, p: d.p });
      if (d.type === 'km' && S.doc.symbols.some(s => s.tag === tag && s.p && s.p.pair && !['13-14', '21-22'].includes(s.p.pair)))
        out.push({ key: tag + '+aux', tag, type: 'km', build: 'kmaux', p: {} });
    });
    return out;
  }
  m3.pieces = pieces;
  const simP = pc => pc.type === 'usr' && S.usrFw ? S.usrFw.props(pc.tag) : pc.p;
  m3.simP = simP;
  m3.sync = function () {
    if (!m3.ready) return;
    S.asm.variant = S.asm.variant || {};
    const list = pieces(), keys = new Set(list.map(p => p.key));
    Object.keys(m3.groups).forEach(k => {
      const g = m3.groups[k], pc = list.find(p => p.key === k);
      if (!pc || pc.build !== g.userData.build || JSON.stringify(pc.p) !== g.userData.sig) { world.remove(g); delete m3.groups[k]; }
    });
    Object.keys(S.asm.pos).forEach(k => { const pc = list.find(p => p.key === k); if (!pc || pc.build !== S.asm.pos[k].build) delete S.asm.pos[k]; });
    const validNode = new Set();
    list.forEach(pc => {
      if (!m3.groups[pc.key]) {
        const g = new T.Group(); g.userData = { key: pc.key, tag: pc.tag, type: pc.type, build: pc.build, sig: JSON.stringify(pc.p), screws: {} };
        g.userData.dim = BUILD[pc.build](g, pc.tag, pc.p);
        if (pc.build !== 'kmaux') addBadge(g, pc.tag);
        g.traverse(o => { o.userData.dev = pc.key; });
        world.add(g); m3.groups[pc.key] = g;
      }
      Object.keys(m3.groups[pc.key].userData.screws).forEach(t => validNode.add(pc.tag + ':' + t));
    });
    list.forEach(pc => { if (!S.asm.pos[pc.key]) { const p = trayPos(pc.key); S.asm.pos[pc.key] = { build: pc.build, x: p.x, y: p.y }; } });
    Object.values(S.asm.pos).forEach(p => { if (p.host && !keys.has(p.host)) delete p.host; });
    S.asm.cables = S.asm.cables.filter(c => validNode.has(c.a) && validNode.has(c.b));
    boardGroup.visible = list.some(pc => placeOf(pc.build) === 'board');
    if (S.asm.ducts) S.asm.ducts = S.asm.ducts.filter(d => !FIXED_DUCTS.some(f => sameDuct(f, d)));
    if (m3.selDuct && !(S.asm.ducts || []).some(d => d.id === m3.selDuct)) m3.selDuct = null;
    buildDucts(); placeAll(); rebuildConns(); refreshState(); m3.renderSide(); m3.updateEasel();
    const cb = document.getElementById('btnCover'); if (cb) { cb.setAttribute('aria-pressed', !!S.asm.covered); cb.textContent = S.tr(S.asm.covered ? 'Quitar tapas' : 'Tapar canaletas'); }
  };
  // etiqueta grande con el nombre del aparato, encima y delante, para leerla bien en las gafas VR
  function addBadge(g, tag) {
    g.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(g);
    const t = String(tag), h = 1.5, w = Math.max(2.4, 0.62 * t.length + 0.8);
    const b = label(t, w, h, (bb.min.x + bb.max.x) / 2, bb.max.y + h / 2 + 0.15, bb.max.z + 0.4, { size: 104, fg: '#fff', bg: 'rgba(27,30,33,0.88)', pw: Math.round(128 * w / h), ph: 128 });
    b.userData.badge = true; g.add(b);
  }
  // lupa: al apuntar a un borne (ratón o mando VR) aparece su nombre en grande
  let mag = null;
  function showMag(o) {
    if (mag) { world.remove(mag); mag = null; }
    if (!o || !o.userData.screw) return;
    const g = m3.groups[o.userData.dev]; if (!g) return;
    const t = g.userData.tag + ' : ' + o.userData.screw, h = 2.4, w = 0.95 * t.length + 1.4;
    mag = label(t, w, h, 0, 0, 0, { size: 104, fg: '#1b1e21', bg: 'rgba(255,200,60,0.95)', pw: Math.round(128 * w / h), ph: 128 });
    mag.material.depthTest = false; mag.renderOrder = 10;
    const v = new T.Vector3(); o.getWorldPosition(v); world.worldToLocal(v); mag.position.set(v.x, v.y + 2.4, v.z + 3);
    world.add(mag);
  }
  function placeAll() {
    Object.entries(m3.groups).forEach(([k, g]) => {
      const p = S.asm.pos[k]; if (!p) return;
      if (p.host && S.asm.pos[p.host]) { const h = S.asm.pos[p.host]; g.position.set(h.x, h.y, 9.35); }
      else g.position.set(p.x, p.y, 0);
      g.rotation.z = p.host ? 0 : (p.r || 0) * Math.PI / 180;
    });
    scene.updateMatrixWorld();
    m3.screwIdx = new Map();
    Object.values(m3.groups).forEach(g => Object.entries(g.userData.screws).forEach(([t, s]) => m3.screwIdx.set(g.userData.tag + ':' + t, s)));
    if (typeof buildSlots === 'function') buildSlots();
  }
  function dimOf(k) {
    const d = m3.groups[k] ? m3.groups[k].userData.dim : { w: 4, h: 4 }, p = S.asm.pos[k];
    return p && p.r && p.r % 180 ? { w: d.h, h: d.w } : d; // pieza girada 90°: ancho y alto se cambian
  }
  const canRotate = k => m3.groups[k] && ['board', 'free'].includes(placeOf(m3.groups[k].userData.build));
  m3.rotatePiece = key => {
    key = key || m3.lastKey;
    const say = t => { S.toast(t); if (renderer && renderer.xr.isPresenting) m3.vrSay(t); };
    if (!key || !m3.groups[key] || !S.asm.pos[key]) return say('Haz clic primero en la pieza que quieres girar.');
    if (!canRotate(key)) return say('Solo se pueden girar las piezas de la placa de fluidos y las que van sueltas.');
    const p = S.asm.pos[key], r0 = p.r || 0; p.r = (r0 + 90) % 360;
    if (mounted(key) && overlaps(key, p.x, p.y, dimOf(key))) { p.r = r0; return say(`${m3.groups[key].userData.tag}: girada no cabe aquí. Apártala un poco y vuelve a girarla.`); }
    if (!p.r) delete p.r;
    placeAll(); rebuildConns(); refreshState(); S.emit('asm');
    say(`${m3.groups[key].userData.tag} girada ${p.r || 0}°`);
  };
  // ---------- finales de carrera: el vástago acciona el rodillo si lo toca de verdad ----------
  const _v = () => new T.Vector3();
  function rodTips() {
    const out = [];
    Object.entries(m3.groups).forEach(([k, g]) => {
      const rod = g.userData.rod; if (!rod || !mounted(k)) return;
      g.updateMatrixWorld(true);
      const tip = rod.userData.tip || 1.6, T0 = rod.localToWorld(_v().set(tip, 0, 0)), ax = rod.localToWorld(_v().set(tip + 1, 0, 0)).sub(T0).normalize();
      const x0 = rod.userData.x0 != null ? rod.userData.x0 : rod.position.x;
      const at = x => { const w = g.localToWorld(_v().set(x0 + 8 * x + tip, rod.position.y, rod.position.z)); return w; };
      out.push({ key: k, tag: g.userData.tag, T: T0, ax, hw: rod.userData.hw || 0.8, at });
    });
    return out;
  }
  const touches = (W, T, ax, hw) => { const d = W.clone().sub(T), al = d.dot(ax), lat = d.clone().sub(ax.clone().multiplyScalar(al)); return al >= -1.0 && al <= 0.9 && Math.hypot(lat.x, lat.y) < hw + 0.6 && Math.abs(lat.z) < 2.5; };
  function wheelWorld(g) { g.updateMatrixWorld(true); return g.localToWorld(g.userData.wheel.clone()); }
  function physRollers(d) {
    const tips = rodTips(), sl = slotsFor(), loose = [];
    Object.values(m3.groups).forEach(g => {
      const u = g.userData; if (!u.wheel || !d[u.tag]) return;
      if (!mounted(u.key)) { d[u.tag].st.phys = false; return; }
      const W = wheelWorld(g), hit = tips.some(t => touches(W, t.T, t.ax, t.hw));
      // en su recuadro (o tocando un vástago): lo acciona el vástago de verdad; si no, se usa la posición del cilindro y se avisa
      const q = sl[u.key], p = S.asm.pos[u.key], inSlot = q && p && Math.hypot(p.x - q.x, p.y - q.y) < 0.6 && (p.r || 0) === q.r;
      if (hit || inSlot) d[u.tag].st.phys = hit;
      else { delete d[u.tag].st.phys; if (q) loose.push(u.tag); }
    });
    m3.looseRollers = loose;
  }
  // huecos para los finales de carrera: dónde tiene que ir cada válvula de rodillo para que la toque el vástago de su cilindro
  function slotsFor() {
    const tips = rodTips(), out = {};
    pieces().forEach(pc => {
      const g = m3.groups[pc.key]; if (!g || !g.userData.wheel || !pc.p.at || pc.p.at[0] === '@') return;
      const cylTag = pc.p.at.slice(0, -1), sign = pc.p.at.slice(-1), t = tips.find(t => t.tag === cylTag); if (!t) return;
      const rc = (S.asm.pos[t.key] && S.asm.pos[t.key].r) || 0, rv = (sign === '+' ? rc : rc + 90) % 360, a = rv * Math.PI / 180;
      world.updateMatrixWorld(true);
      const W = world.worldToLocal(t.at(sign === '+' ? 1 : 0).add(sign === '+' ? t.ax.clone().multiplyScalar(0.3) : _v()));
      const wl = g.userData.wheel, x = W.x - (wl.x * Math.cos(a) - wl.y * Math.sin(a)), y = W.y - (wl.x * Math.sin(a) + wl.y * Math.cos(a));
      out[pc.key] = { x: +x.toFixed(2), y: +y.toFixed(2), r: rv, tag: pc.tag, at: pc.p.at, wx: W.x, wy: W.y };
    });
    return out;
  }
  m3.slotsFor = slotsFor;
  let slotGroup = null;
  function buildSlots() {
    if (slotGroup) { world.remove(slotGroup); slotGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); slotGroup = null; }
    if (m3.mode !== 'mount') return;
    const sl = slotsFor(); if (!Object.keys(sl).length) return;
    slotGroup = new T.Group(); world.add(slotGroup);
    Object.entries(sl).forEach(([key, q]) => {
      const p = S.asm.pos[key], ok = p && Math.abs(p.x - q.x) < 0.05 && Math.abs(p.y - q.y) < 0.05 && ((p.r || 0) === q.r);
      const g = new T.Group(); g.position.set(q.x, q.y, 0.08); g.rotation.z = q.r * Math.PI / 180; slotGroup.add(g);
      const d = m3.groups[key].userData.dim, w = 5.6, h = d.h + 0.4, col = ok ? '#2f9e44' : '#f08c00';
      const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]].map(([x, y]) => new T.Vector3(x, y, 0));
      const wx = g.userData && m3.groups[key].userData.wheel.x;
      pts.push(new T.Vector3(-w / 2, 0, 0), new T.Vector3(wx, 0, 0));
      const ln = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({ color: col, dashSize: 0.45, gapSize: 0.3 })); ln.computeLineDistances(); g.add(ln);
      const c = new T.Mesh(new T.RingGeometry(0.35, 0.5, 20), new T.MeshBasicMaterial({ color: col })); c.position.set(wx, 0, 0); g.add(c);
      const hit = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: ok ? 0.0 : 0.22, depthWrite: false })); hit.userData.slot = key; g.add(hit);
      if (!ok) { const lb = label(`${q.tag} · ${q.at}`, 5, 1.2, 0, 0, 0.05, { size: 90, fg: '#fff', bg: 'rgba(240,140,0,0.95)' }); lb.rotation.z = -q.r * Math.PI / 180; lb.userData.slot = key; g.add(lb); }
    });
  }
  m3.buildSlots = buildSlots;
  m3.toScreen = (x, y, z) => { const v = world.localToWorld(new T.Vector3(x, y, z || 0)).project(camera), r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; };
  function placeInSlot(key) {
    const q = slotsFor()[key], p = S.asm.pos[key]; if (!q || !p) return false;
    p.x = q.x; p.y = q.y; if (q.r) p.r = q.r; else delete p.r;
    placeAll(); rebuildConns(); refreshState(); S.emit('asm');
    S.toast(`${q.tag} colocado en su sitio: lo acciona ${q.at}.`); if (renderer && renderer.xr.isPresenting) m3.vrSay(`${q.tag} colocado en su sitio`);
    return true;
  }
  // aviso de Comprobar: finales de carrera que el vástago de su cilindro no llega a tocar
  m3.rollerIssues = () => {
    const tips = rodTips(), out = [];
    pieces().forEach(pc => {
      const g = m3.groups[pc.key]; if (!g || !g.userData.wheel || !pc.p.at || pc.p.at[0] === '@') return;
      const cylTag = pc.p.at.slice(0, -1), sign = pc.p.at.slice(-1), t = tips.find(t => t.tag === cylTag);
      if (!t || !mounted(pc.key)) return;
      const W = wheelWorld(g), T = t.at(sign === '+' ? 1 : 0);
      if (!touches(W, T, t.ax, t.hw)) out.push([pc.tag, cylTag, sign]);
    });
    return out;
  };
  function overlaps(key, x, y, dim) {
    if (placeOf(m3.groups[key] ? m3.groups[key].userData.build : '') === 'front' && S.asm.pos[key] && S.asm.pos[key].host) return false;
    return Object.entries(S.asm.pos).some(([k, p]) => {
      if (k === key || !m3.groups[k] || p.host) return false; const d = dimOf(k);
      const ua = m3.groups[key] && m3.groups[key].userData, ub = m3.groups[k].userData;
      if (ua && ((ua.wheel && ub.rod) || (ua.rod && ub.wheel))) return false; // el rodillo de un final de carrera puede quedar sobre el recorrido del vástago
      return Math.abs(p.x - x) < (d.w + dim.w) / 2 + 0.1 && Math.abs(p.y - y) < (d.h + dim.h) / 2 + 0.1;
    });
  }
  function trayPos(key) {
    const dim = dimOf(key);
    for (let y = TRAY.y1 - dim.h / 2 - 0.5; y > TRAY.y0 + dim.h / 2; y -= 1) for (let x = TRAY.x0 + dim.w / 2 + 0.5; x < TRAY.x1 - dim.w / 2; x += 1)
      if (!overlaps(key, x, y, dim)) return { x, y };
    return { x: TRAY.x1 + 6, y: 0 };
  }
  function inside(r, p, d) { return p.x - d.w / 2 >= r.x0 - 0.01 && p.x + d.w / 2 <= r.x1 + 0.01 && p.y - d.h / 2 >= r.y0 - 0.01 && p.y + d.h / 2 <= r.y1 + 0.01; }
  function mounted(key) {
    const p = S.asm.pos[key], g = m3.groups[key]; if (!p || !g) return false;
    const place = placeOf(g.userData.build), d = dimOf(key);
    if (place === 'free') return true;
    if (place === 'front') return !!(p.host && m3.groups[p.host] && mounted(p.host));
    if (place === 'board') return inside(BOARD, p, d);
    return place === 'rail' ? inside(PANEL, p, d) && RAILS.includes(p.y) : inside(PANEL, p, d);
  }
  m3.mounted = mounted;
  function virtualConns() {
    const v = [];
    Object.entries(S.asm.pos).forEach(([k, p]) => {
      const g = m3.groups[k]; if (!g || g.userData.build !== 'kt_front' || !p.host) return;
      const ht = m3.groups[p.host].userData.tag;
      v.push({ id: 'v' + k + '1', a: g.userData.tag + ':A1', b: ht + ':A1', virtual: k, host: ht }, { id: 'v' + k + '2', a: g.userData.tag + ':A2', b: ht + ':A2', virtual: k, host: ht });
    });
    return v;
  }

  // ---------- conexiones ----------
  const domOfNode = n => { const [tag, t] = n.split(':'); const g = Object.values(m3.groups).find(g => g.userData.tag === tag && g.userData.screws[t]); return g ? S.termDom(g.userData.type, t) : 'e'; };
  // nodo del esquema al que corresponde un borne (los bornes repetidos, como L+ y L+, son el mismo)
  const normNode = n => { const i = n.indexOf(':'), tag = n.slice(0, i), t = n.slice(i + 1); const g = Object.values(m3.groups).find(g => g.userData.tag === tag && g.userData.screws[t]); const al = g && S.TERM_ALIAS[g.userData.type]; return al && al[t] ? tag + ':' + al[t] : n; };
  m3.normNode = normNode;
  function screwWorld(node) { const s = m3.screwIdx.get(node); if (!s) return null; const v = new T.Vector3(); s.getWorldPosition(v); world.worldToLocal(v); v.z += 0.2; return v; }
  function connCurve(a, b, k) {
    const d = a.distanceTo(b), lift = 1.2 + d * 0.12 + (k || 0) * 0.6;
    const m = a.clone().add(b).multiplyScalar(0.5); m.z += lift;
    return new T.CatmullRomCurve3([a, a.clone().add(new T.Vector3(0, 0, lift * 0.55)), m, b.clone().add(new T.Vector3(0, 0, lift * 0.55)), b]);
  }
  function rebuildConns() {
    Object.values(m3.connMeshes).forEach(m => { world.remove(m); m.geometry.dispose(); });
    m3.connMeshes = {};
    const count = {}; let ci = 0;
    S.asm.cables.forEach(c => {
      const a = screwWorld(c.a), b = screwWorld(c.b); if (!a || !b) return;
      const k = (count[c.a] = (count[c.a] || 0) + 1) + (count[c.b] = (count[c.b] || 0) + 1);
      const dom = c.dom || 'e', tb = TUBE[dom];
      const color = dom === 'e' ? (S.CABLE[c.color] || '#333') : tb.color;
      const rc = dom === 'e' && ductRoute(a, b, ++ci), curve = rc || connCurve(a, b, k - 2);
      const mesh = new T.Mesh(new T.TubeGeometry(curve, rc ? Math.min(300, Math.max(40, Math.round(curve.getLength() * 0.8))) : 40, tb.r, 8), mat(color, { roughness: 0.45, transparent: dom === 'p', opacity: dom === 'p' ? 0.85 : 1 }));
      mesh.userData.conn = c.id; world.add(mesh); m3.connMeshes[c.id] = mesh;
      if (m3.selConn === c.id) { mesh.material.emissive = new T.Color('#ffb020'); mesh.material.emissiveIntensity = 0.5; }
    });
  }
  const afterConn = () => { clearHelp(); rebuildConns(); refreshState(); S.emit('asm'); m3.renderSide(); };
  m3.afterConn = afterConn;
  m3.deleteConn = id => { S.asm.cables = S.asm.cables.filter(c => c.id !== id); m3.selConn = null; afterConn(); };
  m3.clearCables = () => { S.asm.cables = []; m3.selConn = null; afterConn(); };
  function cancelPending() { m3.pending = null; if (preview) { world.remove(preview); preview = null; } hover(null); }

  // ---------- estado y prueba ----------
  function stOf(tag, type) { if (!m3.st[tag]) m3.st[tag] = Object.assign({}, (S.DEV[type] && S.DEV[type].init) || {}); return m3.st[tag]; }
  // cables que ve la simulación: los del montaje con las averías de cable (cortados, cortocircuitos ocultos)
  const simWires = now => { let cs = S.asm.cables.concat(virtualConns()); if (S.averias) cs = S.averias.cables(cs, now); return cs.map(c => [normNode(c.a), normNode(c.b)]); };
  m3.simWires = simWires;
  m3.refresh = () => refreshState();
  // ---------- datos para el polímetro ----------
  m3.measureCtx = () => {
    const list = pieces().filter(pc => pc.build !== 'kmaux');
    const wires = simWires(0);
    if (m3.mode === 'test' && m3.sim) return { res: m3.sim, devs: m3.simDevs || {}, powered: true };
    // montaje sin tensión: se calcula qué está unido sin fuentes
    const d = {};
    list.forEach(pc => { if (!S.DEV[pc.type].src) d[pc.tag] = { type: pc.type, st: Object.assign({}, (S.DEV[pc.type] && S.DEV[pc.type].init) || {}), p: simP(pc) }; });
    const res = S.simulate(d, wires, 0, 0, null, S.averias && S.averias.fx(0)); res.pot = new Map();
    list.forEach(pc => { if (!d[pc.tag]) d[pc.tag] = { type: pc.type, st: {}, p: pc.p }; });
    return { res, devs: d, powered: false };
  };
  m3.normNode = normNode;
  m3.inVR = () => !!(renderer && renderer.xr.isPresenting);
  let probeObjs = [];
  m3.setProbes = (red, black) => {
    probeObjs.forEach(o => { world.remove(o); o.traverse(x => x.geometry && x.geometry.dispose()); }); probeObjs = [];
    [[red, '#d22d2d', 1], [black, '#1d1f21', -1]].forEach(([node, col, sd]) => {
      if (!node) return; const p = screwWorld(node); if (!p) return;
      const g = new T.Group(); g.position.copy(p);
      const tip = new T.Mesh(new T.ConeGeometry(0.18, 0.9, 12), mat('#c9ced3', { metalness: 0.8, roughness: 0.3 })); tip.rotation.x = -Math.PI / 2; tip.position.z = 0.45; g.add(tip);
      const body = new T.Mesh(new T.CylinderGeometry(0.42, 0.36, 5, 16), mat(col)); body.rotation.x = Math.PI / 2; body.position.z = 3.4; g.add(body);
      const lead = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, 0, 5.9), new T.Vector3(sd * 1.5, -2, 9), new T.Vector3(sd * 4, -12, 10)]), 20, 0.15, 6), mat(col)); g.add(lead);
      g.rotation.x = 0.25; g.rotation.y = sd * 0.2; world.add(g); probeObjs.push(g);
    });
  };
  function refreshState(dt) {
    if (!m3.ready) return;
    const list = pieces();
    if (m3.mode === 'test') {
      const d = {};
      list.forEach(pc => { if (pc.build !== 'kmaux') d[pc.tag] = { type: pc.type, st: stOf(pc.tag, pc.type), p: simP(pc) }; });
      const pw0 = {}; list.forEach(pc => { if (pc.type === 'usr') pw0[pc.tag] = !!stOf(pc.tag).pw; });
      Object.entries(d).forEach(([tag, v]) => { if (v.type === 'km') v.st.noAux = !(S.asm.pos[tag + '+aux'] && mounted(tag + '+aux')); });
      physRollers(d);
      const now = (performance.now() - (m3.t0 || 0)) / 1000;
      m3.sim = S.simulate(d, simWires(now), now, dt || 0, null, S.averias && S.averias.fx(now)); m3.simDevs = d;
      if (m3.looseRollers && m3.looseRollers.length) m3.sim.notes.push(S.tr(`Finales de carrera fuera de su recuadro: ${m3.looseRollers.join(', ')}. Funcionan según la posición del cilindro; colócalos en su recuadro para que los toque el vástago.`));
      // un USR10 que se acaba de guardar arranca con la nueva configuración al volver a darle tensión
      if (Object.keys(pw0).filter(tag => { const now = !!stOf(tag).pw; if (now !== pw0[tag]) { S.usrFw.power(tag, now); return true; } }).length) setTimeout(() => m3.renderSide());
    } else m3.sim = null;
    if (S.siren) S.siren('m3d', !!m3.sim && list.some(pc => pc.type === 'ha' && m3.sim.lit[pc.tag]));
    if (S.meter && S.meter.on) setTimeout(S.meter.update);
    Object.values(m3.groups).forEach(g => {
      const u = g.userData, st = m3.mode === 'test' ? stOf(u.tag, u.type) : {};
      const p = (list.find(pc => pc.key === u.key) || {}).p || {};
      if (u.lever) u.lever.position.y = (m3.mode === 'test' ? st.on : true) ? 0.6 : -0.6;
      if (u.head && u.type === 'pse') u.head.position.z = st.on ? 3.6 : 3.9;
      else if (u.head && u.type !== 'sel') u.head.position.z = st.pressed ? 2.95 : 3.3;
      if (u.needle) { const bar = m3.mode === 'test' ? (st.bar || 0) : 0; u.needle.rotation.z = (135 - 270 * Math.min(1, bar / u.gaugeFull)) * Math.PI / 180; }
      if (u.plcI) {
        const on = m3.mode === 'test', pw = on && st.pw, q = st.q || {}, i = st.i || {}, run = pw && S.plc && !/STOP|sin conexión/.test(S.plc.runText(u.tag));
        Object.entries(u.plcI).forEach(([a, l]) => { l.material.emissiveIntensity = pw && i[a] ? 1.6 : 0; });
        Object.entries(u.plcQ).forEach(([a, l]) => { l.material.emissiveIntensity = pw && q[a] ? 1.6 : 0; });
        u.plcRun.material.emissive.set(run ? '#2bd94a' : '#ff9f1c'); u.plcRun.material.emissiveIntensity = pw ? 1.6 : 0;
        u.plcErr.material.emissiveIntensity = 0;
      }
      if (u.usrLeds) {
        const now = (performance.now() - (m3.t0 || 0)) / 1000, on = m3.mode === 'test' && st.pw;
        u.usrLeds[0].material.emissiveIntensity = on && st.ch1 ? 1.6 : 0; u.usrLeds[2].material.emissiveIntensity = on && st.ch2 ? 1.6 : 0;
        u.usrLeds[1].material.emissive.set(st.out ? '#2bd94a' : '#2f7bff'); u.usrLeds[1].material.emissiveIntensity = on ? 1.6 : 0;
        drawUsrDisplay(u, m3.mode === 'test' ? S.usrFw.display(u.tag, st, now) : { text: '' }, now);
        const b = u.usrBtns; b.inc.position.z = m3.usrDown && m3.usrDown.key === u.key && m3.usrDown.btn === 'inc' ? 12.0 : 12.1; b.sel.position.z = m3.usrDown && m3.usrDown.key === u.key && m3.usrDown.btn === 'sel' ? 12.0 : 12.1;
      }
      if (u.knob) u.knob.rotation.x = ((m3.mode === 'test' && st.ap != null ? st.ap : +(p.ap != null ? p.ap : 100)) / 100) * Math.PI * 1.5;
      if (u.leds3) { u.leds3[0].material.emissiveIntensity = st.ch1 ? 1.5 : 0; u.leds3[2].material.emissiveIntensity = st.ch2 ? 1.5 : 0; u.leds3[1].material.emissive.set(st.fault ? '#ff3030' : '#2bd94a'); u.leds3[1].material.emissiveIntensity = st.out || st.fault ? 1.5 : st.pw ? 0.4 : 0; }
      if (u.head && u.type === 'sel') u.head.rotation.z = st.on ? -Math.PI / 4 : Math.PI / 4;
      if (u.btn && u.type === 'ft') u.btn.material.color.set(st.trip ? '#1f6fd1' : '#d22d2d');
      if (u.btn && u.type !== 'ft') u.btn.position.x = (u.btn.userData.x0 = u.btn.userData.x0 || u.btn.position.x) + (st.pressed ? 0.5 : 0);
      if (u.lev) u.lev.rotation.z = u.type === 'v43' ? -(st.pos || 0) * 0.5 : (st.act ? -0.5 : 0.3);
      if (u.roller) u.roller.rotation.z = st.act ? 0.35 : 0;
      const en = m3.sim && m3.sim.en[u.tag];
      if (u.flag) { const fy = u.flagY != null ? u.flagY : 1.5; u.flag.position.y = en ? fy - 0.4 : fy; u.flag.material.color.set(en ? '#e03131' : '#eeeeea'); }
      if (u.led) u.led.material.emissiveIntensity = st.out || (u.type === 'fa' && st.on) || (S.DEV[u.type].sensor && st.pw && st.det) ? 1.5 : 0;
      if (u.horn) u.horn.material.emissiveIntensity = m3.sim && m3.sim.lit[u.tag] ? 1.2 : 0;
      if (u.led14) u.led14.material.emissiveIntensity = st.y14 ? 1.5 : 0;
      if (u.led12) u.led12.material.emissiveIntensity = st.y12 ? 1.5 : 0;
      if (u.lens) u.lens.material.emissiveIntensity = m3.sim && m3.sim.lit[u.tag] ? 1.6 : 0.05;
      if (u.rot) u.rot.rotation.z = (st.x || 0) * Math.PI;
      if (u.hold) u.hold.visible = m3.mode === 'test' && !!st.hold;
      if (u.rod) u.rod.position.x = (u.rod.userData.x0 = u.rod.userData.x0 != null ? u.rod.userData.x0 : u.rod.position.x) + 8 * (st.x || 0);
    });
    const fb = document.getElementById('simInfo');
    if (fb) {
      if (!m3.sim) fb.textContent = '';
      else if (m3.sim.short && S.averias && S.averias.hidden()) fb.innerHTML = `<b class="bad">Cortocircuito</b>: ha saltado la protección. Busca la avería con el polímetro sin tensión.`;
      else if (m3.sim.short) fb.innerHTML = `<b class="bad">Cortocircuito</b> en ${S.esc(m3.sim.short)}. Revisa el cableado.`;
      else {
        const on = Object.entries(m3.sim.en).filter(([, v]) => v).map(([k]) => k);
        const mot = Object.entries(m3.sim.run).filter(([, v]) => v).map(([k, v]) => `${k} ${v > 0 ? 'gira a derechas' : 'gira a izquierdas'}${m3.sim.conn && m3.sim.conn[k] ? (m3.sim.conn[k] === 'Y' ? ' (estrella)' : ' (triángulo)') : ''}`);
        fb.textContent = [on.length ? 'Activados: ' + on.join(', ') : 'Probando', ...mot, ...m3.sim.notes].join(' · ');
      }
    }
  }
  // entradas para simular el montaje en otro sitio (taller): aparatos con su estado propio y cables reales
  m3.simInput = stFn => {
    const list = pieces(), d = {};
    list.forEach(pc => { if (pc.build !== 'kmaux') d[pc.tag] = { type: pc.type, st: stFn(pc.tag, pc.type), p: simP(pc) }; });
    Object.entries(d).forEach(([tag, v]) => { if (v.type === 'km') v.st.noAux = !(m3.ready && S.asm.pos[tag + '+aux'] && mounted(tag + '+aux')); });
    const unmounted = m3.ready ? list.filter(pc => !mounted(pc.key)).map(pc => pc.key) : [];
    return { devs: d, wires: S.asm.cables.concat(m3.ready ? virtualConns() : []).map(c => [m3.ready ? normNode(c.a) : c.a, m3.ready ? normNode(c.b) : c.b]), unmounted, ready: m3.ready };
  };
  m3.setMode = mode => {
    if (mode !== 'mount' && m3.ductMode) m3.setDuctMode(false);
    m3.mode = mode; if (renderer && renderer.xr.isPresenting) setTimeout(drawMenu); m3.st = {}; m3.t0 = performance.now(); cancelPending();
    document.querySelectorAll('[data-mmode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mmode === mode));
    refreshState(); buildSlots();
  };

  // ---------- interacción ----------
  function rayFromMouse(e) {
    const r = renderer.domElement.getBoundingClientRect();
    m3.lastPt = [e.clientX, e.clientY];
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
  }
  function pick() {
    const hits = ray.intersectObjects([...Object.values(m3.groups), ...Object.values(m3.connMeshes), ...(m3.mode === 'mount' && ductGroup ? [ductGroup] : [])], true);
    if (!hits.length) return null;
    const up = o => (!o.userData.screw && o.parent && o.parent.userData.screw ? o.parent : o);
    // un borne con cables encima sigue siendo seleccionable: se prefiere el borne si está justo detrás
    if (m3.mode === 'test') { const d = hits.find(h => h.object.userData.dev); return d ? d.object : null; }
    const sc = hits.find(h => up(h.object).userData.screw && h.distance - hits[0].distance < 2.5);
    // un cable dentro de una canaleta se puede seleccionar a través de las paredes
    const cn = !sc && hits[0].object.userData.duct && hits.find(h => h.object.userData.conn && h.distance - hits[0].distance < 5);
    return up((sc || cn || hits[0]).object);
  }
  function planePoint() { const v = new T.Vector3(), pl = planeZ.clone().applyMatrix4(world.matrixWorld); return ray.ray.intersectPlane(pl, v) ? world.worldToLocal(v) : null; }
  let hovered = null;
  function hover(o) {
    if (hovered === o) return;
    if (hovered && hovered.material && hovered.userData.screw) hovered.material.emissive.set('#000');
    hovered = o; showMag(o);
    if (o && o.material && o.userData.screw) o.material.emissive.set('#ff8a1f');
    if (!renderer.xr.isPresenting) renderer.domElement.style.cursor = o ? 'pointer' : '';
  }
  function actionOf(key) {
    const g = m3.groups[key]; if (!g) return null;
    const pc = pieces().find(p => p.key === key); return pc && pc.build !== 'kmaux' ? S.DEV[g.userData.type].action(pc.p) : null;
  }
  function onDown(e) { if (e.button !== 0) return; rayFromMouse(e); if (downAt()) controls.enabled = false; }
  function onMove(e) { rayFromMouse(e); moveAt(); }
  function onUp() { upAt(); controls.enabled = true; }
  // acciones comunes a ratón y mandos de realidad virtual (el rayo ya está puesto)
  function downAt() {
    // polímetro: clic en un borne coloca la punta de la sonda activa
    if (S.meter && S.meter.on) {
      const hits = ray.intersectObjects(Object.values(m3.groups), true);
      const h = hits.find(h => (h.object.userData.screw || (h.object.parent && h.object.parent.userData.screw)) && h.distance - hits[0].distance < 2.5);
      if (h) { const o = h.object.userData.screw ? h.object : h.object.parent, g = m3.groups[o.userData.dev]; if (g) { S.meter.place(g.userData.tag + ':' + o.userData.screw); return true; } }
    }
    if (m3.mode === 'mount' && m3.ductMode) {
      const p = planePoint(); if (!p) return true;
      if (!m3.ductStart) { m3.ductStart = p; ductPreview(ductFrom(p, p)); renderer.xr.isPresenting && m3.vrSay('Canaleta: elige dónde acaba'); }
      else { const d = ductFrom(m3.ductStart, p); m3.ductStart = null; ductPreview(null); if (d.x1 - d.x0 + d.y1 - d.y0 >= 2) m3.addDuct(d); }
      return true;
    }
    const o = pick();
    if (!o && m3.mode === 'mount' && slotGroup && !m3.pending) { // clic en un hueco: la válvula va sola a su sitio
      const sh = ray.intersectObject(slotGroup, true).find(h => h.object.userData.slot);
      if (sh) { placeInSlot(sh.object.userData.slot); return true; }
    }
    if (!o) { if (m3.pending) cancelPending(); return false; }
    const key = o.userData.dev;
    if (m3.mode === 'test') {
      if (!key) return false;
      if (o.userData.usrBtn) { m3.usrDown = { key, tag: m3.groups[key].userData.tag, btn: o.userData.usrBtn, t: performance.now() }; refreshState(); return true; }
      const a = actionOf(key); if (!a) return false;
      const u = m3.groups[key].userData, st = stOf(u.tag, u.type);
      if (a === 'press') { st.pressed = true; m3.pressed = u.tag; }
      else if (a === 'adjust' && !renderer.xr.isPresenting && m3.lastPt) { if (st.ap == null) { const pc = pieces().find(q => q.key === key); st.ap = +((pc && pc.p.ap) != null ? pc.p.ap : 100); } S.adjustPop(u.tag, st, m3.lastPt[0], m3.lastPt[1], () => refreshState()); }
      else S.applyAction(a, st, true);
      if (a === 'adjust' && renderer.xr.isPresenting && m3.vrSay) m3.vrSay(`${u.tag}: apertura ${st.ap} %`);
      refreshState(); return true;
    }
    if (o.userData.screw && S.asm.covered) { const t = 'Las canaletas están tapadas: quita las tapas para seguir cableando.'; S.toast(t); renderer.xr.isPresenting && m3.vrSay(t); return true; }
    if (o.userData.screw) {
      const tag = m3.groups[key].userData.tag, node = `${tag}:${o.userData.screw}`;
      if (!m3.pending) { m3.pending = node; S.m3.vrSay && renderer.xr.isPresenting && m3.vrSay('Borne ' + node + ': elige el otro extremo'); return true; }
      if (m3.pending === node) { cancelPending(); return true; }
      const da = domOfNode(m3.pending), db = domOfNode(node);
      if (da !== db) { S.toast(da === 'e' || db === 'e' ? 'Un cable eléctrico solo puede ir a bornes eléctricos.' : 'No se puede unir un tubo neumático con uno hidráulico.'); cancelPending(); return true; }
      const n = nd => S.asm.cables.filter(c => c.a === nd || c.b === nd).length, max = TUBE[da].max;
      if (n(node) >= max || n(m3.pending) >= max) { S.toast(da === 'e' ? 'Ese borne ya tiene dos cables: no caben más.' : 'Esa vía ya tiene tres tubos (con una T): no caben más.'); cancelPending(); return true; }
      if (S.asm.cables.some(c => (c.a === node && c.b === m3.pending) || (c.b === node && c.a === m3.pending))) { S.toast('Esos dos puntos ya están unidos.'); cancelPending(); return true; }
      S.asm.cables.push({ id: 'c' + Math.random().toString(36).slice(2, 8), a: m3.pending, b: node, color: m3.color, dom: da });
      cancelPending(); afterConn(); return true;
    }
    if (o.userData.conn) { m3.selConn = o.userData.conn; if (m3.selDuct) { m3.selDuct = null; buildDucts(); } rebuildConns(); m3.renderSide(); return true; }
    if (o.userData.duct) {
      if (o.userData.fixedDuct) return false;
      m3.selDuct = o.userData.duct; m3.selConn = null; buildDucts(); rebuildConns(); m3.renderSide();
      renderer.xr.isPresenting && m3.vrSay('Canaleta seleccionada: pulsa Borrar para quitarla'); return true;
    }
    if (key) {
      const p = planePoint(), pos = S.asm.pos[key];
      const ref = pos.host ? S.asm.pos[pos.host] : pos;
      m3.drag = { key, ox: p ? p.x - ref.x : 0, oy: p ? p.y - ref.y : 0, moved: false }; m3.lastKey = key;
      if (m3.selConn) { m3.selConn = null; rebuildConns(); m3.renderSide(); }
    }
    return true;
  }
  function moveAt() {
    const o = pick();
    if (m3.mode === 'test') { hover(o && o.userData.dev && actionOf(o.userData.dev) ? o : null); return; }
    if (m3.ductMode) { hover(null); if (m3.ductStart) { const p = planePoint(); if (p) ductPreview(ductFrom(m3.ductStart, p)); } return; }
    if (m3.drag) {
      const p = planePoint(); if (!p) return;
      const key = m3.drag.key, g = m3.groups[key], dim = dimOf(key), place = placeOf(g.userData.build), pos = S.asm.pos[key];
      let x = Math.round((p.x - m3.drag.ox) / 0.9) * 0.9, y = p.y - m3.drag.oy;
      if (place === 'front') {
        const hostKey = Object.keys(m3.groups).find(k => m3.groups[k].userData.build === 'km' && Math.abs(S.asm.pos[k].x - x) < 3 && Math.abs(S.asm.pos[k].y - y) < 4 &&
          !Object.entries(S.asm.pos).some(([k2, p2]) => k2 !== key && p2.host === k));
        if (hostKey) { pos.host = hostKey; pos.x = S.asm.pos[hostKey].x; pos.y = S.asm.pos[hostKey].y; }
        else { delete pos.host; y = Math.round(y * 2) / 2; if (overlaps(key, x, y, dim)) return; pos.x = +x.toFixed(2); pos.y = y; }
      } else {
        if (place === 'rail') { const r = RAILS.find(r => Math.abs(r - y) < 3.5); if (r !== undefined && x < 26 && x > -26) y = r; else y = Math.round(y * 2) / 2; }
        else if (place === 'board' && x < BOARD.x1 + 3) y = Math.round((y - BOARD.y0 - 1.5) / 2.5) * 2.5 + BOARD.y0 + 1.5;
        else y = Math.round(y * 2) / 2;
        x = +x.toFixed(2);
        const q = g.userData.wheel && slotsFor()[key];
        if (q && Math.hypot(q.x - x, q.y - y) < 3) { // cerca de su hueco: encaja con la posición y el giro justos
          const r0 = pos.r; pos.r = q.r; if (overlaps(key, q.x, q.y, dimOf(key))) { pos.r = r0; return; }
          if (!pos.r) delete pos.r; pos.x = q.x; pos.y = q.y; m3.drag.moved = true; placeAll(); rebuildConns(); return;
        }
        if (overlaps(key, x, y, dim)) return;
        pos.x = x; pos.y = y;
      }
      m3.drag.moved = true; placeAll(); rebuildConns();
      return;
    }
    hover(o && o.userData.screw ? o : null);
    if (m3.pending) {
      const a = screwWorld(m3.pending), p = planePoint(); if (!a || !p) return;
      p.z = a.z;
      if (preview) { world.remove(preview); preview.geometry.dispose(); }
      const dom = domOfNode(m3.pending);
      preview = new T.Line(new T.BufferGeometry().setFromPoints(connCurve(a, p).getPoints(30)), new T.LineDashedMaterial({ color: dom === 'e' ? S.CABLE[m3.color] : TUBE[dom].color, dashSize: 0.5, gapSize: 0.3 }));
      preview.computeLineDistances(); world.add(preview);
    }
  }
  // pulsación de los botones del USR10: corta (< 0,5 s) o larga (> 0,5 s), como en el aparato real
  m3.usrPress = (tag, btn, long) => {
    const st = stOf(tag, 'usr');
    if (!st.pw) { S.toast(`${tag}: el relé no tiene tensión. Aliméntalo entre A1 y A2 para poder programarlo.`); return; }
    const msg = S.usrFw.press(tag, btn, long, (performance.now() - (m3.t0 || 0)) / 1000);
    if (msg) S.toast(`${tag}: ${msg}`);
    refreshState(); m3.renderSide();
  };
  function upAt() {
    if (m3.usrDown) { const u = m3.usrDown; m3.usrDown = null; m3.usrPress(u.tag, u.btn, performance.now() - u.t > 500); }
    if (m3.pressed) { stOf(m3.pressed).pressed = false; m3.pressed = null; refreshState(); }
    if (m3.drag && m3.drag.moved) { S.emit('asm'); m3.renderSide(); }
    m3.drag = null;
  }

  // ---------- comprobar y ayuda ----------
  function clearHelp() { m3.helpObjs.forEach(o => { if (o.parent) o.parent.remove(o); if (o.geometry) o.geometry.dispose(); }); m3.helpObjs = []; const h = document.getElementById('helpList'); if (h) h.innerHTML = ''; }
  m3.check = function () {
    clearHelp();
    const { errors } = S.devicesFromDoc();
    const unmounted = Object.keys(m3.groups).filter(k => !mounted(k));
    const r = S.compare(S.schemWires(), S.asm.cables.concat(virtualConns()).map(c => Object.assign({}, c, { a: normNode(c.a), b: normNode(c.b) })));
    r.unmounted = unmounted; r.schemErrors = errors;
    r.rollers = m3.rollerIssues();
    r.cfg = pieces().filter(pc => pc.type === 'usr').map(pc => [pc.tag, S.usrFw.diff(pc.tag, pc.p)]).filter(x => x[1]);
    r.total = r.wrong.length + r.missing.length + unmounted.length + r.cfg.length;
    r.ok = r.total === 0 && !errors.length && S.schemWires().length > 0;
    m3.last = r;
    return r;
  };
  const pieceName = k => { const g = m3.groups[k]; if (!g) return k; const b = g.userData.build; return b === 'kmaux' ? `Bloque auxiliar de ${g.userData.tag}` : b === 'kt_front' ? `Bloque temporizador ${g.userData.tag}` : `${g.userData.tag} (${S.DEV[g.userData.type].name})`; };
  const whereTo = k => ({ rail: 'colócalo sobre un carril DIN del armario', panel: 'colócalo dentro del armario', board: 'colócalo en el panel de neumática e hidráulica', front: 'encájalo en la parte frontal de un contactor' }[placeOf(m3.groups[k].userData.build)] || 'colócalo en su sitio');
  m3.showHelp = function (r) {
    clearHelp();
    r.wrong.forEach(c => {
      const a = screwWorld(c.a), b = screwWorld(c.b); if (!a || !b) return;
      const m = new T.Mesh(new T.TubeGeometry(connCurve(a, b, 0), 40, 0.34, 8), new T.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff0000', emissiveIntensity: 0.8, transparent: true, opacity: 0.45 }));
      m.userData.blink = true; world.add(m); m3.helpObjs.push(m);
    });
    r.missing.forEach(([na, nb]) => {
      const a = screwWorld(na), b = screwWorld(nb); if (!a || !b) return;
      const l = new T.Line(new T.BufferGeometry().setFromPoints(connCurve(a, b, 2).getPoints(40)), new T.LineDashedMaterial({ color: '#ff8a00', dashSize: 0.6, gapSize: 0.4 }));
      l.computeLineDistances(); world.add(l); m3.helpObjs.push(l);
      [a, b].forEach(p => { const s = new T.Mesh(new T.SphereGeometry(0.45, 16, 12), new T.MeshStandardMaterial({ color: '#ff8a00', emissive: '#ff8a00', emissiveIntensity: 0.8 })); s.position.copy(p); s.userData.blink = true; world.add(s); m3.helpObjs.push(s); });
    });
    r.unmounted.forEach(k => { const g = m3.groups[k]; if (!g) return; const bh = new T.BoxHelper(g, '#ff2a2a'); scene.add(bh); m3.helpObjs.push(bh); });
    const E = S.esc;
    const col = c => c.virtual ? '' : `<i class="sw" style="background:${c.dom && c.dom !== 'e' ? TUBE[c.dom].color : S.CABLE[c.color]}"></i>`;
    const wrongTxt = c => c.virtual ? `${E(c.a.split(':')[0])} va montado sobre ${E(c.host)}, pero en el esquema su bobina no está en paralelo con la de ${E(c.host)}. Usa un temporizador independiente o móntalo en otro contactor.` : `${E(c.a)} ↔ ${E(c.b)}`;
    document.getElementById('helpList').innerHTML =
      (r.wrong.length ? `<h4>Conexiones mal hechas (${r.wrong.length})</h4><ul>${r.wrong.map(c => `<li>${col(c)}<span>${wrongTxt(c)}</span>${c.virtual ? '' : `<button class="mini" data-del="${c.id}">Quitar</button>`}</li>`).join('')}</ul>` : '') +
      (r.missing.length ? `<h4>Conexiones que faltan (${r.missing.length})</h4><ul>${r.missing.map(([a, b]) => `<li>${E(a)} ↔ ${E(b)}</li>`).join('')}</ul><p class="muted small">Basta con unir cualquier punto que esté al mismo potencial o presión.</p>` : '') +
      (r.unmounted.length ? `<h4>Aparatos sin montar (${r.unmounted.length})</h4><ul>${r.unmounted.map(k => `<li>${E(pieceName(k))}: ${whereTo(k)}</li>`).join('')}</ul>` : '') +
      (r.cfg && r.cfg.length ? `<h4>Relés de seguridad mal programados (${r.cfg.length})</h4><ul>${r.cfg.map(([t, m]) => { const p = (pieces().find(pc => pc.tag === t) || {}).p || {}; return `<li>${E(t)} ${E(m)}. El esquema pide ${E(S.usrPresetOf(p))}: ${E(p.ucfg || 'C.01')} ${E(p.ucfg === 'C.04' ? 'r.02' : p.ureset || 'r.01')} ${E(p.udelay || 'd.--')}${(p.udelay || 'd.--') !== 'd.--' ? ' t = ' + Math.round(+p.T || 0) + ' s' : ''}.</li>`; }).join('')}</ul><p class="muted small">Se programa en modo Probar con sus dos botones (▲ cambia, SEL corto pasa, SEL largo guarda).</p>` : '') +
      (!r.total ? '<p>No hay diferencias con el esquema.</p>' : '');
    document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { m3.deleteConn(b.dataset.del); m3.showHelp(m3.check()); });
  };
  m3.clearHelp = clearHelp;
  m3._project = (x, y, z) => { const v = new T.Vector3(x, y, z).applyMatrix4(world.matrixWorld).project(camera); const r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; };
  m3._screw = n => screwWorld(n);

  // ---------- panel lateral ----------
  m3.renderSide = function () {
    const el = document.getElementById('matList'); if (!el) return;
    const keys = Object.keys(m3.groups).sort();
    el.innerHTML = keys.length ? keys.map(k => {
      const g = m3.groups[k], ok = mounted(k), u = g.userData;
      const name = u.build === 'kmaux' ? 'Bloque aux. frontal' : u.build === 'kt_front' ? 'Temporizador frontal' : u.build === 'kt_din' ? 'Temporizador independiente' : S.DEV[u.type].name;
      const varSel = u.type === 'kt' ? `<select class="variant" data-var="${S.esc(u.tag)}" aria-label="Tipo de temporizador"><option value="din" ${u.build === 'kt_din' ? 'selected' : ''}>Independiente (carril)</option><option value="front" ${u.build === 'kt_front' ? 'selected' : ''}>Bloque sobre contactor</option></select>` : '';
      let usrInfo = '';
      if (u.type === 'usr') {
        const c = S.usrFw.cfg(u.tag);
        usrInfo = `<small class="usrcfg">${c.state === 'ok' ? `Programado: ${S.esc(c.pre)} · ${S.esc(c.p.ucfg)} ${S.esc(c.p.ureset)} ${S.esc(c.p.udelay)}${c.p.udelay !== 'd.--' ? ' ' + c.p.T + ' s' : ''}` : c.state === 'saved' ? 'Guardado: quita y da tensión' : 'Sin configurar: prográmalo en modo Probar (▲ cambia, SEL pasa, SEL largo guarda)'}</small>` +
          (c.state !== 'new' ? `<button class="mini" data-usrreset="${S.esc(u.tag)}" title="Equivale a mantener los dos botones 5 s">Valores de fábrica</button>` : '');
      }
      return `<li class="${ok ? 'ok' : ''}"><b>${S.esc(u.build === 'kmaux' ? u.tag + '+' : u.tag)}</b><span>${S.esc(name)}${varSel}${usrInfo}</span><em>${ok ? 'montado' : 'sin montar'}</em></li>`;
    }).join('') : '<li class="muted">Dibuja primero el esquema: sus aparatos aparecerán aquí.</li>';
    el.querySelectorAll('[data-usrreset]').forEach(b => b.onclick = () => { S.usrFw.reset(b.dataset.usrreset); S.toast(`${b.dataset.usrreset}: valores de fábrica. La pantalla vuelve a P.01 parpadeando.`); refreshState(); S.emit('asm'); m3.renderSide(); });
    el.querySelectorAll('[data-var]').forEach(s => s.onchange = () => {
      const tag = s.dataset.var; S.asm.variant[tag] = s.value;
      S.asm.cables = S.asm.cables.filter(c => !c.a.startsWith(tag + ':') && !c.b.startsWith(tag + ':'));
      delete S.asm.pos[tag]; m3.sync(); S.emit('asm');
      S.toast(s.value === 'front' ? `${tag}: arrastra el bloque hasta la parte frontal de un contactor. Su bobina será la del contactor.` : `${tag}: colócalo en un carril y cablea su bobina A1-A2.`);
    });
    const n = { e: 0, p: 0, h: 0 }; S.asm.cables.forEach(c => n[c.dom || 'e']++);
    document.getElementById('cableInfo').innerHTML = `${n.e} cables${n.p ? ` · ${n.p} tubos de aire` : ''}${n.h ? ` · ${n.h} latiguillos` : ''}` + (m3.selConn ? ' · <button id="delCable" class="danger mini">Borrar seleccionado</button>' : '');
    const d = document.getElementById('delCable'); if (d) d.onclick = () => m3.deleteConn(m3.selConn);
    const di = document.getElementById('ductInfo'), nd = (S.asm.ducts || []).length;
    if (di) {
      di.innerHTML = (S.asm.covered ? S.tr('Canaletas tapadas') + ' · ' : '') + `${nd} canaletas añadidas` + (m3.selDuct ? ' · <button id="delDuct" class="danger mini">Borrar canaleta</button>' : '');
      const dd = document.getElementById('delDuct'); if (dd) dd.onclick = () => m3.deleteDuct(m3.selDuct);
    }
  };

  S.init3D = function () {
    if (!window.THREE || !T.OrbitControls) { document.getElementById('three').innerHTML = '<p class="pad">No se ha podido cargar el motor 3D.</p>'; return; }
    initScene(); m3.sync(); m3.front();
  };
})();
