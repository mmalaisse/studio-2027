(function () {
  'use strict';
  const S = window.S, { h, lie, opt } = S;
  const STATUTS = ['à écrire', 'à tourner', 'à monter', 'publiée'];

  function creer(champs) {
    const acc = (champs.accroches || []).slice(0, 3);
    while (acc.length < 3) acc.push('');
    return S.Stock.creer('projets', Object.assign({ titre: '', texte: '', plans: [], musique: '', licence: '', legende: '', date: '', lien: '', statut: 'à écrire', reco: '0' }, champs, { accroches: acc }));
  }

  function compte(texte) {
    const n = S.mots(texte), s = Math.round(n / 160 * 60);
    const etat = !n ? 'Vise 60 à 110 mots.' : n < 60 ? 'Un peu court : vise 60 à 110.' : n > 110 ? 'Trop long : coupe jusqu\'à 110.' : 'Dans la cible.';
    return { texte: n + ' mot' + (n > 1 ? 's' : '') + ', environ ' + s + ' s à l\'oral. ' + etat, ok: n >= 60 && n <= 110 };
  }

  S.Projets = { creer, STATUTS };

  function detail(id) {
    const p = S.Stock.doc('projets', id);
    if (!p) return h`<h1>Introuvable</h1><p><a href="#/projets">Retour aux vidéos</a></p>`;
    const c = compte(p.texte), acc = p.accroches || ['', '', ''], lien = S.lienSur(p.lien);
    const champ = (f, label, type, ph) => h`<label class="champ">${label}<input type="${type || 'text'}" ${lie('projets', id, f)} value="${p[f] || ''}" placeholder="${ph || ''}"></label>`;
    return h`
      <p><a href="#/projets">Toutes les vidéos</a></p>
      <h1>Script</h1>
      <input class="titre" type="text" aria-label="Titre de la vidéo" ${lie('projets', id, 'titre')} value="${p.titre || ''}" placeholder="Titre, style série">
      <div class="rangee">
        <button class="btn jaune" data-action="prompteur" data-id="${id}">Ouvrir le prompteur</button>
        <a class="btn" href="#/atelier/${id}">Monter avec mes plans</a>
        <a class="btn" href="#/montage/${id}">Vérifier</a>
      </div>

      <section class="bloc">
        <h2>Trois accroches</h2>
        <p class="discret">Les 3 premières secondes. Coche celle que tu gardes.</p>
        ${[0, 1, 2].map(i => h`<div class="accroche">
          <label class="choix"><input type="radio" name="reco" value="${i}" ${lie('projets', id, 'reco')} ${String(p.reco || '0') === String(i) ? h`checked` : ''}><span class="sr">Garder l'accroche ${i + 1}</span></label>
          <input type="text" aria-label="Accroche ${i + 1}" ${lie('projets', id, 'accroches.' + i)} value="${acc[i] || ''}" placeholder="Accroche ${i + 1}">
        </div>`)}
      </section>

      <section class="bloc">
        <h2>Voix off</h2>
        <textarea rows="10" aria-label="Texte de la voix off" ${lie('projets', id, 'texte')} placeholder="Comme si tu parlais à un pote. Une phrase = une image.">${p.texte || ''}</textarea>
        <p id="compte" class="compte ${c.ok ? 'ok' : ''}">${c.texte}</p>
      </section>

      <section class="bloc">
        <h2>Plans à filmer</h2>
        <p class="discret">3 à 6 plans, au téléphone, stabilisés.</p>
        <ul class="plans">${(p.plans || []).map((x, i) => h`<li>
          <label class="choix"><input type="checkbox" ${lie('projets', id, 'plans.' + i + '.fait')} ${x.fait ? h`checked` : ''}><span class="sr">Plan ${i + 1} tourné</span></label>
          <textarea rows="2" aria-label="Plan ${i + 1}" ${lie('projets', id, 'plans.' + i + '.texte')}>${x.texte || ''}</textarea>
          <button class="btn discretb" data-action="plan-retirer" data-id="${id}" data-i="${i}" aria-label="Retirer le plan ${i + 1}">Retirer</button>
        </li>`)}</ul>
        <button class="btn" data-action="plan-ajouter" data-id="${id}">Ajouter un plan</button>
      </section>

      <section class="bloc">
        <h2>Publication</h2>
        <div class="colonnes">${champ('musique', 'Musique')}${champ('licence', 'Licence et crédit', 'text', 'Vérifiés ?')}</div>
        <p class="discret">Un morceau commercial se choisit dans TikTok ou Instagram, pas dans ton montage.</p>
        <label class="champ">Légende<textarea rows="3" ${lie('projets', id, 'legende')} placeholder="Une vraie question, ou rien.">${p.legende || ''}</textarea></label>
        <div class="colonnes">
          ${champ('date', 'Date prévue', 'date')}
          <label class="champ">Statut<select ${lie('projets', id, 'statut')}>${STATUTS.map(s => opt(s, p.statut || 'à écrire'))}</select></label>
        </div>
        ${champ('lien', 'Lien de la vidéo publiée', 'url', 'https://…')}
        <p id="lien-ouvrir">${lien ? h`<a href="${lien}" target="_blank" rel="noopener noreferrer">Ouvrir le lien</a>` : ''}</p>
      </section>
      <button class="btn danger" data-action="projet-suppr" data-id="${id}">Supprimer cette vidéo</button>`;
  }

  S.pages.projets = {
    titre: 'Scripts',
    html(id) {
      if (id) return detail(id);
      const l = S.Stock.liste('projets').sort((a, b) => b.cree - a.cree);
      return h`
      <h1>Scripts et projets</h1>
      <p>Une fiche par vidéo : accroches, texte, plans, publication.</p>
      <button class="btn jaune" data-action="projet-nouveau">Nouvelle vidéo</button>
      ${l.length ? h`<ul class="liens">${l.map(p => h`<li><a href="#/projets/${p.id}"><strong>${p.titre || 'Vidéo sans titre'}</strong><span>${p.statut || 'à écrire'}${p.date ? ', ' + S.dateFr(p.date) : ''}</span></a></li>`)}</ul>`
          : h`<p class="vide">Aucune vidéo pour l'instant. Commence par une, ou pars d'une idée.</p>`}`;
    },
    champ(el, v) {
      const f = el.dataset.f, id = el.dataset.id;
      if (f === 'texte') { const c = compte(v), z = S.$('#compte'); z.textContent = c.texte; z.classList.toggle('ok', c.ok); }
      if (f === 'lien') {
        const u = S.lienSur(v), z = S.$('#lien-ouvrir');
        z.textContent = '';
        if (u) { const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'Ouvrir le lien'; z.append(a); }
        else if (v) z.textContent = 'Le lien doit commencer par https://';
      }
      if (f === 'statut') {
        const p = S.Stock.doc('projets', id);
        if (p && p.ideeId && S.Stock.doc('idees', p.ideeId)) S.Stock.mettre('idees', p.ideeId, { statut: v });
      }
    }
  };

  S.actions['projet-nouveau'] = () => { const id = creer({}); if (id) location.hash = '#/projets/' + id; };
  S.actions['plan-ajouter'] = b => {
    S.Stock.modifier('projets', b.dataset.id, p => { (p.plans = p.plans || []).push({ texte: '', fait: false }); });
    S.render();
    const t = S.$$('.plans textarea'); if (t.length) t[t.length - 1].focus();
  };
  S.actions['plan-retirer'] = b => {
    const p = S.Stock.doc('projets', b.dataset.id), x = p && p.plans && p.plans[Number(b.dataset.i)];
    if (!x) return;
    if ((x.texte || '').trim() && !confirm('Retirer ce plan ?')) return;
    S.Stock.modifier('projets', b.dataset.id, d => d.plans.splice(Number(b.dataset.i), 1));
    S.render();
  };
  S.actions['projet-suppr'] = b => {
    if (!confirm('Supprimer cette vidéo et son script ? C\'est définitif.')) return;
    S.Stock.supprimer('projets', b.dataset.id);
    S.Medias.effacer('at:' + b.dataset.id); S.Medias.retirer('voix:' + b.dataset.id); S.Medias.retirer('musique:' + b.dataset.id);
    location.hash = '#/projets';
  };
})();
