// Affichage : échappement automatique, routeur, champs qui s'enregistrent pendant la frappe.
(function () {
  'use strict';
  const S = window.S;

  class Sur { constructor(s) { this.s = s; } toString() { return this.s; } }
  const echapper = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rendre = v => v instanceof Sur ? v.s : Array.isArray(v) ? v.map(rendre).join('') : (v === false || v == null) ? '' : echapper(v);
  // h`...` : tout ce qui est inséré est échappé, sauf un autre h`...`
  const h = (bouts, ...vals) => new Sur(bouts.reduce((a, b, i) => a + rendre(vals[i - 1]) + b));

  // seuls les liens https sont acceptés
  function lienSur(u) {
    try { const x = new URL(String(u).trim()); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; }
  }
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const jour = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dateFr = s => { if (!/^\d{4}-\d\d-\d\d$/.test(s || '')) return ''; return new Date(s + 'T12:00:00').toLocaleDateString('fr-BE', { weekday: 'short', day: 'numeric', month: 'long' }); };
  const secondes = n => (Math.round((Number(n) || 0) * 10) / 10).toLocaleString('fr-BE') + ' s';
  const mots = t => (String(t || '').trim().match(/[^\s]+/g) || []).filter(m => /[\p{L}\p{N}]/u.test(m)).length;

  let minuteur;
  function etat(texte, erreur) {
    const e = $('#etat');
    if (!e) return;
    e.textContent = texte;
    e.classList.toggle('erreur', !!erreur);
    e.classList.add('vu');
    clearTimeout(minuteur);
    minuteur = setTimeout(() => e.classList.remove('vu'), erreur ? 6000 : 1400);
  }
  S.alerte = t => etat(t, true);
  const enregistre = () => etat('Enregistré ✓');

  async function copier(texte) {
    try { await navigator.clipboard.writeText(texte); etat('Copié ✓'); }
    catch { S.alerte('Copie impossible : sélectionne le texte à la main.'); }
  }

  // champ lié à un document : data-c, data-id, data-f
  const lie = (c, id, f) => h`data-c="${c}" data-id="${id}" data-f="${f}"`;
  const opt = (valeur, choisi, texte) => h`<option value="${valeur}"${valeur === choisi ? h` selected` : ''}>${texte == null ? valeur : texte}</option>`;

  const pages = {}, actions = {};
  let courante = { nom: '', param: '' };
  let attente = false, tape = null;

  function route() {
    const [, nom, param] = location.hash.split('/');
    return { nom: pages[nom] ? nom : 'accueil', param: param ? decodeURIComponent(param) : '' };
  }

  function render() {
    const r = route();
    const change = r.nom !== courante.nom || r.param !== courante.param;
    if (change && courante.nom && pages[courante.nom].quitter) pages[courante.nom].quitter();
    courante = r;
    attente = false;
    const zone = $('#page');
    const y = window.scrollY;
    const actif = document.activeElement;
    const garde = !change && actif && zone.contains(actif) && actif.dataset.f ? { c: actif.dataset.c, id: actif.dataset.id, f: actif.dataset.f } : null;
    zone.innerHTML = rendre(pages[r.nom].html(r.param));
    $$('[data-page]').forEach(a => { if (a.dataset.page === r.nom) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const plus = $('#bouton-plus');
    if (plus) plus.classList.toggle('actif', !['accueil', 'decortiquer', 'idees', 'projets'].includes(r.nom));
    document.title = (pages[r.nom].titre || 'Studio') + ' · Studio 2027';
    if (pages[r.nom].apres) pages[r.nom].apres(r.param);
    if (garde) {
      const el = $(`[data-c="${garde.c}"][data-id="${garde.id}"][data-f="${garde.f}"]`, zone);
      if (el) el.focus({ preventScroll: true });
    }
    window.scrollTo(0, change ? 0 : y);
  }

  const saisie = el => el && el.matches && el.matches('textarea, select, input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button])');

  // données changées ailleurs (autre onglet, sauvegarde) : on réaffiche sans gêner la frappe
  function dehors() {
    const actif = document.activeElement;
    // « en cours » = on a vraiment tapé dedans ; un champ seulement sélectionné peut être réaffiché
    const enCours = actif === tape && saisie(actif) && $('#page').contains(actif) && document.visibilityState === 'visible' && document.hasFocus();
    if (!enCours) { render(); return; }
    attente = true;
    $$('#page [data-c]').forEach(el => {
      if (el === actif) return;
      const v = S.Stock.valeur(el.dataset.c, el.dataset.id, el.dataset.f);
      if (v === undefined) return;
      if (el.type === 'checkbox') el.checked = !!v;
      else if (el.type !== 'radio') el.value = v == null ? '' : v;
    });
  }

  function surSaisie(e) {
    const el = e.target;
    tape = el;
    if (!el.dataset || !el.dataset.c) return;
    if (el.type === 'radio' && !el.checked) return;
    const v = el.type === 'checkbox' ? el.checked : el.value;
    if (S.Stock.poser(el.dataset.c, el.dataset.id, el.dataset.f, v)) {
      enregistre();
      const p = pages[courante.nom];
      if (p && p.champ) p.champ(el, v, e.type);
    }
  }

  function demarrer() {
    document.addEventListener('input', surSaisie);
    document.addEventListener('change', surSaisie);
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-action]');
      if (b && actions[b.dataset.action]) { e.preventDefault(); actions[b.dataset.action](b, e); }
    });
    document.addEventListener('focusout', () => {
      if (!attente) return;
      setTimeout(() => { if (attente && document.activeElement !== tape) render(); }, 250);
    });
    window.addEventListener('vie-maj', dehors);
    window.addEventListener('storage', e => { if (!e.key || e.key.startsWith('vie:') || e.key === 'blocus-hub-v1') dehors(); });
    window.addEventListener('hashchange', render);
    render();
  }

  Object.assign(S, { h, echapper, lienSur, $, $$, jour, dateFr, secondes, mots, etat, enregistre, copier, lie, opt, pages, actions, render, demarrer, route: () => courante });
})();
