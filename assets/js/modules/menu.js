/**
 * Menú móvil accesible.
 *  - Botón con aria-expanded / aria-controls.
 *  - Cierra con Escape, al elegir un enlace o al pasar a escritorio.
 *  - Mantiene el foco dentro del panel mientras está abierto y lo devuelve al botón con Escape.
 */
// 73.75em = 1180 px con la fuente predeterminada; escala con el tamaño de texto del navegador (VIS-02.6-V).
const DESKTOP = window.matchMedia('(min-width: 73.75em)');

export function initMenu() {
  const toggle = document.querySelector('[data-menu-toggle]');
  const panel = document.querySelector('[data-nav-panel]');
  const header = document.querySelector('[data-header]');
  if (!toggle || !panel || !header) return;
  const fallback = header.querySelector('[data-nav-fallback]');

  const label = toggle.querySelector('.menu-toggle__label');
  const syncPanel = (open) => { panel.inert = !DESKTOP.matches && !open; };

  // Orden visual del menú abierto: botón (arriba a la derecha) → enlaces → CTA.
  const focusables = () =>
    [toggle, ...panel.querySelectorAll('a[href], button:not([disabled])')].filter((el) => el.getClientRects().length > 0);

  const setOpen = (open, { returnFocus = true } = {}) => {
    toggle.setAttribute('aria-expanded', String(open));
    if (label) label.textContent = open ? 'Cerrar' : 'Menú';
    panel.classList.toggle('is-open', open);
    document.body.classList.toggle('is-menu-open', open);
    syncPanel(open);
    if (open) {
      panel.style.setProperty('--nav-top', `${header.getBoundingClientRect().bottom}px`);
      panel.scrollTop = 0;
      const firstLink = panel.querySelector('a[href]');
      firstLink?.focus({ preventScroll: true });
      if (firstLink && document.activeElement !== firstLink) {
        // En un encabezado ya desplazado, la visibilidad de los enlaces se
        // actualiza después de que el panel haya pasado por el primer repintado.
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (isOpen() && (document.activeElement === toggle || document.activeElement === document.body)) {
            firstLink.focus({ preventScroll: true });
          }
        }));
      }
    } else if (returnFocus) {
      toggle.focus({ preventScroll: true });
    }
  };

  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';

  toggle.addEventListener('click', () => setOpen(!isOpen()));

  panel.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !isOpen() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const hash = link.getAttribute('href');
    const target = document.getElementById(hash.slice(1));
    if (!target) return;

    event.preventDefault();
    setOpen(false, { returnFocus: false });
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    if (location.hash !== hash) history.pushState(null, '', hash);
    // WebKit necesita aplicar el desbloqueo de scroll antes de desplazar la página.
    requestAnimationFrame(() => target.scrollIntoView({ behavior: 'instant', block: 'start' }));
  });

  document.addEventListener('keydown', (event) => {
    if (!isOpen()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key === 'Tab') {
      // El botón está antes del panel visualmente pero después en el DOM:
      // se gestiona el ciclo completo para que el foco nunca salga del menú.
      event.preventDefault();
      const items = focusables();
      const index = items.indexOf(document.activeElement);
      const step = event.shiftKey ? -1 : 1;
      const next = index === -1 ? 0 : (index + step + items.length) % items.length;
      items[next].focus();
    }
  });

  DESKTOP.addEventListener('change', (event) => {
    if (event.matches && isOpen()) setOpen(false, { returnFocus: false });
    if (!event.matches && panel.contains(document.activeElement)) {
      toggle.focus({ preventScroll: true });
    }
    syncPanel(isOpen());
  });

  const enhance = () => {
    // Dejar que quien abrió el respaldo termine de usarlo antes del relevo.
    if (fallback?.open) return;
    fallback?.removeEventListener('toggle', enhance);
    const restoreFocus = fallback?.contains(document.activeElement);
    syncPanel(false);
    header.classList.add('has-mobile-menu');
    if (restoreFocus && !DESKTOP.matches) toggle.focus({ preventScroll: true });
  };

  if (fallback?.open) fallback.addEventListener('toggle', enhance);
  else enhance();
}
