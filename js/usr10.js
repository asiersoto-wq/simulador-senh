/* Simulador SENH · firmware del relé de seguridad ABB Sentry USR10 (programación con sus dos botones)
   Basado en el manual original 2TLC010002M0701: botón de incremento (▲) y botón de selección (SEL).
   SEL corto (0,1-0,5 s) pasa al siguiente parámetro; SEL largo (> 0,5 s) confirma y guarda. */
(function () {
  const S = window.SENH;
  const PRE = ['P.01', 'P.02', 'P.03', 'P.04', 'P.05', 'P.06', 'P.07', 'CUS'];
  const LISTS = { C: ['C.01', 'C.02', 'C.03', 'C.04'], r: ['r.01', 'r.02'], d: ['d.--', 'd.01', 'd.02', 'd.03', 'd.04'] };
  const fw = S.usrFw = { menus: {} };
  const store = () => { S.asm = S.asm || {}; return (S.asm.usrcfg = S.asm.usrcfg || {}); };
  fw.cfg = tag => store()[tag] || { state: 'new' };
  const menu = tag => fw.menus[tag] || (fw.menus[tag] = { step: 'P', idx: 0, v: { ucfg: 'C.01', ureset: 'r.01', udelay: 'd.--', T: 0, pas: '000' }, dig: 0, info: -1, infoAt: 0 });
  fw.reset = tag => { delete store()[tag]; delete fw.menus[tag]; };
  // parámetros con los que funciona el relé montado: sin configurar, las salidas no se activan
  fw.props = tag => { const c = fw.cfg(tag); return c.state === 'ok' ? Object.assign({}, c.p) : { ucfg: 'C.01', ureset: 'r.01', udelay: 'd.--', T: 0, unconf: true }; };
  const digits = n => String(Math.round(n)).padStart(3, '0');
  // el relé recibe tensión: un relé guardado ('---') arranca con la nueva configuración
  fw.power = (tag, on) => {
    const c = store()[tag];
    if (on && c && c.state === 'saved') c.state = 'ok';
    if (!on) delete fw.menus[tag];
  };
  // pulsación de un botón; devuelve un mensaje para el alumno o ''
  fw.press = (tag, btn, long, now) => {
    const c = fw.cfg(tag), m = menu(tag);
    if (c.state === 'saved') return 'Configuración guardada. Quita y vuelve a dar tensión (A1-A2) para que el relé la use.';
    if (c.state === 'ok') {
      if (btn === 'sel' && long) return 'El relé ya está configurado. Para cambiarlo hay que volver a los valores de fábrica (los dos botones 5 s).';
      if (btn === 'sel') { m.info = (m.info + 1) % 5; m.infoAt = now; }
      return '';
    }
    const st = m.step;
    if (btn === 'inc') {
      if (st === 'P') m.idx = (m.idx + 1) % PRE.length;
      else if (LISTS[st]) { const k = { C: 'ucfg', r: 'ureset', d: 'udelay' }[st], L = LISTS[st]; m.v[k] = L[(L.indexOf(m.v[k]) + 1) % L.length]; }
      else if (st === 't' || st === 'pas') {
        const key = st === 't' ? 'T' : 'pas', s = (st === 't' ? digits(m.v.T) : m.v.pas).split('');
        s[m.dig] = String((+s[m.dig] + 1) % 10); m.v[key] = st === 't' ? +s.join('') : s.join('');
      }
      return '';
    }
    // SEL
    if (st === 'sto') {
      if (!long) { m.step = 'P'; return ''; }
      const pre = PRE[m.idx];
      const p = pre === 'CUS' ? { ucfg: m.v.ucfg, ureset: m.v.ucfg === 'C.04' ? 'r.02' : m.v.ureset, udelay: m.v.udelay, T: m.v.udelay === 'd.--' ? 0 : m.v.T }
        : { ucfg: S.USR_PRESETS[pre][0], ureset: S.USR_PRESETS[pre][1], udelay: 'd.--', T: 0 };
      store()[tag] = { state: 'saved', pre, p, pas: m.v.pas };
      delete fw.menus[tag];
      return '';
    }
    if (long) return '';
    if (st === 'P') m.step = PRE[m.idx] === 'CUS' ? 'C' : 'sto';
    else if (st === 'C') m.step = m.v.ucfg === 'C.04' ? 'd' : 'r';
    else if (st === 'r') m.step = 'd';
    else if (st === 'd') { if (m.v.udelay === 'd.--') m.step = 'pas'; else { m.step = 't'; } m.dig = 0; }
    else if (st === 't') { if (m.dig < 2) m.dig++; else { m.step = 'pas'; m.dig = 0; } }
    else if (st === 'pas') { if (m.dig < 2) m.dig++; else m.step = 'sto'; }
    return '';
  };
  // texto de la pantalla de 3 cifras: { text, blink, cur } (cur = cifra en edición)
  fw.display = (tag, st, now) => {
    if (!st || !st.pw) return { text: '' };
    if (st.bootAt != null && now - st.bootAt < 1) return { text: '8.8.8' };
    const c = fw.cfg(tag);
    if (c.state === 'saved') return { text: '---' };
    if (c.state === 'ok') {
      const m = fw.menus[tag];
      if (m && m.info >= 0 && now - m.infoAt < 3) {
        const p = c.p; return { text: [c.pre, p.ucfg, p.ureset, p.udelay, 't.' + Math.round(p.T || 0)][m.info] };
      }
      if (m) m.info = -1;
      return { text: S.usrRunText(st, c.p) };
    }
    const m = menu(tag);
    const t = { P: PRE[m.idx], C: m.v.ucfg, r: m.v.ureset, d: m.v.udelay, t: digits(m.v.T), pas: m.v.pas, sto: 'Sto' }[m.step];
    return { text: t, blink: true, cur: m.step === 't' || m.step === 'pas' ? m.dig : -1, label: { P: 'modo', C: 'config.', r: 'rearme', d: 'retardo', t: 'tiempo (s)', pas: 'contraseña', sto: 'guardar: SEL largo' }[m.step] };
  };
  // ¿coincide lo programado en el relé con lo que pide el esquema?
  fw.diff = (tag, schemP) => {
    const c = fw.cfg(tag);
    if (c.state !== 'ok') return c.state === 'saved' ? 'está guardado pero falta quitar y volver a dar tensión' : 'no está configurado';
    const want = { ucfg: schemP.ucfg || 'C.01', ureset: schemP.ucfg === 'C.04' ? 'r.02' : (schemP.ureset || 'r.01'), udelay: schemP.udelay || 'd.--' };
    const bad = Object.keys(want).filter(k => c.p[k] !== want[k]).map(k => `${c.p[k]} en vez de ${want[k]}`);
    if (want.udelay !== 'd.--' && Math.abs((+c.p.T || 0) - Math.round(+schemP.T || 0)) > 0.05) bad.push(`t = ${c.p.T} s en vez de ${Math.round(+schemP.T || 0)} s`);
    return bad.length ? 'está programado con ' + bad.join(', ') : '';
  };
})();
