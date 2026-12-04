// ───────────────────────── Préremplissage par l'adresse ─────────────────────────
// Une adresse peut porter des valeurs de départ : `…/widget.html#form=<lien>&Ville=Paris&Age=42` (fragment, la
// forme que génère l'éditeur) ou `…/widget.html?Ville=Paris#form=<lien>` (requête, la forme de Grist). Ce module ne
// fait que LIRE et VALIDER : aucun accès au DOM, aucune écriture HTML. Une valeur sort d'ici sous une forme déjà
// contrôlée pour son type (nombre, date ISO, choix existant…) ou n'en sort pas du tout ; respond.js la pose ensuite
// par `value`/`checked`/`selected` (échappées) ou par les propriétés du DOM, jamais en l'insérant dans du HTML.
//
// Qui peut être prérempli : un champ natif dont l'option Grist « Accepter la valeur depuis l'URL »
// (formAcceptFromUrl) est cochée ; une question FormPlus dont `acceptFromUrl` est vrai. Rien d'autre : une adresse
// forgée ne touche jamais une question que la personne n'a pas ouverte au préremplissage.

// Paramètres que l'hôte lit lui-même (kit : gfs, copie, language ; diag.js : access, readonly ; form : le lien du
// formulaire). Jamais pris pour une valeur de réponse, même si une colonne porte ce nom : sinon `?language=fr`
// écrirait « fr » dans une colonne « language » à l'insu de tous.
export const RESERVED_PARAMS = new Set(['form', 'gfs', 'copie', 'language', 'access', 'readonly']);

// Plafond d'une valeur lue dans l'adresse : une adresse n'est de toute façon pas un moyen d'envoyer un document.
export const PREFILL_MAX_LENGTH = 5000;

// Types de questions FormPlus qui savent se préremplir. Les pièces jointes, la signature, la carte, le classement et
// les blocs de mise en page n'ont pas de valeur simple à écrire dans une adresse.
export const PREFILLABLE_KINDS = new Set([
  'text', 'longtext', 'number', 'date', 'datetime', 'bool', 'select', 'multiselect', 'timeslot', 'scale', 'choice', 'reflist',
]);
// Types natifs de Grist qui savent se préremplir (les pièces jointes, non).
export const PREFILLABLE_NATIVE_TYPES = new Set(['Text', 'Any', 'Int', 'Numeric', 'Bool', 'Date', 'DateTime', 'Choice', 'ChoiceList', 'Ref', 'RefList']);
export function isNativePrefillable(fl) { return !!fl && fl.type !== 'Attachments'; }

// Les paramètres de l'adresse : la requête (?a=1) d'abord, puis le fragment (#form=…&a=1). Le fragment l'emporte quand
// les deux portent le même nom, et le paramètre `form` du fragment (le lien du formulaire) n'est jamais une valeur.
// Le fragment est la forme préférée : le navigateur ne le transmet jamais au serveur qui héberge la page, donc une
// adresse e-mail ou un nom préremplis n'atterrissent pas dans les journaux de cet hébergeur.
export function readPrefillParams(search, hash) {
  const out = new URLSearchParams(search || '');
  const frag = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  for (const k of new Set(frag.keys())) {
    if (k === 'form') continue;
    out.delete(k);
    frag.getAll(k).forEach(v => out.append(k, v));
  }
  return out;
}

// Valeurs d'un paramètre : exactes d'abord, puis sans tenir compte de la casse (« ville » trouve « Ville »). Les
// valeurs vides ne comptent pas. Toujours une liste (les listes de choix répètent le paramètre : ?Choix=a&Choix=b).
export function paramValues(params, name) {
  if (!params || !name || RESERVED_PARAMS.has(String(name).toLowerCase())) return [];
  let vals = params.getAll(name);
  if (!vals.length) {
    const low = String(name).toLowerCase();
    for (const k of new Set(params.keys())) {
      if (k.toLowerCase() === low) { vals = params.getAll(k); break; }
    }
  }
  return vals.map(v => String(v).slice(0, PREFILL_MAX_LENGTH)).filter(v => v !== '');
}

// ───────────────────────── Validation par type : texte brut → valeur sûre, ou null ─────────────────────────

// Texte : sans caractère de contrôle, sur une seule ligne sauf Texte long, coupé à la longueur permise.
export function coerceText(raw, { multiline = false, maxLength = 0 } = {}) {
  if (raw == null) return null;
  let s = String(raw).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '');
  if (!multiline) s = s.replace(/\n+/g, ' ');
  if (maxLength > 0) s = s.slice(0, maxLength);
  return s.trim() === '' ? null : s;
}

// Nombre : « 12 », « -3,5 » ou « 7.25 » (la virgule française est admise). Pas d'exposant, pas d'espace de milliers.
// Renvoie la valeur sous forme de chaîne, celle que prend un <input type=number>.
export function coerceNumber(raw, { integer = false } = {}) {
  if (raw == null) return null;
  const s = String(raw).trim().replace(',', '.');
  if (!(integer ? /^[+-]?\d{1,15}$/ : /^[+-]?\d{1,15}(\.\d{1,15})?$/).test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? String(n) : null;
}

// Oui/non : true/false, 1/0, oui/non, yes/no, on/off, vrai/faux (casse indifférente).
export function coerceBool(raw) {
  if (raw == null) return null;
  const s = String(raw).trim().toLowerCase();
  if (['true', '1', 'oui', 'yes', 'on', 'vrai'].includes(s)) return true;
  if (['false', '0', 'non', 'no', 'off', 'faux'].includes(s)) return false;
  return null;
}

function validIsoDate(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
// Date : AAAA-MM-JJ, jour qui existe (pas de 31 février). Jamais JJ/MM/AAAA : ambigu selon qui écrit l'adresse.
export function coerceDate(raw) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(raw ?? '').trim());
  if (!m || !validIsoDate(Number(m[1]), Number(m[2]), Number(m[3]))) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}
// Date et heure : AAAA-MM-JJTHH:MM (ou un espace à la place du T, et des secondes qui sont ignorées) : la forme d'un
// <input type=datetime-local>. Un fuseau (Z, +02:00) est refusé : le répondant ne saurait pas le lire.
export function coerceDateTime(raw) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(String(raw ?? '').trim());
  if (!m || !validIsoDate(Number(m[1]), Number(m[2]), Number(m[3])) || Number(m[4]) > 23 || Number(m[5]) > 59) return null;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`;
}

// Choix : retrouve, parmi les options réellement offertes, celle que désigne la valeur de l'adresse. `opts` :
// [{ value, label }]. D'abord le libellé exact (comme Grist), puis le libellé sans tenir compte de la casse et des
// espaces de bord, enfin la valeur technique (numéro de ligne d'une référence). Une valeur qui ne correspond à aucune
// option ne remplit rien : jamais une option inventée.
export function matchOption(raw, opts) {
  if (raw == null) return null;
  const s = String(raw);
  const list = opts || [];
  const norm = s.trim().toLowerCase();
  return list.find(o => String(o.label) === s)
    || list.find(o => String(o.label).trim().toLowerCase() === norm)
    || list.find(o => String(o.value) !== String(o.label) && String(o.value) === s.trim())
    || null;
}

// ───────────────────────── Champs natifs du formulaire Grist ─────────────────────────

// Options d'un champ natif à choix : [{ value, label }]. Choice/ChoiceList : le texte du choix ; Ref/RefList : le
// numéro de ligne (value) et le libellé affiché (label), tels que /forms/<clé>/<section> les donne.
export function nativeOptions(fl) {
  const o = fl.options || {};
  if (fl.type === 'Choice' || fl.type === 'ChoiceList') return (o.choices || []).map(c => ({ value: String(c), label: String(c) }));
  if (fl.type === 'Ref' || fl.type === 'RefList') return (fl.refValues || []).map(([rid, v]) => ({ value: String(rid), label: String(v) }));
  return [];
}

// Valeur de départ d'un champ natif, ou null. Texte → chaîne ; Nombre/Date/Date-heure → chaîne normalisée ; Oui/non →
// booléen ; Choice/Ref → la valeur de l'option ; ChoiceList/RefList → tableau de valeurs d'options.
export function nativePrefill(fl, params) {
  const o = fl.options || {};
  if (!o.formAcceptFromUrl || !isNativePrefillable(fl)) return null;
  const vals = paramValues(params, fl.colId);
  if (!vals.length) return null;
  switch (fl.type) {
    case 'Int': return coerceNumber(vals[0], { integer: true });
    case 'Numeric': return coerceNumber(vals[0]);
    case 'Bool': return coerceBool(vals[0]);
    case 'Date': return coerceDate(vals[0]);
    case 'DateTime': return coerceDateTime(vals[0]);
    case 'Choice': case 'Ref': {
      const hit = matchOption(vals[0], nativeOptions(fl));
      return hit ? hit.value : null;
    }
    case 'ChoiceList': case 'RefList': {
      const opts = nativeOptions(fl);
      const hits = vals.map(v => matchOption(v, opts)).filter(Boolean).map(h => h.value);
      return hits.length ? [...new Set(hits)] : null;
    }
    default:
      return coerceText(vals[0], { multiline: o.formTextFormat === 'multiline', maxLength: o.formTextMaximumLength > 0 ? o.formTextMaximumLength : 0 });
  }
}

// ───────────────────────── Questions FormPlus ─────────────────────────

// Nom de paramètre proposé pour une question : le libellé sans accents, en minuscules, avec des « _ ».
const accentless = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
export function sanitizeParamName(raw) {
  return accentless(raw).replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
}
// Un nom libre dans `taken` (noms déjà pris, en minuscules) et qui n'est pas un paramètre de l'hôte : ajoute _2, _3…
export function uniqueParamName(wanted, taken) {
  const used = taken instanceof Set ? taken : new Set((taken || []).map(s => String(s).toLowerCase()));
  const base = sanitizeParamName(wanted).toLowerCase() || 'question';
  let name = base, n = 1;
  while (used.has(name) || RESERVED_PARAMS.has(name)) { n += 1; name = `${base}_${n}`; }
  return name;
}

// Valeur de départ d'une question FormPlus, ou null (aucune valeur, valeur invalide, question non ouverte).
// Selon le type : { text } | { number } | { date } | { datetime } | { bool } | { value } (un choix fixe) |
// { value:'', other:'…' } (Autre…) | { values:[…], other? } (choix multiples) | { labels:[…] } (« depuis une table » :
// les options n'existent qu'après leur chargement, le rapprochement se fait alors avec matchOption).
export function questionPrefill(q, params) {
  if (!q || !q.acceptFromUrl || !PREFILLABLE_KINDS.has(q.kind)) return null;
  const vals = paramValues(params, q.urlParam);
  if (!vals.length) return null;
  const fixed = () => (q.choices || []).map(c => ({ value: String(c), label: String(c) }));
  switch (q.kind) {
    case 'text': { const v = coerceText(vals[0]); return v == null ? null : { text: v }; }
    case 'longtext': { const v = coerceText(vals[0], { multiline: true }); return v == null ? null : { text: v }; }
    case 'number': { const v = coerceNumber(vals[0]); return v == null ? null : { number: v }; }
    case 'scale': {
      const v = coerceNumber(vals[0], { integer: true });
      const min = Number.isFinite(q.scaleMin) ? q.scaleMin : 1, max = Number.isFinite(q.scaleMax) ? q.scaleMax : 5;
      return v == null || Number(v) < min || Number(v) > max ? null : { number: v };
    }
    case 'date': { const v = coerceDate(vals[0]); return v == null ? null : { date: v }; }
    case 'datetime': { const v = coerceDateTime(vals[0]); return v == null ? null : { datetime: v }; }
    case 'bool': { const v = coerceBool(vals[0]); return v == null ? null : { bool: v }; }
    case 'select': case 'timeslot': {
      const hit = matchOption(vals[0], fixed());
      if (hit) return { value: hit.value };
      const other = q.kind === 'select' && q.allowOther ? coerceText(vals[0], { maxLength: 200 }) : null;
      return other ? { value: '', other } : null;
    }
    case 'multiselect': {
      const opts = fixed();
      const values = [], unknown = [];
      vals.forEach(v => { const hit = matchOption(v, opts); if (hit) { if (!values.includes(hit.value)) values.push(hit.value); } else unknown.push(v); });
      const other = q.allowOther ? coerceText(unknown.join(', '), { maxLength: 200 }) : null;
      return values.length || other ? (other ? { values, other } : { values }) : null;
    }
    case 'choice': case 'reflist':
      return { labels: q.kind === 'choice' ? vals.slice(0, 1) : vals };
    default: return null;
  }
}

// ───────────────────────── Générateur de lien prérempli (éditeur) ─────────────────────────

// Ajoute des valeurs à l'adresse à diffuser, dans son fragment (voir readPrefillParams : le fragment n'est jamais
// transmis au serveur qui héberge la page). `entries` : [[nom, valeur], …] ; une valeur vide ou un nom absent ne
// produisent rien, un nom répété (liste de choix) produit un paramètre par valeur. Chaîne vide si pas d'adresse.
export function buildPrefilledUrl(publicUrl, entries) {
  if (!publicUrl) return '';
  const pairs = (entries || []).filter(([k, v]) => k && v != null && String(v) !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  if (!pairs.length) return publicUrl;
  return `${publicUrl}${publicUrl.includes('#') ? '&' : '#'}${pairs.join('&')}`;
}
