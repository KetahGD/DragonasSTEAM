/**
 * Colección — comportamientos comunes (además de main.js), VIS-02.
 *  - Índice «En esta página»: abierto en escritorio (columna lateral) y cerrado en
 *    móvil, donde se coloca antes del contenido. Se publica cerrado en el HTML para
 *    que en móvil no haya desplazamiento de diseño al iniciar.
 * En WordPress: wp_enqueue_script_module( 'dragonas-coleccion', … ) solo en la colección.
 */
const DESKTOP = window.matchMedia('(min-width: 1024px)');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

function initToc() {
  const toc = document.querySelector('[data-bio-toc]');
  if (!toc) return;
  const sync = () => { toc.open = DESKTOP.matches; };
  sync();
  DESKTOP.addEventListener('change', sync);
  // VIS-02.6 (A11Y-02 de AUD-VIS-02): al elegir una sección, el índice móvil se cierra ANTES de
  // desplazar (así el destino se calcula con el índice ya plegado), la sección queda bajo la
  // cabecera (scroll-margin-top) y el foco pasa a su encabezado, en lugar de quedar en <body>.
  // El desplazamiento respeta prefers-reduced-motion y la URL conserva el ancla (pushState).
  toc.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    if (!target) return;
    event.preventDefault();
    if (!DESKTOP.matches) toc.open = false;
    const heading = target.matches('h1, h2, h3') ? target : target.querySelector('h2, h3') || target;
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    if (location.hash !== link.hash) history.pushState(history.state, '', link.hash);
    const smooth = !REDUCED.matches;
    target.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    heading.focus({ preventScroll: true });
    // Respaldo: algunos motores (WebKit sin interfaz, según AUD-VIS-02) no completan el
    // desplazamiento suave. Si al terminar el tiempo de animación el destino no está a la vista,
    // se coloca sin animación.
    if (smooth) {
      setTimeout(() => {
        const top = target.getBoundingClientRect().top;
        if (top < 0 || top > window.innerHeight / 2) target.scrollIntoView({ behavior: 'auto', block: 'start' });
      }, 900);
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initToc, { once: true });
} else {
  initToc();
}
