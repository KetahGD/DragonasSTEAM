/**
 * Pestañas accesibles (patrón WAI-ARIA Tabs con activación automática).
 * Teclado: ← → Inicio Fin.
 */
export function initTabs() {
  document.querySelectorAll('[data-tabs]').forEach((root) => {
    const list = root.querySelector('.tabs__list');
    if (!list) return;
    const tabs = [...list.querySelectorAll('button[aria-controls]')];
    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));
    if (!tabs.length || panels.some((panel) => !panel || !root.contains(panel))) return;
    const select = (tab, focus = true) => {
      tabs.forEach((t, index) => {
        const selected = t === tab;
        t.setAttribute('aria-selected', String(selected));
        t.tabIndex = selected ? 0 : -1;
        panels[index].hidden = !selected;
      });
      if (focus) tab.focus();
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(tab, false));
      tab.addEventListener('keydown', (event) => {
        const keys = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 };
        if (!(event.key in keys)) return;
        event.preventDefault();
        const next = (keys[event.key] + tabs.length) % tabs.length;
        select(tabs[next]);
      });
    });

    tabs.forEach((tab, index) => {
      const panel = panels[index];
      tab.setAttribute('role', 'tab');
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panel.tabIndex = 0;
    });
    root.querySelectorAll('.tabs__fallback-title').forEach((title) => { title.hidden = true; });
    select(tabs[0], false);
    list.setAttribute('role', 'tablist');
    list.hidden = false;
  });
}
