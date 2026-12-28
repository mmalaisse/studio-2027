// Prompteur plein écran : défilement réglable, miroir, taille, barre d'espace.
(function () {
  'use strict';
  const S = window.S, { h } = S;
  let boite = null, anim = 0, joue = false, pos = 0, avant = 0, retour = null;

  const prefs = () => Object.assign({ vitesse: 40, taille: 42, miroir: false }, S.Stock.doc('prefs', 'prompteur') || {});

  function boucle(t) {
    if (!boite || !joue) return;
    const z = boite.querySelector('.p-zone');
    pos += prefs().vitesse * Math.min(0.1, (t - avant) / 1000);
    avant = t;
    z.scrollTop = pos;
    if (pos >= z.scrollHeight - z.clientHeight) { basculer(false); return; }
    anim = requestAnimationFrame(boucle);
  }

  function basculer(v) {
    joue = v === undefined ? !joue : v;
    cancelAnimationFrame(anim);
    boite.querySelector('.p-play').textContent = joue ? 'Pause' : 'Lire';
    if (joue) { pos = boite.querySelector('.p-zone').scrollTop; avant = performance.now(); anim = requestAnimationFrame(boucle); }
  }

  function appliquer() {
    const p = prefs(), t = boite.querySelector('.p-texte');
    t.style.fontSize = p.taille + 'px';
    t.classList.toggle('miroir', !!p.miroir);
  }

  function touche(e) {
    if (e.key === 'Escape') fermer();
    else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) basculer(); }
    else if (e.key === 'Tab') {
      // le focus reste dans le prompteur
      const f = S.$$('button, input', boite), i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    }
  }

  function fermer() {
    if (!boite) return;
    basculer(false);
    document.removeEventListener('keydown', touche);
    boite.remove(); boite = null;
    document.body.classList.remove('sans-defilement');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => { });
    if (retour) retour.focus();
  }

  S.actions.prompteur = b => {
    const p = S.Stock.doc('projets', b.dataset.id);
    if (!p) return;
    retour = b;
    const r = prefs(), accroche = ((p.accroches || [])[Number(p.reco) || 0] || '').trim();
    boite = document.createElement('div');
    boite.className = 'prompteur';
    boite.setAttribute('role', 'dialog');
    boite.setAttribute('aria-modal', 'true');
    boite.setAttribute('aria-label', 'Prompteur');
    boite.innerHTML = String(h`
      <div class="p-zone" tabindex="-1"><div class="p-texte">${accroche ? h`<p>${accroche}</p>` : ''}<p>${p.texte || (accroche ? '' : 'Écris d\'abord ton texte dans le script.')}</p></div></div>
      <div class="p-barre">
        <button class="btn jaune p-play">Lire</button>
        <button class="btn p-debut">Début</button>
        <label>Vitesse<input type="range" min="10" max="150" value="${r.vitesse}" data-c="prefs" data-id="prompteur" data-f="vitesse"></label>
        <label>Taille<input type="range" min="24" max="90" value="${r.taille}" data-c="prefs" data-id="prompteur" data-f="taille"></label>
        <label class="coche"><input type="checkbox" data-c="prefs" data-id="prompteur" data-f="miroir" ${r.miroir ? h`checked` : ''}><span>Miroir</span></label>
        <button class="btn p-fermer">Fermer</button>
      </div>`);
    document.body.append(boite);
    document.body.classList.add('sans-defilement');
    pos = 0; appliquer();
    boite.querySelector('.p-play').onclick = () => basculer();
    boite.querySelector('.p-debut').onclick = () => { pos = 0; boite.querySelector('.p-zone').scrollTop = 0; };
    boite.querySelector('.p-fermer').onclick = fermer;
    // les réglages sont enregistrés par le gestionnaire commun, ici on applique
    boite.addEventListener('input', () => setTimeout(appliquer));
    boite.addEventListener('change', () => setTimeout(appliquer));
    boite.querySelector('.p-zone').addEventListener('pointerup', () => { pos = boite.querySelector('.p-zone').scrollTop; });
    boite.querySelector('.p-zone').addEventListener('wheel', () => { pos = boite.querySelector('.p-zone').scrollTop; }, { passive: true });
    document.addEventListener('keydown', touche);
    boite.querySelector('.p-zone').focus();
    if (boite.requestFullscreen) boite.requestFullscreen().catch(() => { });
  };

  window.addEventListener('hashchange', fermer);
})();
