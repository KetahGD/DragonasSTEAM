/**
 * Dragonas STEAM — punto de entrada (ES module, sin dependencias).
 * En WordPress: wp_enqueue_script_module( 'dragonas-main', get_theme_file_uri( 'assets/js/main.js' ) ).
 */
// Cada comportamiento carga e inicializa de forma independiente.
const behaviors = [
  ['./modules/header.js', 'initHeader'],
  ['./modules/menu.js', 'initMenu'],
  ['./modules/scrollspy.js', 'initScrollSpy'],
  ['./modules/reveal.js', 'initReveal'],
  ['./modules/tabs.js', 'initTabs'],
  ['./modules/pending.js', 'initPending'],
];

const boot = () => {
  for (const [path, init] of behaviors) {
    import(path)
      .then((module) => module[init]())
      .catch((error) => console.error('Dragonas STEAM:', init, error));
  }
  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
