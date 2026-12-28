// Analyse d'un montage, entièrement dans le navigateur (canvas + WebAudio). Rien n'est envoyé.
(function () {
  'use strict';
  const S = window.S;

  async function coupes(fichier, avance) {
    const { v, fermer } = await S.Medias.charger(fichier);
    try {
      const duree = v.duration, largeur = v.videoWidth, hauteur = v.videoHeight;
      if (duree > 600) throw new Error('Vidéo trop longue pour l\'analyse (10 minutes maximum).');
      const pas = Math.max(0.1, duree / 1500);
      const c = document.createElement('canvas'); c.width = 36; c.height = 64;
      const g = c.getContext('2d', { willReadFrequently: true });
      const ecarts = [];
      let avant = null;
      for (let i = 0, t = 0; t < duree - 0.02; t = ++i * pas) {
        await S.Medias.aller(v, t + 0.01);
        g.drawImage(v, 0, 0, 36, 64);
        const d = g.getImageData(0, 0, 36, 64).data;
        if (avant) {
          let s = 0;
          for (let k = 0; k < d.length; k += 4) s += Math.abs(d[k] - avant[k]) + Math.abs(d[k + 1] - avant[k + 1]) + Math.abs(d[k + 2] - avant[k + 2]);
          ecarts.push({ t, e: s / (36 * 64 * 3) });
        }
        avant = d;
        if (i % 10 === 0) avance(t / duree);
      }
      // une coupe = un saut net, bien plus fort que les images voisines (un panoramique reste régulier)
      const liste = [];
      ecarts.forEach((x, i) => {
        const voisins = ecarts.slice(Math.max(0, i - 5), i + 6).filter((_, k) => k !== Math.min(i, 5)).map(y => y.e).sort((a, b) => a - b);
        const median = voisins[Math.floor(voisins.length / 2)] || 0;
        if (x.e > 18 && x.e > median * 3 + 6 && (!liste.length || x.t - liste[liste.length - 1] > 0.3)) liste.push(Math.round(x.t * 10) / 10);
      });
      return { duree, largeur, hauteur, coupes: liste };
    } finally { fermer(); }
  }

  async function silences(fichier) {
    if (fichier.size > 400 * 1024 * 1024) return null;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    try {
      let son;
      try { son = await ctx.decodeAudioData(await fichier.arrayBuffer()); } catch { return null; }
      const canaux = Array.from({ length: son.numberOfChannels }, (_, i) => son.getChannelData(i));
      const n = Math.round(son.sampleRate * 0.05), liste = [];
      let debut = null;
      for (let p = 0, i = 0; p < son.length; p = ++i * n) {
        let max = 0;
        for (const d of canaux) {
          let s = 0;
          const fin = Math.min(son.length, p + n);
          for (let k = p; k < fin; k++) s += d[k] * d[k];
          max = Math.max(max, Math.sqrt(s / Math.max(1, fin - p)));
        }
        const muet = max < 0.006; // environ -44 dB
        if (muet && debut === null) debut = p;
        if (!muet && debut !== null) { liste.push([debut, p]); debut = null; }
      }
      if (debut !== null) liste.push([debut, son.length]);
      return liste.map(([a, b]) => [a / son.sampleRate, b / son.sampleRate]).filter(([a, b]) => b - a > 0.6)
        .map(([a, b]) => [Math.round(a * 10) / 10, Math.round(b * 10) / 10]);
    } finally { ctx.close(); }
  }

  function remarques(r) {
    const s = S.secondes, l = [];
    const ratio = r.largeur / r.hauteur;
    if (Math.abs(ratio - 9 / 16) > 0.02) l.push('Format ' + r.largeur + 'x' + r.hauteur + ' : ce n\'est pas du 9:16 vertical.');
    else if (r.largeur < 1080) l.push('Bon format 9:16, mais petite résolution (' + r.largeur + 'x' + r.hauteur + '). Vise 1080x1920.');
    if (r.duree > 40) l.push('La vidéo dure ' + s(r.duree) + '. Ta cible : 20 à 40 s.');
    if (r.duree < 20) l.push('La vidéo dure ' + s(r.duree) + ', sous ta cible de 20 à 40 s.');
    const bornes = [0, ...r.coupes, r.duree];
    const premier = bornes[1];
    if (premier > 3) l.push('Accroche longue : le premier changement de plan arrive à ' + s(premier) + '. Vise 3 s.');
    for (let i = 1; i < bornes.length - 1; i++) {
      const d = bornes[i + 1] - bornes[i];
      if (d > 5) l.push('Plan long de ' + s(d) + ' à partir de ' + s(bornes[i]) + '.');
    }
    if (r.silences === null) l.push('Son non analysé (pas de piste audio lisible).');
    else for (const [a, b] of r.silences) l.push('Silence de ' + s(b - a) + ' à partir de ' + s(a) + '.');
    return l;
  }

  async function analyser(fichier, avance) {
    const r = await coupes(fichier, avance);
    avance(null);
    r.silences = await silences(fichier);
    r.remarques = remarques(r);
    return r;
  }

  S.Analyse = { analyser };
})();
