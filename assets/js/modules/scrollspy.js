/**
 * Indicador de sección activa en el menú (aria-current="location").
 * En WordPress, cuando el menú apunte a páginas reales, el estado activo
 * lo marcará wp_nav_menu (current-menu-item) y este módulo solo aplicará en Inicio.
 */
export function initScrollSpy() {
  const links = [...document.querySelectorAll('[data-nav]')];
  if (!links.length) return;

  const byId = new Map(links.map((link) => [link.dataset.nav, link]));
  const sections = [...byId.keys()].map((id) => document.getElementById(id)).filter(Boolean);
  // «Objetivos (ODS)» no tiene entrada propia: se considera parte de STEAM.
  const ods = document.getElementById('ods');
  if (ods) sections.push(ods);

  const setActive = (id) => {
    const key = id === 'ods' ? 'steam' : id;
    links.forEach((link) => {
      if (link.dataset.nav === key) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  const visible = new Map();
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => visible.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0));
      const order = sections.map((s) => s.id);
      const current = order.filter((id) => (visible.get(id) || 0) > 0).sort((a, b) => order.indexOf(a) - order.indexOf(b));
      if (current.length) setActive(current[0]);
    },
    { rootMargin: '-35% 0px -60% 0px', threshold: [0, 0.01] },
  );
  sections.forEach((section) => io.observe(section));
}
