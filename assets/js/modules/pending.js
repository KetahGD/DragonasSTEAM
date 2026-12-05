/**
 * Acciones hacia páginas todavía no construidas ([data-pending]).
 * En lugar de un enlace roto, anuncian en una región aria-live en qué fase se
 * construirá la página. Al integrar WordPress, estos botones se convierten en
 * enlaces reales (get_permalink) y este módulo deja de ser necesario.
 */
export function initPending() {
  const toast = document.querySelector('[data-toast]');
  if (!toast) return;
  let timer;

  const show = (message) => {
    clearTimeout(timer);
    toast.classList.remove('is-visible');
    // Vaciar y volver a escribir garantiza que el lector de pantalla repita el aviso.
    toast.textContent = '';
    requestAnimationFrame(() => {
      toast.textContent = message;
      toast.classList.add('is-visible');
    });
    timer = setTimeout(() => toast.classList.remove('is-visible'), 4200);
  };

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-pending]');
    if (!trigger) return;
    event.preventDefault();
    show(trigger.dataset.pending);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toast.classList.contains('is-visible')) toast.classList.remove('is-visible');
  });

  document.querySelectorAll('button[data-pending]').forEach((trigger) => { trigger.disabled = false; });
}
