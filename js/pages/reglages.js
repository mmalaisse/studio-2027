(function () {
  'use strict';
  const S = window.S, { h, lie, opt } = S;
  let modeles = null, message = '', cherche = false;

  async function chercher() {
    if (cherche) return;
    cherche = true;
    try { modeles = await S.IA.modeles(); } catch { modeles = []; }
    cherche = false;
    if (S.route().nom === 'reglages') S.render();
  }

  S.pages.reglages = {
    titre: 'Réglages',
    html() {
      const p = S.IA.prefs(), propre = S.Reglages.propre().geminiKey || '';
      return h`
      <h1>Réglages</h1>
      <section class="bloc">
        <h2>Clé Gemini</h2>
        <p>Gratuite, sur <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>. Elle reste dans ce navigateur et sert aussi à « Ma vie ».</p>
        <label class="champ">Clé<input type="password" id="cle" value="${propre}" autocomplete="off" spellcheck="false"></label>
        <p class="discret">${!propre && S.Reglages.cle() ? 'Une clé est déjà là (Blocus Hub). Tu n\'as rien à faire.' : ''}</p>
      </section>
      <section class="bloc">
        <h2>Moteur IA pour le texte</h2>
        <label class="champ">Moteur<select ${lie('prefs', 'ia', 'moteur')}>${opt('gemini', p.moteur, 'En ligne (Gemini)')}${opt('ollama', p.moteur, 'Sur mon PC (Ollama)')}</select></label>
        <p class="discret">La vidéo passe toujours par Gemini.</p>
        <label class="champ">Modèle local
          <input type="text" list="liste-modeles" ${lie('prefs', 'ia', 'modele')} value="${p.modele}" placeholder="Vide = le premier installé">
        </label>
        <datalist id="liste-modeles">${(modeles || []).map(m => h`<option value="${m}"></option>`)}</datalist>
        <button class="btn" data-action="voir-modeles">Voir mes modèles installés</button>
        <p>${modeles === null ? '' : modeles.length ? 'Installés : ' + modeles.join(', ') : 'Ollama ne répond pas ou n\'a aucun modèle. Les étapes sont dans « Parler à l\'IA ».'}</p>
      </section>
      <section class="bloc">
        <h2>Tes données</h2>
        <p>Tout est dans ce navigateur. Exporte de temps en temps. La clé n'est pas dans l'export, les miniatures non plus.</p>
        <div class="rangee">
          <button class="btn" data-action="exporter">Exporter (JSON)</button>
          <label class="btn fichier">Importer<input type="file" id="import" accept="application/json,.json"></label>
        </div>
        <p class="discret">Importer ajoute et complète. Rien n'est écrasé.</p>
        <p class="msg" role="status">${message}</p>
      </section>
      <section class="bloc">
        <h2>Ma vie</h2>
        <ul class="liens">
          <li><a href="https://mmalaisse.github.io/vie-hub/hub/"><strong>Ouvrir Ma vie</strong><span>L'accueil de tes apps</span></a></li>
          <li><a href="https://mmalaisse.github.io/vie-hub/sauvegarde/"><strong>Sauvegarde</strong><span>Garder tes données ailleurs</span></a></li>
        </ul>
      </section>`;
    },
    apres() {
      S.$('#cle').addEventListener('input', e => { if (S.Reglages.poserCle(e.target.value)) S.enregistre(); });
      S.$('#import').addEventListener('change', async e => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          if (f.size > 8e6) throw new Error('Fichier trop lourd.');
          let data;
          try { data = JSON.parse(await f.text()); } catch { throw new Error('Ce fichier n\'est pas du JSON valide.'); }
          const b = S.importer(data);
          message = 'Importé : ' + b.ajoutes + ' ajoutés, ' + b.completes + ' complétés, ' + b.copies + ' en copie (version différente), ' + b.gardes + ' gardés tels quels.';
        } catch (err) { message = err.message; }
        S.render();
      });
    }
  };

  S.actions['voir-modeles'] = () => { modeles = null; chercher(); };
  S.actions.exporter = () => {
    const u = URL.createObjectURL(new Blob([JSON.stringify(S.exporter(), null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = u; a.download = 'studio-2027-' + S.jour() + '.json';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 30000);
  };
})();
