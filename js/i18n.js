/* Simulador SENH · idiomas: castellano (original), euskera e inglés.
   Los textos se escriben en castellano en el código y se traducen al mostrarse:
   cada texto de la página (también los que se crean después) se busca en el diccionario de js/i18n-data.js.
   Las claves con {0}, {1}... son plantillas: esas partes se copian tal cual en la traducción. */
(function () {
  const S = window.SENH = window.SENH || {};
  const LANGS = { eu: 'Euskara', es: 'Castellano', en: 'English' };
  let lang = 'es';
  try { lang = localStorage.getItem('senh-lang') || (navigator.language || '').slice(0, 2); } catch (e) { }
  if (!LANGS[lang]) lang = 'es';
  S.LANGS = LANGS; S.lang = lang;
  document.documentElement.lang = lang;
  const exact = new Map(), memo = new Map(); let patterns = [];
  S.i18nMiss = new Set();
  const esc = s => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  S.i18nLoad = function (dict) {
    if (lang === 'es' || !dict) return;
    Object.entries(dict).forEach(([k, v]) => {
      const t = v && v[lang]; if (!t) return;
      if (/\{\d\}/.test(k)) {
        const order = []; const re = new RegExp('^' + esc(k).replace(/\\?\{(\d)\\?\}/g, (m, n) => { order.push(+n); return '(.+?)'; }) + '$');
        patterns.push({ re, order, t, len: k.length });
      } else exact.set(k, t);
    });
    patterns.sort((a, b) => b.len - a.len);
  };
  // traduce un texto completo (sin espacios al principio ni al final)
  function trCore(s) {
    if (exact.has(s)) return exact.get(s);
    for (const p of patterns) {
      const m = p.re.exec(s); if (!m) continue;
      const vals = {}; p.order.forEach((n, i) => vals[n] = m[i + 1]);
      return p.t.replace(/\{(\d)\}/g, (x, n) => vals[n] != null ? trQuiet(vals[n]) : x);
    }
    return null;
  }
  function tr(s) {
    if (lang === 'es' || s == null) return s;
    s = String(s);
    if (memo.has(s)) return memo.get(s);
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), core = m[2];
    let out = s;
    if (/[A-Za-zÁÉÍÓÚáéíóúñ]{2}/.test(core)) {
      let t = trCore(core);
      // texto con varias frases: se traduce frase a frase
      if (t == null && /[.!?:] /.test(core)) {
        const parts = core.split(/(?<=[.!?]) (?=[A-ZÁÉÍÓÚ¿¡])/);
        if (parts.length > 1) { const ts = parts.map(p => trCore(p)); if (ts.every(x => x != null)) t = ts.join(' '); }
      }
      // líneas de estado con partes separadas por « · »: se traduce cada parte
      if (t == null && core.includes(' · ')) {
        const parts = core.split(' · '); let any = false;
        const ts = parts.map(p => { const x = p ? tr(p) : p; if (x !== p) any = true; return x; });
        if (any) t = ts.join(' · ');
      }
      if (t == null && /^· /.test(core)) { const x = tr(core.slice(2)); if (x !== core.slice(2)) t = '· ' + x; }
      if (t == null) { if (!quiet && /[a-záéíóúñ]{3}/.test(core)) S.i18nMiss.add(core); }
      else out = m[1] + t + m[3];
    }
    if (memo.size > 5000) memo.clear();
    memo.set(s, out); return out;
  }
  let quiet = 0;
  function trQuiet(v) { quiet++; try { return tr(v); } finally { quiet--; } }
  S.tr = tr;
  // ---------- traducción automática del documento ----------
  const ATTRS = ['title', 'aria-label', 'placeholder'];
  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1 };
  const origText = new WeakMap();
  function doText(n) {
    if (!n.parentNode || SKIP[n.parentNode.nodeName] || (n.parentNode.closest && n.parentNode.closest('[data-notr]'))) return;
    const v = n.nodeValue, o = origText.get(n);
    if (o && o.out === v) return;
    const t = tr(v); origText.set(n, { src: v, out: t });
    if (t !== v) n.nodeValue = t;
  }
  function doEl(el) {
    ATTRS.forEach(a => {
      if (!el.hasAttribute(a)) return;
      const v = el.getAttribute(a), k = '__tr_' + a;
      if (el[k] === v) return;
      const t = tr(v); el[k] = t; if (t !== v) el.setAttribute(a, t);
    });
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 || SKIP[root.nodeName]) return;
    doEl(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  }
  S.i18nWalk = walk;
  function start() {
    if (lang === 'es') return;
    walk(document.body);
    document.title = tr(document.title);
    new MutationObserver(ms => ms.forEach(m => {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doEl(m.target);
      else m.addedNodes.forEach(walk);
    })).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  // selector de idioma: se guarda el trabajo y se vuelve a cargar la página
  S.setLang = l => {
    if (!LANGS[l] || l === lang) return;
    try { localStorage.setItem('senh-lang', l); } catch (e) { }
    if (S.saveNow) S.saveNow();
    setTimeout(() => location.reload(), 350);
  };
})();
