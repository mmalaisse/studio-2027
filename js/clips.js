// Moteur de montage, entièrement dans le navigateur : note les plans, cale les coupes, joue et exporte. Rien n'est envoyé.
(function () {
  'use strict';
  const S = window.S;
  const L = 1080, H = 1920;
  const fichiers = new Map(); // clé du plan → fichier choisi (en mémoire seulement, jamais modifié)
  const cle = f => (f.name + '|' + f.size).slice(0, 160);
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const r1 = v => Math.round(v * 10) / 10;

  let ctxSon = null;
  const son = () => ctxSon || (ctxSon = new (window.AudioContext || window.webkitAudioContext)());

  async function decoder(blob, max = 300) {
    if (blob.size > max * 1024 * 1024) return null;
    try { return await son().decodeAudioData(await blob.arrayBuffer()); } catch { return null; }
  }
  // niveau sonore par tranches de 50 ms
  function niveaux(buf) {
    const d = buf.getChannelData(0), n = Math.round(buf.sampleRate * 0.05), l = [];
    for (let p = 0; p < d.length; p += n) { let s = 0; const fin = Math.min(d.length, p + n); for (let k = p; k < fin; k++) s += d[k] * d[k]; l.push(Math.sqrt(s / (fin - p))); }
    return l;
  }
  // passages où ça parle : au-dessus d'un seuil lié au bruit de fond, blancs courts recollés
  function paroles(buf, blanc = 0.45) {
    const l = niveaux(buf), tri = l.slice().sort((a, b) => a - b);
    const fond = tri[Math.floor(tri.length * 0.1)] || 0, fort = tri[Math.floor(tri.length * 0.95)] || 0;
    const seuil = Math.max(0.006, fond + (fort - fond) * 0.18), res = [];
    l.forEach((v, i) => {
      if (v < seuil) return;
      const a = i * 0.05, b = a + 0.05, der = res[res.length - 1];
      if (der && a - der[1] <= blanc) der[1] = b; else res.push([a, b]);
    });
    return res.filter(([a, b]) => b - a >= 0.15).map(([a, b]) => [Math.max(0, a - 0.08), Math.min(buf.duration, b + 0.12)]);
  }

  // ---------- noter un plan : lumière, netteté, stabilité ; le meilleur moment ----------
  async function noter(fichier) {
    const { v, fermer } = await S.Medias.charger(fichier);
    try {
      const duree = v.duration, c = document.createElement('canvas'), w = 72, h = Math.max(8, Math.round(72 * v.videoHeight / v.videoWidth));
      c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      const gris = () => { g.drawImage(v, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; return o; };
      const n = duree < 2 ? 2 : duree < 12 ? 5 : 8, points = [];
      for (let i = 0; i < n; i++) {
        const t = duree * (i + 0.5) / n;
        await S.Medias.aller(v, t); const a = gris();
        await S.Medias.aller(v, t + 0.12); const b = gris();
        let lum = 0, net = 0, bouge = 0;
        for (let k = 0; k < a.length; k++) { lum += a[k]; bouge += Math.abs(a[k] - b[k]); if (k % w && k >= w) net += Math.abs(a[k] - a[k - 1]) + Math.abs(a[k] - a[k - w]); }
        points.push({ t, lum: lum / a.length, net: net / a.length, bouge: bouge / a.length });
      }
      const moy = k => points.reduce((s, x) => s + x[k], 0) / points.length;
      const note = x => borne(x.net / 14, 0, 1) * 45 + (1 - borne((x.bouge - 3) / 22, 0, 1)) * 30 + (1 - Math.min(1, Math.abs(x.lum - 125) / 115)) * 25;
      const top = points.slice().sort((a, b) => note(b) - note(a))[0];
      // vignette au meilleur moment
      const vg = document.createElement('canvas'), k = 240 / Math.max(v.videoWidth, v.videoHeight);
      vg.width = Math.round(v.videoWidth * k); vg.height = Math.round(v.videoHeight * k);
      await S.Medias.aller(v, top.t); vg.getContext('2d').drawImage(v, 0, 0, vg.width, vg.height);
      const defauts = [];
      if (moy('lum') < 38) defauts.push('sombre'); if (moy('lum') > 225) defauts.push('trop clair');
      if (moy('bouge') > 20) defauts.push('ça bouge beaucoup'); if (moy('net') < 2.2) defauts.push('peut-être flou'); if (duree < 1) defauts.push('très court');
      return { duree: r1(duree), l: v.videoWidth, h: v.videoHeight, note: Math.round(points.reduce((s, x) => s + note(x), 0) / points.length), top: r1(top.t), defauts, vignette: vg.toDataURL('image/jpeg', 0.7) };
    } finally { fermer(); }
  }

  // ---------- le rythme de la musique ----------
  function tempo(buf) {
    const d = buf.getChannelData(0), n = Math.round(buf.sampleRate * 0.01), fin = Math.min(d.length, buf.sampleRate * 60), e = [];
    for (let p = 0; p + n <= fin; p += n) { let s = 0; for (let k = p; k < p + n; k++) s += d[k] * d[k]; e.push(Math.log(1e-6 + s / n)); }
    const on = e.map((v, i) => i ? Math.max(0, v - e[i - 1]) : 0), moyenne = on.reduce((a, b) => a + b, 0) / (on.length || 1), x = on.map(v => v - moyenne);
    let mieux = 0, ecart = 0;
    for (let k = 34; k <= 86; k++) { // 70 à 176 battements par minute
      let s = 0; for (let i = k; i < x.length; i++) s += x[i] * x[i - k];
      s /= x.length - k; if (s > mieux) { mieux = s; ecart = k; }
    }
    if (!ecart) return null;
    let phase = 0, fort = -Infinity;
    for (let p = 0; p < ecart; p++) { let s = 0; for (let i = p; i < on.length; i += ecart) s += on[i]; if (s > fort) { fort = s; phase = p; } }
    return { pas: ecart * 0.01, debut: phase * 0.01 };
  }

  // ---------- monter tout seul ----------
  // clips gardés, durée voulue, durées d'une vidéo décortiquée (facultatif), rythme (facultatif)
  function composer(clips, { cible = 25, modele = null, rythme = null } = {}) {
    const l = clips.filter(c => c.garde !== false && c.duree);
    if (!l.length) return clips;
    let t = 0;
    const base = borne(cible / l.length, 1, 4);
    const faits = l.map((c, i) => {
      let d = modele && modele.length ? borne(modele[i % modele.length], 0.6, 6) : base;
      if (rythme) { // la coupe tombe sur un temps
        const vise = t + d, k = Math.max(1, Math.round((vise - rythme.debut) / rythme.pas));
        const bat = rythme.debut + k * rythme.pas; if (bat - t >= 0.5) d = bat - t;
      }
      d = Math.min(d, c.duree);
      const de = borne((c.top == null ? c.duree / 2 : c.top) - d / 2, 0, c.duree - d);
      t += d;
      return Object.assign({}, c, { de: Math.round(de * 100) / 100, a: Math.round((de + d) * 100) / 100 });
    });
    return [...faits, ...clips.filter(c => c.garde === false || !c.duree)];
  }

  // sous-titres : petits groupes de mots, répartis sur les moments où la voix parle
  function sousTitres(texte, passages) {
    const mots = String(texte || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    if (!mots.length || !passages.length) return [];
    const groupes = []; let g = [];
    mots.forEach(m => { g.push(m); if (g.length >= 5 || g.join(' ').length > 24 || /[.!?…,;:]$/.test(m)) { groupes.push(g.join(' ')); g = []; } });
    if (g.length) groupes.push(g.join(' '));
    const poids = groupes.map(x => x.length + 2), somme = poids.reduce((a, b) => a + b, 0), parle = passages.reduce((s, [a, b]) => s + b - a, 0);
    const reel = x => { for (const [a, b] of passages) { if (x <= b - a) return a + x; x -= b - a; } return passages[passages.length - 1][1]; };
    let p = 0;
    return groupes.map((x, i) => { const a = reel(p / somme * parle + 0.001); p += poids[i]; return { t: x.toLowerCase().replace(/[.,;:]+$/, ''), a, b: reel(p / somme * parle) }; });
  }

  // enlève les blancs d'une voix enregistrée
  function serrer(buf) {
    const l = paroles(buf); if (!l.length) return buf;
    const sr = buf.sampleRate, n = l.reduce((s, [a, b]) => s + Math.floor((b - a) * sr), 0), o = son().createBuffer(1, Math.max(1, n), sr), d = o.getChannelData(0), src = buf.getChannelData(0), fondu = Math.round(sr * 0.008);
    let p = 0;
    for (const [a, b] of l) { const de = Math.floor(a * sr), q = Math.floor((b - a) * sr); for (let i = 0; i < q; i++) d[p + i] = (src[de + i] || 0) * Math.min(1, i / fondu, (q - i) / fondu); p += q; }
    return o;
  }

  // ---------- jouer et exporter ----------
  const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
  const typeExport = () => window.MediaRecorder ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) || '' : '';

  function lignes(g, texte, max) {
    const l = []; let x = '';
    for (const m of texte.split(' ')) { const y = x ? x + ' ' + m : m; if (x && g.measureText(y).width > max) { l.push(x); x = m; } else x = y; }
    if (x) l.push(x); return l;
  }
  function ecrit(g, texte, y, taille, W) {
    g.font = '600 ' + taille + 'px "Instrument Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const l = lignes(g, texte, W * 0.8);
    l.forEach((x, i) => { const yy = y + (i - (l.length - 1) / 2) * taille * 1.22; g.lineJoin = 'round'; g.lineWidth = taille * 0.14; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText(x, W / 2, yy); g.fillStyle = '#fff'; g.fillText(x, W / 2, yy); });
  }

  // m = { clips, accroche, titres:[{t,a,b}], voix, musique, volume, zoom, zones }
  function jouer(toile, m, { enregistrer = false, avance = () => { } } = {}) {
    const clips = m.clips.filter(c => c.garde !== false && fichiers.has(c.k) && c.a > c.de);
    if (!clips.length) return Promise.reject(new Error('Aucun plan à monter : choisis tes vidéos.'));
    const type = typeExport();
    if (enregistrer && !type) return Promise.reject(new Error('Ce navigateur ne sait pas exporter. Utilise Chrome, Edge ou un Safari récent.'));
    const total = clips.reduce((s, c) => s + c.a - c.de, 0), debuts = []; clips.reduce((s, c, i) => (debuts[i] = s, s + c.a - c.de), 0);
    const W = toile.width, HH = toile.height, g = toile.getContext('2d', { alpha: false }), ac = son(), sortie = ac.createGain(), prises = [], sources = [];
    const flux = enregistrer ? ac.createMediaStreamDestination() : null; sortie.connect(flux || ac.destination);
    let arret = null, anim = 0, verrou = null;
    const lecteurs = clips.map(() => null);
    async function preparer(i) {
      if (i >= clips.length || lecteurs[i]) return lecteurs[i];
      const c = clips[i], p = lecteurs[i] = { pret: null };
      p.pret = (async () => {
        const x = await S.Medias.charger(fichiers.get(c.k)); p.v = x.v; p.fermer = x.fermer;
        x.v.muted = false; x.v.volume = 1;
        const s = ac.createMediaElementSource(x.v), v = ac.createGain(); v.gain.value = c.son ? 1 : 0; s.connect(v); v.connect(sortie);
        await S.Medias.aller(x.v, c.de);
      })();
      return p;
    }
    const liberer = i => { const p = lecteurs[i]; if (p && !p.fini) { p.fini = true; if (p.v) { p.v.pause(); p.fermer(); } } };

    const fait = (async () => {
      await ac.resume();
      if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 800))]);
      await (await preparer(0)).pret; preparer(1);
      if (navigator.wakeLock) try { verrou = await navigator.wakeLock.request('screen'); } catch { /* facultatif */ }
      let rec = null, fini = null;
      if (enregistrer) {
        const f = toile.captureStream(30); flux.stream.getAudioTracks().forEach(t => f.addTrack(t));
        rec = new MediaRecorder(f, { mimeType: type, videoBitsPerSecond: 10e6, audioBitsPerSecond: 160e3 });
        rec.ondataavailable = e => { if (e.data.size) prises.push(e.data); };
        fini = new Promise((ok, non) => { rec.onstop = () => ok(new Blob(prises, { type: type.split(';')[0] })); rec.onerror = () => non(new Error('L\'export s\'est arrêté.')); });
      }
      const dessiner = (i, t) => {
        const p = lecteurs[i], v = p.v, c = clips[i], q = borne((t - debuts[i]) / (c.a - c.de), 0, 1);
        const e = Math.max(W / v.videoWidth, HH / v.videoHeight) * (m.zoom === false ? 1 : 1 + 0.05 * q);
        const w = v.videoWidth * e, h = v.videoHeight * e;
        g.drawImage(v, (W - w) / 2, (HH - h) / 2, w, h);
        if (m.accroche && t < 2.6) ecrit(g, m.accroche.toLowerCase(), HH * 0.24, W * 0.062, W);
        const st = (m.titres || []).find(x => t >= x.a && t < x.b); if (st) ecrit(g, st.t, HH * 0.6, W * 0.05, W);
        if (m.zones && !enregistrer) { g.fillStyle = 'rgba(255,196,0,.22)'; g.fillRect(0, 0, W, HH * 0.14); g.fillRect(0, HH * 0.65, W, HH * 0.35); g.fillRect(0, HH * 0.14, W * 0.06, HH * 0.51); g.fillRect(W * 0.94, HH * 0.14, W * 0.06, HH * 0.51); }
      };
      dessiner(0, 0);
      const t0 = ac.currentTime + 0.05;
      const lancer = (buf, gain, coupe) => { const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = buf; s.loop = !!coupe; s.connect(v); v.connect(sortie); v.gain.setValueAtTime(gain, t0); s.start(t0); s.stop(t0 + total); sources.push(s); return v; };
      if (m.voix) lancer(m.voix, 1);
      if (m.musique) {
        const bas = m.volume == null ? 0.5 : m.volume, v = lancer(m.musique, bas, true);
        // la musique baisse quand quelqu'un parle
        const parle = [...(m.passages || []), ...clips.map((c, i) => c.son ? [debuts[i], debuts[i] + c.a - c.de] : null).filter(Boolean)];
        for (const [a, b] of parle) { v.gain.setTargetAtTime(bas * 0.28, t0 + Math.max(0, a - 0.1), 0.08); v.gain.setTargetAtTime(bas, t0 + b, 0.2); }
        v.gain.setTargetAtTime(0, t0 + Math.max(0, total - 0.6), 0.18);
      }
      if (rec) rec.start(1000);
      let ici = -1;
      await new Promise((ok, non) => {
        arret = e => { cancelAnimationFrame(anim); document.removeEventListener('visibilitychange', cache); e ? non(e) : ok(); };
        const cache = () => { if (document.hidden) arret(new Error('Arrêté : garde cette page ouverte et l\'écran allumé jusqu\'à la fin.')); };
        document.addEventListener('visibilitychange', cache);
        const tour = () => {
          const t = ac.currentTime - t0;
          if (t >= total) return arret();
          let i = debuts.length - 1; while (i > 0 && debuts[i] > t) i--;
          if (i !== ici) {
            if (lecteurs[i] && lecteurs[i].v && lecteurs[i].v.readyState >= 2) {
              if (ici >= 0) liberer(ici); ici = i; lecteurs[i].v.play().catch(() => { }); const s = preparer(i + 1); if (s) s.then(p => p && p.pret && p.pret.catch(() => { }));
            } else preparer(i);
          }
          if (ici >= 0) dessiner(ici, t);
          avance(borne(t / total, 0, 1));
          anim = requestAnimationFrame(tour);
        };
        tour();
      });
      if (!rec) return null;
      rec.stop(); return await fini;
    })().finally(() => {
      cancelAnimationFrame(anim); sources.forEach(s => { try { s.stop(); } catch { /* déjà fini */ } });
      lecteurs.forEach((_, i) => liberer(i)); sortie.disconnect(); if (verrou) verrou.release().catch(() => { });
    });
    fait.stop = () => { if (arret) arret(new Error('Arrêté.')); };
    return fait;
  }

  S.Clips = { fichiers, cle, decoder, paroles, noter, tempo, composer, sousTitres, serrer, jouer, typeExport, son, L, H };
})();
