(function () {
  'use strict';
  const S = window.S, { h, lie, opt } = S;

  const LISTE = [
    ['Dérushage', [['garder', 'Ne garder que les bonnes prises, sans toucher aux rushs d\'origine'], ['ordre', 'Poser les plans dans l\'ordre du script']]],
    ['Coupe', [['accroche', 'L\'accroche montre le résultat ou dit un truc concret en 3 s'], ['blancs', 'Couper les blancs et les hésitations'], ['idee', 'Une seule idée, tout le reste dehors']]],
    ['Rythme', [['beat', 'Couper sur le rythme de l\'instru'], ['zoom', 'Plans stables, zoom lent'], ['fin', 'Fin sur une vraie question ou rien, pas de ralenti']]],
    ['Son', [['voix', 'Voix claire, musique baissée quand quelqu\'un parle'], ['vrai', 'Vrai son gardé quand il est intéressant'], ['licence', 'Licence de la musique vérifiée']]],
    ['Sous-titres', [['mot', 'Calés sur le mot dit'], ['discret', 'Discrets, en minuscules'], ['marge', 'Sous le menton, 60 px de marge, visage visible']]],
    ['Couleurs', [['naturel', 'Naturelles, un peu plus lumineuses'], ['pas', 'Pas d\'écran partagé']]],
    ['Export', [['format', '9:16, 1080x1920, 30 i/s'], ['neuf', 'Nouveau fichier, sans écraser l\'ancien export'], ['relu', 'Vidéo relue en entier sur le téléphone']]]
  ];

  let fichier = null, resultat = null, travail = '', message = '', occupeIA = false, cible = '';

  const coll = id => id ? ['projets', id] : ['montage', 'libre'];

  function frise(r) {
    const pc = t => (Math.max(0, Math.min(1, t / r.duree)) * 100).toFixed(2) + '%';
    return h`<div class="frise" role="img" aria-label="Frise : ${r.coupes.length} coupes estimées, ${(r.silences || []).length} silences">
      ${(r.silences || []).map(([a, b]) => h`<i class="muet" style="left:${pc(a)};width:${pc(b - a)}"></i>`)}
      ${r.coupes.map(t => h`<i class="coupe" style="left:${pc(t)}"></i>`)}
    </div><div class="bornes"><span>0 s</span><span>${S.secondes(r.duree)}</span></div>`;
  }

  function resultats(r, avis) {
    return h`
      <dl class="compteurs">
        <div><dd>${S.secondes(r.duree)}</dd><dt>durée</dt></div>
        <div><dd>${r.largeur}x${r.hauteur}</dd><dt>format</dt></div>
        <div><dd>${r.coupes.length}</dd><dt>coupes (estimation)</dt></div>
      </dl>
      ${frise(r)}
      <p class="discret">Les coupes sont une estimation : les fondus ou deux plans très proches peuvent passer inaperçus. Trait noir = coupe, zone rayée = silence.</p>
      <p>${r.coupes.length ? 'Coupes vers : ' + r.coupes.map(S.secondes).join(', ') : 'Aucune coupe détectée.'}</p>
      <h3>Remarques</h3>
      ${r.remarques.length ? h`<ul>${r.remarques.map(x => h`<li>${x}</li>`)}</ul>` : h`<p>Rien à signaler sur le format, le rythme et les silences.</p>`}
      ${avis ? h`<div class="avis"><strong>Avis de l'IA</strong><p class="texte-libre">${avis}</p></div>` : ''}`;
  }

  S.pages.montage = {
    titre: 'Vérifier',
    html(id) {
      const [c, doc] = coll(id);
      const d = S.Stock.doc(c, doc) || {};
      if (id && !S.Stock.doc('projets', id)) return h`<h1>Introuvable</h1><p><a href="#/montage">Retour</a></p>`;
      if (cible !== doc) { cible = doc; resultat = null; fichier = null; message = ''; }
      const projets = S.Stock.liste('projets').sort((a, b) => b.cree - a.cree);
      const coches = d.check || {};
      const total = LISTE.reduce((n, [, l]) => n + l.length, 0);
      const faits = LISTE.reduce((n, [, l]) => n + l.filter(([k]) => coches[k]).length, 0);
      const r = resultat || d.analyse || null;
      return h`
      <h1>Vérifier le montage</h1>
      <label class="champ">Pour quelle vidéo ?<select id="choix-projet">${opt('', id, 'Aucune en particulier')}${projets.map(p => opt(p.id, id, p.titre || 'Vidéo sans titre'))}</select></label>

      <section class="bloc">
        <h2>La liste</h2>
        <p class="discret" id="avance-liste">${faits} sur ${total} faits.</p>
        ${LISTE.map(([titre, l]) => h`<fieldset><legend>${titre}</legend>${l.map(([k, t]) => h`<label class="coche"><input type="checkbox" ${lie(c, doc, 'check.' + k)} ${coches[k] ? h`checked` : ''}><span>${t}</span></label>`)}</fieldset>`)}
        <button class="btn discretb" data-action="liste-zero">Tout décocher</button>
      </section>

      <section class="bloc">
        <h2>Réglages conseillés</h2>
        <dl class="reglages-video"><div><dt>Format</dt><dd>9:16 vertical</dd></div><div><dt>Taille</dt><dd>1080 x 1920</dd></div><div><dt>Images par seconde</dt><dd>30</dd></div><div><dt>Durée</dt><dd>20 à 40 s</dd></div></dl>
      </section>

      <section class="bloc">
        <h2>Analyser mon montage</h2>
        <p>Dépose ton export. L'analyse se fait ici, dans ton navigateur : rien n'est envoyé.</p>
        <label class="depot" id="depot-montage">
          <input type="file" id="fichier-montage" accept="video/*,.mp4,.mov,.webm">
          <strong>${fichier ? fichier.name : 'Dépose ton export ici'}</strong><span>ou touche pour choisir</span>
        </label>
        <p class="msg" role="status" id="msg-montage">${travail || message}</p>
        <div id="resultats">${r ? resultats(r, d.avis) : ''}</div>
        ${fichier && resultat ? h`
          <p class="avert">« Avis de l'IA » envoie la vidéo chez Google (Gemini).</p>
          <button class="btn jaune" data-action="avis-montage" data-id="${id}" ${occupeIA ? h`disabled` : ''}>${occupeIA ? 'Gemini regarde…' : 'Avis de l\'IA'}</button>` : ''}
      </section>`;
    },
    apres(id) {
      const sel = S.$('#choix-projet');
      if (!sel) return;
      sel.addEventListener('change', () => { location.hash = sel.value ? '#/montage/' + sel.value : '#/montage'; });
      const z = S.$('#depot-montage');
      const prendre = async f => {
        if (!f || travail) return;
        fichier = f; resultat = null; message = ''; travail = 'Analyse en cours…';
        S.render();
        const doc = cible;
        try {
          const r = await S.Analyse.analyser(f, p => {
            travail = p == null ? 'Écoute du son…' : 'Analyse des images : ' + Math.round(p * 100) + ' %';
            const m = S.$('#msg-montage'); if (m) m.textContent = travail;
          });
          if (doc === cible) {
            resultat = r;
            const [c, d] = coll(doc === 'libre' ? '' : doc);
            S.Stock.mettre(c, d, { analyse: r, avis: '' });
          }
        } catch (e) { message = e.message; }
        travail = '';
        if (S.route().nom === 'montage') S.render();
      };
      if (S.exportAVerifier) { const f = S.exportAVerifier; S.exportAVerifier = null; setTimeout(() => prendre(f)); }
      S.$('#fichier-montage').addEventListener('change', e => prendre(e.target.files[0]));
      z.addEventListener('dragover', e => { e.preventDefault(); z.classList.add('survol'); });
      z.addEventListener('dragleave', () => z.classList.remove('survol'));
      z.addEventListener('drop', e => { e.preventDefault(); prendre(e.dataTransfer.files[0]); });
    },
    champ(el) {
      if (!el.dataset.f.startsWith('check.')) return;
      const t = S.$$('[data-f^="check."]');
      S.$('#avance-liste').textContent = t.filter(x => x.checked).length + ' sur ' + t.length + ' faits.';
    }
  };

  S.actions['liste-zero'] = () => {
    if (!confirm('Tout décocher ?')) return;
    const [c, d] = coll(S.route().param);
    S.Stock.mettre(c, d, { check: {} });
    S.render();
  };

  S.actions['avis-montage'] = async b => {
    if (!fichier || !resultat) return;
    const [c, d] = coll(b.dataset.id);
    occupeIA = true; message = ''; S.render();
    try {
      const rep = await S.IA.video({ fichier }, 'Voici mon export. Mesures faites dans le navigateur (coupes estimées) : durée ' + resultat.duree.toFixed(1) + ' s, ' + resultat.largeur + 'x' + resultat.hauteur + ', coupes à ' + (resultat.coupes.join(', ') || 'aucune') + ' s.\nDonne ton avis franc sur le montage, sans Markdown, en moins de 200 mots : accroche, rythme, son, sous-titres, couleurs, puis les 3 retouches les plus utiles avec leur moment. Ne propose de changer que ce qui en a besoin.',
        { systeme: S.IA.STYLE }, t => { message = t + '…'; const m = S.$('#msg-montage'); if (m) m.textContent = message; });
      S.Stock.mettre(c, d, { avis: rep.slice(0, 5000) });
      message = '';
    } catch (e) { message = e.message; }
    occupeIA = false;
    if (S.route().nom === 'montage') S.render();
  };
})();
