(function () {
  'use strict';
  const S = window.S, { h, lie, opt } = S;
  const STATUTS = ['idée', 'à écrire', 'à tourner', 'à monter', 'publiée'];
  let filtre = 'toutes', occupe = '', message = '';

  function ajouter(champs) {
    return S.Stock.creer('idees', Object.assign({ titre: '', format: '', accroche: '', statut: 'idée' }, champs));
  }
  S.Idees = { ajouter, STATUTS };

  S.pages.idees = {
    titre: 'Idées',
    html() {
      const brouillon = (S.Stock.doc('brouillons', 'idee') || {}).titre || '';
      const toutes = S.Stock.liste('idees').sort((a, b) => b.cree - a.cree);
      const vues = toutes.filter(i => filtre === 'toutes' || (i.statut || 'idée') === filtre);
      return h`
      <h1>Boîte à idées</h1>
      <form class="ajout" id="ajout-idee">
        <label class="champ">Nouvelle idée
          <input type="text" ${lie('brouillons', 'idee', 'titre')} value="${brouillon}" placeholder="Écris, puis Entrée" autocomplete="off" enterkeyhint="done">
        </label>
        <button class="btn plein" type="submit">Ajouter</button>
      </form>
      <div class="rangee">
        <button class="btn jaune" data-action="dix-idees" ${occupe ? h`disabled` : ''}>${occupe === 'dix' ? 'Je cherche…' : 'Trouve-moi 10 idées'}</button>
      </div>
      <p class="msg" role="status">${message}</p>
      <div class="filtres" role="group" aria-label="Filtrer par statut">
        ${['toutes', ...STATUTS].map(s => h`<button class="puce" data-action="filtre" data-v="${s}" aria-pressed="${filtre === s ? 'true' : 'false'}">${s} <small>${s === 'toutes' ? toutes.length : toutes.filter(i => (i.statut || 'idée') === s).length}</small></button>`)}
      </div>
      ${vues.length ? h`<ul class="idees">${vues.map(i => h`
        <li class="bloc">
          <input class="titre" type="text" aria-label="Titre" ${lie('idees', i.id, 'titre')} value="${i.titre || ''}">
          <div class="colonnes">
            <label class="champ">Format<input type="text" ${lie('idees', i.id, 'format')} value="${i.format || ''}"></label>
            <label class="champ">Statut<select ${lie('idees', i.id, 'statut')}>${STATUTS.map(s => opt(s, i.statut || 'idée'))}</select></label>
          </div>
          <label class="champ">Accroche<input type="text" ${lie('idees', i.id, 'accroche')} value="${i.accroche || ''}"></label>
          ${i.avis ? h`<div class="avis"><strong>Avis de l'IA</strong><p class="texte-libre">${i.avis}</p></div>` : ''}
          ${i.note ? h`<div class="avis"><strong>Gardé de la discussion</strong><p class="texte-libre">${i.note}</p></div>` : ''}
          <div class="rangee">
            <button class="btn" data-action="idee-script" data-id="${i.id}">Écrire le script</button>
            <button class="btn" data-action="idee-avis" data-id="${i.id}" ${occupe ? h`disabled` : ''}>${occupe === i.id ? 'Je lis…' : 'Donne ton avis critique'}</button>
            <button class="btn discretb" data-action="idee-suppr" data-id="${i.id}">Supprimer</button>
          </div>
        </li>`)}</ul>` : h`<p class="vide">Aucune idée ici. Note la première, même mauvaise, ou pioche un format ci-dessous.</p>`}

      <h2>Formats à adapter</h2>
      <p class="discret">${S.FORMATS.length} formats qui marchent sans IA. Prends-en un et mets ton sujet dedans.</p>
      <ul class="formats">${S.FORMATS.map((f, k) => h`
        <li><h3>${f[0]}</h3><p>${f[1]}</p><p class="discret">« ${f[2]} »</p><button class="btn" data-action="format" data-k="${k}">Ajouter à mes idées</button></li>`)}</ul>`;
    },
    apres() {
      S.$('#ajout-idee').addEventListener('submit', e => {
        e.preventDefault();
        const champ = S.$('input', e.target);
        const titre = champ.value.trim();
        if (!titre) return;
        if (!ajouter({ titre })) return;
        S.Stock.mettre('brouillons', 'idee', { titre: '' });
        filtre = 'toutes';
        S.enregistre(); S.render();
        S.$('#ajout-idee input').focus({ preventScroll: true });
      });
    }
  };

  S.actions.filtre = b => { filtre = b.dataset.v; S.render(); };
  S.actions.format = b => {
    const f = S.FORMATS[Number(b.dataset.k)];
    if (ajouter({ titre: f[0], format: f[0], accroche: f[2] })) { S.etat('Ajouté à tes idées ✓'); S.render(); }
  };

  S.actions['dix-idees'] = async () => {
    occupe = 'dix'; message = ''; S.render();
    try {
      const j = await S.IA.json(S.IA.contexte() + '\nDonne 10 idées de vidéos nouvelles, concrètes, faciles à tourner au téléphone, différentes des idées déjà notées. Si la fiche est vide, varie les sujets.\nRéponds uniquement en JSON : {"idees":[{"titre":"","format":"","accroche":""}]}');
      const { txt } = S.IA;
      const l = (Array.isArray(j.idees) ? j.idees : []).slice(0, 10).map(i => ({ titre: txt(i && i.titre, 200), format: txt(i && i.format, 100), accroche: txt(i && i.accroche, 300) })).filter(i => i.titre);
      if (!l.length) throw new Error('Aucune idée reçue. Réessaie.');
      l.forEach(ajouter);
      message = l.length + ' idées ajoutées.';
    } catch (e) { message = e.message; }
    occupe = '';
    if (S.route().nom === 'idees') S.render();
  };

  S.actions['idee-avis'] = async b => {
    const id = b.dataset.id, i = S.Stock.doc('idees', id);
    if (!i) return;
    occupe = id; message = ''; S.render();
    try {
      const rep = await S.IA.texte(S.IA.contexte() + '\nDonne ton avis critique sur cette idée de vidéo. En moins de 120 mots, sans Markdown : ce qui est faible, ce qui est bon, une version meilleure.\n<idee>\n' + String(i.titre).slice(0, 300) + '\nFormat : ' + String(i.format || '').slice(0, 100) + '\nAccroche : ' + String(i.accroche || '').slice(0, 300) + '\n</idee>');
      if (S.Stock.doc('idees', id)) S.Stock.mettre('idees', id, { avis: rep.slice(0, 3000) });
    } catch (e) { message = e.message; S.alerte(e.message); }
    occupe = '';
    if (S.route().nom === 'idees') S.render();
  };

  S.actions['idee-script'] = b => {
    const id = b.dataset.id, i = S.Stock.doc('idees', id);
    if (!i) return;
    const deja = S.Stock.liste('projets').find(p => p.ideeId === id);
    const pid = deja ? deja.id : S.Projets.creer({ titre: i.titre, ideeId: id, accroches: [i.accroche || ''] });
    if (!pid) return;
    if (!deja && (i.statut || 'idée') === 'idée') S.Stock.mettre('idees', id, { statut: 'à écrire' });
    location.hash = '#/projets/' + pid;
  };

  S.actions['idee-suppr'] = b => {
    if (!confirm('Supprimer cette idée ? C\'est définitif.')) return;
    S.Stock.supprimer('idees', b.dataset.id);
    S.render();
  };
})();
