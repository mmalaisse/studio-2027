(function () {
  'use strict';
  const S = window.S, { h, lie, opt } = S;
  let modeles = null, injoignable = false, chercheEnCours = false;
  let flux = null; // { texte, arret }
  let message = '';

  const messages = () => S.Stock.liste('chat').sort((a, b) => a.cree - b.cree || (a.role === 'user' ? -1 : 1));

  async function chercher() {
    if (chercheEnCours) return;
    chercheEnCours = true;
    try { modeles = await S.IA.modeles(); injoignable = false; }
    catch { modeles = []; injoignable = true; }
    chercheEnCours = false;
    if (S.route().nom === 'ia') S.render();
  }
  S.Chat = { chercher };

  const aide = () => h`
    <div class="bloc aide">
      <h2>Ollama ne répond pas</h2>
      <p>Sur ton PC Windows :</p>
      <ol>
        <li>Ouvre l'application Ollama.</li>
        <li>Autorise ce site, et seulement lui : ajoute la variable d'environnement <strong>utilisateur</strong> <code>OLLAMA_ORIGINS</code> avec la valeur <code>https://mmalaisse.github.io</code>. Ne mets jamais <code>*</code>.</li>
        <li>Quitte Ollama (icône près de l'heure), puis relance-le.</li>
        <li>Installe un modèle : <code>ollama pull &lt;modèle&gt;</code></li>
        <li>Si Chrome demande l'accès au réseau local, accepte pour ce site.</li>
      </ol>
      <p>Sur téléphone, Ollama n'est pas disponible : choisis « En ligne » (Gemini).</p>
      <button class="btn" data-action="ollama-reessayer">Réessayer</button>
    </div>`;

  const bulle = m => h`<li class="bulle ${m.role === 'user' ? 'moi' : 'ia'}">
    <span class="sr">${m.role === 'user' ? 'Toi' : 'IA'} : </span>
    <p class="texte-libre">${m.texte}</p>
    ${m.role === 'user' ? '' : h`<button class="btn discretb" data-action="garder" data-id="${m.id}">Garder comme idée</button>`}
  </li>`;

  S.pages.ia = {
    titre: 'Parler à l\'IA',
    html() {
      const p = S.IA.prefs(), local = p.moteur === 'ollama';
      const brouillon = (S.Stock.doc('brouillons', 'chat') || {}).texte || '';
      const l = messages();
      return h`
      <h1>Parler à l'IA</h1>
      <fieldset class="moteurs"><legend class="sr">Moteur</legend>
        <label class="puce"><input type="radio" name="moteur" value="ollama" ${lie('prefs', 'ia', 'moteur')} ${local ? h`checked` : ''}><span>Sur mon PC</span></label>
        <label class="puce"><input type="radio" name="moteur" value="gemini" ${lie('prefs', 'ia', 'moteur')} ${local ? '' : h`checked`}><span>En ligne</span></label>
      </fieldset>
      ${local && modeles && modeles.length ? h`<label class="champ">Modèle<select ${lie('prefs', 'ia', 'modele')}>${modeles.map(m => opt(m, modeles.includes(p.modele) ? p.modele : modeles[0]))}</select></label>` : ''}
      ${local && injoignable ? aide() : ''}
      ${local && modeles && !modeles.length && !injoignable ? h`<p class="avert">Ollama tourne mais aucun modèle n'est installé : <code>ollama pull &lt;modèle&gt;</code></p>` : ''}
      <p class="discret">${local ? 'La conversation reste sur ton PC.' : 'La conversation, ta fiche et tes titres partent chez Google (Gemini).'} Elle connaît ta fiche, tes idées et tes projets.</p>
      <ul class="fil" id="fil">${l.map(bulle)}${flux ? h`<li class="bulle ia"><p class="texte-libre" id="en-cours">${flux.texte || '…'}</p></li>` : ''}</ul>
      ${!l.length && !flux ? h`<p class="vide">Raconte ce qui te passe par la tête. Par exemple : ce que tu as envie de montrer, ou ce qui te bloque.</p>` : ''}
      <p class="msg" role="status">${message}</p>
      <form id="envoi">
        <textarea rows="3" aria-label="Ton message" ${lie('brouillons', 'chat', 'texte')} placeholder="Ton message">${brouillon}</textarea>
        <div class="rangee">
          ${flux ? h`<button class="btn danger" type="button" data-action="stop">Arrêter</button>` : h`<button class="btn jaune" type="submit">Envoyer</button>`}
          ${l.length && !flux ? h`<button class="btn discretb" type="button" data-action="chat-effacer">Effacer la conversation</button>` : ''}
        </div>
      </form>`;
    },
    apres() {
      if (S.IA.prefs().moteur === 'ollama' && modeles === null) chercher();
      const f = S.$('#envoi'), t = S.$('textarea', f);
      f.addEventListener('submit', e => { e.preventDefault(); envoyer(t.value); });
      t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); envoyer(t.value); } });
    },
    champ(el, v, type) {
      if (el.dataset.f === 'moteur' && type === 'change') { message = ''; if (v === 'ollama') modeles = null; S.render(); }
    }
  };

  async function envoyer(brut) {
    const texte = brut.trim();
    if (!texte || flux) return;
    const t = Date.now();
    // le message est enregistré avant d'appeler l'IA
    if (!S.Stock.mettre('chat', S.Stock.id(), { role: 'user', texte, cree: t })) return;
    S.Stock.mettre('brouillons', 'chat', { texte: '' });
    const arret = new AbortController();
    flux = { texte: '', arret };
    message = '';
    const id = S.Stock.id();
    let dernier = 0;
    const garder = x => S.Stock.mettre('chat', id, { role: 'assistant', texte: x, cree: t + 1 });
    S.render();
    const affiche = x => {
      flux.texte = x;
      const z = S.$('#en-cours'); if (z) z.textContent = x;
      if (Date.now() - dernier > 500) { dernier = Date.now(); garder(x); }
    };
    try {
      const systeme = S.IA.STYLE + '\n' + S.IA.contexte();
      const hist = messages().filter(m => m.id !== id).slice(-20);
      let rep;
      if (S.IA.prefs().moteur === 'ollama') {
        rep = await S.IA.ollama([{ role: 'system', content: systeme }, ...hist.map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.texte }))], { flux: affiche, signal: arret.signal });
      } else {
        rep = await S.IA.gemini(hist.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.texte }] })), { systeme, signal: arret.signal });
      }
      if (rep) garder(rep); else message = 'Réponse vide. Réessaie.';
    } catch (e) {
      if (flux.texte) garder(flux.texte);
      if (e.name !== 'AbortError') {
        message = e.message;
        if (S.IA.prefs().moteur === 'ollama') chercher();
      }
    }
    flux = null;
    if (S.route().nom === 'ia') S.render();
  }

  S.actions.stop = () => { if (flux) flux.arret.abort(); };
  S.actions['ollama-reessayer'] = () => { modeles = null; injoignable = false; message = ''; chercher(); };
  S.actions.garder = b => {
    const m = S.Stock.doc('chat', b.dataset.id);
    if (!m) return;
    const ligne = String(m.texte).split('\n').map(x => x.replace(/^[#>*\-\s\d.]+/, '').replace(/\*\*/g, '').trim()).find(Boolean) || 'Idée de la discussion';
    if (S.Idees.ajouter({ titre: ligne.slice(0, 100), note: String(m.texte).slice(0, 3000) })) S.etat('Gardé dans tes idées ✓');
  };
  S.actions['chat-effacer'] = () => {
    if (!confirm('Effacer toute la conversation ? C\'est définitif.')) return;
    messages().forEach(m => S.Stock.supprimer('chat', m.id));
    S.render();
  };
})();
