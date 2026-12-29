// « Progresser » : le bilan de tes propres rushs (privé, reçu par Ma vie, jamais écrit dans ce dépôt) et 4 semaines d'exercices.
(function () {
  'use strict';
  const S = window.S, { h, lie } = S;
  const SEMAINES = [
    ['Tiens-toi à hauteur d\'yeux', 'Le visage est la première chose qu\'on regarde.', ['Un selfie vertical téléphone à hauteur des yeux, fenêtre devant toi', 'Le même, téléphone posé à 2 mètres', 'Une phrase dite en regardant l\'objectif, pas l\'écran', 'Regarde les trois et garde ta meilleure distance']],
    ['Cinq plans pour un moment', 'Un moment, pas un catalogue : l\'œil a besoin de changer de distance.', ['Tes mains qui font la chose', 'Ton visage qui la fait', 'Le lieu entier, toi dedans', 'Par-dessus ton épaule', 'Un détail que personne ne filme']],
    ['Quelqu\'un dans chaque plan', 'On retient une réaction plus qu\'un décor.', ['Un objet, puis la tête que tu fais en le voyant', 'Une question à un ami, sa vraie réponse gardée', 'Trois secondes d\'un rire non joué', 'Tu entres dans le cadre et tu en sors']],
    ['Une histoire de 25 secondes', 'Un début, un truc qui coince, une fin.', ['Écris en une phrase ce qui a changé entre le début et la fin', 'Filme le « avant » avant de commencer', 'Filme le moment où ça rate', 'Finis sur la dernière image, sans conclusion', 'Publie, même imparfait']]
  ];
  S.pages.progres = {
    titre: 'Progresser',
    html() {
      const b = S.Stock.doc('regard', 'bilan'), e = S.Stock.doc('regard', 'exercices') || {}, l = x => Array.isArray(x) ? x : [];
      const faits = SEMAINES.reduce((n, s, i) => n + s[2].filter((_, k) => (e[i] || {})[k]).length, 0), total = SEMAINES.reduce((n, s) => n + s[2].length, 0);
      const ici = Math.max(0, SEMAINES.findIndex((s, i) => s[2].some((_, k) => !(e[i] || {})[k])));
      return h`<h1>Progresser</h1>
      ${b ? h`<p>${b.resume || ''}</p>
        ${l(b.chiffres).length ? h`<dl class="compteurs">${l(b.chiffres).map(x => h`<div><dd>${x.n}</dd><dt>${x.t}</dt></div>`)}</dl>` : ''}
        <h2>Ce que tu fais déjà bien</h2><ul>${l(b.fort).map(x => h`<li>${x}</li>`)}</ul>
        <h2>Ce qui te fera le plus progresser</h2><ol>${l(b.mieux).map(x => h`<li><p><strong>${x.t}</strong><br>${x.d}</p></li>`)}</ol>
        ${l(b.videos).length ? h`<h2>Des vidéos à sortir de ce que tu as déjà</h2>${l(b.videos).map((v, i) => h`<details class="bloc"><summary>${v.titre}</summary><p><strong>${v.accroche}</strong></p><ol>${l(v.plans).map(p => h`<li>${p}</li>`)}</ol><p class="discret">${v.source || ''}</p><button class="btn jaune" data-action="regard-video" data-i="${i}">En faire un projet</button></details>`)}` : ''}`
      : h`<p>Le bilan de tes vidéos n'est pas encore arrivé sur cet appareil. Ouvre Ma vie une fois avec tes sauvegardes branchées. Les exercices marchent déjà.</p>`}
      <h2>Quatre semaines d'exercices</h2><p>${faits} sur ${total}. Dix minutes suffisent, avec ce que tu vis déjà.</p>
      ${SEMAINES.map((s, i) => h`<details class="bloc" ${i === ici ? h`open` : ''}><summary>Semaine ${i + 1} : ${s[0].toLowerCase()}</summary><p>${s[1]}</p><ul class="tourne">${s[2].map((x, k) => h`<li><label class="coche"><input type="checkbox" ${lie('regard', 'exercices', i + '.' + k)} ${(e[i] || {})[k] ? h`checked` : ''}><span>${x}</span></label></li>`)}</ul></details>`)}
      <p><a href="#/filmer">Voir quoi filmer aujourd'hui</a></p>`;
    }
  };
  S.actions['regard-video'] = b => {
    const v = ((S.Stock.doc('regard', 'bilan') || {}).videos || [])[Number(b.dataset.i)]; if (!v) return;
    const id = S.Projets.creer({ titre: String(v.titre), plans: (v.plans || []).map(t => ({ texte: String(t), fait: false })), statut: 'à monter' });
    if (id) { S.Stock.modifier('projets', id, x => { x.accroches = [String(v.accroche || ''), '', '']; }); location.hash = '#/atelier/' + id; }
  };
})();
