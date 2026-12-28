(function () {
  'use strict';
  const S = window.S, { h, lie } = S;
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const CHIFFRES = [['vues', 'Vues'], ['likes', 'Likes'], ['partages', 'Partages'], ['abonnes', 'Abonnés gagnés']];
  let mois = null, choisi = '';

  const courant = () => mois != null ? mois : (S.jour().startsWith('2027') ? new Date().getMonth() : 0);
  const cle = (m, j) => '2027-' + String(m + 1).padStart(2, '0') + '-' + String(j).padStart(2, '0');

  function recap(l) {
    const t = k => l.reduce((n, p) => n + (Number(p[k]) || 0), 0).toLocaleString('fr-BE');
    const top = l.slice().sort((a, b) => (Number(b.vues) || 0) - (Number(a.vues) || 0))[0];
    return h`<dl class="compteurs">${CHIFFRES.map(([k, n]) => h`<div><dd>${t(k)}</dd><dt>${n.toLowerCase()}</dt></div>`)}</dl>
      ${top && Number(top.vues) ? h`<p>La plus vue : <strong>${top.titre || 'Vidéo sans titre'}</strong>.</p>` : ''}`;
  }

  S.pages.calendrier = {
    titre: 'Calendrier',
    html() {
      const m = courant();
      const projets = S.Stock.liste('projets');
      const duMois = projets.filter(p => (p.date || '').startsWith(cle(m, 1).slice(0, 7)));
      const vide = (new Date(2027, m, 1).getDay() + 6) % 7;
      const nb = new Date(2027, m + 1, 0).getDate();
      const publiees = projets.filter(p => p.statut === 'publiée').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      const jourChoisi = choisi.startsWith(cle(m, 1).slice(0, 7)) ? choisi : '';
      const liste = jourChoisi ? duMois.filter(p => p.date === jourChoisi) : duMois.sort((a, b) => a.date.localeCompare(b.date));
      return h`
      <h1>Calendrier 2027</h1>
      <div class="mois-nav">
        <button class="btn" data-action="mois" data-d="-1" ${m === 0 ? h`disabled` : ''}>Avant</button>
        <h2 aria-live="polite">${MOIS[m]}</h2>
        <button class="btn" data-action="mois" data-d="1" ${m === 11 ? h`disabled` : ''}>Après</button>
      </div>
      <div class="grille">
        ${['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map(j => h`<span class="nom-jour">${j}</span>`)}
        ${Array.from({ length: vide }, () => h`<span></span>`)}
        ${Array.from({ length: nb }, (_, i) => {
          const d = cle(m, i + 1), l = duMois.filter(p => p.date === d), pub = l.filter(p => p.statut === 'publiée').length;
          return h`<button class="jour ${l.length ? (pub === l.length ? 'publie' : 'prevu') : ''}" data-action="jour" data-d="${d}" aria-pressed="${d === jourChoisi ? 'true' : 'false'}" aria-label="${i + 1} ${MOIS[m]}, ${l.length} vidéo${l.length > 1 ? 's' : ''}">${i + 1}${l.length ? h`<small>${l.length}</small>` : ''}</button>`;
        })}
      </div>
      <p class="discret">Jaune : prévue. Noir : publiée.</p>

      <h2>${jourChoisi ? S.dateFr(jourChoisi) : 'Ce mois-ci'}</h2>
      ${liste.length ? h`<ul class="liens">${liste.map(p => h`<li><a href="#/projets/${p.id}"><strong>${p.titre || 'Vidéo sans titre'}</strong><span>${p.statut || 'à écrire'}, ${S.dateFr(p.date)}</span></a></li>`)}</ul>` : h`<p class="discret">Rien de prévu.</p>`}
      ${jourChoisi ? h`<button class="btn" data-action="video-jour" data-d="${jourChoisi}">Prévoir une vidéo ce jour</button>` : h`<p class="discret">Touche un jour pour prévoir une vidéo.</p>`}

      <h2>Les chiffres</h2>
      ${publiees.length ? h`<div id="recap">${recap(publiees)}</div>
        ${publiees.map(p => h`<fieldset class="bloc"><legend><a href="#/projets/${p.id}">${p.titre || 'Vidéo sans titre'}</a></legend>
          <div class="chiffres">${CHIFFRES.map(([k, n]) => h`<label class="champ">${n}<input type="number" min="0" inputmode="numeric" ${lie('projets', p.id, k)} value="${p[k] == null || p[k] === '' ? '' : Number(p[k]) || 0}"></label>`)}</div></fieldset>`)}`
          : h`<p class="vide">Quand une vidéo est en ligne, passe-la en « publiée » dans son script. Tu noteras ses chiffres ici.</p>`}`;
    },
    champ() {
      const z = S.$('#recap');
      if (z) z.innerHTML = String(recap(S.Stock.liste('projets').filter(p => p.statut === 'publiée')));
    }
  };

  S.actions.mois = b => { mois = Math.max(0, Math.min(11, courant() + Number(b.dataset.d))); choisi = ''; S.render(); };
  S.actions.jour = b => { choisi = choisi === b.dataset.d ? '' : b.dataset.d; S.render(); };
  S.actions['video-jour'] = b => { const id = S.Projets.creer({ date: b.dataset.d }); if (id) location.hash = '#/projets/' + id; };
})();
