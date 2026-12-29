// « Quoi filmer aujourd'hui » : ce que tu fais déjà (lu dans Ma vie, sur cet appareil) devient une liste de plans.
(function () {
  'use strict';
  const S = window.S, { h, lie } = S;

  // [mots reconnus, plans]
  const PLANS = [
    [/encha[iî]nement|semi-ironman/i, ['Le vélo posé, les chaussures de course prêtes', 'Le passage du vélo à la course, sans coupure', 'Tes jambes bizarres, premiers pas', 'Ton visage, une phrase vraie', 'La montre à la fin']],
    [/nag|piscine|natation/i, ['Le sac qu\'on prépare, bonnet et lunettes posés', 'Tes pieds au bord de l\'eau', 'Un aller filmé du bord, téléphone posé', 'Ta tête à la sortie, essoufflé, sans parler', 'Le chrono ou la distance sur la montre']],
    [/v[ée]lo|cycl/i, ['Les chaussures qu\'on clipse', 'La route vue du guidon, 5 secondes', 'Un passage devant le téléphone posé par terre', 'La pause : gourde, paysage, silence', 'Les kilomètres à l\'arrivée']],
    [/cour(ir|se)|run|footing|ironman|triathlon|sortie longue|fractionn/i, ['Les lacets, en gros plan', 'Tu passes devant le téléphone posé au sol', 'Le bruit des pas et du souffle, image de la route', 'Ton visage juste après, une phrase vraie', 'La montre à l\'arrivée']],
    [/[ée]chec|elo|ouverture|partie|tactique/i, ['Ta main qui joue un coup, en gros plan', 'L\'horloge qui tourne', 'Ton visage quand tu réfléchis', 'L\'écran au moment de l\'erreur', 'Le classement, avant et après']],
    [/dj|mix|set|morceau|musique|platine/i, ['Tes mains sur les platines', 'L\'écran avec les deux morceaux', 'La transition, son réel gardé', 'Ta tête qui bat le rythme, de dos', 'La réaction de quelqu\'un']],
    [/cuisin|manger|repas|recette|batch/i, ['Les ingrédients vus du dessus', 'Le geste le plus joli : couper, verser', 'Le bruit de la cuisson', 'La première bouchée', 'L\'assiette vide']],
    [/[ée]tud|r[ée]vis|examen|cours|blocus|biblioth/i, ['Le bureau le matin, avant de commencer', 'La page qui se remplit, en accéléré', 'Un café, une fenêtre, une pause', 'Ta tête quand ça ne rentre pas', 'Le bureau le soir']],
    [/voyage|train|avion|week-end|milan|visite/i, ['Le départ : porte, sac, quai', 'Ce que tu vois par la fenêtre', 'Un détail que personne ne filme', 'Un ami qui rit, vrai son gardé', 'Le dernier regard avant de repartir']],
    [/lire|livre|lecture/i, ['Le livre dans son décor', 'La page tournée, en gros plan', 'La phrase que tu soulignes', 'Toi de dos, qui lis', 'Le livre refermé, et ton avis en une phrase']],
    [/italien|langue|parler|oral|anglais/i, ['Tu essaies de commander, vrai son', 'Le mot écrit quelque part dans la rue', 'Ta tête quand tu ne comprends pas', 'Le carnet ou l\'appli', 'La phrase enfin réussie']]
  ];
  const BASE = ['Tes mains, en train de faire', 'Ton visage qui fait la chose', 'Le lieu entier, téléphone posé', 'Par-dessus ton épaule', 'Un plan bizarre ou joli, pour le plaisir'];
  const plansPour = t => (PLANS.find(([m]) => m.test(t)) || [0, BASE])[1];

  function lireVie(cle) { try { return JSON.parse(localStorage.getItem(cle)) || {}; } catch { return {}; } }
  // ce qui est prévu aujourd'hui et tes objectifs : lecture seule
  function sujets() {
    const auj = S.jour(), l = [], ajoute = (t, d) => { t = String(t || '').trim(); if (t && !l.some(x => x.t === t)) l.push({ t: t.slice(0, 120), d }); };
    const a = lireVie('vie:annee2027:actions')[auj];
    ((a && Array.isArray(a.items)) ? a.items : []).forEach(x => x && ajoute(x.t, 'prévu aujourd\'hui'));
    Object.values(lireVie('vie:sport:prepasem')).forEach(s => ((s && s.items) || []).forEach(x => { if (x && x.date === auj && x.statut !== 'saute') ajoute(x.nom, 'séance du jour'); }));
    Object.values(lireVie('vie:hub:taches')).forEach(x => { if (x && x.date === auj && !x.fait) ajoute(x.titre, 'prévu aujourd\'hui'); });
    S.Stock.liste('projets').filter(p => p.statut === 'à tourner').forEach(p => ajoute(p.titre, 'script à tourner'));
    if (l.length < 4) Object.values(lireVie('vie:annee2027:objectifs')).forEach(g => g && ajoute(g.court || g.titre, 'objectif'));
    return l.slice(0, 8);
  }

  S.Filmer = { plansPour, sujets };

  S.pages.filmer = {
    titre: 'Filmer',
    html() {
      const d = S.jour(), t = S.Stock.doc('tournages', d), l = sujets();
      const faits = t ? (t.plans || []).filter(p => p.fait).length : 0;
      return h`
      <h1>Quoi filmer aujourd'hui</h1>
      ${t ? h`
        <section class="bloc">
          <input class="titre" type="text" aria-label="Sujet du jour" ${lie('tournages', d, 'sujet')} value="${t.sujet || ''}">
          <p class="discret" id="faits-plans">${faits} sur ${(t.plans || []).length} plans filmés. 10 secondes par plan, téléphone vertical, tu couperas après.</p>
          <ul class="tourne">${(t.plans || []).map((p, i) => h`<li><label class="coche"><input type="checkbox" ${lie('tournages', d, 'plans.' + i + '.fait')} ${p.fait ? h`checked` : ''}><span>${p.t}</span></label></li>`)}</ul>
          <label class="champ">La phrase du jour<textarea rows="2" ${lie('tournages', d, 'phrase')} placeholder="Ce que tu dirais à un pote ce soir sur cette journée.">${t.phrase || ''}</textarea></label>
          <div class="rangee"><button class="btn jaune" data-action="monter-jour">J'ai filmé, on monte</button><button class="btn discretb" data-action="autre-sujet">Changer de sujet</button></div>
        </section>` : h`
        <p>Tu ne crées rien de spécial : tu documentes ce que tu fais déjà. Choisis un sujet, l'app te donne 5 plans.</p>
        ${l.length ? h`<ul class="liens sujets">${l.map(x => h`<li><button data-action="sujet" data-t="${x.t}"><strong>${x.t}</strong><span>${x.d}</span></button></li>`)}</ul>` : ''}
        <form class="ajout" id="sujet-libre"><label class="champ">Autre chose<input type="text" id="sujet-texte" placeholder="Une soirée, un trajet, un truc raté…" enterkeyhint="done"></label><button class="btn plein" type="submit">Voir les plans</button></form>`}
      <details class="bloc"><summary>Régler le téléphone une fois pour toutes</summary>
        <ul><li>1080p à 30 images par seconde. La 4K remplit ta mémoire et rend le montage lourd ici.</li><li>HDR coupé : sinon les couleurs peuvent sortir délavées.</li><li>Vertical, objectif propre, lumière devant toi.</li><li>Appuie longtemps sur l'écran pour bloquer la mise au point.</li><li>Laisse tourner 2 secondes avant et après l'action.</li></ul>
      </details>`;
    },
    apres() {
      const f = S.$('#sujet-libre');
      if (f) f.addEventListener('submit', e => { e.preventDefault(); choisir(S.$('#sujet-texte').value); });
    },
    champ(el) {
      if (!/^plans\./.test(el.dataset.f)) return;
      const l = S.$$('.tourne input'), z = S.$('#faits-plans');
      z.textContent = l.filter(x => x.checked).length + ' sur ' + l.length + ' plans filmés. 10 secondes par plan, téléphone vertical, tu couperas après.';
    }
  };

  function choisir(t) {
    t = String(t || '').trim(); if (!t) return;
    const p = S.Stock.liste('projets').find(x => x.statut === 'à tourner' && x.titre === t);
    const plans = p && (p.plans || []).length ? p.plans.map(x => x.texte).filter(Boolean) : plansPour(t);
    S.Stock.mettre('tournages', S.jour(), { sujet: t.slice(0, 120), projet: p ? p.id : '', phrase: '', plans: plans.map(x => ({ t: x, fait: false })) });
    S.render();
  }
  S.actions.sujet = b => choisir(b.dataset.t);
  S.actions['autre-sujet'] = () => {
    const t = S.Stock.doc('tournages', S.jour());
    if (t && (t.phrase || (t.plans || []).some(p => p.fait)) && !confirm('Changer de sujet ? Les plans cochés d\'aujourd\'hui seront remplacés.')) return;
    S.Stock.supprimer('tournages', S.jour()); S.render();
  };
  S.actions['monter-jour'] = () => {
    const d = S.jour(), t = S.Stock.doc('tournages', d); if (!t) return;
    let id = t.projet && S.Stock.doc('projets', t.projet) ? t.projet : '';
    if (!id) { id = S.Projets.creer({ titre: t.sujet, texte: t.phrase || '', plans: (t.plans || []).map(p => ({ texte: p.t, fait: !!p.fait })), statut: 'à monter' }); if (id) S.Stock.mettre('tournages', d, { projet: id }); }
    else S.Stock.mettre('projets', id, { statut: 'à monter' });
    if (id) location.hash = '#/atelier/' + id;
  };
})();
