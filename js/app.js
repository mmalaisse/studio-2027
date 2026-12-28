// Démarrage : menu « Plus » sur téléphone, service worker.
(function () {
  'use strict';
  const S = window.S;
  const plus = S.$('#bouton-plus'), feuille = S.$('#feuille');
  const fermer = () => { feuille.hidden = true; plus.setAttribute('aria-expanded', 'false'); };
  plus.addEventListener('click', () => {
    feuille.hidden = !feuille.hidden;
    plus.setAttribute('aria-expanded', String(!feuille.hidden));
  });
  feuille.addEventListener('click', e => { if (e.target.closest('a')) fermer(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fermer(); });
  window.addEventListener('hashchange', fermer);

  S.demarrer();

  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch { /* facultatif */ }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
