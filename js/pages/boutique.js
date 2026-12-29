// « Meme Studio » : des designs jusqu'à la vente. Tout est noté sur l'appareil ; rien n'est publié ni payé d'ici.
(function () {
  'use strict';
  const S = window.S, { h, lie, opt } = S, M = S.MEME;
  const etat = () => S.Stock.doc('boutique', 'etat') || {};
  const ONGLETS = [['jour', 'Aujourd\'hui'], ['designs', 'Designs'], ['tunnel', 'Vente'], ['textes', 'Textes']];
  const ETAPES = ['Visibilité', 'Visite', 'Fiche', 'Panier', 'Paiement', 'Après l\'achat'];
  const nb = v => Number(String(v == null ? '' : v).replace(',', '.')) || 0;
  const euro = v => (Math.round(v * 100) / 100).toLocaleString('fr-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const design = id => M.designs.find(d => d.id === id);
  const plusJ = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return S.jour(x); };
  const lundi = () => { const d = new Date(); return plusJ(S.jour(d), -((d.getDay() + 6) % 7)); };
  let choisi = '', msg = '', occupe = false;

  function jour() {
    const e = etat(), n = e.debut ? Math.round((new Date(S.jour() + 'T12:00:00') - new Date(e.debut + 'T12:00:00')) / 864e5) + 1 : 0;
    const urgent = M.checklist.map((c, i) => [c, i]).filter(([c, i]) => c.priorite === 1 && !(e.faits || {})[i]);
    const c = M.calendrier.find(x => x.jour === n), d = c && design(c.design);
    return h`
      ${urgent.length ? h`<div class="avert"><strong>Avant de faire venir du monde : ${urgent.length} point${urgent.length > 1 ? 's' : ''} à régler.</strong> <a href="#/boutique/tunnel">Voir la liste</a></div>` : ''}
      ${!e.debut || n > 21 ? h`<p>${n > 21 ? 'Tes 21 jours sont finis. Regarde tes chiffres, garde les 2 formats qui marchent et recommence.' : '21 jours de contenu prêts : 9 à 10 vidéos, des carrousels et des stories. Choisis ton premier jour.'}</p>
        <form id="lancer" class="ajout"><label class="champ">Premier jour<input type="date" id="lancer-date" value="${S.jour()}" required></label><button class="btn jaune">Lancer les 21 jours</button></form>`
      : n < 1 ? h`<p>Ça commence ${S.dateFr(e.debut)}. En attendant, commande ton t-shirt et règle les points de la liste.</p>`
      : c ? h`<section class="bloc"><p class="discret">Jour ${n} sur 21, ${c.type}</p><h2>${c.titre}</h2><p>But : ${c.objectif.toLowerCase()}.</p><ol>${c.etapes.map(x => h`<li>${x}</li>`)}</ol>
        ${d ? h`<p>Accroche : <strong>${d.accroches[0]}</strong></p>` : ''}
        <div class="rangee">${d ? h`<button class="btn jaune" data-action="meme-video" data-id="${d.id}">${c.type === 'réel' ? 'Préparer cette vidéo' : 'Préparer ce post'}</button>` : ''}<label class="coche"><input type="checkbox" ${lie('boutique', 'etat', 'jours.' + n)} ${(e.jours || {})[n] ? h`checked` : ''}><span>Publié</span></label></div></section>` : ''}
      ${e.debut ? h`<details class="bloc"><summary>Les 21 jours</summary><ol class="tourne">${M.calendrier.map(x => h`<li><label class="coche"><input type="checkbox" ${lie('boutique', 'etat', 'jours.' + x.jour)} ${(e.jours || {})[x.jour] ? h`checked` : ''}><span><b>${S.dateFr(plusJ(e.debut, x.jour - 1))}</b> ${x.type} : ${x.titre}</span></label></li>`)}</ol><button class="btn discretb" data-action="meme-redate">Changer le premier jour</button></details>` : ''}
      <section class="bloc"><h2>Des vidéos vraiment réalistes</h2>
        <ol><li><b>Le plus sûr : un vrai t-shirt.</b> Commande un exemplaire à ton nom, porte-le, filme-le avec « Préparer cette vidéo ». Le texte est toujours juste, et ça teste ta commande de bout en bout.</li>
        <li><b>Pour tester une idée avant :</b> ouvre un design, copie la consigne photo dans un outil d'images avec le visuel du t-shirt, puis la consigne vidéo. Relis chaque lettre du t-shirt : les IA déforment le texte.</li>
        <li><b>Photo ou vidéo réaliste faite par IA :</b> active l'étiquette IA d'Instagram ou de TikTok. Jamais de faux client.</li></ol></section>`;
  }

  function designs() {
    const d = design(choisi);
    if (d) {
      const plus = (S.Stock.doc('boutique', 'idees-' + d.id) || {}).liste || [];
      return h`<p><button class="btn discretb" data-action="meme-choix" data-id="">Tous les designs</button></p>
      <div class="fiche-meme"><img src="${d.image}" alt="T-shirt ${d.nom}" loading="lazy"><div><h2>${d.nom}</h2><p>${d.angle}</p><p class="discret">Pour : ${d.public}</p>${d.attention ? h`<p class="avert">À vérifier avant pub : ${d.attention}</p>` : ''}</div></div>
      <h3>La vidéo à faire</h3><p>${d.video.idee}</p><ol>${d.video.plans.map(p => h`<li>${p}</li>`)}</ol><p class="discret">Son : ${d.video.son}</p>
      <button class="btn jaune" data-action="meme-video" data-id="${d.id}">Préparer cette vidéo</button>
      <h3>Accroches</h3><ul>${d.accroches.map(a => h`<li>${a}</li>`)}</ul>
      <h3>À copier</h3><div class="rangee"><button class="btn" data-action="meme-copie" data-k="legende">Légende</button><button class="btn" data-action="meme-copie" data-k="story">Story</button><button class="btn" data-action="meme-copie" data-k="prompt_image">Consigne photo IA</button><button class="btn" data-action="meme-copie" data-k="prompt_video">Consigne vidéo IA</button><a class="btn" href="${d.image}" target="_blank" rel="noopener noreferrer">Visuel du t-shirt</a></div>
      <h3>D'autres idées</h3><button class="btn" data-action="meme-idees" ${occupe ? h`disabled` : ''}>${occupe ? 'Je cherche…' : 'Trouver 5 autres vidéos'}</button>
      ${plus.length ? h`<ul class="tourne">${plus.map((x, i) => h`<li><p><strong>${x.accroche}</strong><br>${x.idee}</p><button class="btn discretb" data-action="meme-idee" data-i="${i}">Préparer celle-ci</button></li>`)}</ul>` : ''}`;
    }
    return h`<p>${M.positionnement}</p><ul class="memes">${M.designs.map(d => h`<li><button data-action="meme-choix" data-id="${d.id}"><img src="${d.image}" alt="" loading="lazy"><strong>${d.nom}</strong>${d.attention ? h`<small>image à vérifier</small>` : ''}</button></li>`)}</ul>
      ${M.retires.length ? h`<p class="avert">Pas de pub pour ${M.retires.length} designs avec Hello Kitty : le personnage appartient à Sanrio. Retire-les de la vente ou redessine-les.</p>` : ''}`;
  }

  function calcul(c) {
    const prix = nb(c.prix), portC = nb(c.portclient), cout = nb(c.cout), portR = nb(c.portreel), frais = (prix + portC) * nb(c.pct) / 100 + nb(c.fixe);
    if (!prix || !cout) return h`<p class="discret">Mets ton prix et ce que Printify te facture : tu verras ce qu'il te reste par t-shirt.</p>`;
    const m = prix + portC - cout - portR - frais, b = nb(c.budget);
    return h`<p>Il te reste <strong>${euro(m)}</strong> par t-shirt, avant impôts et TVA.</p>${m <= 0 ? h`<p class="avert">Tu perds de l'argent à chaque vente. Change le prix ou le fournisseur avant toute pub.</p>` : h`<p>En pub, une vente ne doit jamais coûter plus que ${euro(m)}.${b ? ' Avec ' + euro(b) + ' de budget, il faut ' + Math.ceil(b / m) + ' ventes pour ne rien perdre.' : ''}</p>`}`;
  }
  function lecture(s) {
    const v = nb(s.vues), w = nb(s.visites), p = nb(s.paniers), a = nb(s.ventes), pc = (x, y) => (x / y * 100).toFixed(1).replace('.', ',') + ' %', l = [];
    if (!v && !w) return h`<p class="discret">Une fois par semaine : les vues dans Instagram et TikTok, le reste dans l'admin de ta boutique.</p>`;
    if (v && w) l.push(pc(w, v) + ' des vues arrivent sur le site.'); if (w && p) l.push(pc(p, w) + ' des visites mettent au panier.'); if (p && a) l.push(pc(a, p) + ' des paniers sont payés.');
    const quoi = v < 1000 && !w ? 'Trop tôt pour juger : publie encore, ne touche pas au site.' : v && !w ? 'On te voit mais on ne clique pas : lien en bio, et montre le t-shirt dès les 3 premières secondes.' : w >= 50 && !p ? 'On visite sans ajouter au panier : photos portées, tailles en centimètres, frais de port visibles.' : p >= 5 && !a ? 'Les paniers ne se paient pas : le total et le délai surprennent sûrement. Affiche-les plus tôt.' : a ? 'Ça vend : refais le même genre de vidéo que celle qui a amené ces gens.' : 'Pas assez de visites pour juger la page. Continue les vidéos.';
    return h`<div class="avis"><strong>${quoi}</strong>${l.length ? h`<ul>${l.map(x => h`<li>${x}</li>`)}</ul>` : ''}</div>`;
  }
  function tunnel() {
    const e = etat(), c = Object.assign({ prix: '29,99', pct: '1,5', fixe: '0,25' }, S.Stock.doc('boutique', 'couts')), l = 's-' + lundi(), s = S.Stock.doc('boutique', l) || {}, faits = e.faits || {};
    const champ = (k, n) => h`<label class="champ">${n}<input type="text" inputmode="decimal" ${lie('boutique', 'couts', k)} value="${c[k] || ''}"></label>`;
    return h`<p>${M.checklist.filter((_, i) => faits[i]).length} points réglés sur ${M.checklist.length}. Commence par ceux marqués « d'abord ».</p>
      ${ETAPES.map(t => { const q = M.checklist.map((x, i) => [x, i]).filter(([x]) => x.etape === t); return q.length ? h`<h3>${t}</h3><ul class="tourne">${q.map(([x, i]) => h`<li><label class="coche"><input type="checkbox" ${lie('boutique', 'etat', 'faits.' + i)} ${faits[i] ? h`checked` : ''}><span>${x.priorite === 1 ? h`<b>D'abord.</b> ` : ''}${x.action}<br><small>${x.pourquoi}</small></span></label></li>`)}</ul>` : ''; })}
      <section class="bloc"><h2>Ce que tu gagnes vraiment</h2><div class="chiffres">${champ('prix', 'Prix du t-shirt')}${champ('cout', 'Coût Printify')}${champ('portclient', 'Port payé par le client')}${champ('portreel', 'Port facturé par Printify')}${champ('pct', 'Frais de paiement (%)')}${champ('fixe', 'Frais fixes (€)')}${champ('budget', 'Budget pub (€)')}</div><div id="calcul">${calcul(c)}</div></section>
      <section class="bloc"><h2>Chiffres de la semaine</h2><div class="chiffres">${[['vues', 'Vues sur les réseaux'], ['visites', 'Visites du site'], ['paniers', 'Paniers'], ['ventes', 'Ventes']].map(([k, n]) => h`<label class="champ">${n}<input type="number" min="0" inputmode="numeric" ${lie('boutique', l, k)} value="${s[k] || ''}"></label>`)}</div><div id="lecture">${lecture(s)}</div></section>`;
  }
  const textes = () => h`<h2>E-mails</h2>${M.emails.map((x, i) => h`<details class="bloc"><summary>${x.nom}</summary><p><strong>${x.objet}</strong></p><p class="preserve">${x.texte}</p><button class="btn" data-action="meme-texte" data-t="emails" data-i="${i}">Copier</button></details>`)}
      <h2>Pubs</h2><p>Une pub amplifie une vidéo qui marche déjà. Pas avant.</p>${M.pubs.map((x, i) => h`<details class="bloc"><summary>${x.nom}</summary><p><strong>${x.titre}</strong></p><p>${x.texte}</p><p class="discret">Quand : ${x.quand}</p><button class="btn" data-action="meme-texte" data-t="pubs" data-i="${i}">Copier</button></details>`)}`;

  S.pages.boutique = {
    titre: 'Meme Studio',
    html(p) {
      const o = ONGLETS.some(([k]) => k === p) ? p : 'jour';
      return h`<h1>Meme Studio</h1><nav class="onglets" aria-label="Meme Studio">${ONGLETS.map(([k, n]) => h`<a href="#/boutique/${k}" ${k === o ? h`aria-current="page"` : ''}>${n}</a>`)}</nav>
      <p class="msg" role="status">${msg}</p>${{ jour, designs, tunnel, textes }[o]()}`;
    },
    apres() { const f = S.$('#lancer'); if (f) f.addEventListener('submit', e => { e.preventDefault(); lancer(S.$('#lancer-date').value); }); },
    champ(el) {
      if (el.dataset.id === 'couts') S.$('#calcul').innerHTML = String(calcul(Object.assign({ prix: '29,99', pct: '1,5', fixe: '0,25' }, S.Stock.doc('boutique', 'couts'))));
      else if (/^s-/.test(el.dataset.id)) S.$('#lecture').innerHTML = String(lecture(S.Stock.doc('boutique', el.dataset.id) || {}));
    },
    quitter() { msg = ''; }
  };

  function lancer(d) {
    if (!/^\d{4}-\d\d-\d\d$/.test(d)) return;
    S.Stock.modifier('boutique', 'etat', x => { x.debut = d; x.jours = {}; }); msg = 'C\'est parti. Chaque jour, la bonne tâche t\'attend ici.'; S.render();
  }
  S.actions['meme-redate'] = () => { if (!confirm('Changer le premier jour ? Les jours cochés seront remis à zéro.')) return; S.Stock.modifier('boutique', 'etat', x => { x.debut = ''; x.jours = {}; }); S.render(); };
  S.actions['meme-choix'] = b => { choisi = b.dataset.id; S.render(); window.scrollTo(0, 0); };
  S.actions['meme-copie'] = b => { const d = design(choisi), k = b.dataset.k; S.copier(k === 'legende' ? d.legende + '\n\n' + d.hashtags.join(' ') : d[k]); };
  S.actions['meme-texte'] = b => { const x = M[b.dataset.t][Number(b.dataset.i)]; S.copier((x.objet || x.titre) + '\n\n' + x.texte); };
  function preparer(d, titre, accroches, plans) {
    const id = S.Projets.creer({ titre: 'Meme Studio : ' + titre, plans: plans.map(t => ({ texte: t, fait: false })), legende: d.legende + '\n\n' + d.hashtags.join(' '), musique: d.video.son, statut: 'à tourner', boutique: d.id });
    if (!id) return; S.Stock.modifier('projets', id, x => { x.accroches = [0, 1, 2].map(i => accroches[i] || ''); }); location.hash = '#/projets/' + id;
  }
  S.actions['meme-video'] = b => { const d = design(b.dataset.id); preparer(d, d.nom.toLowerCase(), d.accroches, d.video.plans); };
  S.actions['meme-idee'] = b => { const d = design(choisi), x = ((S.Stock.doc('boutique', 'idees-' + d.id) || {}).liste || [])[Number(b.dataset.i)]; if (x) preparer(d, x.accroche, [x.accroche], x.plans); };
  S.actions['meme-idees'] = async () => {
    const d = design(choisi); if (!d || occupe) return; occupe = true; msg = ''; S.render();
    try {
      const { txt, liste } = S.IA, j = await S.IA.json('Boutique de t-shirts de memes. T-shirt : « ' + d.nom + ' ». Angle : ' + d.angle + ' Public : ' + d.public + '. Propose 5 vidéos verticales de 8 à 20 secondes, filmables seul au téléphone en 10 minutes avec le vrai t-shirt porté, drôles sans être gênantes, différentes de : ' + d.video.idee + ' Pas de faux client, pas de célébrité, pas de fausse urgence. JSON : {"idees":[{"accroche":"10 mots maximum","idee":"une phrase","plans":["4 plans"]}]}');
      const l = (Array.isArray(j.idees) ? j.idees : []).slice(0, 5).map(x => ({ accroche: txt(x && x.accroche, 120), idee: txt(x && x.idee, 300), plans: liste(x && x.plans, 6) })).filter(x => x.accroche && x.plans.length);
      if (!l.length) throw new Error('Réponse de l\'IA illisible. Réessaie.');
      S.Stock.mettre('boutique', 'idees-' + d.id, { liste: l });
    } catch (e) { msg = e.message; }
    occupe = false; if (S.route().nom === 'boutique') S.render();
  };
})();
