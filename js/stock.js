// Stockage : tout reste dans ce navigateur, sous vie:marque:<collection> = { id: document }.
// Règle d'or : à chaque écriture on RELIT la collection, puis on ne change qu'un document.
(function () {
  'use strict';
  const S = window.S = window.S || {};
  const P = 'vie:marque:';
  const COLLECTIONS = ['notes', 'theme', 'idees', 'projets', 'decorticages', 'chat', 'montage', 'prefs', 'brouillons', 'tournages', 'suivi', 'boutique', 'regard'];
  const INTERDIT = ['__proto__', 'constructor', 'prototype'];
  const objet = v => !!v && typeof v === 'object' && !Array.isArray(v);

  function lireJSON(cle) {
    try { const v = localStorage.getItem(cle); return v == null ? null : JSON.parse(v); } catch { return null; }
  }
  function lire(c) {
    const o = lireJSON(P + c);
    return objet(o) ? o : {};
  }
  function ecrireBrut(cle, valeur) {
    try { localStorage.setItem(cle, JSON.stringify(valeur)); return true; }
    catch { if (S.alerte) S.alerte('Pas enregistré : stockage plein. Exporte tes données dans Réglages.'); return false; }
  }
  function ecrire(c, o) {
    // si la collection existante est illisible, on la met de côté au lieu de l'écraser
    const avant = localStorage.getItem(P + c);
    if (avant != null && !objet(lireJSON(P + c))) {
      try { localStorage.setItem('vie:_secours:' + P + c + ':' + Date.now(), avant); } catch { return false; }
    }
    const ok = ecrireBrut(P + c, o);
    if (ok) ecrireBrut('vie:_maj', Date.now());
    return ok;
  }

  const Stock = {
    COLLECTIONS,
    lire,
    id: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    doc(c, id) { const d = lire(c)[id]; return objet(d) ? d : null; },
    liste(c) { return Object.entries(lire(c)).filter(([, d]) => objet(d)).map(([id, d]) => Object.assign({}, d, { id })); },
    // modifie un document à partir de sa version la plus récente
    modifier(c, id, fn) {
      if (INTERDIT.includes(id)) return false;
      const o = lire(c);
      const d = objet(o[id]) ? o[id] : {};
      fn(d);
      d.maj = Date.now();
      o[id] = d;
      return ecrire(c, o);
    },
    mettre(c, id, champs) { return this.modifier(c, id, d => Object.assign(d, champs)); },
    creer(c, champs) { const id = this.id(); return this.mettre(c, id, Object.assign({ cree: Date.now() }, champs)) ? id : null; },
    // champ imbriqué : "plans.2.fait"
    poser(c, id, chemin, valeur) {
      const cles = String(chemin).split('.');
      if (cles.some(k => INTERDIT.includes(k))) return false;
      return this.modifier(c, id, d => {
        let x = d;
        for (let i = 0; i < cles.length - 1; i++) {
          if (!x[cles[i]] || typeof x[cles[i]] !== 'object') x[cles[i]] = /^\d+$/.test(cles[i + 1]) ? [] : {};
          x = x[cles[i]];
        }
        x[cles[cles.length - 1]] = valeur;
      });
    },
    valeur(c, id, chemin) {
      return String(chemin).split('.').reduce((x, k) => (x == null ? x : x[k]), this.doc(c, id));
    },
    supprimer(c, id) {
      const o = lire(c);
      delete o[id];
      if (!ecrire(c, o)) return false;
      const t = lireJSON('vie:_suppr');
      const s = objet(t) ? t : {};
      s[P + c + '/' + id] = Date.now();
      return ecrireBrut('vie:_suppr', s);
    }
  };

  // Réglages partagés avec « Ma vie » (même origine)
  const Reglages = {
    propre() { const r = lireJSON('vie:reglages'); return objet(r) ? r : {}; },
    cle() {
      const k = this.propre().geminiKey;
      if (k) return String(k).trim();
      const b = lireJSON('blocus-hub-v1');
      return String((b && b.settings && b.settings.geminiKey) || '').trim();
    },
    poserCle(v) {
      // on ne remplace jamais des réglages illisibles
      if (localStorage.getItem('vie:reglages') != null && !objet(lireJSON('vie:reglages'))) {
        if (S.alerte) S.alerte('Réglages de Ma vie illisibles : ouvre Ma vie pour les corriger.');
        return false;
      }
      const r = this.propre();
      r.geminiKey = String(v).trim();
      return ecrireBrut('vie:reglages', r);
    }
  };

  // ---------- export / import ----------
  const vide = v => v == null || v === '' || (Array.isArray(v) && !v.length);
  const sansDate = d => { const x = Object.assign({}, d); delete x.maj; return JSON.stringify(x, Object.keys(x).sort()); };
  const UNIQUES = ['theme', 'prefs', 'brouillons', 'notes', 'montage', 'tournages', 'suivi', 'boutique', 'regard'];

  function exporter() {
    const collections = {};
    for (const c of COLLECTIONS) collections[c] = lire(c);
    return { app: 'studio-2027', version: 1, date: new Date().toISOString(), collections };
  }

  // nettoie une valeur importée : types simples, profondeur et tailles bornées
  function propre(v, prof) {
    if (typeof v === 'string') return v.slice(0, 200000);
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (typeof v === 'boolean' || v === null) return v;
    if (prof > 5) return null;
    if (Array.isArray(v)) return v.slice(0, 500).map(x => propre(x, prof + 1));
    if (objet(v)) {
      const o = {};
      for (const k of Object.keys(v).slice(0, 200)) if (!INTERDIT.includes(k)) o[k] = propre(v[k], prof + 1);
      return o;
    }
    return null;
  }

  // Fusion : rien n'est écrasé ni effacé. Les champs vides sont complétés ;
  // si une fiche diffère, la version importée est ajoutée en copie.
  function importer(data) {
    if (!objet(data) || data.app !== 'studio-2027' || !objet(data.collections)) throw new Error('Ce fichier n\'est pas une sauvegarde du Studio.');
    const bilan = { ajoutes: 0, completes: 0, copies: 0, gardes: 0 };
    for (const c of COLLECTIONS) {
      const source = data.collections[c];
      if (!objet(source)) continue;
      for (const [id, brut] of Object.entries(source)) {
        if (!/^[\w:-]{1,80}$/.test(id) || INTERDIT.includes(id) || !objet(brut)) continue;
        const d = propre(brut, 0);
        const ici = Stock.doc(c, id);
        if (!ici) {
          if (Stock.mettre(c, id, d)) bilan.ajoutes++;
          continue;
        }
        if (sansDate(ici) === sansDate(d)) continue;
        if (UNIQUES.includes(c) || c === 'chat') {
          const manque = Object.keys(d).filter(k => k !== 'maj' && vide(ici[k]) && !vide(d[k]));
          if (manque.length) { Stock.modifier(c, id, x => manque.forEach(k => { if (vide(x[k])) x[k] = d[k]; })); bilan.completes++; }
          else bilan.gardes++;
        } else {
          const copie = (id + '-imp' + (Number(brut.maj) || 0).toString(36)).slice(0, 80);
          if (Stock.doc(c, copie)) continue;
          const x = Object.assign({}, d);
          if (typeof x.titre === 'string') x.titre = x.titre + ' (import)';
          if (Stock.mettre(c, copie, x)) bilan.copies++;
        }
      }
    }
    return bilan;
  }

  Object.assign(S, { Stock, Reglages, exporter, importer });
})();
