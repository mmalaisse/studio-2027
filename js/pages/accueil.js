(function () {
  'use strict';
  const S = window.S, { h, lie } = S;

  const ETAPES = [
    ['Trouver ton thème', 'theme', 'Réponds aux questions et remplis ta fiche.'],
    ['Noter des idées', 'idees', 'Vide tout ce que tu as en tête, on trie après.'],
    ['Écrire un script', 'projets', 'Une idée, trois accroches, 60 à 110 mots.'],
    ['Tourner', 'filmer', 'Cinq plans de 10 secondes, sur ce que tu fais déjà.'],
    ['Monter', 'atelier', 'Choisis tes vidéos, l\'app propose le montage.'],
    ['Publier et regarder les chiffres', 'calendrier', 'Note les chiffres et garde ce qui marche.']
  ];

  function etape() {
    const f = S.Stock.doc('theme', 'fiche') || {};
    const projets = S.Stock.liste('projets');
    const s = p => p.statut || 'à écrire';
    if (projets.some(p => s(p) === 'à monter')) return 4;
    if (projets.some(p => s(p) === 'à tourner')) return 3;
    if (projets.some(p => s(p) === 'à écrire')) return 2;
    if (projets.some(p => s(p) === 'publiée')) return 5;
    if (!(f.promesse || f.angle || f.theme1)) return 0;
    return S.Stock.liste('idees').length ? 2 : 1;
  }

  function prochaine() {
    const auj = S.jour();
    const ouverts = S.Stock.liste('projets').filter(p => p.statut !== 'publiée');
    const dates = ouverts.filter(p => p.date && p.date >= auj).sort((a, b) => a.date.localeCompare(b.date));
    return dates[0] || ouverts.sort((a, b) => b.maj - a.maj)[0] || null;
  }

  // dates lues dans « Ma vie » (même navigateur), jamais écrites ici : du 21e jour avant le premier examen au dernier
  function enExamens() {
    try {
      const l = ((JSON.parse(localStorage.getItem('vie:etudes:examens')) || {}).liste || {}).dates || [];
      const auj = S.jour(), suivants = l.map(x => x && x.date).filter(d => d && d >= auj).sort();
      return !!suivants.length && (new Date(suivants[0]) - new Date(auj)) / 864e5 <= 21;
    } catch { return false; }
  }

  // 15 minutes par jour : trois gestes, cochés tout seuls quand c'est possible
  function routine() {
    const d = S.jour(), t = S.Stock.doc('tournages', d) || {}, r = (S.Stock.doc('prefs', 'routine') || {})[d] || {};
    const auj = x => x && S.jour(new Date(x)) === d;
    const l = [
      ['filmer', 'Filmer 3 plans de ma journée', '5 min', '#/filmer', (t.plans || []).filter(p => p.fait).length >= 3],
      ['noter', 'Noter une idée ou une phrase', '2 min', '#/idees', S.Stock.liste('idees').some(x => auj(x.cree || x.maj))],
      ['avancer', 'Avancer une vidéo d\'une étape', '8 min', '#/' + (prochaine() ? 'projets/' + encodeURIComponent(prochaine().id) : 'projets'), S.Stock.liste('projets').some(x => auj(x.maj))]
    ];
    return h`<h2>Tes 15 minutes du jour</h2><ul class="tourne">${l.map(([k, n, m, u, ok]) => h`<li class="ligne-routine"><label class="coche"><input type="checkbox" ${lie('prefs', 'routine', d + '.' + k)} ${ok || r[k] ? h`checked` : ''}><span>${n} <small>${m}</small></span></label><a href="${u}">Ouvrir</a></li>`)}</ul>`;
  }

  S.pages.accueil = {
    titre: 'Accueil',
    html() {
      const i = etape(), [nom, page, aide] = ETAPES[i], p = prochaine();
      const note = (S.Stock.doc('notes', 'rapide') || {}).texte || '';
      const projets = S.Stock.liste('projets');
      const examens = enExamens();
      return h`
      <h1>Où tu en es</h1>
      ${examens ? h`<p class="bandeau">Période d'examens : on note les idées, on ne produit pas.</p>` : ''}
      <section class="clap" aria-label="Ta prochaine vidéo">
        <div class="clap-barre" aria-hidden="true"></div>
        <div class="clap-corps">
          <p class="clap-titre">${p ? p.titre || 'Vidéo sans titre' : 'Aucune vidéo en préparation'}</p>
          <dl>
            <div><dt>Prise</dt><dd>${p ? p.statut || 'à écrire' : 'aucune'}</dd></div>
            <div><dt>Date prévue</dt><dd>${(p && S.dateFr(p.date)) || 'pas encore'}</dd></div>
          </dl>
          <a class="btn jaune" href="${p ? (p.statut === 'à monter' ? '#/atelier/' : '#/projets/') + encodeURIComponent(p.id) : '#/filmer'}">${p ? 'Reprendre cette vidéo' : 'Voir quoi filmer aujourd\'hui'}</a>
        </div>
      </section>

      ${examens ? '' : routine()}

      <h2>Étape ${i + 1} sur ${ETAPES.length} : ${nom.toLowerCase()}</h2>
      <ol class="etapes" aria-label="Les étapes">${ETAPES.map((e, k) => h`<li class="${k < i ? 'faite' : k === i ? 'ici' : ''}"${k === i ? h` aria-current="step"` : ''}><a href="#/${e[1]}">${e[0]}</a></li>`)}</ol>
      <p>${aide} <a href="#/${page}">Y aller</a></p>

      <dl class="compteurs">
        <div><dd>${S.Stock.liste('idees').length}</dd><dt>idées</dt></div>
        <div><dd>${projets.filter(x => (x.texte || '').trim()).length}</dd><dt>scripts</dt></div>
        <div><dd>${projets.filter(x => x.statut === 'publiée').length}</dd><dt>publiées</dt></div>
      </dl>

      <label class="champ">Note rapide
        <textarea rows="6" ${lie('notes', 'rapide', 'texte')} placeholder="Une idée, une phrase entendue, un truc à filmer…">${note}</textarea>
      </label>`;
    }
  };
})();
