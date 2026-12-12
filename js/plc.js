// Autómata Siemens S7-1200 (1214C DC/DC/DC, 1214C AC/DC/Rly y 1215C DC/DC/DC).
// Las salidas las da el programa de TIA Portal a través de la pasarela local (pasarela/senh_pasarela_s7.py,
// WebSocket en ws://localhost:7410) o, sin conexión, se fuerzan a mano desde el panel «Autómata».
// Las entradas se calculan con la simulación (24 V entre Ix.y y 1M) y se envían a la pasarela.
(function () {
  const S = window.SENH;
  const tr = x => S.tr ? S.tr(x) : x;
  const esc = s => S.esc ? S.esc(s) : String(s);
  let url = 'ws://localhost:7410';
  try { url = localStorage.getItem('senh-plc-url') || url; } catch (e) { }

  const P = S.plc = {
    url, ws: null, state: 'off', err: '',
    remote: {},   // nombre en la pasarela -> { q:[b0,b1], run, ok, err, cpu }
    force: {},    // etiqueta -> { 'Q0.0': true, ... }  (forzado manual sin conexión)
    last: {},     // etiqueta -> { pw, i, q }  (último estado simulado)
    sent: {}      // etiqueta -> último envío de entradas
  };

  // ---------- bits <-> bytes ----------
  const bitsToBytes = (names, m) => { const b = [0, 0]; names.forEach((n, k) => { if (m && m[n]) b[k >> 3] |= 1 << (k & 7); }); return b; };
  const bytesToBits = (names, b) => { const m = {}; names.forEach((n, k) => { m[n] = !!((b[k >> 3] || 0) & (1 << (k & 7))); }); return m; };
  // las direcciones siguen el orden de bits: I0.0..I0.7 -> IB0, I1.0..I1.5 -> IB1 (igual para Q)
  P.bitsToBytes = bitsToBytes; P.bytesToBits = bytesToBits;

  // ---------- autómatas del esquema ----------
  P.tags = () => { try { const { devs } = S.devicesFromDoc(); return Object.keys(devs).filter(t => devs[t].type === 'plc').sort(); } catch (e) { return []; } };
  P.propsOf = tag => { try { return (S.devicesFromDoc().devs[tag] || {}).p || {}; } catch (e) { return {}; } };
  // nombre del autómata en la pasarela: el mismo que la etiqueta o, si solo hay uno a cada lado, ese
  P.remoteOf = tag => {
    if (P.state !== 'on') return null;
    if (P.remote[tag]) return tag;
    const names = Object.keys(P.remote), tags = P.tags();
    return names.length === 1 && tags.length === 1 ? names[0] : null;
  };
  P.linked = tag => { const r = P.remoteOf(tag); return !!(r && P.remote[r].ok); };
  P.runText = tag => {
    const r = P.remoteOf(tag);
    if (r) return P.remote[r].ok ? (P.remote[r].run ? 'RUN · TIA Portal' : 'STOP · TIA Portal') : 'sin conexión con la CPU';
    return 'RUN · forzado manual';
  };

  // llamada desde la simulación: entradas calculadas, devuelve las salidas
  P.outputs = function (tag, i) {
    P.last[tag] = Object.assign(P.last[tag] || {}, { pw: true, i });
    queueSend(tag, i);
    const r = P.remoteOf(tag);
    let q;
    if (r) { const R = P.remote[r]; q = R.ok && R.run ? bytesToBits(S.PLC_DQ, R.q || []) : {}; }
    else q = Object.assign({}, P.force[tag] || {});
    P.last[tag].q = q; schedRender();
    return q;
  };
  P.seenOff = tag => { P.last[tag] = { pw: false, i: {}, q: {} }; schedRender(); };

  // ---------- comunicación con la pasarela ----------
  const pendingSend = new Map();
  function queueSend(tag, i) {
    const r = P.remoteOf(tag); if (!r) return;
    const bytes = bitsToBytes(S.PLC_DI, i), key = bytes.join(',');
    if (P.sent[tag] === key) return;
    pendingSend.set(tag, { r, bytes, key });
    Promise.resolve().then(flushSend);
  }
  function flushSend() {
    pendingSend.forEach(({ r, bytes, key }, tag) => { if (P.ws && P.ws.readyState === 1) { P.ws.send(JSON.stringify({ type: 'i', plc: r, bytes })); P.sent[tag] = key; } });
    pendingSend.clear();
  }
  P.connect = function (u) {
    if (u) { P.url = u; try { localStorage.setItem('senh-plc-url', u); } catch (e) { } }
    P.disconnect(true);
    P.state = 'connecting'; P.err = ''; render();
    let ws;
    try { ws = new WebSocket(P.url); } catch (e) { P.state = 'error'; P.err = String(e.message || e); render(); return; }
    P.ws = ws;
    ws.onopen = () => { P.state = 'on'; P.sent = {}; ws.send(JSON.stringify({ type: 'hello', app: 'Simulador SENH', plcs: P.tags() })); kick(); };
    ws.onmessage = ev => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.type === 'status' && m.plcs) {
        const old = JSON.stringify(P.remote);
        Object.entries(m.plcs).forEach(([n, v]) => { P.remote[n] = Object.assign(P.remote[n] || { q: [0, 0] }, v); });
        Object.keys(P.remote).forEach(n => { if (!m.plcs[n]) delete P.remote[n]; });
        if (JSON.stringify(P.remote) !== old) { P.sent = {}; kick(); }
      } else if (m.type === 'q' && m.plc) {
        const R = P.remote[m.plc] = P.remote[m.plc] || { ok: true, run: true };
        const changed = JSON.stringify(R.q) !== JSON.stringify(m.bytes) || (m.run != null && R.run !== m.run);
        R.q = m.bytes; if (m.run != null) R.run = m.run;
        if (changed) kick();
      }
    };
    ws.onerror = () => { P.err = 'No se encuentra la pasarela. ¿Está en marcha en este ordenador?'; };
    ws.onclose = () => { if (P.ws !== ws) return; P.ws = null; P.state = P.err ? 'error' : 'off'; P.remote = {}; kick(); };
  };
  P.disconnect = function (quiet) {
    if (P.ws) { const w = P.ws; P.ws = null; try { w.close(); } catch (e) { } }
    P.remote = {}; P.state = 'off'; if (!quiet) { P.err = ''; kick(); }
  };
  // vuelve a simular cuando cambian las salidas
  function kick() {
    if (S.m3 && S.m3.ready && S.m3.mode === 'test' && S.m3.refresh) S.m3.refresh();
    if (S.sch && S.sch.mode === 'sim' && S.renderSchematic) S.renderSchematic();
    if (S.tal && S.tal.refresh) try { S.tal.refresh(); } catch (e) { }
    render();
  }
  P.kick = kick;
  P.toggleForce = function (tag, q) {
    if (P.remoteOf(tag)) return;
    const f = P.force[tag] = P.force[tag] || {}; f[q] = !f[q]; kick();
  };

  // ---------- panel ----------
  let rq = 0;
  function schedRender() { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; render(); }); }
  P.show = function (on) {
    const box = document.getElementById('plcBox'); if (!box) return;
    box.hidden = !on; document.querySelectorAll('.btnPlc').forEach(b => b.setAttribute('aria-pressed', !!on));
    if (on) render();
  };
  P.ui = function () {
    const n = P.tags().length;
    document.querySelectorAll('.btnPlc').forEach(b => { b.hidden = !n; });
    if (!n) P.show(false); else render();
  };
  const led = (on, color, txt, attrs) => `<button class="plcled${on ? ' on' : ''}" style="--c:${color}" ${attrs || 'disabled'}><i></i><span>${esc(txt)}</span></button>`;
  function render() {
    const box = document.getElementById('plcBody'); if (!box || document.getElementById('plcBox').hidden) return;
    const tags = P.tags();
    const conn = P.state === 'on' ? `<b class="okc">${esc(tr('Conectado a la pasarela'))}</b>` : P.state === 'connecting' ? esc(tr('Conectando…')) : P.err ? `<b class="bad">${esc(tr(P.err))}</b>` : esc(tr('Sin conexión: las salidas se fuerzan a mano.'));
    box.innerHTML = `<div class="plcconn"><label>${esc(tr('Pasarela TIA Portal'))} <input id="plcUrl" value="${esc(P.url)}" spellcheck="false"></label>
      <div class="plcbtns">${P.state === 'on' || P.state === 'connecting' ? `<button class="mini" id="plcOff">${esc(tr('Desconectar'))}</button>` : `<button class="mini primary" id="plcOn">${esc(tr('Conectar'))}</button>`}<button class="mini" id="plcHelp">${esc(tr('Cómo conectar'))}</button></div>
      <p class="small">${conn}</p></div>` +
      tags.map(tag => {
        const p = P.propsOf(tag), L = P.last[tag] || {}, i = L.i || {}, q = L.q || {}, linked = !!P.remoteOf(tag);
        const testing = (S.m3 && S.m3.ready && S.m3.mode === 'test') || (S.sch && S.sch.mode === 'sim');
        const f = P.force[tag] || {};
        return `<div class="plccard"><h4>${esc(tag)} · ${esc(S.PLC_NAME[p.cpu] || '')}</h4>
          <p class="small">${!testing ? esc(tr('Pasa a Probar (o Simular) para dar tensión.')) : L.pw ? esc(tr(P.runText(tag))) : `<b class="bad">${esc(tr('Sin tensión'))}</b>`}</p>
          <div class="plcrow"><em>DI</em>${S.PLC_DI.map(a => led(i[a], '#2bd94a', a.slice(1))).join('')}</div>
          <div class="plcrow"><em>DQ</em>${S.PLC_DQ.map(o => led(linked ? q[o] : (testing && L.pw ? q[o] : f[o]), '#ff9f1c', o.slice(1), linked ? 'disabled' : `data-force="${esc(tag)}|${o}" title="${esc(tr('Forzar'))} ${o}"`)).join('')}</div>
          ${linked ? '' : `<p class="muted small">${esc(tr('Pulsa una salida para forzarla.'))}</p>`}</div>`;
      }).join('');
    const $ = id => box.querySelector('#' + id);
    if ($('plcOn')) $('plcOn').onclick = () => P.connect($('plcUrl').value.trim());
    if ($('plcOff')) $('plcOff').onclick = () => P.disconnect();
    $('plcHelp').onclick = P.help;
    box.querySelectorAll('[data-force]').forEach(b => b.onclick = () => { const [t, o] = b.dataset.force.split('|'); P.toggleForce(t, o); });
  }
  P.render = render;
  const HELP = {
    es: `<p>El navegador no puede hablar directamente con TIA Portal. Hace falta una pequeña <b>pasarela</b> en el ordenador del profesor que lee las salidas del autómata y le escribe las entradas.</p>
      <ol>
        <li>Instala Python 3 y, en una consola: <code>pip install python-snap7 websockets</code></li>
        <li>Descarga la pasarela: <a href="pasarela/senh_pasarela_s7.py" download>senh_pasarela_s7.py</a> (instrucciones en <a href="pasarela/LEEME.md" target="_blank">LEEME</a>).</li>
        <li>En TIA Portal, en las propiedades de la CPU: <b>Protección y seguridad → Mecanismos de conexión → Permitir acceso vía comunicación PUT/GET</b>, con acceso completo. Carga el programa.</li>
        <li>Con <b>PLCSIM Advanced</b> (instancia con TCP/IP) o con un <b>S7-1200 real</b>, arranca la pasarela con la IP de la CPU y la etiqueta del autómata en el esquema:<br><code>python senh_pasarela_s7.py --plc KF1=192.168.0.1</code></li>
        <li>Aquí pulsa <b>Conectar</b>. En modo Probar, las entradas que cablees llegan a %I0.0…%I1.5 del programa y sus salidas %Q0.0…%Q1.1 actúan sobre el montaje.</li>
      </ol>
      <p class="muted small">Con PLCSIM Advanced también se puede usar su API (opción --api). Con un autómata real las entradas físicas sobrescriben las simuladas: usa --in-area M y lee las entradas en %MB100 y %MB101.</p>`,
    eu: `<p>Nabigatzaileak ezin du TIA Portalekin zuzenean hitz egin. Irakaslearen ordenagailuan <b>pasabide</b> txiki bat behar da, automataren irteerak irakurri eta sarrerak idazten dizkiona.</p>
      <ol>
        <li>Instalatu Python 3 eta, kontsola batean: <code>pip install python-snap7 websockets</code></li>
        <li>Deskargatu pasabidea: <a href="pasarela/senh_pasarela_s7.py" download>senh_pasarela_s7.py</a> (argibideak <a href="pasarela/LEEME.md" target="_blank">LEEME</a> fitxategian).</li>
        <li>TIA Portalen, CPUaren propietateetan: <b>Babesa eta segurtasuna → Konexio-mekanismoak → Baimendu PUT/GET bidezko sarbidea</b>, sarbide osoarekin. Kargatu programa.</li>
        <li><b>PLCSIM Advanced</b>ekin (TCP/IP instantzia) edo <b>benetako S7-1200</b> batekin, abiarazi pasabidea CPUaren IParekin eta eskemako automataren etiketarekin:<br><code>python senh_pasarela_s7.py --plc KF1=192.168.0.1</code></li>
        <li>Hemen sakatu <b>Konektatu</b>. Probatu moduan, kableatzen dituzun sarrerak programako %I0.0…%I1.5era iristen dira eta %Q0.0…%Q1.1 irteerek muntaian eragiten dute.</li>
      </ol>
      <p class="muted small">PLCSIM Advancedekin bere APIa ere erabil daiteke (--api aukera). Benetako automata batekin sarrera fisikoek simulatutakoak gainidazten dituzte: erabili --in-area M eta irakurri sarrerak %MB100 eta %MB101ean.</p>`,
    en: `<p>The browser cannot talk to TIA Portal directly. A small <b>bridge</b> is needed on the teacher's computer: it reads the PLC outputs and writes its inputs.</p>
      <ol>
        <li>Install Python 3 and, in a console: <code>pip install python-snap7 websockets</code></li>
        <li>Download the bridge: <a href="pasarela/senh_pasarela_s7.py" download>senh_pasarela_s7.py</a> (instructions in <a href="pasarela/LEEME.md" target="_blank">LEEME</a>).</li>
        <li>In TIA Portal, CPU properties: <b>Protection &amp; Security → Connection mechanisms → Permit access with PUT/GET communication</b>, with full access. Download the program.</li>
        <li>With <b>PLCSIM Advanced</b> (TCP/IP instance) or a <b>real S7-1200</b>, start the bridge with the CPU IP address and the PLC tag used in the diagram:<br><code>python senh_pasarela_s7.py --plc KF1=192.168.0.1</code></li>
        <li>Here press <b>Connect</b>. In Test mode, the inputs you wire reach %I0.0…%I1.5 in the program and its outputs %Q0.0…%Q1.1 drive the assembly.</li>
      </ol>
      <p class="muted small">With PLCSIM Advanced its API can also be used (--api option). With a real PLC the physical inputs overwrite the simulated ones: use --in-area M and read the inputs from %MB100 and %MB101.</p>`
  };
  P.help = function () {
    S.modal('Conectar con TIA Portal', `<div class="plchelp" data-notr>${HELP[S.lang] || HELP.es}</div>`, [{ label: 'Cerrar' }]);
  };
})();
