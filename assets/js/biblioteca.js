/**
 * Biblioteca «Descubre sus historias» — búsqueda, filtros, orden y paginación (VIS-02).
 * Mejora progresiva: sin este módulo se ven las 34 tarjetas en orden y una nota.
 * Datos: solo los atributos data-* de cada tarjeta (sin biografías completas).
 * En WordPress: wp_enqueue_script_module( 'dragonas-biblioteca', … ) en archive-referente.php;
 * el servidor resolverá los mismos parámetros (?q=&disciplina=&region=&periodo=&ruta=&orden=&pagina=).
 */
// BUS-01 (VIS-02.6-T): misma normalización que content/coleccion.mjs → normalize().
// NFD + sin marcas combinantes no descompone letras como «ł» (Skłodowska), «ø» o «ß»: se pliegan aparte.
const FOLD = { ł: 'l', Ł: 'l', ø: 'o', Ø: 'o', đ: 'd', Đ: 'd', ð: 'd', Ð: 'd', þ: 'th', Þ: 'th', ß: 'ss', æ: 'ae', Æ: 'ae', œ: 'oe', Œ: 'oe', ı: 'i', ħ: 'h', Ħ: 'h', ŀ: 'l', Ŀ: 'l' };
const FOLD_RE = new RegExp(`[${Object.keys(FOLD).join('')}]`, 'g');
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(FOLD_RE, (ch) => FOLD[ch]).toLowerCase()
  .replace(/[‐-―-]/g, ' ').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const KEYS = ['q', 'disciplina', 'region', 'periodo', 'ruta', 'orden', 'pagina'];
// Página: solo enteros positivos escritos sin adornos («2abc», «0», «-1», «1.5», «1e2» → 1).
export const parsePage = (raw) => (/^[1-9]\d{0,3}$/.test(String(raw ?? '').trim()) ? Number(raw) : 1);
const FACETS = [
  { key: 'disciplina', label: 'Disciplina' },
  { key: 'region', label: 'Región' },
  { key: 'periodo', label: 'Periodo' },
  { key: 'ruta', label: 'Ruta' },
];
const DESKTOP = window.matchMedia('(min-width: 1024px)');

export function initLibrary() {
  const form = document.querySelector('[data-lib-form]');
  const grid = document.querySelector('[data-lib-grid]');
  if (!form || !grid) return;

  const $ = (sel) => document.querySelector(sel);
  const q = form.elements.namedItem('q');
  const selects = { region: $('#lib-region'), periodo: $('#lib-periodo'), ruta: $('#lib-ruta') };
  const radios = [...form.querySelectorAll('input[name="disciplina"]')];
  const sort = $('#lib-orden');
  const count = $('[data-lib-count]');
  const live = $('[data-lib-live]');
  const empty = $('[data-lib-empty]');
  const pages = $('[data-lib-pages]');
  const active = $('[data-lib-active]');
  const chips = $('[data-lib-chips]');
  const toggle = $('[data-lib-toggle]');
  const panel = $('[data-lib-panel]');
  const activeCount = $('[data-lib-active-count]');
  const clearQ = $('[data-lib-clear-q]');
  const perPage = Number(grid.dataset.perPage) || 12;

  const items = [...grid.querySelectorAll('[data-lib-item]')].map((li) => {
    const d = li.querySelector('[data-card]').dataset;
    return {
      li,
      order: Number(d.orden),
      name: d.nombre,
      text: d.texto,
      alpha: d.alfa,
      year: d.anio ? Number(d.anio) : Infinity,
      disciplina: d.disciplina,
      region: d.region.split(' '),
      periodo: d.periodo,
      ruta: d.ruta.split(' ').filter(Boolean),
    };
  });

  const valid = {
    disciplina: new Set(radios.map((r) => r.value).filter(Boolean)),
    region: new Set([...selects.region.options].map((o) => o.value).filter(Boolean)),
    periodo: new Set([...selects.periodo.options].map((o) => o.value).filter(Boolean)),
    ruta: new Set([...selects.ruta.options].map((o) => o.value).filter(Boolean)),
    orden: new Set([...sort.options].map((o) => o.value)),
  };
  const labelOf = {
    disciplina: (v) => radios.find((r) => r.value === v)?.closest('label').querySelector('.lib-disc__name').textContent ?? v,
    region: (v) => optionLabel(selects.region, v),
    periodo: (v) => optionLabel(selects.periodo, v),
    ruta: (v) => optionLabel(selects.ruta, v),
  };
  function optionLabel(select, v) {
    return [...select.options].find((o) => o.value === v)?.textContent.replace(/\s*\(\d+\)$/, '') ?? v;
  }

  // ---------- Estado ↔ URL (BUS-02, VIS-02.6-T) ----------
  // Estrategia de historial (documentada en docs/VIS-02.6-T/INFORME_TECNICO.md):
  //  - Cambios deliberados (disciplina, región, periodo, ruta, orden, página, quitar un filtro,
  //    limpiar, enviar el formulario) → history.pushState: Atrás/Adelante recorren esos estados.
  //  - Búsqueda mientras se escribe: la PRIMERA actualización de una sesión de escritura crea una
  //    entrada (pushState) y las siguientes la sustituyen (replaceState): nunca una por tecla.
  //    La sesión termina al salir del campo o con cualquier cambio deliberado.
  //  - Carga inicial y parámetros inválidos o fuera de rango → replaceState con la URL canónica.
  //  - popstate (Atrás/Adelante) restaura el estado desde la URL sin escribir en el historial.
  //  - Parámetros repetidos: se usa el primer valor. Valores desconocidos se descartan.
  function readURL() {
    const params = new URLSearchParams(location.search);
    const state = {};
    for (const key of KEYS) state[key] = (params.get(key) ?? '').trim();
    for (const key of ['disciplina', 'region', 'periodo', 'ruta', 'orden']) {
      if (state[key] && !valid[key].has(state[key])) state[key] = '';
    }
    state.q = state.q.replace(/\s+/g, ' ').slice(0, 80);
    state.pagina = parsePage(state.pagina);
    return state;
  }

  function urlFor(state) {
    const params = new URLSearchParams();
    for (const key of KEYS) {
      const value = key === 'pagina' ? (state.pagina > 1 ? String(state.pagina) : '') : state[key];
      if (value) params.set(key, value);
    }
    const query = params.toString();
    return `${location.pathname}${query ? `?${query}` : ''}${location.hash}`;
  }

  /** mode: 'push' (cambio deliberado), 'replace' (canónica o tecleo en curso) o 'none' (popstate). */
  function writeURL(state, mode) {
    if (mode === 'none') return;
    const next = urlFor(state);
    if (next === `${location.pathname}${location.search}${location.hash}`) return;
    if (mode === 'push') history.pushState(null, '', next);
    else history.replaceState(null, '', next);
  }

  let state = readURL();

  function syncControls() {
    q.value = state.q;
    clearQ.hidden = !state.q;
    radios.forEach((r) => { r.checked = r.value === state.disciplina; });
    for (const [key, select] of Object.entries(selects)) select.value = state[key];
    const relevance = [...sort.options].find((o) => o.value === 'relevancia');
    relevance.disabled = !state.q;
    sort.value = effectiveSort();
  }

  const effectiveSort = () => {
    if (state.orden === 'relevancia' && !state.q) return 'originales';
    return state.orden || (state.q ? 'relevancia' : 'originales');
  };

  // ---------- Filtrado ----------
  function score(item, tokens) {
    let total = 0;
    for (const token of tokens) {
      const inName = item.name.includes(token);
      const inText = item.text.includes(token);
      if (!inName && !inText) return -1;
      if (inName) total += item.name.split(' ').some((w) => w.startsWith(token)) ? 5 : 3;
      if (inText) total += 1;
    }
    return total;
  }

  function results() {
    const tokens = norm(state.q).split(' ').filter(Boolean);
    const list = [];
    for (const item of items) {
      if (state.disciplina && item.disciplina !== state.disciplina) continue;
      if (state.region && !item.region.includes(state.region)) continue;
      if (state.periodo && item.periodo !== state.periodo) continue;
      if (state.ruta && !item.ruta.includes(state.ruta)) continue;
      const s = tokens.length ? score(item, tokens) : 0;
      if (s < 0) continue;
      list.push({ item, s });
    }
    const mode = effectiveSort();
    const by = {
      originales: (a, b) => a.item.order - b.item.order,
      alfabetico: (a, b) => a.item.alpha.localeCompare(b.item.alpha, 'es'),
      periodo: (a, b) => a.item.year - b.item.year || a.item.alpha.localeCompare(b.item.alpha, 'es'),
      relevancia: (a, b) => b.s - a.s || a.item.order - b.item.order,
    };
    return list.sort(by[mode]).map((x) => x.item);
  }

  // ---------- Pintado ----------
  const plural = (n) => (n === 1 ? '1 historia' : `${n} historias`);
  let lastAnnounce = '';

  function render({ announce = false, history: mode = 'push' } = {}) {
    const list = results();
    const total = list.length;
    const pageCount = Math.max(1, Math.ceil(total / perPage));
    state.pagina = Math.min(state.pagina, pageCount);
    const start = (state.pagina - 1) * perPage;
    const visible = new Set(list.slice(start, start + perPage));

    // Orden del DOM = orden visual (lectores de pantalla y teclado siguen el mismo recorrido).
    const ordered = [...list, ...items.filter((i) => !list.includes(i))];
    ordered.forEach((item) => grid.append(item.li));
    items.forEach((item) => { item.li.hidden = !visible.has(item); });

    grid.hidden = total === 0;
    empty.hidden = total !== 0;
    count.textContent = total === 0
      ? 'Sin resultados'
      : pageCount > 1 ? `${plural(total)} · mostrando ${start + 1}–${Math.min(start + perPage, total)}` : plural(total);

    renderChips();
    renderPages(pageCount);
    syncControls();
    writeURL(state, mode);

    if (announce) {
      const message = total === 0
        ? 'No hay historias con esos criterios.'
        : `${plural(total)}${pageCount > 1 ? `. Página ${state.pagina} de ${pageCount}` : ''}.`;
      if (message !== lastAnnounce) {
        live.textContent = message;
        lastAnnounce = message;
      }
    }
  }

  function renderChips() {
    const list = [];
    if (state.q) list.push({ key: 'q', text: `Búsqueda: «${state.q}»` });
    for (const f of FACETS) if (state[f.key]) list.push({ key: f.key, text: `${f.label}: ${labelOf[f.key](state[f.key])}` });
    chips.replaceChildren(...list.map((chip) => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'lib-chip';
      button.dataset.key = chip.key;
      button.setAttribute('aria-label', `Quitar ${chip.text}`);
      button.innerHTML = '<span></span><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      button.firstElementChild.textContent = chip.text;
      li.append(button);
      return li;
    }));
    active.hidden = list.length === 0;
    const facetsOn = FACETS.filter((f) => state[f.key]).length;
    activeCount.hidden = facetsOn === 0;
    activeCount.textContent = facetsOn ? String(facetsOn) : '';
    if (facetsOn) activeCount.setAttribute('aria-label', `${facetsOn} activos`);
  }

  function renderPages(pageCount) {
    pages.hidden = pageCount <= 1;
    if (pageCount <= 1) { pages.replaceChildren(); return; }
    const make = (label, page, { current = false, disabled = false, aria } = {}) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `lib-page${current ? ' is-current' : ''}`;
      b.textContent = label;
      b.dataset.page = String(page);
      if (aria) b.setAttribute('aria-label', aria);
      if (current) b.setAttribute('aria-current', 'page');
      if (disabled) b.disabled = true;
      li.append(b);
      return li;
    };
    const ol = document.createElement('ol');
    ol.className = 'lib-pages__list';
    ol.setAttribute('role', 'list');
    ol.append(make('Anterior', state.pagina - 1, { disabled: state.pagina === 1, aria: 'Página anterior' }));
    for (let p = 1; p <= pageCount; p++) ol.append(make(String(p), p, { current: p === state.pagina, aria: `Página ${p}` }));
    ol.append(make('Siguiente', state.pagina + 1, { disabled: state.pagina === pageCount, aria: 'Página siguiente' }));
    pages.replaceChildren(ol);
  }

  // ---------- Eventos ----------
  let typing;
  let searchSession = false; // ¿ya existe la entrada de historial de esta sesión de escritura?
  const cleanQ = () => q.value.replace(/\s+/g, ' ').trim().slice(0, 80);
  const update = (patch, { announce = true, keepPage = false, history: mode = 'push' } = {}) => {
    if (mode === 'push') searchSession = false;
    state = { ...state, ...patch, pagina: keepPage ? state.pagina : 1 };
    render({ announce, history: mode });
  };

  q.addEventListener('input', () => {
    clearTimeout(typing);
    clearQ.hidden = !q.value;
    typing = setTimeout(() => {
      if (cleanQ() === state.q) return;
      const mode = searchSession ? 'replace' : 'push';
      update({ q: cleanQ() }, { history: mode });
      searchSession = true;
    }, 280);
  });
  q.addEventListener('blur', () => { searchSession = false; });
  clearQ.addEventListener('click', () => { clearTimeout(typing); update({ q: '' }); q.focus(); });
  radios.forEach((r) => r.addEventListener('change', () => update({ disciplina: r.value })));
  for (const [key, select] of Object.entries(selects)) select.addEventListener('change', () => update({ [key]: select.value }));
  sort.addEventListener('change', () => update({ orden: sort.value }));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearTimeout(typing);
    // Si la búsqueda ya creó su entrada al teclear, enviar no añade otra.
    update({ q: cleanQ() }, { history: searchSession && cleanQ() === state.q ? 'replace' : 'push' });
    if (!DESKTOP.matches) setPanel(false);
    count.focus();
  });

  const reset = () => {
    clearTimeout(typing);
    searchSession = false;
    state = { q: '', disciplina: '', region: '', periodo: '', ruta: '', orden: '', pagina: 1 };
    render({ announce: true });
  };
  document.querySelectorAll('[data-lib-reset]').forEach((b) => b.addEventListener('click', () => {
    reset();
    q.focus();
  }));

  chips.addEventListener('click', (event) => {
    const button = event.target.closest('.lib-chip');
    if (!button) return;
    const index = [...chips.querySelectorAll('.lib-chip')].indexOf(button);
    update({ [button.dataset.key]: '' });
    const rest = [...chips.querySelectorAll('.lib-chip')];
    (rest[Math.min(index, rest.length - 1)] ?? q).focus();
  });

  pages.addEventListener('click', (event) => {
    const button = event.target.closest('[data-page]');
    if (!button || button.disabled) return;
    searchSession = false;
    state.pagina = Number(button.dataset.page);
    render({ announce: true });
    count.focus({ preventScroll: true });
    count.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

  window.addEventListener('popstate', () => {
    clearTimeout(typing);
    searchSession = false;
    state = readURL();
    render({ announce: true, history: 'none' });
  });

  // ---------- Panel de filtros (móvil y tableta) ----------
  function setPanel(open) {
    toggle.setAttribute('aria-expanded', String(open));
    form.classList.toggle('is-open', open);
  }
  toggle.addEventListener('click', () => setPanel(toggle.getAttribute('aria-expanded') !== 'true'));
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !DESKTOP.matches && toggle.getAttribute('aria-expanded') === 'true') {
      setPanel(false);
      toggle.focus();
    }
  });
  DESKTOP.addEventListener('change', () => setPanel(false));

  // ---------- Activación ----------
  document.querySelector('[data-lib-nojs]')?.setAttribute('hidden', '');
  document.querySelector('[data-lib-sort]')?.removeAttribute('hidden');
  form.hidden = false;
  form.classList.add('is-enhanced');
  render({ history: 'replace' }); // URL canónica sin crear una entrada nueva
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLibrary, { once: true });
} else {
  initLibrary();
}
