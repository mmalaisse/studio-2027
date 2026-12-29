// Miniatures (petits JPEG) dans IndexedDB, et outils pour parcourir une vidéo dans le navigateur.
(function () {
  'use strict';
  const S = window.S;
  let base;
  const ouvrir = () => base || (base = new Promise((res, rej) => {
    const r = indexedDB.open('studio-2027-medias', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('v');
    r.onsuccess = () => res(r.result);
    r.onerror = () => { base = null; rej(r.error); };
  }));
  async function tx(mode, fn) {
    const d = await ouvrir();
    return new Promise((res, rej) => {
      const t = d.transaction('v', mode);
      const r = fn(t.objectStore('v'));
      t.oncomplete = () => res(r && r.result);
      t.onerror = () => rej(t.error);
    });
  }

  function charger(fichier) {
    return new Promise((res, rej) => {
      const v = document.createElement('video'), url = URL.createObjectURL(fichier);
      const echec = () => { URL.revokeObjectURL(url); rej(new Error('Ton navigateur ne sait pas lire ce format. Essaie un export en mp4 (H.264) ou webm.')); };
      const minuteur = setTimeout(echec, 20000);
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.onerror = () => { clearTimeout(minuteur); echec(); };
      v.onloadeddata = async () => {
        clearTimeout(minuteur);
        // certains webm n'annoncent pas leur durée
        if (!Number.isFinite(v.duration)) await new Promise(ok => { v.ontimeupdate = () => { v.ontimeupdate = null; ok(); }; v.currentTime = 1e7; });
        if (!v.videoWidth) { echec(); return; }
        res({ v, fermer: () => { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); } });
      };
      v.src = url;
    });
  }

  const aller = (v, t) => new Promise(res => {
    const fini = () => { clearTimeout(m); v.removeEventListener('seeked', fini); res(); };
    const m = setTimeout(fini, 3000);
    v.addEventListener('seeked', fini);
    v.currentTime = Math.max(0, Math.min(t, Math.max(0, v.duration - 0.04)));
  });

  async function vignettes(fichier, id, plans) {
    const { v, fermer } = await charger(fichier);
    try {
      const c = document.createElement('canvas');
      c.width = 180; c.height = Math.max(1, Math.round(180 * v.videoHeight / v.videoWidth));
      const g = c.getContext('2d');
      for (let i = 0; i < plans.length; i++) {
        const p = plans[i];
        await aller(v, p.debut + Math.min(0.3, Math.max(0, p.fin - p.debut) / 2));
        g.drawImage(v, 0, 0, c.width, c.height);
        await tx('readwrite', s => s.put(c.toDataURL('image/jpeg', 0.6), id + ':' + i));
      }
    } finally { fermer(); }
  }

  async function remplir(racine) {
    for (const img of S.$$('img[data-vignette]', racine)) {
      try {
        const u = await tx('readonly', s => s.get(img.dataset.vignette));
        if (u) { img.src = u; img.hidden = false; }
      } catch { return; }
    }
  }

  const effacer = id => tx('readwrite', s => s.delete(IDBKeyRange.bound(id + ':', id + ':￿'))).catch(() => { });

  const garder = (cle, v) => tx('readwrite', s => s.put(v, cle)), lire = cle => tx('readonly', s => s.get(cle)).catch(() => null), retirer = cle => tx('readwrite', s => s.delete(cle)).catch(() => { });

  S.Medias = { garder, lire, retirer, charger, aller, vignettes, remplir, effacer };
})();
