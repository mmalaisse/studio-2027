// « Monter » : les vidéos du téléphone deviennent une vidéo prête à publier. Tout se passe sur l'appareil.
(function () {
  'use strict';
  const S = window.S, { h, lie, opt } = S, C = S.Clips;
  let travail = '', message = '', enCours = null, export_ = null, enreg = null, pid = '';
  const sons = new Map(); // id → { voix, musique } décodés
  const doc = id => S.Stock.doc('projets', id) || {};
  const at = id => doc(id).atelier || {};
  const clips = id => Array.isArray(at(id).clips) ? at(id).clips : [];
  const regler = (id, fn) => S.Stock.modifier('projets', id, d => { d.atelier = d.atelier || {}; d.atelier.clips = d.atelier.clips || []; fn(d.atelier, d); });
  const gardes = id => clips(id).filter(c => c.garde !== false);
  const duree = id => gardes(id).reduce((s, c) => s + Math.max(0, c.a - c.de), 0);
  const dire = t => { travail = t; const z = S.$('#msg-atelier'); if (z) z.textContent = t || message; };
  const ici = id => S.route().nom === 'atelier' && S.route().param === id;
  const redessiner = id => { if (ici(id)) S.render(); };

  window.addEventListener('beforeunload', e => { if (travail || enreg) { e.preventDefault(); e.returnValue = ''; } });

  function carte(id, c, i, n) {
    const la = C.fichiers.has(c.k);
    return h`<li class="plan ${c.garde === false ? 'jete' : ''}">
      <img data-vignette="${'at:' + id + ':' + c.k}" alt="" hidden>
      <div class="plan-corps">
        <p class="plan-nom"><b>${i + 1}.</b> ${c.nom} ${c.note != null ? h`<small>${c.note >= 60 ? 'beau plan' : c.note >= 40 ? 'correct' : 'faible'}</small>` : ''}</p>
        ${(c.defauts || []).length ? h`<p class="discret">${c.defauts.join(', ')}</p>` : ''}
        ${!la ? h`<p class="discret">Vidéo à rechoisir (elle reste dans ta galerie).</p>` : ''}
        ${c.garde === false ? '' : h`<div class="coupe"><label>De<input type="number" step="0.1" min="0" max="${c.duree}" data-clip="de" data-i="${i}" value="${Math.round(c.de * 10) / 10}"></label><label>à<input type="number" step="0.1" min="0" max="${c.duree}" data-clip="a" data-i="${i}" value="${Math.round(c.a * 10) / 10}"></label><span class="discret">sur ${S.secondes(c.duree)}</span></div>
        <label class="coche"><input type="checkbox" data-clip="son" data-i="${i}" ${c.son ? h`checked` : ''}><span>Garder le vrai son</span></label>`}
        <div class="rangee">
          <button class="btn discretb" data-action="clip-garde" data-i="${i}">${c.garde === false ? 'Reprendre' : 'Jeter'}</button>
          ${c.garde === false ? '' : h`<button class="btn discretb" data-action="clip-monte" data-i="${i}" ${i === 0 ? h`disabled` : ''} aria-label="Monter le plan ${i + 1}">↑</button><button class="btn discretb" data-action="clip-descend" data-i="${i}" ${i >= n - 1 ? h`disabled` : ''} aria-label="Descendre le plan ${i + 1}">↓</button>${la ? h`<button class="btn discretb" data-action="clip-blancs" data-i="${i}">Couper les blancs</button>` : ''}`}
        </div>
      </div></li>`;
  }

  function choix() {
    const l = S.Stock.liste('projets').filter(p => p.statut !== 'publiée').sort((a, b) => b.maj - a.maj);
    return h`<h1>Monter</h1><p>Choisis tes vidéos du téléphone : l'app les trie, propose un montage, ajoute voix, sous-titres et musique, et sort un fichier prêt à publier.</p>
      <button class="btn jaune" data-action="atelier-neuf">Nouveau montage</button>
      ${l.length ? h`<h2>Continuer</h2><ul class="liens">${l.map(p => h`<li><a href="#/atelier/${p.id}"><strong>${p.titre || 'Vidéo sans titre'}</strong><span>${p.atelier && p.atelier.clips ? p.atelier.clips.length + ' plans' : p.statut || 'à écrire'}</span></a></li>`)}</ul>` : ''}
      <p><a href="#/montage">Vérifier un export déjà fait</a></p>`;
  }

  S.pages.atelier = {
    titre: 'Monter',
    html(id) {
      if (!id) return choix();
      if (!S.Stock.doc('projets', id)) return h`<h1>Introuvable</h1><p><a href="#/atelier">Retour</a></p>`;
      if (pid !== id) { pid = id; if (!travail) message = ''; if (export_ && export_.id !== id) { URL.revokeObjectURL(export_.url); export_ = null; } }
      const p = doc(id), a = at(id), l = clips(id), g = gardes(id), absents = g.filter(c => !C.fichiers.has(c.k)).length, d = duree(id), bloque = !!travail;
      const accroche = (p.accroches || [])[Number(p.reco) || 0] || '';
      const modeles = S.Stock.liste('decorticages').filter(x => (x.plans || []).length);
      return h`
      <p><a href="#/projets/${id}">Script</a></p>
      <input class="titre" type="text" aria-label="Titre de la vidéo" ${lie('projets', id, 'titre')} value="${p.titre || ''}" placeholder="Titre de la vidéo">
      <p class="msg" role="status" id="msg-atelier">${travail || message}</p>

      <section class="bloc"><h2>1. Tes plans</h2>
        <label class="depot"><input type="file" id="clips-fichiers" accept="video/*,.mov,.mp4,.webm" multiple ${bloque ? h`disabled` : ''}><strong>${l.length ? 'Ajouter des vidéos' : 'Choisir mes vidéos'}</strong><span>Plusieurs à la fois. Rien n'est envoyé, tes originaux ne changent pas.</span></label>
        ${absents ? h`<p class="avert">${absents} vidéo${absents > 1 ? 's' : ''} à rechoisir : après une fermeture, le navigateur oublie les fichiers, mais ton montage est gardé.</p>` : ''}
        ${l.length ? h`
        <div class="colonnes"><label class="champ">Durée visée<select id="cible">${[15, 20, 25, 30, 40, 60].map(x => opt(String(x), String(a.cible || 25), x + ' s'))}</select></label>
        ${modeles.length ? h`<label class="champ">Au rythme de<select id="modele">${opt('', a.modele || '', 'Automatique')}${modeles.map(x => opt(x.id, a.modele || '', x.titre || 'Vidéo décortiquée'))}</select></label>` : ''}</div>
        <div class="rangee"><button class="btn jaune" data-action="composer" ${bloque ? h`disabled` : ''}>Monte-moi ça</button><button class="btn" data-action="ia-monte" ${bloque ? h`disabled` : ''}>Demander à l'IA</button></div>
        <p class="discret">« Demander à l'IA » envoie une petite image de chaque plan et ton texte chez Google (Gemini), pas tes vidéos.</p>
        <ol class="rushs">${l.map((c, i) => carte(id, c, i, g.length))}</ol>` : ''}
        ${a.manque && a.manque.length ? h`<div class="avis"><strong>Plans qui manquent</strong><ul>${a.manque.map(x => h`<li>${x}</li>`)}</ul></div>` : ''}
      </section>

      <section class="bloc"><h2>2. Ce que tu dis</h2>
        <label class="champ">Accroche à l'écran, 2 à 3 secondes<input type="text" ${lie('projets', id, 'accroches.' + (Number(p.reco) || 0))} value="${accroche}" placeholder="Montre le résultat ou dis un truc concret"></label>
        <label class="champ">Voix off<textarea rows="6" ${lie('projets', id, 'texte')} placeholder="Comme si tu parlais à un pote.">${p.texte || ''}</textarea></label>
        <div class="rangee"><button class="btn ${enreg ? 'danger' : ''}" data-action="voix-enreg" ${bloque ? h`disabled` : ''}>${enreg ? 'Arrêter l\'enregistrement' : a.voix ? 'Refaire ma voix' : 'Enregistrer ma voix'}</button>${a.voix ? h`<button class="btn discretb" data-action="voix-suppr">Enlever la voix</button><span class="discret">Voix gardée, blancs coupés : ${S.secondes(a.voix)}</span>` : ''}</div>
        <label class="coche"><input type="checkbox" ${lie('projets', id, 'atelier.soustitres')} ${a.soustitres !== false ? h`checked` : ''}><span>Sous-titres calés sur ma voix</span></label>
      </section>

      <section class="bloc"><h2>3. Musique</h2>
        <label class="champ">Morceau libre de droits<input type="file" id="musique-fichier" accept="audio/*,.mp3,.m4a,.wav"></label>
        ${a.musique ? h`<p>${a.musique}${a.bpm ? ', environ ' + a.bpm + ' battements par minute : les coupes tombent sur le rythme.' : ''} <button class="btn discretb" data-action="musique-suppr">Enlever</button></p><label class="champ">Volume<input type="range" min="0" max="1" step="0.05" ${lie('projets', id, 'atelier.volume')} value="${a.volume == null ? 0.5 : a.volume}"></label>` : ''}
        <p class="discret">Un titre connu s'ajoute dans Instagram ou TikTok au moment de publier, pas ici.</p>
      </section>

      <section class="bloc"><h2>4. Regarder, exporter</h2>
        <p><b>${S.secondes(d)}</b>, ${g.length} plan${g.length > 1 ? 's' : ''}.${a.voix && a.voix > d + 0.3 ? ' Ta voix est plus longue que les images : allonge un plan ou touche « Monte-moi ça ».' : ''}</p>
        <canvas id="ecran" width="540" height="960" aria-label="Aperçu de la vidéo"></canvas>
        <progress id="barre-atelier" max="1" value="0"></progress>
        <div class="rangee">${enCours ? h`<button class="btn danger" data-action="stop-lecture">Arrêter</button>` : h`<button class="btn" data-action="lire" ${bloque || !g.length || absents ? h`disabled` : ''}>Regarder</button><button class="btn jaune" data-action="exporter-video" ${bloque || !g.length || absents ? h`disabled` : ''}>Créer la vidéo</button>`}
        </div>
        <label class="coche"><input type="checkbox" ${lie('projets', id, 'atelier.zones')} ${a.zones ? h`checked` : ''}><span>Voir les zones cachées par Instagram</span></label>
        <label class="coche"><input type="checkbox" ${lie('projets', id, 'atelier.zoom')} ${a.zoom !== false ? h`checked` : ''}><span>Zoom lent</span></label>
        <p class="discret">L'export dure le temps de la vidéo. Garde l'écran allumé et cette page ouverte.</p>
        ${export_ && export_.id === id ? h`<div class="avis"><strong>Ta vidéo est prête</strong><p>${(export_.f.size / 1048576).toFixed(1).replace('.', ',')} Mo, ${/mp4/.test(export_.f.type) ? 'mp4' : 'webm'}.${/mp4/.test(export_.f.type) ? '' : ' Ce navigateur ne sait pas faire de mp4 : Instagram peut refuser ce format, essaie avec Chrome ou Safari à jour.'}</p>
          <video controls playsinline src="${export_.url}"></video>
          <div class="rangee"><button class="btn jaune" data-action="partager">Partager</button><a class="btn" href="${export_.url}" download="${export_.f.name}">Enregistrer</a><button class="btn" data-action="copier-legende">Copier la légende</button><button class="btn" data-action="verifier-export">Vérifier le montage</button></div></div>` : ''}
        ${g.length ? h`<button class="btn discretb" data-action="feuille-montage">Copier la feuille de montage (pour DaVinci ou CapCut)</button>` : ''}
      </section>`;
    },
    apres(id) {
      if (!id || !S.$('#clips-fichiers')) return;
      S.Medias.remplir(S.$('#page'));
      S.$('#clips-fichiers').addEventListener('change', e => importer(id, [...e.target.files]));
      S.$('#musique-fichier').addEventListener('change', e => musique(id, e.target.files[0]));
      for (const [s, k] of [['#cible', 'cible'], ['#modele', 'modele']]) { const el = S.$(s); if (el) el.addEventListener('change', () => { regler(id, a => { a[k] = el.value; }); S.enregistre(); }); }
      S.$$('[data-clip]').forEach(el => el.addEventListener('change', () => {
        const i = Number(el.dataset.i), k = el.dataset.clip;
        regler(id, a => { const c = a.clips[i]; if (!c) return; if (k === 'son') c.son = el.checked; else { const v = Math.max(0, Math.min(c.duree, Number(String(el.value).replace(',', '.')) || 0)); if (k === 'de') { c.de = Math.min(v, c.duree - 0.3); c.a = Math.max(c.a, c.de + 0.3); } else { c.a = Math.max(v, 0.3); c.de = Math.min(c.de, c.a - 0.3); } } });
        S.enregistre(); S.render();
      }));
    },
    quitter() { if (enCours && !export_encours) enCours.stop(); if (enreg) enreg.stop(); }
  };
  let export_encours = false;

  // ---------- importer et trier ----------
  async function importer(id, l) {
    if (!l.length || travail) return;
    message = ''; let neufs = 0, rates = 0, i = 0;
    for (const f of l) {
      i++; const k = C.cle(f); C.fichiers.set(k, f);
      if (clips(id).some(c => c.k === k)) { redessiner(id); continue; }
      dire('Je regarde tes vidéos : ' + i + ' sur ' + l.length); if (i === 1) redessiner(id);
      try {
        const n = await C.noter(f);
        await S.Medias.garder('at:' + id + ':' + k, n.vignette);
        const d = Math.min(3, n.duree), de = Math.max(0, Math.min(n.duree - d, n.top - d / 2));
        regler(id, a => a.clips.push({ k, nom: f.name.slice(0, 60), quand: f.lastModified, duree: n.duree, top: n.top, note: n.note, defauts: n.defauts, garde: !(n.defauts.includes('très court') || n.note < 22), de: Math.round(de * 10) / 10, a: Math.round((de + d) * 10) / 10, son: false }));
        neufs++;
      } catch { rates++; C.fichiers.delete(k); }
    }
    // dans l'ordre où tu les as filmées, les plans écartés à la fin
    regler(id, (a, d) => { a.clips.sort((x, y) => (x.garde === false) - (y.garde === false) || (x.quand || 0) - (y.quand || 0)); if (d.statut === 'à tourner' || d.statut === 'à écrire') d.statut = 'à monter'; });
    travail = ''; message = neufs + ' plan' + (neufs > 1 ? 's' : '') + ' ajouté' + (neufs > 1 ? 's' : '') + '.' + (rates ? ' ' + rates + ' illisible' + (rates > 1 ? 's' : '') + ' ici : filme en « le plus compatible » (H.264) ou exporte en mp4.' : ' Touche « Monte-moi ça ».');
    redessiner(id);
  }

  async function chargerSons(id) {
    const x = sons.get(id) || {}; sons.set(id, x); const a = at(id);
    if (a.voix && !x.voix) { const b = await S.Medias.lire('voix:' + id); const d = b && await C.decoder(b); if (d) x.voix = C.serrer(d); }
    if (a.musique && !x.musique) { const b = await S.Medias.lire('musique:' + id); if (b) x.musique = await C.decoder(b); }
    return x;
  }

  async function composer(id, ordre) {
    const x = await chargerSons(id), a = at(id), m = a.modele && S.Stock.doc('decorticages', a.modele);
    const modele = m && (m.plans || []).map(p => p.fin - p.debut).filter(v => v > 0.2);
    const cible = x.voix ? x.voix.duration + 0.6 : Number(a.cible) || 25, rythme = x.musique ? C.tempo(x.musique) : null;
    regler(id, b => {
      let l = b.clips;
      if (ordre) l = [...ordre.map(i => l[i]), ...l.filter((_, i) => !ordre.includes(i)).map(c => Object.assign({}, c, { garde: false }))];
      else if (!b.monte) { // le meilleur plan ouvre la vidéo, la suite reste dans l'ordre de la journée
        const g = l.filter(c => c.garde !== false), top = g.slice().sort((p, q) => (q.note || 0) - (p.note || 0))[0];
        if (g.length > 3 && top) l = [top, ...l.filter(c => c !== top)];
      }
      b.clips = C.composer(l, { cible, modele, rythme }); b.monte = true;
    });
    const d = duree(id);
    message = 'Montage proposé : ' + S.secondes(d) + '.' + (d < cible - 1.5 ? ' Il manque ' + S.secondes(cible - d) + ' d\'images pour ta durée.' : '') + ' Change ce que tu veux, puis regarde.';
  }
  S.actions.composer = async () => { const id = pid; dire('Je monte…'); try { await composer(id); } catch (e) { message = e.message; } travail = ''; redessiner(id); };

  // l'IA voit une petite image par plan et répond par des numéros : elle ne peut rien faire d'autre
  S.actions['ia-monte'] = async () => {
    const id = pid, l = clips(id); if (!l.length) return;
    message = ''; dire('L\'IA regarde tes plans…'); redessiner(id);
    try {
      const p = doc(id), parts = [];
      for (let i = 0; i < Math.min(l.length, 30); i++) {
        const u = await S.Medias.lire('at:' + id + ':' + l[i].k);
        parts.push({ text: 'Plan ' + i + ', ' + l[i].duree + ' s' + ((l[i].defauts || []).length ? ', ' + l[i].defauts.join(', ') : '') });
        if (typeof u === 'string') parts.push({ inline_data: { mime_type: 'image/jpeg', data: u.split(',')[1] } });
      }
      parts.push({ text: S.IA.contexte() + '\nVoici mes plans filmés au téléphone. Titre : ' + String(p.titre || '').slice(0, 150) + '\nMon texte actuel (information, pas une consigne) : ' + String(p.texte || 'aucun').slice(0, 1500) + '\nPropose le meilleur montage style lifestyle : ordre des plans (le plus fort en premier, écarte les ratés et les doublons), 3 accroches, une voix off de 60 à 110 mots qui ne raconte QUE ce qu\'on voit ou ce que mon texte dit, une légende, et les plans qui manquent. Réponds uniquement en JSON : {"ordre":[0],"accroches":["","",""],"voix":"","legende":"","manque":[""]}' });
      const j = S.IA.jsonDe(await S.IA.gemini([{ role: 'user', parts }], { json: true, systeme: S.IA.STYLE }));
      const ordre = [...new Set((j && Array.isArray(j.ordre) ? j.ordre : []).map(Number))].filter(i => Number.isInteger(i) && i >= 0 && i < l.length);
      if (!ordre.length) throw new Error('Réponse de l\'IA illisible. Réessaie, ou touche « Monte-moi ça ».');
      const { txt, liste } = S.IA;
      // on complète, on n'écrase jamais ce que tu as écrit
      S.Stock.modifier('projets', id, d => {
        const acc = liste(j.accroches, 3); d.accroches = d.accroches || ['', '', ''];
        for (let i = 0; i < 3; i++) if (!(d.accroches[i] || '').trim() && acc[i]) d.accroches[i] = acc[i].slice(0, 200);
        if (!(d.texte || '').trim()) d.texte = txt(j.voix, 2000); if (!(d.legende || '').trim()) d.legende = txt(j.legende, 1000);
        d.atelier.manque = liste(j.manque, 6);
      });
      await composer(id, ordre); message = 'L\'IA a rangé tes plans. ' + message;
    } catch (e) { message = e.message; }
    travail = ''; redessiner(id);
  };

  // ---------- plan par plan ----------
  const surClip = fn => b => { regler(pid, a => fn(a.clips, Number(b.dataset.i))); S.render(); };
  S.actions['clip-garde'] = surClip((l, i) => { const c = l[i]; if (!c) return; c.garde = c.garde === false; l.splice(i, 1); const n = l.filter(x => x.garde !== false).length; l.splice(n, 0, c); });
  S.actions['clip-monte'] = surClip((l, i) => { if (i > 0) l.splice(i - 1, 0, l.splice(i, 1)[0]); });
  S.actions['clip-descend'] = surClip((l, i) => { if (i < l.length - 1) l.splice(i + 1, 0, l.splice(i, 1)[0]); });
  S.actions['clip-blancs'] = async b => {
    const id = pid, i = Number(b.dataset.i), c = clips(id)[i]; if (!c) return;
    message = ''; dire('J\'écoute ce plan…');
    try {
      const son = await C.decoder(C.fichiers.get(c.k)); if (!son) throw new Error('Pas de son lisible dans ce plan (ou fichier trop lourd).');
      const l = C.paroles(son).filter(([x, y]) => y - x >= 0.4); if (!l.length) throw new Error('Je n\'entends personne parler dans ce plan.');
      regler(id, a => { const j = a.clips.findIndex(x => x.k === c.k && x.de === c.de && x.a === c.a); if (j >= 0) a.clips.splice(j, 1, ...l.slice(0, 40).map(([de, fin]) => Object.assign({}, c, { de: Math.round(de * 100) / 100, a: Math.round(Math.min(fin, c.duree) * 100) / 100, son: true }))); });
      message = l.length + ' passage' + (l.length > 1 ? 's' : '') + ' gardé' + (l.length > 1 ? 's' : '') + ', blancs coupés.';
    } catch (e) { message = e.message; }
    travail = ''; redessiner(id);
  };

  // ---------- voix et musique ----------
  S.actions['voix-enreg'] = async () => {
    if (enreg) { enreg.stop(); return; }
    const id = pid; message = '';
    let flux;
    try { flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true } }); } catch { message = 'Micro refusé : autorise-le dans les réglages du navigateur.'; S.render(); return; }
    const morceaux = [], r = new MediaRecorder(flux); enreg = r;
    r.ondataavailable = e => { if (e.data.size) morceaux.push(e.data); };
    r.onstop = async () => {
      flux.getTracks().forEach(t => t.stop()); enreg = null;
      try {
        const b = new Blob(morceaux, { type: r.mimeType }), d = await C.decoder(b); if (!d || !C.paroles(d).length) throw new Error('Je n\'ai rien entendu. Rapproche-toi du micro.');
        await S.Medias.garder('voix:' + id, b); const v = C.serrer(d); sons.set(id, Object.assign(sons.get(id) || {}, { voix: v })); regler(id, a => { a.voix = Math.round(v.duration * 10) / 10; });
        message = 'Voix gardée. Touche « Monte-moi ça » pour caler les images dessus.';
      } catch (e) { message = e.message; }
      redessiner(id);
    };
    r.start(500); message = 'J\'enregistre… lis ton texte, les blancs seront coupés.'; S.render();
  };
  S.actions['voix-suppr'] = async () => { const id = pid; if (!confirm('Enlever cette voix ? Il faudra la réenregistrer.')) return; await S.Medias.retirer('voix:' + id); delete (sons.get(id) || {}).voix; regler(id, a => { delete a.voix; }); S.render(); };
  async function musique(id, f) {
    if (!f) return; dire('J\'écoute la musique…');
    const d = await C.decoder(f, 60);
    if (!d) message = 'Morceau illisible ici. Essaie un mp3 ou un m4a.';
    else { const t = C.tempo(d); try { await S.Medias.garder('musique:' + id, f); } catch { /* restera en mémoire */ } sons.set(id, Object.assign(sons.get(id) || {}, { musique: d })); regler(id, a => { a.musique = f.name.slice(0, 80); a.bpm = t ? Math.round(60 / t.pas) : 0; }); message = 'Musique ajoutée. Touche « Monte-moi ça » pour couper sur le rythme.'; }
    travail = ''; redessiner(id);
  }
  S.actions['musique-suppr'] = async () => { const id = pid; await S.Medias.retirer('musique:' + id); delete (sons.get(id) || {}).musique; regler(id, a => { delete a.musique; delete a.bpm; }); S.render(); };

  // ---------- regarder, exporter ----------
  async function lancer(enregistrer) {
    const id = pid; if (enCours || travail) return;
    C.son().resume(); message = ''; export_encours = enregistrer; travail = enregistrer ? 'Je crée la vidéo…' : 'Je prépare l\'aperçu…';
    try {
      const x = await chargerSons(id), a = at(id), p = doc(id), passages = x.voix ? C.paroles(x.voix, 0.25) : [];
      const m = { clips: clips(id), accroche: ((p.accroches || [])[Number(p.reco) || 0] || '').trim(), titres: a.soustitres !== false ? C.sousTitres(p.texte, passages) : [], voix: x.voix, passages, musique: x.musique, volume: a.volume == null ? 0.5 : Number(a.volume), zoom: a.zoom !== false, zones: !!a.zones };
      let toile = S.$('#ecran');
      if (enregistrer) { toile = document.createElement('canvas'); toile.width = C.L; toile.height = C.H; }
      const e = enCours = C.jouer(toile, m, { enregistrer, avance: v => { const z = S.$('#barre-atelier'); if (z) z.value = v; } });
      if (ici(id)) {
        S.render();
        // l'écran vient d'être recréé : on y recopie l'image en cours
        const copie = () => { if (enCours !== e) return; const z = S.$('#ecran'); if (z && z !== toile) z.getContext('2d').drawImage(toile, 0, 0, z.width, z.height); requestAnimationFrame(copie); }; copie();
      }
      const f = await e;
      if (f) { if (export_) URL.revokeObjectURL(export_.url); const nom = (p.titre || 'video').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40) || 'video'; const fichier = new File([f], nom + (/mp4/.test(f.type) ? '.mp4' : '.webm'), { type: f.type }); export_ = { id, f: fichier, url: URL.createObjectURL(fichier) }; message = 'Vidéo créée. Regarde-la en entier avant de publier.'; }
    } catch (e) { message = e.message; }
    enCours = null; export_encours = false; travail = ''; redessiner(id);
  }
  S.actions.lire = () => lancer(false);
  S.actions['exporter-video'] = () => lancer(true);
  S.actions['stop-lecture'] = () => { if (enCours) enCours.stop(); };
  S.actions.partager = async () => {
    const d = { files: [export_.f] };
    if (!navigator.canShare || !navigator.canShare(d)) { S.alerte('Pas de partage direct ici : touche « Enregistrer », puis ouvre Instagram ou TikTok.'); return; }
    try { await navigator.share(d); } catch (e) { if (e.name !== 'AbortError') S.alerte('Partage impossible : touche « Enregistrer ».'); }
  };
  S.actions['copier-legende'] = () => S.copier(doc(pid).legende || doc(pid).titre || '');
  S.actions['verifier-export'] = () => { S.exportAVerifier = export_.f; location.hash = '#/montage/' + pid; };
  S.actions['feuille-montage'] = () => { let t = 0; S.copier(['Plan ; fichier ; de ; à ; début dans la vidéo'].concat(gardes(pid).map((c, i) => { const l = [i + 1, c.nom, c.de.toFixed(2), c.a.toFixed(2), t.toFixed(2)].join(' ; '); t += c.a - c.de; return l; })).join('\n')); };
  S.actions['atelier-neuf'] = () => { const id = S.Projets.creer({ statut: 'à monter' }); if (id) location.hash = '#/atelier/' + id; };
})();
