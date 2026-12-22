/* Simulador SENH · catálogo de dispositivos, símbolos, motor de simulación y comparación.
   DISPOSITIVO = pieza física con todos sus bornes/vías (KM1, 1V1...).
   SÍMBOLO = su dibujo en el esquema; varios símbolos pueden ser del mismo dispositivo.
   Nodo = "ETIQUETA:borne". Dominios: e (eléctrico), p (neumático), h (hidráulico). */
(function () {
  const S = window.SENH = window.SENH || {};
  S.G = 20;
  const COILT = ['A1', 'A2', 'B1', 'B2'];
  const AUX_BLOCK = ['53', '54', '61', '62', '71', '72', '83', '84'];
  S.AUX_BLOCK = AUX_BLOCK;

  // ---------- propiedades editables ----------
  S.PROPS = {
    color: { label: 'Color', options: [['verde', 'verde'], ['rojo', 'rojo'], ['amarillo', 'amarillo'], ['azul', 'azul'], ['blanco', 'blanco'], ['negro', 'negro']] },
    mode: { label: 'Función', options: [['TON', 'TON · retardo a la conexión'], ['TOFF', 'TOFF · retardo a la desconexión'], ['TONOFF', 'TON/TOFF · retardo a ambas']] },
    T: { label: 'Tiempo (s)', num: true },
    ap: { label: 'Apertura del regulador (%)', range: [0, 100] },
    at: { label: 'Lo acciona', cyl: true },
    mando: { label: 'Mando' },
    ucfg: { label: 'Configuración [C]', options: [['C.01', 'C.01 · contactos equivalentes (2 NC / OSSD)'], ['C.02', 'C.02 · contactos antivalentes (NA + NC)'], ['C.03', 'C.03 · alfombra / borde sensible'], ['C.04', 'C.04 · mando bimanual']] },
    ureset: { label: 'Rearme [r]', options: [['r.01', 'r.01 · manual (X1, al soltar el pulsador)'], ['r.02', 'r.02 · automático']] },
    cil: { label: 'Cilindro que acompaña', cylTag: true },
    tomas: { label: 'Número de tomas', options: [['4', '4 tomas'], ['6', '6 tomas'], ['8', '8 tomas'], ['10', '10 tomas'], ['12', '12 tomas']] },
    cpu: { label: 'Modelo de CPU', options: [['1214dc', 'CPU 1214C DC/DC/DC (6ES7214-1AG40-0XB0)'], ['1214ac', 'CPU 1214C AC/DC/Rly (6ES7214-1BG40-0XB0)'], ['1215dc', 'CPU 1215C DC/DC/DC (6ES7215-1AG40-0XB0)']] },
    udelay: { label: 'Retardo [d]', options: [['d.--', 'd.-- · sin retardo'], ['d.01', 'd.01 · retardo a la desconexión'], ['d.02', 'd.02 · retardo a la conexión'], ['d.03', 'd.03 · desvío de tiempo'], ['d.04', 'd.04 · reinicio de tiempo']] }
  };
  const MANDO = {
    pulsador: 'Pulsador y muelle', palanca: 'Palanca con enclavamiento', rodillo: 'Rodillo (final de carrera)', piloto: 'Pilotaje neumático y muelle',
    solenoide: 'Solenoide y muelle', 'biestable-piloto': 'Biestable por pilotaje', 'biestable-solenoide': 'Biestable por solenoides'
  };
  S.MANDO = MANDO;
  // posiciones del taller 3D que pueden accionar finales de carrera y sensores
  S.WORLD_AT = [['@puerta+', 'Taller: puerta abierta (arriba)'], ['@puerta-', 'Taller: puerta cerrada (abajo)'], ['@obst', 'Taller: obstáculo bajo la puerta'],
    ['@cinta_ini', 'Taller: caja al principio de la cinta'], ['@cinta_fin', 'Taller: caja al final de la cinta'], ['@presion', 'Taller: calderín a presión máxima (8 bar)']];
  S.world = { puerta: 0, obst: false };
  S.worldAt = (at, w) => {
    w = w || S.world;
    if (at === '@obst') return !!w.obst;
    if (at === '@puerta+') return (w.puerta || 0) >= 0.985;
    if (at === '@puerta-') return (w.puerta || 0) <= 0.015;
    if (at === '@cinta_ini') return !!w.cinta_ini;
    if (at === '@cinta_fin') return !!w.cinta_fin;
    if (at === '@presion') return !!w.pHigh;
    return false;
  };
  // acción del usuario sobre un aparato (común a esquema, montaje y taller)
  S.applyAction = (a, st, down) => {
    if (a === 'press') { st.pressed = !!down; return true; }
    if (!down || !a) return !!a;
    if (a === 'toggle') st.on = !st.on;
    else if (a === 'toggle:trip') st.trip = !st.trip;
    else if (a === 'toggle:det') st.man = !st.man;
    else if (a === 'adjust') { const cur = st.ap != null ? st.ap : 100; st.ap = cur <= 0 ? 100 : Math.max(0, Math.ceil(cur / 10) * 10 - 10); } // en las gafas VR: pasos de 10 %
    else if (a === 'cycle') { st.cyc = ((st.cyc || 0) + 1) % 4; st.lev = [0, 1, 0, -1][st.cyc]; }
    return true;
  };
  S.atLabel = at => ({ '@puerta+': 'puerta arriba', '@puerta-': 'puerta abajo', '@obst': 'obstáculo', '@cinta_ini': 'caja inicio', '@cinta_fin': 'caja final', '@presion': '8 bar' }[at] || at);
  let curWorld = null; // mundo de la simulación en curso (aire disponible en el taller)
  // ventana flotante para ajustar la apertura de un regulador de caudal (de 1 en 1 %) mientras se simula
  S.adjustPop = (tag, st, x, y, onChange) => {
    let el = document.getElementById('apPop');
    if (!el) { el = document.createElement('div'); el.id = 'apPop'; el.className = 'appop'; document.body.appendChild(el); }
    const v0 = st.ap != null ? st.ap : 100;
    el.innerHTML = `<b>${tag}</b> <span>Apertura</span><input type="range" min="0" max="100" step="1" value="${v0}" aria-label="Apertura"><input type="number" min="0" max="100" step="1" value="${v0}" aria-label="Apertura (%)"> % <button class="mini" aria-label="Cerrar">×</button>`;
    el.style.left = Math.min(window.innerWidth - 330, Math.max(8, x + 12)) + 'px'; el.style.top = Math.min(window.innerHeight - 60, Math.max(8, y - 20)) + 'px'; el.hidden = false;
    const [rg, nb] = el.querySelectorAll('input');
    const set = v => { v = Math.max(0, Math.min(100, Math.round(+v || 0))); st.ap = v; rg.value = v; nb.value = v; onChange && onChange(); };
    rg.oninput = () => set(rg.value); nb.oninput = () => set(nb.value);
    el.querySelector('button').onclick = () => { el.hidden = true; };
    setTimeout(() => { const off = e => { if (!el.contains(e.target)) { el.hidden = true; document.removeEventListener('pointerdown', off, true); } }; document.addEventListener('pointerdown', off, true); });
  };
  // ----- Sentry USR10: ajustes predeterminados y pantalla -----
  S.USR_PRESETS = { 'P.01': ['C.01', 'r.01'], 'P.02': ['C.01', 'r.02'], 'P.03': ['C.02', 'r.01'], 'P.04': ['C.02', 'r.02'], 'P.05': ['C.03', 'r.01'], 'P.06': ['C.03', 'r.02'], 'P.07': ['C.04', 'r.02'] };
  S.usrPresetOf = p => { const d = p.udelay || 'd.--'; if (d !== 'd.--') return 'CUS'; return Object.keys(S.USR_PRESETS).find(k => S.USR_PRESETS[k][0] === (p.ucfg || 'C.01') && S.USR_PRESETS[k][1] === (p.ureset || 'r.01')) || 'CUS'; };
  S.usrFmtT = t => t >= 100 ? String(Math.round(t)) : t >= 10 ? (Math.round(t * 10) / 10).toFixed(1).replace(/\.0$/, '') : (Math.round(t * 10) / 10).toFixed(1);
  // texto de la pantalla en funcionamiento
  S.usrRunText = (st, p) => !st.pw ? '' : st.fault && st.fault !== 'dis' ? st.fault : st.timing ? S.usrFmtT(st.rem) : S.usrPresetOf(p);
  const INLINE = name => ({ name, prefix: '0Z', dom: 'p', place: 'board', termsFor: () => ['1', '2'], conduct: () => [['1', '2']] });
  const sensor = (name, prefix) => ({ name, prefix, dom: 'e', place: 'free', sensor: true, termsFor: () => ['BN', 'BU', 'BK'], props: ['at'], action: () => 'toggle:det',
    conduct: s => s.pw && s.det ? [['BN', 'BK']] : [],
    update: (s, p, ctx, tag) => {
      const pw = ctx.energ(tag, 'BN', 'BU'), det = ctx.atPos(p.at) || !!s.man; let ch = false;
      if (pw !== !!s.pw) { s.pw = pw; ch = true; } if (det !== !!s.det) { s.det = det; ch = true; } return ch;
    } });

  // ---------- dispositivos ----------
  const energ = (ctx, tag, a, b) => ctx.energ(tag, a, b);
  const XB_N = Array.from({ length: 12 }, (_, i) => String(i + 1));
  const XB_TERMS = XB_N.map(n => n + 'a').concat(XB_N.map(n => n + 'b')), XB_PAIRS = XB_N.map(n => [n + 'a', n + 'b']);
  S.XB_N = XB_N;
  const atPos = (ctx, at) => ctx.atPos(at);
  S.DEV = {
    red: { name: 'Red de alimentación', prefix: 'RED', fixed: true, dom: 'e', place: 'rail', termsFor: () => ['L1', 'L2', 'L3', 'N', 'PE'],
      src: () => ({ L1: 'L1', L2: 'L2', L3: 'L3', N: 'N', PE: 'PE' }) },
    // ABB CP-E 24/5.0: entrada L, N, PE (abajo); salida L+, L+, L-, L- y contacto 13-14 «OUTPUT OK» (arriba)
    fa: { name: 'Fuente de alimentación ABB CP-E 24/5.0', prefix: 'G', dom: 'e', place: 'rail', termsFor: () => ['L', 'N', 'PE', 'L+', 'L-', '13', '14'],
      src: (p, s) => s && s.on ? { 'L+': 'DCP', 'L-': 'DCN' } : {},
      conduct: s => s && s.on ? [['13', '14']] : [],
      update: (s, p, ctx, tag) => { const e = energ(ctx, tag, 'L', 'N'); if (e !== !!s.on) { s.on = e; return true; } return false; } },
    tr: { name: 'Transformador 230/24 V AC', prefix: 'T', dom: 'e', place: 'rail', termsFor: () => ['L', 'N', 'a', 'b'],
      src: (p, s) => s && s.on ? { a: 'ACA', b: 'ACB' } : {},
      update: (s, p, ctx, tag) => { const e = energ(ctx, tag, 'L', 'N'); if (e !== !!s.on) { s.on = e; return true; } return false; } },
    q2: { name: 'Magnetotérmico bipolar 2P', prefix: 'Q', dom: 'e', place: 'rail', termsFor: () => ['1', '2', '3', '4'], init: { on: true }, action: () => 'toggle',
      conduct: s => s.on ? [['1', '2'], ['3', '4']] : [] },
    q3: { name: 'Guardamotor 3P', prefix: 'Q', dom: 'e', place: 'rail', termsFor: () => ['1', '2', '3', '4', '5', '6'], init: { on: true }, action: () => 'toggle',
      conduct: s => s.on ? [['1', '2'], ['3', '4'], ['5', '6']] : [] },
    q3m: { name: 'Magnetotérmico tripolar 3P', prefix: 'Q', dom: 'e', place: 'rail', termsFor: () => ['1', '2', '3', '4', '5', '6'], init: { on: true }, action: () => 'toggle',
      conduct: s => s.on ? [['1', '2'], ['3', '4'], ['5', '6']] : [] },
    rcd2: { name: 'Diferencial 2P (30 mA)', prefix: 'Q', dom: 'e', place: 'rail', termsFor: () => ['1', '2', 'N1', 'N2'], init: { on: true }, action: () => 'toggle',
      conduct: s => s.on ? [['1', '2'], ['N1', 'N2']] : [] },
    rcd4: { name: 'Diferencial 4P (30 mA)', prefix: 'Q', dom: 'e', place: 'rail', termsFor: () => ['1', '2', '3', '4', '5', '6', 'N1', 'N2'], init: { on: true }, action: () => 'toggle',
      conduct: s => s.on ? [['1', '2'], ['3', '4'], ['5', '6'], ['N1', 'N2']] : [] },
    xb: { name: 'Bornero (12 bornes)', prefix: 'X', dom: 'e', place: 'rail', termsFor: () => XB_TERMS,
      conduct: () => XB_PAIRS },
    pna: { name: 'Pulsador NA', prefix: 'S', dom: 'e', place: 'panel', termsFor: () => ['13', '14'], action: () => 'press', props: ['color'], defaults: { color: 'verde' },
      conduct: s => s.pressed ? [['13', '14']] : [] },
    pnc: { name: 'Pulsador NC', prefix: 'S', dom: 'e', place: 'panel', termsFor: () => ['11', '12'], action: () => 'press', props: ['color'], defaults: { color: 'rojo' },
      conduct: s => s.pressed ? [] : [['11', '12']] },
    sel: { name: 'Selector 2 posiciones', prefix: 'S', dom: 'e', place: 'panel', termsFor: () => ['13', '14'], action: () => 'toggle',
      conduct: s => s.on ? [['13', '14']] : [] },
    fc: { name: 'Final de carrera eléctrico', prefix: 'SQ', dom: 'e', place: 'free', termsFor: () => ['13', '14', '21', '22'], props: ['at'],
      action: p => !p.at || p.at[0] === '@' ? 'press' : null,
      conduct: s => s.act ? [['13', '14']] : [['21', '22']],
      update: (s, p, ctx) => { const a = atPos(ctx, p.at) || !!s.pressed; if (a !== !!s.act) { s.act = a; return true; } return false; } },
    km: { name: 'Contactor', prefix: 'KM', dom: 'e', place: 'rail', termsFor: () => ['A1', 'A2', '1', '2', '3', '4', '5', '6', '13', '14', '21', '22', ...AUX_BLOCK],
      conduct: s => {
        const aux = s.noAux ? [] : (s.en ? [['53', '54'], ['83', '84']] : [['61', '62'], ['71', '72']]);
        return (s.en ? [['1', '2'], ['3', '4'], ['5', '6'], ['13', '14']] : [['21', '22']]).concat(aux);
      },
      update: (s, p, ctx, tag) => { const e = energ(ctx, tag, 'A1', 'A2'); if (e !== !!s.en) { s.en = e; return true; } return false; } },
    kt: { name: 'Temporizador', prefix: 'KT', dom: 'e', place: 'rail', termsFor: () => ['A1', 'A2', '55', '56', '67', '68'], props: ['mode', 'T'], defaults: { mode: 'TON', T: 3 },
      conduct: s => s.out ? [['67', '68']] : [['55', '56']],
      update: (s, p, ctx, tag) => {
        const e = energ(ctx, tag, 'A1', 'A2'), T = Math.max(0.1, +p.T || 3), now = ctx.now; let ch = false;
        if (e !== !!s.en) { s.en = e; if (e) s.tOn = now; else { s.tOff = now; s.outAtOff = !!s.out; } ch = true; }
        const m = p.mode || 'TON';
        let out;
        if (m === 'TON') out = e && now - s.tOn >= T;
        else if (m === 'TOFF') out = e || (s.tOff != null && s.outAtOff && now - s.tOff < T);
        else out = e ? now - s.tOn >= T : (s.tOff != null && s.outAtOff && now - s.tOff < T);
        s.timing = (e && !out) || (!e && out);
        s.rem = s.timing ? Math.max(0, T - (now - (e ? s.tOn : s.tOff))) : 0;
        if (out !== !!s.out) { s.out = out; ch = true; }
        return ch;
      } },
    ft: { name: 'Relé térmico', prefix: 'F', dom: 'e', place: 'rail', termsFor: () => ['1', '2', '3', '4', '5', '6', '95', '96', '97', '98'], action: () => 'toggle:trip',
      conduct: s => [['1', '2'], ['3', '4'], ['5', '6'], s.trip ? ['97', '98'] : ['95', '96']] },
    prs: { name: 'Presostato', prefix: 'SP', dom: 'e', place: 'free', termsFor: () => ['11', '12', '13', '14'], props: ['at'],
      action: p => !p.at || p.at[0] === '@' ? 'press' : null,
      conduct: s => s.act ? [['13', '14']] : [['11', '12']],
      update: (s, p, ctx) => { const a = atPos(ctx, p.at) || !!s.pressed; if (a !== !!s.act) { s.act = a; return true; } return false; } },
    // Relé de seguridad ABB Sentry USR10 (manual 2TLC010002M0701): A1/A2 24 V DC, T1/T2 salidas de prueba, R1/R2 entradas,
    // X1 entrada de rearme, X4 salida (luz del pulsador de rearme / circuito de prueba), 13-14 23-24 33-34 NA y 41-42 NC
    usr: { name: 'Relé de seguridad ABB Sentry USR10', prefix: 'K', dom: 'e', place: 'rail', props: ['ucfg', 'ureset', 'udelay', 'T'], defaults: { ucfg: 'C.01', ureset: 'r.01', udelay: 'd.--', T: 3 },
      termsFor: () => ['A1', 'A2', 'T1', 'T2', 'R1', 'R2', 'X1', 'X4', '13', '14', '23', '24', '33', '34', '41', '42'],
      src: (p, s) => s && s.pw ? Object.assign({ T1: 'ST1', T2: 'ST2' }, s.lamp || (s.x4 && !p.unconf) ? { X4: 'DCP' } : {}) : {},
      conduct: s => s.out ? [['13', '14'], ['23', '24'], ['33', '34']] : [['41', '42']],
      update: (s, p, ctx, tag) => {
        const sig = () => JSON.stringify([s.pw, s.out, s.lamp, s.x4, s.ch1, s.ch2, s.fault, s.active, s.armed, s.timing]);
        const before = sig(), now = ctx.now;
        const pw = ctx.energ(tag, 'A1', 'A2');
        if (pw && !s.pw) { Object.assign(s, { armed: true, fault: '', out: false, active: false, onAt: null, offAt: null, t1: null, t2: null, bootAt: now }); }
        s.pw = pw;
        if (!pw || p.unconf) { Object.assign(s, { out: false, active: false, lamp: false, x4: false, ch1: false, ch2: false, timing: false }); return sig() !== before; }
        const has = (n, x) => ctx.has(tag + ':' + n, x);
        const sg1 = has('R1', 'ST1') || has('R1', 'DCP'), sg2 = has('R2', 'ST2') || has('R2', 'DCP');
        const cross = has('R1', 'ST2') || has('R2', 'ST1');
        const C = p.ucfg || 'C.01', manual = (p.ureset || 'r.01') === 'r.01' && C !== 'C.04';
        if (sg1 && !s.ch1) s.t1 = now; if (sg2 && !s.ch2) s.t2 = now;
        s.ch1 = sg1; s.ch2 = C === 'C.02' ? !sg2 : sg2;
        let acc, opened;
        if (C === 'C.02') { acc = sg1 && !sg2; opened = !sg1 && sg2; }
        else if (C === 'C.03') { acc = sg1 && sg2 && !cross; opened = !acc; }
        else if (C === 'C.04') { acc = sg1 && sg2 && Math.abs((s.t1 || 0) - (s.t2 || 0)) <= 0.5; opened = !sg1 && !sg2; }
        else { acc = sg1 && sg2; opened = !sg1 && !sg2; }
        if (C !== 'C.03' && cross) s.fault = has('R1', 'ST2') ? 'E.51' : 'E.52';
        const was = !!s.active;
        if (s.active && !acc) { s.active = false; s.armed = false; }
        if (opened) { s.armed = true; if (s.fault && !cross) s.fault = ''; }
        if (!s.active && !s.armed && acc && !s.fault && (C === 'C.01' || C === 'C.02')) s.fault = 'dis';
        const x1 = ctx.energ(tag, 'X1', 'A2');
        const ok = acc && s.armed && !s.fault && !s.active;
        if (ok && (manual ? (s.x1prev && !x1) : x1)) s.active = true;
        s.x1prev = x1;
        // temporizador
        const T = Math.max(0, +p.T || 0), d = p.udelay || 'd.--';
        if (s.active && !was) s.onAt = now; if (!s.active && was) s.offAt = now;
        let out = s.active, timing = false, rem = 0;
        const inT = s.offAt != null && now - s.offAt < T && s.hadOut;
        if (d === 'd.04' && !s.active && inT && acc && !s.fault) { s.active = true; s.armed = false; s.offAt = null; } // reinicio: vuelve sin rearme dentro de T
        if (d === 'd.01' || d === 'd.04') { out = s.active || !!inT; timing = !s.active && out; rem = timing ? T - (now - s.offAt) : 0; }
        else if (d === 'd.02') { out = s.active && now - s.onAt >= T; timing = s.active && !out; rem = timing ? T - (now - s.onAt) : 0; }
        else if (d === 'd.03') { out = s.active && now - s.onAt < T; timing = out; rem = timing ? T - (now - s.onAt) : 0; }
        if (s.active) s.hadOut = true; else if (!inT) s.hadOut = false;
        s.out = out; s.timing = timing; s.rem = Math.max(0, rem);
        s.lamp = manual && acc && s.armed && !s.fault && !s.active;
        s.x4 = !manual; // en rearme automático X4 alimenta el circuito de prueba X1/X4
        return sig() !== before;
      } },
    // Siemens S7-1200: 14 entradas digitales (I0.0-I1.5, común 1M) y 10 salidas (Q0.0-Q1.1).
    // AC/DC/Rly: alimentación L1 N 230 V, salidas por relé en dos grupos (1L: Q0.0-Q0.4, 2L: Q0.5-Q1.1) y fuente de sensores L+ M (aquí L+S, MS).
    // DC/DC/DC: alimentación L+ M 24 V (pasa a L+S MS), salidas a transistor que dan la tensión de 3L+.
    plc: { name: 'Autómata Siemens S7-1200', prefix: 'KF', dom: 'e', place: 'rail', props: ['cpu'], defaults: { cpu: '1214dc' },
      termsFor: p => S.plcTerms(p.cpu),
      src: (p, s) => s && s.pw && S.plcAC(p.cpu) ? { 'L+S': 'DCP', MS: 'DCN' } : {},
      conduct: (s, p) => {
        const ac = S.plcAC(p.cpu), out = ac ? [] : [['L+', 'L+S'], ['M', 'MS']];
        if (s.pw && s.q) PLC_DQ.forEach((q, i) => { if (s.q[q]) out.push([ac ? (i < 5 ? '1L' : '2L') : '3L+', q]); });
        return out;
      },
      update: (s, p, ctx, tag) => {
        const ac = S.plcAC(p.cpu), pw = ac ? ctx.energ(tag, 'L1', 'N') : ctx.energ(tag, 'L+', 'M');
        const i = {}; PLC_DI.forEach(a => { i[a] = pw && ctx.energ(tag, a, '1M'); });
        const q = pw && S.plc ? S.plc.outputs(tag, i, p) : {};
        const sig = JSON.stringify([pw, i, q]); if (sig === s.sig) return false;
        s.sig = sig; s.pw = pw; s.i = i; s.q = q; if (!pw && S.plc) S.plc.seenOff(tag); return true;
      } },
    pse: { name: 'Seta de emergencia 2 canales', prefix: 'S', dom: 'e', place: 'panel', termsFor: () => ['11', '12', '21', '22'], action: () => 'toggle',
      conduct: s => s.on ? [] : [['11', '12'], ['21', '22']] },
    h: { name: 'Piloto de señalización', prefix: 'H', dom: 'e', place: 'panel', termsFor: () => ['X1', 'X2'], props: ['color'], defaults: { color: 'verde' } },
    m3: { name: 'Motor trifásico (3 bornes)', prefix: 'M', dom: 'e', place: 'free', termsFor: () => ['U', 'V', 'W'] },
    m6: { name: 'Motor trifásico de 6 bornes', prefix: 'M', dom: 'e', place: 'free', termsFor: () => ['U1', 'V1', 'W1', 'U2', 'V2', 'W2'] },
    ha: { name: 'Sirena', prefix: 'HA', dom: 'e', place: 'free', termsFor: () => ['X1', 'X2'] },
    sfe: sensor('Sensor fotoeléctrico PNP', 'B'),
    sin: sensor('Sensor inductivo PNP', 'B'),
    sca: sensor('Sensor capacitivo PNP', 'B'),

    // ----- neumática -----
    src_p: { name: 'Fuente de aire comprimido', prefix: '0Z', dom: 'p', place: 'board', termsFor: () => ['1'], src: () => (curWorld && curWorld.air === false ? {} : { 1: 'P' }) },
    v32: { name: 'Válvula 3/2 NC', prefix: '1V', dom: 'p', place: 'board', props: ['mando', 'at'], mandos: ['pulsador', 'palanca', 'rodillo', 'piloto', 'solenoide'], defaults: { mando: 'pulsador' },
      termsFor: p => ['1', '2', ...(p.mando === 'piloto' ? ['12'] : []), ...(p.mando === 'solenoide' ? ['A1', 'A2'] : [])],
      action: p => p.mando === 'pulsador' ? 'press' : p.mando === 'palanca' ? 'toggle' : null,
      src: () => ({ 3: 'R' }), conduct: s => s.act ? [['1', '2']] : [['2', '3']],
      update: (s, p, ctx, tag) => {
        const m = p.mando; const a = m === 'pulsador' ? !!s.pressed : m === 'palanca' ? !!s.on : m === 'rodillo' ? (s.phys != null ? s.phys : atPos(ctx, p.at)) : m === 'piloto' ? ctx.pr(tag + ':12') : energ(ctx, tag, 'A1', 'A2');
        if (a !== !!s.act) { s.act = a; return true; } return false;
      } },
    v52: { name: 'Válvula 5/2', prefix: '1V', dom: 'p', place: 'board', props: ['mando'], mandos: ['pulsador', 'palanca', 'piloto', 'solenoide', 'biestable-piloto', 'biestable-solenoide'], defaults: { mando: 'piloto' },
      termsFor: p => ['1', '2', '4', ...({ piloto: ['14'], 'biestable-piloto': ['14', '12'], solenoide: ['A1', 'A2'], 'biestable-solenoide': ['A1', 'A2', 'B1', 'B2'] }[p.mando] || [])],
      action: p => p.mando === 'pulsador' ? 'press' : p.mando === 'palanca' ? 'toggle' : null,
      src: () => ({ 3: 'R', 5: 'R' }), conduct: s => s.act ? [['1', '4'], ['2', '3']] : [['1', '2'], ['4', '5']],
      update: (s, p, ctx, tag) => {
        const m = p.mando; let a = !!s.act;
        if (m === 'pulsador') a = !!s.pressed; else if (m === 'palanca') a = !!s.on;
        else if (m === 'piloto') a = ctx.pr(tag + ':14'); else if (m === 'solenoide') a = energ(ctx, tag, 'A1', 'A2');
        else if (m === 'biestable-piloto') { const x = ctx.pr(tag + ':14'), y = ctx.pr(tag + ':12'); if (x && !y) a = true; if (y && !x) a = false; }
        else if (m === 'biestable-solenoide') { const x = energ(ctx, tag, 'A1', 'A2'), y = energ(ctx, tag, 'B1', 'B2'); if (x && !y) a = true; if (y && !x) a = false; }
        if (a !== !!s.act) { s.act = a; return true; } return false;
      } },
    vor: { name: 'Válvula selectora (O)', prefix: '1V', dom: 'p', place: 'board', termsFor: () => ['X', 'Y', '2'],
      conduct: (s, p, ctx, tag) => ctx.pr(tag + ':X') ? [['X', '2']] : ctx.pr(tag + ':Y') ? [['Y', '2']] : [['X', '2']] },
    vand: { name: 'Válvula de simultaneidad (Y)', prefix: '1V', dom: 'p', place: 'board', termsFor: () => ['X', 'Y', '2'],
      conduct: (s, p, ctx, tag) => { const x = ctx.pr(tag + ':X'), y = ctx.pr(tag + ':Y'); return x && y ? [['X', '2']] : !x ? [['X', '2']] : [['Y', '2']]; } },
    // regulador de caudal unidireccional: libre de 1 a 2 (antirretorno), estrangulado de 2 a 1 según la apertura
    vrc: { name: 'Regulador de caudal unidireccional', prefix: '1V', dom: 'p', place: 'board', termsFor: () => ['1', '2'], conduct: () => [['1', '2']],
      props: ['ap'], defaults: { ap: '100' }, action: () => 'adjust' },
    // distribuidor de una línea de presión (método cascada): las 8 salidas están unidas
    pdist: { name: 'Línea de presión con tomas', prefix: 'L', dom: 'p', place: 'board', props: ['tomas'], defaults: { tomas: '8' },
      termsFor: p => PD_T.slice(0, +(p && p.tomas) || 8),
      conduct: (s, p) => PD_T.slice(1, +(p && p.tomas) || 8).map(t => ['1', t]) },
    // manómetros: indican la presión que llega a su toma
    mano: { name: 'Manómetro', prefix: 'MN', dom: 'p', place: 'board', termsFor: () => ['1'],
      update: (s, p, ctx, tag) => { const b = ctx.pr(tag + ':1') ? 6 : 0; if (b !== s.bar) { s.bar = b; return true; } return false; } },
    manoh: { name: 'Manómetro hidráulico', prefix: 'MN', dom: 'h', place: 'board', termsFor: () => ['1'],
      update: (s, p, ctx, tag) => { const b = ctx.pr(tag + ':1') ? 60 : 0; if (b !== s.bar) { s.bar = b; return true; } return false; } },
    cse: { name: 'Cilindro de simple efecto', prefix: '1A', dom: 'p', place: 'board', termsFor: () => ['A'], cyl: 'single' },
    cda: { name: 'Cilindro de doble efecto', prefix: '1A', dom: 'p', place: 'board', termsFor: () => ['A', 'B'], cyl: 'double' },
    // ----- neumática: producción y tratamiento del aire (pasan el aire de 1 a 2) -----
    comp: { name: 'Compresor', prefix: '0Z', dom: 'p', place: 'board', termsFor: () => ['1'], src: () => (curWorld && curWorld.air === false ? {} : { 1: 'P' }) },
    compv: { name: 'Compresor de caudal ajustable', prefix: '0Z', dom: 'p', place: 'board', termsFor: () => ['1'], src: () => (curWorld && curWorld.air === false ? {} : { 1: 'P' }) },
    frl: Object.assign(INLINE('Unidad de mantenimiento (filtro, regulador y manómetro)'), {
      update: (s, p, ctx, tag) => { const b = ctx.pr(tag + ':2') ? 6 : 0; if (b !== s.bar) { s.bar = b; return true; } return false; } }),
    fr: INLINE('Unidad de mantenimiento (símbolo simplificado)'),
    dep_v: INLINE('Depósito de aire vertical'),
    dep_h: INLINE('Depósito de aire horizontal'),
    filtro: INLINE('Filtro'),
    filtro_pm: INLINE('Filtro con purga manual'),
    filtro_pa: INLINE('Filtro con purga automática'),
    sep_m: INLINE('Separador de agua con purga manual'),
    sep_a: INLINE('Separador de agua con purga automática'),
    lubric: INLINE('Lubricador'),
    enfri: INLINE('Enfriador (refrigerador de aire)'),
    secador: INLINE('Secador de aire'),
    // ----- neumática: actuadores -----
    // simple efecto con muelle de avance: el vástago está fuera en reposo y entra con aire por B
    cse_r: { name: 'Cilindro de simple efecto (vástago fuera en reposo)', prefix: '1A', dom: 'p', place: 'board', termsFor: () => ['B'], cyl: 'single_r', init: { x: 1 } },
    csv: { name: 'Cilindro sin vástago', prefix: '1A', dom: 'p', place: 'board', termsFor: () => ['A', 'B'], cyl: 'double' },
    cguia: { name: 'Cilindro con guía', prefix: '1A', dom: 'p', place: 'board', termsFor: () => ['A', 'B'], cyl: 'double' },
    // multiposición: dos cilindros unidos por la culata; carreras 1/3 y 2/3 → 4 posiciones
    cmp: { name: 'Cilindro multiposición', prefix: '1A', dom: 'p', place: 'board', termsFor: () => ['A1', 'B1', 'A2', 'B2'], cyl: 'multi' },
    semig: { name: 'Actuador semigiratorio', prefix: '1A', dom: 'p', place: 'board', termsFor: () => ['A', 'B'], cyl: 'double' },
    motp: { name: 'Motor neumático', prefix: '1A', dom: 'p', place: 'board', termsFor: () => ['1', '2'] },
    // tobera de aspiración (eyector): con aire en 1 hace vacío (V) en su toma V
    tobera: { name: 'Tobera de aspiración (vacío)', prefix: '1Z', dom: 'p', place: 'board', termsFor: () => ['1', 'V'],
      src: (p, s) => (s && s.on ? { V: 'V' } : {}),
      update: (s, p, ctx, tag) => { const on = ctx.pr(tag + ':1'); if (on !== !!s.on) { s.on = on; return true; } return false; } },
    ventosa: { name: 'Ventosa', prefix: '1Z', dom: 'p', place: 'board', termsFor: () => ['1'],
      update: (s, p, ctx, tag) => { const n = tag + ':1', h = ctx.has(n, 'V') && !ctx.has(n, 'P') && !ctx.vent(n); if (h !== !!s.hold) { s.hold = h; return true; } return false; } },
    // regla de distancia: solo dibujo, marca dónde actúan los finales de carrera de un cilindro
    regla: { name: 'Regla de distancia', prefix: 'RG', dom: 'p', place: 'board', noAsm: true, termsFor: () => [], props: ['cil'] },

    // ----- hidráulica -----
    src_h: { name: 'Grupo hidráulico', prefix: '0P', dom: 'h', place: 'board', termsFor: () => ['P', 'T'], src: () => ({ P: 'P', T: 'T' }) },
    v42: { name: 'Válvula 4/2', prefix: '1V', dom: 'h', place: 'board', props: ['mando'], mandos: ['palanca', 'solenoide'], defaults: { mando: 'palanca' },
      termsFor: p => ['P', 'T', 'A', 'B', ...(p.mando === 'solenoide' ? ['A1', 'A2'] : [])], action: p => p.mando === 'palanca' ? 'toggle' : null,
      conduct: s => s.act ? [['P', 'A'], ['B', 'T']] : [['P', 'B'], ['A', 'T']],
      update: (s, p, ctx, tag) => { const a = p.mando === 'palanca' ? !!s.on : energ(ctx, tag, 'A1', 'A2'); if (a !== !!s.act) { s.act = a; return true; } return false; } },
    v43: { name: 'Válvula 4/3 centro cerrado', prefix: '1V', dom: 'h', place: 'board', props: ['mando'], mandos: ['palanca', 'solenoide'], defaults: { mando: 'palanca' },
      termsFor: p => ['P', 'T', 'A', 'B', ...(p.mando === 'solenoide' ? ['A1', 'A2', 'B1', 'B2'] : [])], action: p => p.mando === 'palanca' ? 'cycle' : null,
      conduct: s => s.pos === 1 ? [['P', 'A'], ['B', 'T']] : s.pos === -1 ? [['P', 'B'], ['A', 'T']] : [],
      update: (s, p, ctx, tag) => {
        let a; if (p.mando === 'palanca') a = s.lev || 0;
        else { const x = energ(ctx, tag, 'A1', 'A2'), y = energ(ctx, tag, 'B1', 'B2'); a = x && !y ? 1 : y && !x ? -1 : 0; }
        if (a !== (s.pos || 0)) { s.pos = a; return true; } return false;
      } },
    hcv: { name: 'Válvula antirretorno', prefix: '1V', dom: 'h', place: 'board', termsFor: () => ['1', '2'],
      conduct: (s, p, ctx, tag) => ctx.pr(tag + ':1') ? [['1', '2']] : [] },
    hlp: { name: 'Limitadora de presión', prefix: '0V', dom: 'h', place: 'board', termsFor: () => ['P', 'T'] },
    hcd: { name: 'Cilindro hidráulico doble efecto', prefix: '1A', dom: 'h', place: 'board', termsFor: () => ['A', 'B'], cyl: 'double' }
  };
  Object.values(S.DEV).forEach(d => { d.props = d.props || []; d.defaults = d.defaults || {}; d.conduct = d.conduct || (() => []); d.action = d.action || (() => null); });
  // bornes repetidos en el aparato real que en el esquema son uno solo (puenteados por dentro)
  S.TERM_ALIAS = { fa: { 'L+2': 'L+', 'L-2': 'L-' } };
  S.termDom = (type, t) => { const d = S.DEV[type]; return d.dom !== 'e' && COILT.includes(t) ? 'e' : d.dom; };
  // bornes del S7-1200 según el modelo
  const PD_T = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
  const PLC_DI = ['I0.0', 'I0.1', 'I0.2', 'I0.3', 'I0.4', 'I0.5', 'I0.6', 'I0.7', 'I1.0', 'I1.1', 'I1.2', 'I1.3', 'I1.4', 'I1.5'];
  const PLC_DQ = ['Q0.0', 'Q0.1', 'Q0.2', 'Q0.3', 'Q0.4', 'Q0.5', 'Q0.6', 'Q0.7', 'Q1.0', 'Q1.1'];
  S.PLC_DI = PLC_DI; S.PLC_DQ = PLC_DQ;
  S.plcAC = cpu => cpu === '1214ac';
  S.PLC_NAME = { '1214dc': 'CPU 1214C DC/DC/DC', '1214ac': 'CPU 1214C AC/DC/Rly', '1215dc': 'CPU 1215C DC/DC/DC' };
  S.plcPower = cpu => S.plcAC(cpu) ? ['L1', 'N', 'PE'] : ['L+', 'M', 'PE'];
  S.plcCommons = cpu => S.plcAC(cpu) ? ['1L', '2L'] : ['3L+', '3M'];
  S.plcTerms = cpu => [...S.plcPower(cpu), 'L+S', 'MS', '1M', ...PLC_DI, ...S.plcCommons(cpu), ...PLC_DQ];
  S.devProps = (type, p) => Object.assign({}, S.DEV[type].defaults, p || {});

  S.COLORS = { verde: '#2f9e44', rojo: '#e03131', amarillo: '#f2b705', azul: '#1c7ed6', blanco: '#f1f3f5', negro: '#25282b' };

  // ---------- símbolos ----------
  const L = (x1, y1, x2, y2, c) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${c ? ` class="${c}"` : ''}/>`;
  const P = (d, c) => `<path d="${d}"${c ? ` class="${c}"` : ''}/>`;
  const T = (x, y, t, c, a) => `<text x="${x}" y="${y}" class="${c || 'sm'}" text-anchor="${a || 'middle'}">${t}</text>`;
  const NO = (x, closed) => L(x, -40, x, -16) + L(x, 16, x, 40) + (closed ? L(x, 16, x, -16, 'blade') : L(x, 16, x - 13, -14, 'blade'));
  const NC = (x, open) => L(x, -40, x, -16) + L(x, -16, x + 10, -16) + L(x, 16, x, 40) + (open ? L(x, 16, x - 13, -14, 'blade') : L(x, 16, x + 11, -19, 'blade'));
  const ARC = x => P(`M${x - 5},-16 A5 5 0 0 1 ${x + 5},-16`);
  const XB = x => L(x - 4, -20, x + 4, -12) + L(x - 4, -12, x + 4, -20);
  const PUSH = ax => P(`M${ax + 4},-8 L${ax},-8 L${ax},8 L${ax + 4},8`);
  const TURN = ax => P(`M${ax + 4},-8 L${ax},-8 L${ax},8 L${ax - 4},8`);
  const MAN = ax => P(`M${ax},-8 L${ax},8`) + L(ax, -8, ax + 4, -8);
  const THERM = ax => P(`M${ax},-8 L${ax},0 L${ax - 7},0 L${ax - 7},8`);
  const ROLL = ax => `<circle cx="${ax - 3}" cy="1" r="5"/>`;
  const PRESS = ax => `<rect x="${ax - 8}" y="-7" width="14" height="16"/>` + T(ax - 1, 5, 'P', 'sm');
  const MUSH = ax => P(`M${ax - 2},-10 A10 10 0 0 0 ${ax - 2},12`) + L(ax - 2, -10, ax - 2, 12) + L(ax - 2, 1, ax + 6, 1);
  const DASH = (x1, x2) => L(x1, 1, x2, 1, 'dash');
  const PD_X = [0, 40, 80, 120, 160, 200, 240, 280];
  // posiciones de las tomas de una línea: las que dejó el asistente o n tomas separadas «sep»
  const PD_XS = (s, p) => {
    if (s.p && s.p.xs) return s.p.xs;
    const n = +((p && p.tomas) || (s.p && s.p.tomas) || 8), sep = +((s.p && s.p.sep) || 80);
    return Array.from({ length: n }, (_, i) => i * sep);
  };
  // manómetro (ISO 1219): círculo con aguja; la aguja gira con la presión
  const MANO = (bar, full) => { const a = -135 + 270 * Math.min(1, (bar || 0) / full / 1.2), r = a * Math.PI / 180;
    return L(0, 40, 0, 14) + `<circle r="14"/>` + `<line x1="0" y1="0" x2="${(11 * Math.sin(r)).toFixed(1)}" y2="${(-11 * Math.cos(r)).toFixed(1)}" class="${bar ? 'blade' : ''}"/>` + `<circle r="2" class="fill"/>` + T(18, 4, (bar || 0) + ' bar', 'sm', 'start'); };
  const TERMS2 = (a, b) => [[a, 0, -40], [b, 0, 40]];
  const TERMS3 = [['1', -40, -40], ['2', -40, 40], ['3', 0, -40], ['4', 0, 40], ['5', 40, -40], ['6', 40, 40]];
  // marca de temporización (paracaídas): TON abre a un lado, TOFF al otro
  const TIMEMARK = (mode, x) => {
    const on = P(`M${x - 22},-7 A7 7 0 0 0 ${x - 22},7`), off = P(`M${x - 28},-7 A7 7 0 0 1 ${x - 28},7`);
    return L(x - 30, 1, x - 6, 1, 'dash') + (mode === 'TOFF' ? off : mode === 'TONOFF' ? on + off : on);
  };
  // fluidos
  const ARR = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1), h = 7; return L(x1, y1, x2, y2) + P(`M${x2},${y2} L${(x2 - h * Math.cos(a - 0.4)).toFixed(1)},${(y2 - h * Math.sin(a - 0.4)).toFixed(1)} L${(x2 - h * Math.cos(a + 0.4)).toFixed(1)},${(y2 - h * Math.sin(a + 0.4)).toFixed(1)} Z`, 'fill'); };
  const TEE = (x, y) => { const d = y < 0 ? 1 : -1; return L(x, y, x, y + d * 7) + L(x - 5, y + d * 7, x + 5, y + d * 7); };
  const EXH = (x, y) => L(x, y, x, y + 8) + P(`M${x - 5},${y + 8} L${x + 5},${y + 8} L${x},${y + 15} Z`);
  const SPRING = (e, d) => P(`M${e},0 l${d * 3},-7 l${d * 4},14 l${d * 4},-14 l${d * 4},14 l${d * 4},-14 l${d * 3},7`);
  const ACT = (kind, e, d) => {
    if (kind === 'pulsador') return L(e, 0, e + d * 10, 0) + P(`M${e + d * 6},-8 L${e + d * 10},-8 L${e + d * 10},8 L${e + d * 6},8`);
    if (kind === 'palanca') return L(e, 0, e + d * 8, 0) + L(e + d * 8, 0, e + d * 18, -12) + `<circle cx="${e + d * 19}" cy="-13" r="2.5" class="fill"/>` + L(e + d * 4, 6, e + d * 12, 6, 'dash');
    if (kind === 'rodillo') return L(e, 0, e + d * 8, 0) + `<circle cx="${e + d * 14}" cy="0" r="6"/>`;
    if (kind === 'piloto') return L(e, 0, e + d * 16, 0, 'dash') + P(`M${e + d * 10},-5 L${e + d * 4},0 L${e + d * 10},5`);
    if (kind === 'solenoide') return `<rect x="${d > 0 ? e : e - 12}" y="-9" width="12" height="18"/>` + L(d > 0 ? e : e - 12, 9, d > 0 ? e + 12 : e, -9);
    return '';
  };
  const SQ = (x0, w, inner) => `<rect x="${x0}" y="-20" width="${w}" height="40"/>` + inner(x0);
  // válvula genérica: el cuerpo se desplaza para poner el cuadro activo bajo las vías
  const VALVE = (w, squares, rest, idx, left, right, ports, exh) => {
    const shift = (idx - rest) * -w;
    const body = squares.map((f, i) => SQ((i - rest) * w, w, f)).join('') + left((-rest) * w) + right((squares.length - rest) * w);
    return `<g class="vbody" transform="translate(${shift},0)">${body}</g>` + ports.map(x => (x[1] < 0 ? L(x[0], -40, x[0], -20) : L(x[0], 20, x[0], 40))).join('') + (exh || []).map(x => EXH(x, 20)).join('');
  };
  const PILOTLINE = (px, ex) => L(px, 0, ex, 0, 'dash');

  const v32draw = (s, st, p) => {
    const m = p.mando || 'pulsador', i = st.act ? 0 : 1, sh = (1 - i) * 60;
    return VALVE(60, [x => ARR(x + 20, 20, x + 20, -20) + TEE(x + 40, 20), x => ARR(x + 20, -20, x + 40, 20) + TEE(x + 20, 20)], 1, i,
      e => ACT(m, e, -1), e => SPRING(e, 1), [[20, -1], [20, 1]], [40]) +
      (m === 'piloto' ? PILOTLINE(-100, -76 + sh) : '') + (m === 'rodillo' && p.at ? T(-74 + sh, -14, p.at, 'sm') : '');
  };
  const v52draw = (s, st, p) => {
    const m = p.mando || 'piloto', i = st.act ? 0 : 1, sh = (1 - i) * 80;
    const l = { 'biestable-piloto': 'piloto', 'biestable-solenoide': 'solenoide' }[m] || m;
    const r = m === 'biestable-piloto' ? 'piloto' : m === 'biestable-solenoide' ? 'solenoide' : 'muelle';
    return VALVE(80, [x => ARR(x + 40, 20, x + 20, -20) + ARR(x + 60, -20, x + 60, 20), x => ARR(x + 40, 20, x + 60, -20) + ARR(x + 20, -20, x + 20, 20)], 1, i,
      e => ACT(l, e, -1), e => r === 'muelle' ? SPRING(e, 1) : ACT(r, e, 1), [[20, -1], [60, -1], [40, 1]], [20, 60]) +
      (l === 'piloto' ? PILOTLINE(-120, -96 + sh) : '') + (r === 'piloto' ? PILOTLINE(180, 96 + sh) : '') +
      (l === 'solenoide' ? T(-86 + sh, -14, '14', 'sm') : '') + (r === 'solenoide' ? T(166 + sh, -14, '12', 'sm') : '');
  };
  const v42draw = (s, st, p) => {
    const m = p.mando || 'palanca', i = st.act ? 0 : 1;
    return VALVE(80, [x => ARR(x + 20, 20, x + 20, -20) + ARR(x + 60, -20, x + 60, 20), x => ARR(x + 20, 20, x + 60, -20) + ARR(x + 20, -20, x + 60, 20)], 1, i,
      e => ACT(m, e, -1), e => SPRING(e, 1), [[20, -1], [60, -1], [20, 1], [60, 1]]);
  };
  const v43draw = (s, st, p) => {
    const m = p.mando || 'palanca', pos = st.pos || 0, i = pos === 1 ? 0 : pos === -1 ? 2 : 1;
    return VALVE(80, [x => ARR(x + 20, 20, x + 20, -20) + ARR(x + 60, -20, x + 60, 20), x => TEE(x + 20, -20) + TEE(x + 60, -20) + TEE(x + 20, 20) + TEE(x + 60, 20),
      x => ARR(x + 20, 20, x + 60, -20) + ARR(x + 20, -20, x + 60, 20)], 1, i,
      e => ACT(m, e, -1) + (m === 'solenoide' ? SPRING(e - 12, -1) : ''), e => m === 'solenoide' ? ACT('solenoide', e, 1) + SPRING(e + 12, 1) : '', [[20, -1], [60, -1], [20, 1], [60, 1]]);
  };
  // sensor de 3 hilos PNP: BN (+), BU (−), BK (salida)
  const SENSORT = [['BN', -20, -40], ['BU', -20, 40], ['BK', 20, 40]];
  const SENSOR = (kind, st, p) => {
    let mark = '';
    if (kind === 'fe') mark = ARR(-24, -10, -12, -2) + ARR(-24, -2, -12, 6);
    else mark = P('M-18,-14 L-10,-6 L-18,2 L-26,-6 Z') + (kind === 'in' ? L(-26, 8, -10, 8) : L(-24, 6, -24, 12) + L(-20, 6, -20, 12) + L(-30, 9, -24, 9) + L(-20, 9, -12, 9));
    return L(-20, -40, -20, -18) + L(-20, 18, -20, 40) + L(20, 18, 20, 40) + `<rect x="-32" y="-18" width="64" height="36" class="coil${st.pw && st.det ? ' on' : ''}"/>` + mark +
      L(20, 18, 20, 10) + (st.pw && st.det ? L(20, 10, 20, -8, 'blade') : L(20, 10, 10, -8, 'blade')) + L(20, -8, 20, -12) + (p.at ? T(36, -6, S.atLabel(p.at), 'sm', 'start') : '') + (st.det ? T(36, 10, '●', 'sm', 'start') : '');
  };
  // unidades de tratamiento del aire: rombo con la entrada 1 abajo y la salida 2 arriba
  const DIA = (x, y, r) => P(`M${x},${y - r} L${x + r},${y} L${x},${y + r} L${x - r},${y} Z`);
  const UNIT = inner => L(0, 40, 0, 16) + L(0, -40, 0, -16) + DIA(0, 0, 16) + inner;
  const DRAIN = auto => L(16, 0, 26, 0) + L(26, 0, 26, 16) + (auto ? P('M21,8 L31,8 L26,16 Z') + L(21, 20, 31, 20) : L(20, 20, 32, 20) + L(26, 16, 26, 20));
  const cylDraw = (single) => (s, st) => {
    const x = st.x || 0, px = -56 + 82 * x;
    return `<rect x="-60" y="-14" width="100" height="28"/>` + L(px, -13, px, 13, 'thick') + L(px, -3, px + 104, -3) + L(px, 3, px + 104, 3) + L(px + 104, -3, px + 104, 3) +
      L(-40, 14, -40, 40) + (single ? P(`M${px + 3},0 ${Array.from({ length: 6 }, (_, i) => `L${(px + 3 + (37 - px) * (i + 0.5) / 6).toFixed(1)},${i % 2 ? 8 : -8}`).join(' ')} L40,0`) + L(20, 14, 20, 8) + `<circle cx="20" cy="9" r="2" class="fill"/>` : L(20, 14, 20, 40));
  };

  S.SYM = {
    // empalme: punto donde un cable o tubo se une a otro (no es un aparato)
    nodo: { dev: null, name: 'Empalme', noTn: true, box: [-6, -6, 6, 6], terms: () => [['1', 0, 0]], draw: () => `<circle r="4" class="fill"/>` },
    red: { dev: 'red', name: 'Línea de alimentación', box: [-14, -14, 14, 20], sprops: ['term'],
      terms: s => [[s.p.term || 'L1', 0, 20]],
      draw: (s) => `<circle r="12" class="src src-${s.p.term}"/>` + L(0, 12, 0, 20) + `<text class="srct" y="4" text-anchor="middle">${s.p.term}</text>` },
    fa: { dev: 'fa', name: 'Fuente 24 V DC', box: [-34, -40, 116, 40], terms: () => [['L', -20, -40], ['N', 20, -40], ['PE', 60, -40], ['L+', -20, 40], ['L-', 20, 40], ['13', 100, -40], ['14', 100, 40]],
      draw: (s, st) => L(-20, -40, -20, -20) + L(20, -40, 20, -20) + L(60, -40, 60, -20) + L(-20, 20, -20, 40) + L(20, 20, 20, 40) + `<rect x="-30" y="-20" width="110" height="40" class="coil${st.on ? ' on' : ''}"/>` + L(-30, 20, 30, -20) +
        T(-14, -4, '~', 'mt s') + T(14, 14, '=', 'mt s') + T(50, 14, '24V 5A', 'sm') +
        L(52, -12, 68, -12) + L(55, -8, 65, -8) + L(58, -4, 62, -4) + L(60, -20, 60, -12) + NO(100, st.on) + L(80, 0, 90, 0, 'dash') },
    tr: { dev: 'tr', name: 'Transformador 230/24 V', box: [-34, -40, 40, 40], terms: () => [['L', -20, -40], ['N', 20, -40], ['a', -20, 40], ['b', 20, 40]],
      draw: (s, st) => P('M-20,-40 L-20,-26 L-8,-18') + P('M20,-40 L20,-26 L8,-18') + P('M-20,40 L-20,26 L-8,18') + P('M20,40 L20,26 L8,18') +
        `<circle cy="-9" r="12" class="${st.on ? 'coil on' : ''}"/><circle cy="9" r="12" class="${st.on ? 'coil on' : ''}"/>` + T(24, -6, '230', 'sm', 'start') + T(24, 14, '24V~', 'sm', 'start') },
    q2: { dev: 'q2', name: 'Magnetotérmico 2P', box: [-50, -40, 30, 40], terms: () => [['1', -20, -40], ['2', -20, 40], ['3', 20, -40], ['4', 20, 40]],
      draw: (s, st) => NO(-20, st.on) + NO(20, st.on) + XB(-20) + XB(20) + DASH(-44, 14) + MAN(-46) },
    q3: { dev: 'q3', name: 'Guardamotor 3P', box: [-70, -40, 50, 40], terms: () => TERMS3,
      draw: (s, st) => [-40, 0, 40].map(x => NO(x, st.on) + XB(x)).join('') + DASH(-64, 34) + MAN(-66) },
    q3m: { dev: 'q3m', name: 'Magnetotérmico 3P', box: [-70, -40, 50, 40], terms: () => TERMS3,
      draw: (s, st) => [-40, 0, 40].map(x => NO(x, st.on) + XB(x)).join('') + DASH(-64, 34) + MAN(-66) + T(50, 4, 'C16', 'sm', 'start') },
    rcd2: { dev: 'rcd2', name: 'Diferencial 2P', box: [-50, -40, 70, 40], terms: () => [['1', -20, -40], ['2', -20, 40], ['N1', 20, -40], ['N2', 20, 40]],
      draw: (s, st) => NO(-20, st.on) + NO(20, st.on) + DASH(-44, 14) + MAN(-46) + P('M-28,27 A28 6 0 1 0 28,27 A28 6 0 1 0 -28,27') + L(28, 27, 36, 27) + L(36, 27, 36, 1, 'dash') + T(40, 8, 'IΔ', 'sm', 'start') + T(40, 20, '30mA', 'sm', 'start') },
    rcd4: { dev: 'rcd4', name: 'Diferencial 4P', box: [-70, -40, 120, 40], terms: () => [...TERMS3, ['N1', 80, -40], ['N2', 80, 40]],
      draw: (s, st) => [-40, 0, 40, 80].map(x => NO(x, st.on)).join('') + DASH(-64, 74) + MAN(-66) + P('M-52,27 A72 6 0 1 0 92,27 A72 6 0 1 0 -52,27') + T(98, 8, 'IΔ', 'sm', 'start') + T(98, 20, '30mA', 'sm', 'start') },
    xb: { dev: 'xb', name: 'Borne de conexión', box: [-12, -20, 30, 20], sprops: ['num'],
      terms: s => [[(s.p.num || '1') + 'a', 0, -20], [(s.p.num || '1') + 'b', 0, 20]],
      draw: (s) => L(0, -20, 0, -6) + L(0, 6, 0, 20) + `<circle r="6"/>` + L(-4, 4, 4, -4) + T(10, 4, s.p.num || '1', 'sm', 'start') },
    ft_pot: { dev: 'ft', name: 'Relé térmico (potencia)', box: [-54, -40, 54, 40], terms: () => TERMS3,
      draw: () => [-40, 0, 40].map(x => L(x, -40, x, -14) + L(x, 14, x, 40) + `<rect x="${x - 8}" y="-14" width="16" height="28"/>` + P(`M${x},-14 L${x},-5 L${x + 5},-5 L${x + 5},5 L${x},5 L${x},14`)).join('') },
    ft_95: { dev: 'ft', name: 'Térmico NC 95-96', box: [-44, -40, 20, 40], terms: () => TERMS2('95', '96'), draw: (s, st) => NC(0, st.trip) + L(-30, 1, 4, 1, 'dash') + THERM(-30) },
    ft_97: { dev: 'ft', name: 'Térmico NA 97-98', box: [-44, -40, 20, 40], terms: () => TERMS2('97', '98'), draw: (s, st) => NO(0, st.trip) + L(-30, 1, -6, 1, 'dash') + THERM(-30) },
    pna: { dev: 'pna', name: 'Pulsador NA', box: [-34, -40, 20, 40], terms: () => TERMS2('13', '14'), draw: (s, st) => NO(0, st.pressed) + L(-28, 1, st.pressed ? 0 : -6, 1, 'dash') + PUSH(-30) },
    pnc: { dev: 'pnc', name: 'Pulsador NC', box: [-34, -40, 20, 40], terms: () => TERMS2('11', '12'), draw: (s, st) => NC(0, st.pressed) + L(-28, 1, st.pressed ? -6 : 4, 1, 'dash') + PUSH(-30) },
    sel: { dev: 'sel', name: 'Selector 2 pos.', box: [-38, -40, 20, 40], terms: () => TERMS2('13', '14'), draw: (s, st) => NO(0, st.on) + L(-28, 1, st.on ? 0 : -6, 1, 'dash') + TURN(-30) },
    sfe: { dev: 'sfe', name: 'Sensor fotoeléctrico', box: [-34, -40, 34, 40], terms: () => SENSORT, draw: (s, st, p) => SENSOR('fe', st, p) },
    sin: { dev: 'sin', name: 'Sensor inductivo', box: [-34, -40, 34, 40], terms: () => SENSORT, draw: (s, st, p) => SENSOR('in', st, p) },
    sca: { dev: 'sca', name: 'Sensor capacitivo', box: [-34, -40, 34, 40], terms: () => SENSORT, draw: (s, st, p) => SENSOR('ca', st, p) },
    fc_na: { dev: 'fc', name: 'Final de carrera NA', box: [-40, -40, 20, 40], terms: () => TERMS2('13', '14'), draw: (s, st, p) => NO(0, st.act) + L(-24, 1, st.act ? 0 : -6, 1, 'dash') + ROLL(-26) + (p.at ? T(-29, -12, S.atLabel(p.at)) : '') },
    fc_nc: { dev: 'fc', name: 'Final de carrera NC', box: [-40, -40, 24, 40], terms: () => TERMS2('21', '22'), draw: (s, st, p) => NC(0, st.act) + L(-24, 1, st.act ? -6 : 4, 1, 'dash') + ROLL(-26) + (p.at ? T(-29, -12, S.atLabel(p.at)) : '') },
    prs_nc: { dev: 'prs', name: 'Presostato NC', box: [-46, -40, 24, 40], terms: () => TERMS2('11', '12'), draw: (s, st, p) => NC(0, st.act) + L(-24, 1, st.act ? -6 : 4, 1, 'dash') + PRESS(-30) + (p.at ? T(-30, -14, S.atLabel(p.at)) : '') },
    prs_na: { dev: 'prs', name: 'Presostato NA', box: [-46, -40, 20, 40], terms: () => TERMS2('13', '14'), draw: (s, st, p) => NO(0, st.act) + L(-24, 1, st.act ? 0 : -6, 1, 'dash') + PRESS(-30) + (p.at ? T(-30, -14, S.atLabel(p.at)) : '') },
    // símbolo completo como en el manual (ilustración 17): arriba A1 A2 T1 R1 T2 R2 13 23 33 41, abajo X1 X4 14 24 34 42
    usr: { dev: 'usr', name: 'Relé de seguridad USR10', box: [-200, -40, 200, 40],
      terms: () => [['A1', -180, -40], ['A2', -140, -40], ['T1', -100, -40], ['R1', -60, -40], ['T2', -20, -40], ['R2', 20, -40], ['13', 60, -40], ['23', 100, -40], ['33', 140, -40], ['41', 180, -40],
        ['X1', -180, 40], ['X4', -140, 40], ['14', 60, 40], ['24', 100, 40], ['34', 140, 40], ['42', 180, 40]],
      draw: (s, st, p) => `<rect x="-196" y="-26" width="392" height="52" class="coil${st.out ? ' on' : ''}"/>` +
        [-180, -140, -100, -60, -20, 20].map(x => L(x, -40, x, -26)).join('') + L(-180, 26, -180, 40) + L(-140, 26, -140, 40) +
        T(-170, -12, '+', 'sm') + T(-130, -12, '−', 'sm') + T(-80, -4, 'CH1', 'sm') + T(0, -4, 'CH2', 'sm') +
        L(-92, -14, -84, -14) + L(-84, -14, -76, -19) + L(-76, -14, -68, -14) + L(-12, -14, -4, -14) + L(-4, -14, 4, -19) + L(4, -14, 12, -14) +
        T(-130, 6, 'Sentry USR10', 'sm') + T(-130, 19, `${p.ucfg || 'C.01'} ${p.ureset || 'r.01'} ${p.udelay || 'd.--'}${(p.udelay || 'd.--') !== 'd.--' ? ' ' + p.T + 's' : ''}`, 'sm') +
        `<rect x="-48" y="4" width="32" height="14" class="fill" style="fill:#1b1e21"/><text x="-32" y="15" text-anchor="middle" style="fill:${st.pw ? '#ff5040' : '#7a3a34'};font:700 10px monospace">${(st.pw ? S.usrRunText(st, p) : S.usrPresetOf(p)).replace(/</g, '')}</text>` +
        `<circle cx="-4" cy="11" r="4" class="${st.ch1 ? 'fill' : ''}"/><circle cx="8" cy="11" r="4" class="${st.ch2 ? 'fill' : ''}"/>` +
        (st.fault ? T(-40, 36, st.fault === 'dis' ? '¡discrepancia!' : '¡cortocircuito ' + st.fault + '!', 'sm') : '') +
        NO(60, st.out) + NO(100, st.out) + NO(140, st.out) + NC(180, st.out) + L(44, 0, 196, 0, 'dash') },
    // autómata S7-1200 en tres símbolos con la misma etiqueta: CPU y alimentación, entradas y salidas
    plc_cpu: { dev: 'plc', noTn: true, name: 'Autómata S7-1200: CPU y alimentación', box: [-50, -40, 130, 40],
      terms: (s, p) => { p = p || s.p || {}; const pw = S.plcPower(p.cpu); return [[pw[0], -40, -40], [pw[1], -20, -40], [pw[2], 0, -40], ['L+S', 80, 40], ['MS', 100, 40]]; },
      draw: (s, st, p) => (p = p || {}, '') + `<rect x="-50" y="-22" width="170" height="44" class="coil${st.pw ? ' on' : ''}"/>` + [-40, -20, 0].map(x => L(x, -40, x, -22)).join('') + L(80, 22, 80, 40) + L(100, 22, 100, 40) +
        T(-46, -10, 'SIMATIC S7-1200', 'sm', 'start') + T(-46, 2, S.PLC_NAME[p.cpu] || '', 'sm', 'start') + T(-46, 15, st.pw ? (S.plc && S.plc.runText ? S.plc.runText(s.tag) : 'RUN') : 'sin tensión', 'sm', 'start') +
        T(-37, -30, S.plcPower(p.cpu)[0], 'sm', 'start') + T(-17, -30, S.plcPower(p.cpu)[1], 'sm', 'start') + T(3, -30, 'PE', 'sm', 'start') + T(83, 36, 'L+', 'sm', 'start') + T(103, 36, 'M', 'sm', 'start') + T(90, -8, '24V', 'sm') + T(90, 4, 'sensores', 'sm') },
    plc_di: { dev: 'plc', noTn: true, name: 'Autómata S7-1200: entradas DI', box: [-60, -40, 280, 40],
      terms: () => [['1M', -40, 40], ...S.PLC_DI.map((a, i) => [a, i * 20, -40])],
      draw: (s, st) => `<rect x="-56" y="-22" width="332" height="44" class="coil"/>` + L(-40, 22, -40, 40) + T(-37, 36, '1M', 'sm', 'start') + T(-50, -6, 'DI', 'sm', 'start') +
        S.PLC_DI.map((a, i) => L(i * 20, -40, i * 20, -22) + `<circle cx="${i * 20}" cy="-12" r="4" class="${st.i && st.i[a] ? 'fill' : ''}" style="${st.i && st.i[a] ? 'fill:#2f9e44;stroke:#2f9e44' : ''}"/>` +
          `<text x="${i * 20 + 3}" y="16" class="sm" transform="rotate(-90 ${i * 20 + 3} 16)" text-anchor="start">${a}</text>`).join('') },
    plc_dq: { dev: 'plc', noTn: true, name: 'Autómata S7-1200: salidas DQ', box: [-80, -40, 200, 40],
      terms: (s, p) => { p = p || s.p || {}; const c = S.plcCommons(p.cpu); return [[c[0], -60, -40], [c[1], -40, -40], ...S.PLC_DQ.map((q, i) => [q, i * 20, 40])]; },
      draw: (s, st, p) => { p = p || {}; const c = S.plcCommons(p.cpu); return `<rect x="-76" y="-22" width="272" height="44" class="coil"/>` + L(-60, -40, -60, -22) + L(-40, -40, -40, -22) + T(-60, -12, c[0], 'sm') + T(-40, 2, c[1], 'sm') + T(-70, 16, S.plcAC(p.cpu) ? 'DQ relé' : 'DQ 24V', 'sm', 'start') +
        S.PLC_DQ.map((q, i) => L(i * 20, 22, i * 20, 40) + `<circle cx="${i * 20}" cy="12" r="4" class="${st.q && st.q[q] ? 'fill' : ''}" style="${st.q && st.q[q] ? 'fill:#e8590c;stroke:#e8590c' : ''}"/>` +
          `<text x="${i * 20 + 3}" y="-18" class="sm" transform="rotate(90 ${i * 20 + 3} -18)" text-anchor="start">${q}</text>`).join(''); } },
    usr_na: { dev: 'usr', name: 'Salida de seguridad NA', box: [-20, -40, 20, 40], sprops: ['pair'], pairs: ['13-14', '23-24', '33-34'],
      terms: s => TERMS2(...((s.p.pair || '13-14').split('-'))), draw: (s, st) => NO(0, st.out) + L(-16, -2, -8, -2) },
    usr_nc: { dev: 'usr', name: 'Salida NC 41-42', box: [-20, -40, 24, 40], terms: () => TERMS2('41', '42'), draw: (s, st) => NC(0, st.out) },
    pse_1: { dev: 'pse', name: 'Seta de emergencia, canal 1', box: [-44, -40, 24, 40], terms: () => TERMS2('11', '12'), draw: (s, st) => NC(0, st.on) + L(-24, 1, st.on ? -6 : 4, 1, 'dash') + MUSH(-30) },
    pse_2: { dev: 'pse', name: 'Seta de emergencia, canal 2', box: [-44, -40, 24, 40], terms: () => TERMS2('21', '22'), draw: (s, st) => NC(0, st.on) + L(-24, 1, st.on ? -6 : 4, 1, 'dash') + MUSH(-30) },
    km_bob: { dev: 'km', name: 'Bobina contactor', box: [-20, -40, 20, 40], terms: () => TERMS2('A1', 'A2'),
      draw: (s, st) => L(0, -40, 0, -11) + L(0, 11, 0, 40) + `<rect x="-17" y="-11" width="34" height="22" class="coil${st.en ? ' on' : ''}"/>` },
    km_pot: { dev: 'km', name: 'Contactos principales', box: [-56, -40, 50, 40], terms: () => TERMS3, draw: (s, st) => [-40, 0, 40].map(x => NO(x, st.en)).join('') + DASH(-46, 34) },
    km_na: { dev: 'km', name: 'Contacto auxiliar NA', box: [-20, -40, 20, 40], sprops: ['pair'], pairs: ['13-14', '53-54', '83-84'],
      terms: s => TERMS2(...((s.p.pair || '13-14').split('-'))), draw: (s, st) => NO(0, st.en) },
    km_nc: { dev: 'km', name: 'Contacto auxiliar NC', box: [-20, -40, 24, 40], sprops: ['pair'], pairs: ['21-22', '61-62', '71-72'],
      terms: s => TERMS2(...((s.p.pair || '21-22').split('-'))), draw: (s, st) => NC(0, st.en) },
    kt_bob: { dev: 'kt', name: 'Bobina temporizador', box: [-34, -40, 20, 40], terms: () => TERMS2('A1', 'A2'),
      draw: (s, st, p) => L(0, -40, 0, -11) + L(0, 11, 0, 40) + `<rect x="-17" y="-11" width="34" height="22" class="coil${st.en ? ' on' : ''}"/>` +
        `<rect x="-31" y="-11" width="14" height="22" class="${p.mode === 'TOFF' ? 'fill' : ''}"/>` + (p.mode !== 'TOFF' ? L(-31, -11, -17, 11) + L(-31, 11, -17, -11) : '') +
        T(22, 4, st.timing ? st.rem.toFixed(1) + ' s' : `${p.mode === 'TONOFF' ? 'TON/TOFF' : p.mode} ${p.T} s`, 'sm', 'start') },
    kt_na: { dev: 'kt', name: 'Contacto temporizado NA', box: [-40, -40, 20, 40], terms: () => TERMS2('67', '68'), draw: (s, st, p) => NO(0, st.out) + TIMEMARK(p.mode, 0) },
    kt_nc: { dev: 'kt', name: 'Contacto temporizado NC', box: [-40, -40, 24, 40], terms: () => TERMS2('55', '56'), draw: (s, st, p) => NC(0, st.out) + TIMEMARK(p.mode, 4) },
    sol: { dev: '*', name: 'Bobina de electroválvula', box: [-20, -40, 20, 40], sprops: ['side'],
      terms: s => s.p.side === '12' ? TERMS2('B1', 'B2') : TERMS2('A1', 'A2'),
      draw: (s, st) => L(0, -40, 0, -11) + L(0, 11, 0, 40) + `<rect x="-14" y="-11" width="28" height="22" class="coil${st['y' + (s.p.side || '14')] ? ' on' : ''}"/>` + L(-14, 11, 14, -11) + T(18, 4, 'Y' + (s.p.side || '14'), 'sm', 'start') },
    h: { dev: 'h', name: 'Piloto', box: [-16, -40, 16, 40], terms: () => TERMS2('X1', 'X2'),
      draw: (s, st, p) => L(0, -40, 0, -13) + L(0, 13, 0, 40) + `<circle r="13" class="lamp" style="${st.lit ? `fill:${S.COLORS[p.color || 'verde']}` : ''}"/>` + L(-9, -9, 9, 9) + L(-9, 9, 9, -9) },
    ha: { dev: 'ha', name: 'Sirena', box: [-20, -40, 30, 40], terms: () => TERMS2('X1', 'X2'),
      draw: (s, st) => L(0, -40, 0, -10) + L(0, 8, 0, 40) + P('M-16,8 L-16,4 A16 16 0 0 1 16,4 L16,8 Z', 'lamp') + (st.lit ? `<g class="sirwave">${P('M20,-12 A10 10 0 0 1 20,6')}${P('M25,-17 A16 16 0 0 1 25,11')}</g>` : '') +
        `<rect x="-16" y="4" width="32" height="4" class="${st.lit ? 'fill' : ''}" style="${st.lit ? 'fill:#e8590c;stroke:#e8590c' : ''}"/>` },
    m6: { dev: 'm6', name: 'Motor de 6 bornes', box: [-66, -60, 66, 34],
      terms: () => [['U1', -60, -60], ['V1', -40, -60], ['W1', -20, -60], ['W2', 20, -60], ['U2', 40, -60], ['V2', 60, -60]],
      draw: (s, st) => [-60, -40, -20, 20, 40, 60].map(x => L(x, -60, x, -48) + L(x, -48, x * 0.35, -28)).join('') +
        `<circle r="30" class="mot${st.run ? ' on' : ''}"/><text class="mt" y="-1" text-anchor="middle">M</text><text class="mt s" y="16" text-anchor="middle">3~</text>` +
        (st.conn ? T(36, 26, st.conn === 'Y' ? 'estrella' : 'triángulo', 'sm', 'start') : '') +
        (st.run ? `<g class="spin ${st.run < 0 ? 'rev' : ''}">${P('M0,-38 A38 38 0 0 1 33,-19')}${P('M33,-19 l-9,1 m9,-1 l1,-9')}</g>` : '') },
    m3: { dev: 'm3', name: 'Motor trifásico', box: [-46, -60, 46, 32], terms: () => [['U', -40, -60], ['V', 0, -60], ['W', 40, -60]],
      draw: (s, st) => L(-40, -60, -40, -42) + L(-40, -42, -20, -24) + L(0, -60, 0, -30) + L(40, -60, 40, -42) + L(40, -42, 20, -24) +
        `<circle r="30" class="mot${st.run ? ' on' : ''}"/><text class="mt" y="-1" text-anchor="middle">M</text><text class="mt s" y="16" text-anchor="middle">3~</text>` +
        (st.run ? `<g class="spin ${st.run < 0 ? 'rev' : ''}">${P('M0,-38 A38 38 0 0 1 33,-19')}${P('M33,-19 l-9,1 m9,-1 l1,-9')}</g>` : '') },
    // neumática
    src_p: { dev: 'src_p', name: 'Fuente de aire', box: [-16, -20, 16, 26], terms: () => [['1', 0, -20]],
      draw: () => `<circle cx="0" cy="10" r="13"/>` + P('M0,1 L-6,13 L6,13 Z', 'fill') + L(0, -3, 0, -20) },
    v32: { dev: 'v32', name: 'Válvula 3/2 NC', box: [-104, -40, 84, 40], terms: (s, p) => [['2', 20, -40], ['1', 20, 40], ...(p.mando === 'piloto' ? [['12', -100, 0]] : [])], draw: v32draw },
    v52: { dev: 'v52', name: 'Válvula 5/2', box: [-124, -40, 184, 40],
      terms: (s, p) => [['4', 20, -40], ['2', 60, -40], ['1', 40, 40], ...(p.mando === 'piloto' || p.mando === 'biestable-piloto' ? [['14', -120, 0]] : []), ...(p.mando === 'biestable-piloto' ? [['12', 180, 0]] : [])], draw: v52draw },
    // símbolos ISO 1219: entradas X e Y a los lados y salida 2 arriba
    vor: { dev: 'vor', name: 'Selectora (O)', box: [-60, -40, 56, 16], terms: () => [['2', 0, -40], ['X', -50, 0], ['Y', 50, 0]],
      draw: (s, st) => `<rect x="-30" y="-14" width="60" height="28"/>` + L(-50, 0, 50, 0) + L(0, -40, 0, 0) + `<circle cx="0" cy="0" r="2.6" class="fill"/>` +
        P('M-12,-7 L-20,0 L-12,7') + P('M12,-7 L20,0 L12,7') + `<circle cx="${st.xon && !st.side ? 14 : -14}" cy="0" r="5" style="fill:#fff"/>` },
    vand: { dev: 'vand', name: 'Simultaneidad (Y)', box: [-60, -40, 56, 16], terms: () => [['2', 0, -40], ['X', -50, 0], ['Y', 50, 0]],
      draw: () => `<rect x="-30" y="-14" width="60" height="28"/>` + L(-50, 0, -30, 0) + L(30, 0, 50, 0) + L(0, -40, 0, -14) +
        `<rect x="-17" y="-9" width="5" height="18" class="fill"/><rect x="12" y="-9" width="5" height="18" class="fill"/><rect x="-12" y="-1.5" width="24" height="3" class="fill"/>` },
    vrc: { dev: 'vrc', name: 'Regulador unidireccional', box: [-20, -40, 34, 40], terms: () => TERMS2('2', '1'),
      draw: (s, st, p) => T(-30, 26, (st.ap != null ? st.ap : +(p.ap != null ? p.ap : 100)) + ' %', 'sm') + L(0, -40, 0, 40) + P('M-6,-12 Q0,0 -6,12') + P('M6,-12 Q0,0 6,12') + L(0, -24, 22, -24) + L(22, -24, 22, -11) + L(22, 6, 22, 24) + L(0, 24, 22, 24) + `<circle cx="22" cy="-5" r="6"/>` + P('M15,-3 L22,6 L29,-3') + L(-10, 12, 10, -12) },
    cse: { dev: 'cse', name: 'Cilindro simple efecto', box: [-62, -16, 150, 40], terms: () => [['A', -40, 40]], draw: cylDraw(true) },
    pdist: { dev: 'pdist', name: 'Línea de presión con tomas', noTn: true, sprops: ['sep'],
      box: s => { const xs = PD_XS(s); return [Math.min(...xs) - 10, -14, Math.max(...xs) + 10, 14]; },
      terms: (s, p) => PD_XS(s, p).map((x, i) => [String(i + 1), x, 0]),
      draw: (s, st, p) => { const xs = PD_XS(s, p); return L(Math.min(...xs), 0, Math.max(...xs), 0, 'pline') + xs.map((x, i) => `<circle cx="${x}" cy="0" r="3.5" class="fill"/>` + T(x + 3, -6, i + 1, 'sm', 'start')).join(''); } },
    mano: { dev: 'mano', name: 'Manómetro', box: [-18, -22, 40, 40], terms: () => [['1', 0, 40]], draw: (s, st) => MANO(st.bar, 6) },
    manoh: { dev: 'manoh', name: 'Manómetro hidráulico', box: [-18, -22, 40, 40], terms: () => [['1', 0, 40]], draw: (s, st) => MANO(st.bar, 60) },
    cda: { dev: 'cda', name: 'Cilindro doble efecto', box: [-62, -16, 150, 40], terms: () => [['A', -40, 40], ['B', 20, 40]], draw: cylDraw(false) },
    // ----- producción y tratamiento del aire (ISO 1219): 1 abajo, 2 arriba -----
    src_tri: { dev: 'src_p', name: 'Fuente de aire comprimido', box: [-14, -20, 14, 14], terms: () => [['1', 0, -20]],
      draw: () => P('M0,-6 L-10,10 L10,10 Z') + `<circle cx="0" cy="4" r="2" class="fill"/>` + L(0, -6, 0, -20) },
    comp: { dev: 'comp', name: 'Compresor', box: [-24, -40, 24, 22], terms: () => [['1', 0, -40]],
      draw: () => `<circle r="16"/>` + P('M0,-16 L-7,-4 L7,-4 Z', 'fill') + L(0, -16, 0, -40) + L(-16, 18, 16, 18) + L(-12, 16, -12, 20) + L(12, 16, 12, 20) },
    compv: { dev: 'compv', name: 'Compresor de caudal ajustable', box: [-26, -40, 26, 26], terms: () => [['1', 0, -40]],
      draw: () => `<circle r="16"/>` + P('M0,-16 L-7,-4 L7,-4 Z', 'fill') + L(0, -16, 0, -40) + ARR(-20, 20, 21, -21) },
    frl: { dev: 'frl', name: 'Unidad de mantenimiento', box: [-28, -58, 56, 40], terms: () => TERMS2('2', '1'),
      draw: (s, st) => `<rect x="-24" y="-34" width="64" height="68" class="dash"/>` + L(0, 40, 0, 28) + DIA(0, 18, 10) + L(-10, 18, 10, 18, 'dash') + L(0, 8, 0, 2) +
        `<rect x="-9" y="-22" width="18" height="24"/>` + ARR(-5, -2, 5, -20) + L(0, -22, 0, -40) + L(0, -28, 22, -28) + `<g transform="translate(22,-48) scale(0.5)">${MANO(st.bar, 6)}</g>` },
    fr: { dev: 'fr', name: 'Unidad de mantenimiento simplificada', box: [-20, -40, 20, 40], terms: () => TERMS2('2', '1'),
      draw: () => L(0, 40, 0, 16) + L(0, -40, 0, -16) + `<rect x="-16" y="-16" width="32" height="32"/>` + DIA(0, 0, 9) + L(-9, 0, 9, 0, 'dash') + L(-12, 12, 12, -12) },
    dep_v: { dev: 'dep_v', name: 'Depósito vertical', box: [-18, -40, 18, 40], terms: () => TERMS2('2', '1'),
      draw: () => L(0, 40, 0, 26) + L(0, -40, 0, -26) + `<rect x="-14" y="-26" width="28" height="52" rx="12"/>` },
    dep_h: { dev: 'dep_h', name: 'Depósito horizontal', box: [-32, -40, 32, 40], terms: () => TERMS2('2', '1'),
      draw: () => L(0, 40, 0, 14) + L(0, -40, 0, -14) + `<rect x="-28" y="-14" width="56" height="28" rx="12"/>` },
    filtro: { dev: 'filtro', name: 'Filtro', box: [-20, -40, 20, 40], terms: () => TERMS2('2', '1'), draw: () => UNIT('') + L(-16, 0, 16, 0, 'dash') },
    filtro_pm: { dev: 'filtro_pm', name: 'Filtro con purga manual', box: [-20, -40, 36, 40], terms: () => TERMS2('2', '1'), draw: () => UNIT('') + L(-16, 0, 16, 0, 'dash') + DRAIN(false) },
    filtro_pa: { dev: 'filtro_pa', name: 'Filtro con purga automática', box: [-20, -40, 36, 40], terms: () => TERMS2('2', '1'), draw: () => UNIT('') + L(-16, 0, 16, 0, 'dash') + DRAIN(true) },
    sep_m: { dev: 'sep_m', name: 'Separador de agua manual', box: [-20, -40, 36, 40], terms: () => TERMS2('2', '1'), draw: () => UNIT('') + L(-9, 9, 9, 9) + DRAIN(false) },
    sep_a: { dev: 'sep_a', name: 'Separador de agua automático', box: [-20, -40, 36, 40], terms: () => TERMS2('2', '1'), draw: () => UNIT('') + L(-9, 9, 9, 9) + DRAIN(true) },
    lubric: { dev: 'lubric', name: 'Lubricador', box: [-20, -40, 20, 40], terms: () => TERMS2('2', '1'), draw: () => UNIT('') + L(-16, 0, 16, 0) + P('M-5,4 L0,12 L5,4') },
    enfri: { dev: 'enfri', name: 'Enfriador', box: [-34, -40, 34, 40], terms: () => TERMS2('2', '1'), draw: () => UNIT('') + L(-16, 0, 16, 0) + ARR(-18, 0, -30, 0) + ARR(18, 0, 30, 0) },
    secador: { dev: 'secador', name: 'Secador', box: [-20, -40, 20, 40], terms: () => TERMS2('2', '1'), draw: () => UNIT('') + L(-16, 0, 16, 0) + P('M-8,8 L8,8 L0,16 Z', 'fill') },
    // ----- actuadores -----
    regla: { dev: 'regla', name: 'Regla de distancia', noTn: true, box: [36, -18, 146, 18], terms: () => [], draw: (s, st, p) => {
      const c = (p && p.cil) || '', sw = sign => c && S.doc ? [...new Set(S.doc.symbols.filter(o => o.p && o.p.at === c + sign && o.tag).map(o => o.tag))].join(' ') : '';
      let h = L(40, 0, 140, 0); for (let i = 0; i <= 10; i++) h += L(40 + i * 10, 0, 40 + i * 10, i % 5 ? -4 : -8);
      const a = sw('-'), b = sw('+');
      return h + (a ? L(48, -12, 48, 12, 'blade') + T(48, 16, a, 'sm') : '') + (b ? L(130, -12, 130, 12, 'blade') + T(130, 16, b, 'sm') : '') + T(90, 14, c ? c : '', 'sm');
    } },
    cse_r: { dev: 'cse_r', name: 'Cilindro simple efecto (muelle de avance)', box: [-62, -16, 150, 40], terms: () => [['B', 20, 40]], draw: (s, st) => {
      const x = st.x != null ? st.x : 1, px = -56 + 82 * x;
      return `<rect x="-60" y="-14" width="100" height="28"/>` + L(px, -13, px, 13, 'thick') + L(px, -3, px + 104, -3) + L(px, 3, px + 104, 3) + L(px + 104, -3, px + 104, 3) +
        P(`M-59,0 ${Array.from({ length: 6 }, (_, i) => `L${(-59 + (px - 3 + 59) * (i + 0.5) / 6).toFixed(1)},${i % 2 ? 8 : -8}`).join(' ')} L${px - 3},0`) + L(20, 14, 20, 40) + L(-40, 14, -40, 8) + `<circle cx="-40" cy="9" r="2" class="fill"/>`;
    } },
    csv: { dev: 'csv', name: 'Cilindro sin vástago', box: [-62, -28, 62, 40], terms: () => [['A', -40, 40], ['B', 40, 40]], draw: (s, st) => {
      const px = -54 + 108 * (st.x || 0);
      return `<rect x="-60" y="-12" width="120" height="24"/>` + L(px, -11, px, 11, 'thick') + `<rect x="${px - 12}" y="-26" width="24" height="10"/>` + L(px - 3, -16, px - 3, -11) + L(px + 3, -16, px + 3, -11) + L(-40, 12, -40, 40) + L(40, 12, 40, 40);
    } },
    cguia: { dev: 'cguia', name: 'Cilindro con guía', box: [-62, -22, 152, 40], terms: () => [['A', -40, 40], ['B', 20, 40]], draw: (s, st) => {
      const px = -56 + 82 * (st.x || 0), e = px + 104;
      return `<rect x="-60" y="-18" width="100" height="36"/>` + L(px, -17, px, 17, 'thick') + L(px, -12, e, -12) + L(px, -8, e, -8) + L(px, 8, e, 8) + L(px, 12, e, 12) +
        `<rect x="${e}" y="-18" width="8" height="36" class="fill"/>` + L(-40, 18, -40, 40) + L(20, 18, 20, 40);
    } },
    cmp: { dev: 'cmp', name: 'Cilindro multiposición', box: [-164, -16, 150, 40], terms: () => [['A2', -130, 40], ['B2', -80, 40], ['A1', -40, 40], ['B1', 20, 40]], draw: (s, st) => {
      const p2 = -146 + 72 * (st.x2 || 0), px = -56 + 82 * (st.x || 0);
      return `<rect x="-150" y="-14" width="80" height="28"/>` + L(p2, -13, p2, 13, 'thick') + L(p2, 0, -150, 0) + L(-160, -8, -160, 8) + L(-160, 0, -150, 0) +
        L(-70, 0, -60, 0) + `<rect x="-60" y="-14" width="100" height="28"/>` + L(px, -13, px, 13, 'thick') + L(px, -3, px + 104, -3) + L(px, 3, px + 104, 3) + L(px + 104, -3, px + 104, 3) +
        L(-130, 14, -130, 40) + L(-80, 14, -80, 40) + L(-40, 14, -40, 40) + L(20, 14, 20, 40) + T(-110, -18, '2/3', 'sm') + T(-10, -18, '1/3', 'sm');
    } },
    semig: { dev: 'semig', name: 'Actuador semigiratorio', box: [-28, -30, 28, 40], terms: () => [['A', -14, 40], ['B', 14, 40]], draw: (s, st) => {
      const a = Math.PI * (1 - (st.x || 0)), vx = (18 * Math.cos(a)).toFixed(1), vy = (12 - 18 * Math.sin(a)).toFixed(1);
      return P('M-22,12 A22 22 0 0 1 22,12 Z') + L(0, 12, vx, vy, 'thick') + P('M-16,-18 A24 24 0 0 1 16,-18') + P('M-16,-18 l3,-6 m-3,6 l7,1') + P('M16,-18 l-3,-6 m3,6 l-7,1') + L(-14, 12, -14, 40) + L(14, 12, 14, 40);
    } },
    motp: { dev: 'motp', name: 'Motor neumático', box: [-22, -40, 44, 40], terms: () => TERMS2('2', '1'), draw: (s, st) =>
      `<circle r="16" class="mot${st.run ? ' on' : ''}"/>` + P('M0,-4 L-6,-15 L6,-15 Z') + P('M0,4 L-6,15 L6,15 Z') + L(0, 16, 0, 40) + L(0, -16, 0, -40) + L(16, -2, 34, -2) + L(16, 2, 34, 2) +
      (st.run ? `<g class="spin ${st.run < 0 ? 'rev' : ''}">${P('M-14,-22 A24 24 0 0 1 14,-22')}</g>` : '') },
    tobera: { dev: 'tobera', name: 'Tobera de aspiración', box: [-26, -40, 40, 40], terms: () => [['V', 0, -40], ['1', 0, 40]], draw: (s, st) =>
      `<rect x="-22" y="-16" width="44" height="32"/>` + L(0, 40, 0, 16) + L(0, 16, 0, 6) + P('M-7,6 L0,-4 L7,6') + L(0, -16, 0, -40) + L(22, 0, 30, 0) + P('M30,-6 L30,6 L38,0 Z') + L(-14, -8, 14, -8, st.on ? 'blade' : '') + T(-14, -2, st.on ? '−' : '', 'sm') },
    ventosa: { dev: 'ventosa', name: 'Ventosa', box: [-22, -40, 22, 30], terms: () => [['1', 0, -40]], draw: (s, st) =>
      L(0, -40, 0, 0) + P('M-18,14 L-6,0 L6,0 L18,14') + (st.hold ? `<rect x="-22" y="16" width="44" height="8" class="fill"/>` : '') },
    // hidráulica
    src_h: { dev: 'src_h', name: 'Grupo hidráulico', box: [-18, -40, 58, 40], terms: () => [['P', 0, -40], ['T', 40, -40]],
      draw: () => `<circle cx="0" cy="0" r="14"/>` + P('M0,-13 L-6,-3 L6,-3 Z', 'fill') + L(0, -40, 0, -14) + L(0, 14, 0, 30) + P('M-10,24 L-10,34 L50,34 L50,24') + L(40, -40, 40, 30) },
    v42: { dev: 'v42', name: 'Válvula 4/2', box: [-104, -40, 104, 40], terms: () => [['A', 20, -40], ['B', 60, -40], ['P', 20, 40], ['T', 60, 40]], draw: v42draw },
    v43: { dev: 'v43', name: 'Válvula 4/3', box: [-110, -40, 190, 40], terms: () => [['A', 20, -40], ['B', 60, -40], ['P', 20, 40], ['T', 60, 40]], draw: v43draw },
    hcv: { dev: 'hcv', name: 'Antirretorno', box: [-14, -40, 14, 40], terms: () => TERMS2('2', '1'),
      draw: () => L(0, -40, 0, -10) + L(0, 14, 0, 40) + `<circle cx="0" cy="6" r="7"/>` + P('M-10,-12 L0,0 L10,-12') },
    hlp: { dev: 'hlp', name: 'Limitadora de presión', box: [-34, -40, 44, 40], terms: () => [['P', 0, 40], ['T', 0, -40]],
      draw: () => `<rect x="-20" y="-20" width="40" height="40"/>` + L(0, 40, 0, 20) + L(0, -40, 0, -20) + ARR(-8, 14, -8, -14) + SPRING(20, 1) + L(-20, 8, -30, 8, 'dash') + L(-30, 8, -30, 30, 'dash') + L(-30, 30, 0, 30, 'dash') },
    hcd: { dev: 'hcd', name: 'Cilindro hidráulico', box: [-62, -16, 150, 40], terms: () => [['A', -40, 40], ['B', 20, 40]], draw: cylDraw(false) }
  };

  // ---------- paleta: [grupo, [[símbolo, nombre, props por defecto]]] ----------
  S.PALETTE = [
    ['Alimentación', [['red', 'Línea de alimentación'], ['fa'], ['tr']]],
    ['Protección', [['q2', 'Magnetotérmico 2P'], ['q3m', 'Magnetotérmico 3P'], ['rcd2', 'Diferencial 2P'], ['rcd4', 'Diferencial 4P'], ['q3', 'Guardamotor 3P'], ['ft_pot'], ['ft_95'], ['ft_97']]],
    ['Bornero', [['xb', 'Borne de bornero', { num: '1' }]]],
    ['Mando', [['pna'], ['pnc'], ['sel'], ['fc_na'], ['fc_nc'], ['prs_nc', 'Presostato NC'], ['prs_na', 'Presostato NA']]],
    ['Autómata', [['plc_cpu', 'S7-1200: CPU y alimentación'], ['plc_di', 'S7-1200: entradas I0.0-I1.5'], ['plc_dq', 'S7-1200: salidas Q0.0-Q1.1']]],
    ['Seguridad', [['usr', 'Relé de seguridad USR10'], ['pse_1', 'Seta emergencia canal 1'], ['pse_2', 'Seta emergencia canal 2']]],
    ['Sensores', [['sfe', 'Fotoeléctrico PNP'], ['sin', 'Inductivo PNP'], ['sca', 'Capacitivo PNP']]],
    ['Contactor', [['km_bob'], ['km_pot'], ['km_na', 'Auxiliar NA 13-14', { pair: '13-14' }], ['km_nc', 'Auxiliar NC 21-22', { pair: '21-22' }],
      ['km_na', 'Bloque aux. NA 53-54', { pair: '53-54' }], ['km_nc', 'Bloque aux. NC 61-62', { pair: '61-62' }]]],
    ['Temporizador', [['kt_bob', 'Bobina TON', { mode: 'TON', T: 3 }], ['kt_bob', 'Bobina TOFF', { mode: 'TOFF', T: 3 }], ['kt_bob', 'Bobina TON/TOFF', { mode: 'TONOFF', T: 3 }], ['kt_na'], ['kt_nc']]],
    ['Receptores', [['h'], ['ha'], ['m3', 'Motor 3~ (U V W)'], ['m6', 'Motor 3~ de 6 bornes']]],
    ['Neumática', [['src_p'], ['pdist', 'Línea de presión con tomas'], ['mano', 'Manómetro'], ['v32', '3/2 NC pulsador', { mando: 'pulsador' }], ['v32', '3/2 NC rodillo', { mando: 'rodillo' }], ['v32', '3/2 NC pilotada', { mando: 'piloto' }],
      ['v52', '5/2 pilotada', { mando: 'piloto' }], ['v52', '5/2 biestable', { mando: 'biestable-piloto' }], ['vor'], ['vand'], ['vrc']]],
    ['Aire comprimido', [['src_tri', 'Fuente de aire'], ['comp'], ['compv', 'Compresor ajustable'], ['frl'], ['fr', 'Unidad de mant. simplificada'], ['dep_v'], ['dep_h'], ['filtro'], ['filtro_pm'], ['filtro_pa'], ['sep_m'], ['sep_a'], ['lubric'], ['enfri'], ['secador']]],
    ['Actuadores neumáticos', [['regla'], ['cse', 'Cilindro simple efecto'], ['cse_r', 'Simple efecto (muelle de avance)'], ['cda'], ['csv'], ['cguia'], ['cmp'], ['motp'], ['semig'], ['tobera'], ['ventosa']]],
    ['Electroneumática', [['v32', '3/2 electroválvula', { mando: 'solenoide' }], ['v52', '5/2 electroválvula', { mando: 'solenoide' }], ['v52', '5/2 biestable eléctrica', { mando: 'biestable-solenoide' }],
      ['sol', 'Bobina Y14', { side: '14' }], ['sol', 'Bobina Y12', { side: '12' }]]],
    ['Hidráulica', [['src_h'], ['manoh', 'Manómetro'], ['hlp'], ['v42', '4/2 palanca', { mando: 'palanca' }], ['v43', '4/3 palanca', { mando: 'palanca' }], ['v43', '4/3 electroválvula', { mando: 'solenoide' }], ['hcv'], ['hcd']]]
  ];

  // ---------- motor de simulación (común a esquema y 3D) ----------
  // devices: {tag:{type, st, p}}  wires: [[nodoA,nodoB]]  now/dt en segundos
  const EPOT = ['L1', 'L2', 'L3', 'N', 'PE', 'DCP', 'DCN', 'ACA', 'ACB'];
  // la tierra (PE) solo hace cortocircuito con la red; unirla a la parte de 24 V (0 V a tierra) está permitido
  const clash = (x, y) => x !== y && EPOT.includes(x) && EPOT.includes(y) && !((x === 'PE' && !['L1', 'L2', 'L3', 'N'].includes(y)) || (y === 'PE' && !['L1', 'L2', 'L3', 'N'].includes(x)));
  S.simulate = function (devices, wires, now, dt, world, fx) {
    world = world || S.world; curWorld = world;
    // fx: averías del editor de averías { dev:{tag:{drop:Set,add:[],noRun}}, dead:Set, noSrc:Set, pending }
    const fdev = tag => fx && fx.dev && fx.dev[tag];
    now = now || 0; dt = dt || 0;
    const base = new Map();
    const add = (m, a, b) => { (m.get(a) || m.set(a, []).get(a)).push(b); (m.get(b) || m.set(b, []).get(b)).push(a); };
    wires.forEach(([a, b]) => add(base, a, b));
    const res = { pot: new Map(), short: null, osc: false, en: {}, lit: {}, run: {}, notes: [], pending: false, leak: null };
    const ctxOf = pot => ({
      now,
      pr: n => { const s = pot.get(n); return !!s && s.has('P') && !s.has('R') && !s.has('T'); },
      vent: n => { const s = pot.get(n); return !!s && (s.has('R') || s.has('T')); },
      has: (n, x) => { const s = pot.get(n); return !!s && s.has(x); },
      energ: (tag, a, b) => {
        if (fx && fx.dead && fx.dead.has(`${tag}:${a}-${b}`)) return false;
        const A = pot.get(`${tag}:${a}`), B = pot.get(`${tag}:${b}`); if (!A || !B) return false;
        for (const x of A) for (const y of B) if (clash(x, y)) return true;
        return false;
      },
      atPos: at => {
        if (!at) return false; if (at[0] === '@') return S.worldAt(at, world);
        const sign = at.slice(-1), d = devices[at.slice(0, -1)];
        if (!d || !S.DEV[d.type].cyl) return false; const x = d.st.x || 0;
        return sign === '+' ? x >= 0.98 : x <= 0.02;
      }
    });
    let prev = new Map(), prevSig = null, it = 0, lastG = base;
    for (; it < 60; it++) {
      const cprev = ctxOf(prev);
      const g = new Map(); base.forEach((v, k) => g.set(k, v.slice()));
      let sig = ''; lastG = g;
      for (const [tag, d] of Object.entries(devices)) {
        let pairs = S.DEV[d.type].conduct(d.st, d.p, cprev, tag);
        const f = fdev(tag);
        if (f) { if (f.drop) pairs = pairs.filter(([a, b]) => !f.drop.has(a + '-' + b) && !f.drop.has(b + '-' + a)); if (f.add) pairs = pairs.concat(f.add); }
        pairs.forEach(([a, b]) => add(g, `${tag}:${a}`, `${tag}:${b}`)); sig += tag + JSON.stringify(pairs);
      }
      const pot = new Map();
      for (const [tag, d] of Object.entries(devices)) {
        const src = S.DEV[d.type].src; if (!src) continue;
        for (const [t, ph] of Object.entries(src(d.p, d.st))) {
          if (fx && fx.noSrc && fx.noSrc.has(`${tag}:${t}`)) continue;
          const start = `${tag}:${t}`, seen = new Set([start]), q = [start];
          while (q.length) { const n = q.pop(); (pot.get(n) || pot.set(n, new Set()).get(n)).add(ph); (g.get(n) || []).forEach(m => { if (!seen.has(m)) { seen.add(m); q.push(m); } }); }
        }
      }
      res.pot = pot;
      for (const [n, set] of pot) { { const e = [...set].filter(x => EPOT.includes(x)); if (e.some(x => e.some(y => clash(x, y)))) { res.short = n; break; } } }
      if (res.short) break;
      const ctx = ctxOf(pot);
      let changed = false;
      for (const [tag, d] of Object.entries(devices)) { const u = S.DEV[d.type].update; if (u && u(d.st, d.p, ctx, tag)) changed = true; }
      prev = pot;
      if (!changed && sig === prevSig) break;
      prevSig = sig;
    }
    res.g = lastG;
    if (fx && fx.pending) res.pending = true;
    if (it >= 60) { res.osc = true; res.notes.push('El circuito oscila: revisa los enclavamientos.'); }
    const ctx = ctxOf(res.pot);
    // una vía de un actuador sin ningún tubo está abierta a la atmósfera: escapa como si fuese a escape
    const vent = n => ctx.vent(n) || !base.has(n);
    for (const [n, set] of res.pot) if (set.has('P') && set.has('R')) res.leak = n;
    if (res.leak) res.notes.push(`Escape de aire en ${res.leak.split(':')[0]}: la presión sale directa a escape.`);
    for (const [tag, d] of Object.entries(devices)) {
      const def = S.DEV[d.type];
      if (d.type === 'km') res.en[tag] = !!d.st.en;
      if (d.type === 'fa' || d.type === 'tr') res.en[tag] = !!d.st.on;
      if (d.type === 'usr') {
        res.en[tag] = !!d.st.out; if (d.st.timing) res.pending = true;
        if (d.st.fault === 'dis') res.notes.push(`${tag}: discrepancia entre canales. Abre los dos canales para poder rearmar.`);
        else if (d.st.fault) res.notes.push(`${tag}: ${d.st.fault}, cortocircuito en ${d.st.fault === 'E.51' ? 'T1' : 'T2'}. Abre los dos canales para rearmar.`);
        if (d.p.unconf && d.st.pw) res.notes.push(`${tag}: el relé no está configurado. Prográmalo con sus botones.`);
      }
      if (d.type === 'kt') { res.en[tag] = !!d.st.en; if (d.st.timing) res.pending = true; }
      if (d.type === 'h' || d.type === 'ha') d.st.lit = res.lit[tag] = !res.short && ctx.energ(tag, 'X1', 'X2');
      if (['v32', 'v52', 'v42', 'v43'].includes(d.type)) { d.st.y14 = ctx.energ(tag, 'A1', 'A2'); d.st.y12 = ctx.energ(tag, 'B1', 'B2'); }
      if (d.type === 'v52' && d.p.mando === 'biestable-piloto' && ctx.pr(tag + ':14') && ctx.pr(tag + ':12')) res.notes.push(`${tag}: tiene presión en los dos pilotajes (14 y 12) a la vez y se queda donde estaba. Quita una de las dos señales (método cascada o paso a paso).`);
      if (d.type === 'vrc' && d.st.ap == null) d.st.ap = +(d.p.ap != null ? d.p.ap : 100);
      if (d.type === 'vor') d.st.xon = ctx.pr(tag + ':X');
      if (d.type === 'vor') d.st.side = !ctx.pr(tag + ':X') && ctx.pr(tag + ':Y');
      if (d.type === 'm3') {
        const ph = ['U', 'V', 'W'].map(t => { const s = res.pot.get(`${tag}:${t}`); return s && s.size === 1 ? [...s][0] : null; });
        const idx = ph.map(p => ['L1', 'L2', 'L3'].indexOf(p)), fed = idx.filter(i => i >= 0).length;
        if (!res.short && fed === 3 && new Set(idx).size === 3) { const inv = (idx[0] > idx[1]) + (idx[0] > idx[2]) + (idx[1] > idx[2]); res.run[tag] = inv % 2 === 0 ? 1 : -1; }
        else { res.run[tag] = 0; if (fed === 2 || (fed === 3 && new Set(idx).size < 3)) res.notes.push(`${tag}: le falta una fase, el motor no arranca.`); }
        if (fdev(tag) && fdev(tag).noRun) res.run[tag] = 0;
        d.st.run = res.run[tag];
      }
      if (d.type === 'm6') {
        const one = t => { const s = res.pot.get(`${tag}:${t}`); return s && s.size === 1 ? [...s][0] : null; };
        const reach = (a, b) => { const st = `${tag}:${a}`, goal = `${tag}:${b}`, seen = new Set([st]), q = [st]; while (q.length) { const n = q.pop(); if (n === goal) return true; (lastG.get(n) || []).forEach(m => { if (!seen.has(m)) { seen.add(m); q.push(m); } }); } return false; };
        const ph = ['U1', 'V1', 'W1'].map(one), idx = ph.map(p => ['L1', 'L2', 'L3'].indexOf(p)), fed = idx.filter(i => i >= 0).length;
        let conn = null;
        if (!res.short && fed === 3 && new Set(idx).size === 3) {
          if (!one('U2') && !one('V2') && !one('W2') && reach('U2', 'V2') && reach('U2', 'W2')) conn = 'Y';
          else if (one('W2') === ph[0] && one('U2') === ph[1] && one('V2') === ph[2]) conn = 'D';
          else if (!one('U2') && !one('V2') && !one('W2')) res.notes.push(`${tag}: los bornes U2, V2 y W2 están sin puentear: el motor no está conectado ni en estrella ni en triángulo.`);
          else res.notes.push(`${tag}: los puentes de la placa de bornes no son ni estrella ni triángulo.`);
        } else if (fed === 2 || (fed === 3 && new Set(idx).size < 3)) res.notes.push(`${tag}: le falta una fase, el motor no arranca.`);
        res.run[tag] = conn ? (((idx[0] > idx[1]) + (idx[0] > idx[2]) + (idx[1] > idx[2])) % 2 === 0 ? 1 : -1) : 0;
        if (fdev(tag) && fdev(tag).noRun) res.run[tag] = 0;
        d.st.run = res.run[tag]; d.st.conn = conn; res.conn = res.conn || {}; res.conn[tag] = conn;
      }
      if (def.sensor) res.en[tag] = !!(d.st.pw && d.st.det);
      if (d.type === 'motp') { const a = ctx.pr(tag + ':1') && vent(tag + ':2'), b = ctx.pr(tag + ':2') && vent(tag + ':1'); res.run[tag] = a ? 1 : b ? -1 : 0; d.st.run = res.run[tag]; }
      if (def.cyl === 'multi') {
        // dos cilindros en serie: el trasero (A2/B2) da 2/3 de la carrera y el delantero (A1/B1) 1/3
        const part = (a, b, key, len) => {
          const pa = tag + ':' + a, pb = tag + ':' + b, dir = ctx.pr(pa) && vent(pb) ? 1 : ctx.pr(pb) && vent(pa) ? -1 : 0, x0 = d.st[key] || 0;
          d.st[key] = Math.min(1, Math.max(0, x0 + dir * dt / len));
          if ((dir > 0 && x0 < 1) || (dir < 0 && x0 > 0)) res.pending = true;
          return dir;
        };
        const d1 = part('A1', 'B1', 'x1', 0.6), d2 = part('A2', 'B2', 'x2', 1.0);
        d.st.x = (d.st.x1 || 0) / 3 + 2 * (d.st.x2 || 0) / 3; d.st.dir = d1 || d2; d.st.speed = 1;
      } else if (def.cyl) {
        const A = tag + ':A', B = tag + ':B', rev = def.cyl === 'single_r', single = def.cyl === 'single' || rev;
        const dir = def.cyl === 'single' ? (ctx.pr(A) ? 1 : vent(A) ? -1 : 0) : rev ? (ctx.pr(B) ? -1 : vent(B) ? 1 : 0) : (ctx.pr(A) && vent(B) ? 1 : ctx.pr(B) && vent(A) ? -1 : 0);
        const x0 = d.st.x || 0, stroke = d.type === 'hcd' ? 2.2 : 1.4;
        // reguladores de caudal en el camino de entrada o de salida del aire
        const apOf = v => { const t = devices[v]; return t.st.ap != null ? t.st.ap : +(t.p.ap != null ? t.p.ap : 100); };
        const vrcFactor = (port, supply) => {
          let f = 1; const st0 = tag + ':' + port, seen = new Set([st0]), q = [st0];
          while (q.length) {
            const n = q.shift(), [nt, term] = n.split(':'), dv = devices[nt];
            if (dv && dv.type === 'vrc' && n !== st0) { if ((supply && term === '1') || (!supply && term === '2')) f = Math.min(f, apOf(nt) / 100); continue; }
            (lastG.get(n) || []).forEach(m => { if (!seen.has(m)) { seen.add(m); q.push(m); } });
          }
          return f;
        };
        let speed = 1;
        if (dir && devices && lastG) {
          if (single) speed = vrcFactor(rev ? 'B' : 'A', rev ? dir < 0 : dir > 0);
          else speed = Math.min(vrcFactor(dir > 0 ? 'A' : 'B', true), vrcFactor(dir > 0 ? 'B' : 'A', false));
        }
        d.st.speed = speed;
        d.st.x = Math.min(1, Math.max(0, x0 + dir * speed * dt / stroke));
        d.st.dir = dir;
        if (!single && dir && !base.has(dir > 0 ? B : A)) res.notes.push(`${tag}: la vía ${dir > 0 ? 'B' : 'A'} está sin tubo y el aire sale directo a la atmósfera.`);
        if (speed > 0 && ((dir > 0 && x0 < 1) || (dir < 0 && x0 > 0))) res.pending = true;
      }
    }
    return res;
  };

  // ---------- comparación de conexionado ----------
  function UF() {
    const p = new Map();
    const find = x => { if (!p.has(x)) p.set(x, x); let r = x; while (p.get(r) !== r) r = p.get(r); while (p.get(x) !== r) { const n = p.get(x); p.set(x, r); x = n; } return r; };
    return { find, union: (a, b) => p.set(find(a), find(b)), has: x => p.has(x) };
  }
  S.UF = UF;
  // ref: conexiones del esquema [[a,b]]   got: conexiones del montaje [{a,b,id}]
  // los empalmes del esquema (nodos «#…») no existen en el montaje: se sustituyen por uniones entre los bornes que juntan
  S.flatJ = ref => {
    const isJ = n => n[0] === '#';
    if (!ref.some(([a, b]) => isJ(a) || isJ(b))) return ref;
    const u = UF(), out = [], groups = new Map();
    ref.forEach(([a, b]) => { if (isJ(a) || isJ(b)) u.union(a, b); else out.push([a, b]); });
    ref.forEach(([a, b]) => [a, b].forEach(n => { if (!isJ(n) && u.has(n)) { const r = u.find(n), g = groups.get(r) || groups.set(r, []).get(r); if (!g.includes(n)) g.push(n); } }));
    groups.forEach(ns => { for (let i = 1; i < ns.length; i++) out.push([ns[0], ns[i]]); });
    return out;
  };
  S.compare = function (ref, got) {
    ref = S.flatJ(ref);
    const u = UF(); ref.forEach(([a, b]) => u.union(a, b));
    const net = n => u.has(n) ? u.find(n) : '·' + n;
    const wrong = [], good = [];
    got.forEach(w => (w.a !== w.b && net(w.a) === net(w.b) ? good : wrong).push(w));
    const v = UF(); good.forEach(w => v.union(w.a, w.b));
    const grp = UF(), missing = [];
    ref.forEach(([a, b]) => {
      if (a === b) return;
      const ga = v.find(a), gb = v.find(b);
      if (grp.find(ga) !== grp.find(gb)) { missing.push([a, b]); grp.union(ga, gb); }
    });
    return { ok: !wrong.length && !missing.length, wrong, missing };
  };
})();
