import { $, esc } from './dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { state } from './state.js';
import { fetchNativeForm } from './grist-meta.js';
import { layoutOrder } from './respond.js';
import { diag } from './diag.js';
import { grey } from './ui.js';
import { PREFILLABLE_KINDS, isNativePrefillable, nativeOptions, buildPrefilledUrl } from './prefill.js';

// ───────────────────────── Générateur de lien prérempli (onglet Paramètres) ─────────────────────────
// Comme « Obtenir un lien prérempli » de Google Forms : la personne remplit les réponses qu'elle veut, l'adresse à
// diffuser se complète toute seule (prefill.js, buildPrefilledUrl). Rien n'est enregistré : ces valeurs ne vivent que
// dans l'adresse copiée. Ne propose que les champs ouverts au préremplissage (case « Peut être prérempli par le lien »
// pour une question FormPlus, option Grist « Accepter la valeur depuis l'URL » pour un champ natif).

// Noms de paramètres des champs natifs ouverts au préremplissage, en minuscules : la case d'une question n'en propose
// jamais un déjà pris (voir takenParamNames). Alimenté à chaque lecture du formulaire natif.
let knownNativeParams = new Set();
export function setKnownNativeParams(names) { knownNativeParams = new Set((names || []).map(n => String(n).toLowerCase())); }
export function markNativeParam(name, on) {
  const n = String(name).toLowerCase();
  if (on) knownNativeParams.add(n); else knownNativeParams.delete(n);
}
// Noms déjà pris, pour la question `excludeId` (la question en cours de réglage ne se compte pas contre elle-même).
export function takenParamNames(excludeId) {
  const out = new Set(knownNativeParams);
  (state.cfgQuestions || []).forEach(q => { if (q.id !== excludeId && q.urlParam) out.add(String(q.urlParam).toLowerCase()); });
  return out;
}

// ─── Description des champs proposés (fonctions pures, testées seules) ───
// { param, label, hidden, type, options?, source?, min?, max? } ; type : text | longtext | number | integer | scale | date |
// datetime | bool | single | multi. `options` : les libellés proposés (c'est le libellé que l'adresse porte, comme chez Grist) ;
// `source` : { table, col }, les libellés d'un choix « depuis une table », lus plus tard.
export function descriptorOfQuestion(q) {
  if (!q || !q.acceptFromUrl || !q.urlParam || !PREFILLABLE_KINDS.has(q.kind)) return null;
  const base = { param: q.urlParam, label: q.label || q.urlParam, hidden: !!q.urlHidden };
  const fixed = () => (q.choices || []).map(String);
  switch (q.kind) {
    case 'scale': return { ...base, type: 'scale', min: Number.isFinite(q.scaleMin) ? q.scaleMin : 1, max: Number.isFinite(q.scaleMax) ? q.scaleMax : 5 };
    case 'select': case 'timeslot': return { ...base, type: 'single', options: fixed() };
    case 'multiselect': return { ...base, type: 'multi', options: fixed() };
    case 'choice': return { ...base, type: 'single', source: { table: q.sourceTable, col: q.sourceCol } };
    case 'reflist': return { ...base, type: 'multi', source: { table: q.sourceTable, col: q.sourceCol } };
    default: return { ...base, type: q.kind }; // text, longtext, number, date, datetime, bool
  }
}
export function descriptorOfNative(fl) {
  const o = (fl && fl.options) || {};
  if (!fl || !o.formAcceptFromUrl || !isNativePrefillable(fl)) return null;
  const base = { param: fl.colId, label: fl.question || fl.colId, hidden: !!o.formIsHidden };
  const labels = () => nativeOptions(fl).map(x => x.label);
  switch (fl.type) {
    case 'Int': return { ...base, type: 'integer' };
    case 'Numeric': return { ...base, type: 'number' };
    case 'Bool': return { ...base, type: 'bool' };
    case 'Date': return { ...base, type: 'date' };
    case 'DateTime': return { ...base, type: 'datetime' };
    case 'Choice': case 'Ref': return { ...base, type: 'single', options: labels() };
    case 'ChoiceList': case 'RefList': return { ...base, type: 'multi', options: labels() };
    default: return { ...base, type: o.formTextFormat === 'multiline' ? 'longtext' : 'text' };
  }
}

// ─── Rendu ───
let natives = [];       // [{ id, desc }] : champs natifs ouverts au préremplissage, lus dans le formulaire (asynchrone)
let renderedSig = '';   // ce qui est affiché : un enregistrement qui ne change rien ne réinitialise jamais les valeurs tapées

function controlHtml(d, i) {
  const id = `prefill-c-${i}`;
  switch (d.type) {
    case 'longtext': return `<textarea id="${id}" rows="2"></textarea>`;
    case 'number': return `<input id="${id}" type="number" step="any">`;
    case 'integer': return `<input id="${id}" type="number" step="1">`;
    case 'scale': return `<input id="${id}" type="number" step="1" min="${esc(d.min)}" max="${esc(d.max)}">`;
    case 'date': return `<input id="${id}" type="date">`;
    case 'datetime': return `<input id="${id}" type="datetime-local">`;
    case 'bool': return `<select id="${id}"><option value="">${esc(I18n.t('form.prefill.blank'))}</option><option value="true">${esc(I18n.t('form.prefill.yes'))}</option><option value="false">${esc(I18n.t('form.prefill.no'))}</option></select>`;
    case 'single': return `<select id="${id}"><option value="">${esc(I18n.t('form.prefill.blank'))}</option>${(d.options || []).map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}</select>`;
    case 'multi': return `<div class="prefill-multi" id="${id}">${(d.options || []).map(o => `<label class="checkbox-row"><input type="checkbox" value="${esc(o)}"><span>${esc(o)}</span></label>`).join('')}</div>`;
    default: return `<input id="${id}" type="text" autocomplete="off">`;
  }
}

// Les libellés d'un choix « depuis une table » : lus dans la table source, comme le fait le formulaire du répondant.
async function loadSourceLabels(source) {
  const data = await grist.docApi.fetchTable(source.table);
  const ids = data.id || [], raw = data[source.col] || [];
  return ids.map((rid, i) => (raw[i] !== undefined && raw[i] !== null && raw[i] !== '') ? String(raw[i]) : `#${rid}`);
}

// Entrées [nom, valeur] de l'adresse, d'après ce que la personne a rempli.
function collectEntries(host) {
  const entries = [];
  host.querySelectorAll('.prefill-row').forEach(row => {
    const param = row.dataset.param;
    if (row.dataset.type === 'multi') row.querySelectorAll('input:checked').forEach(c => entries.push([param, c.value]));
    else { const el = row.querySelector('input, select, textarea'); if (el && el.value !== '') entries.push([param, el.value]); }
  });
  return entries;
}

function updateResult() {
  const host = $('prefill-builder');
  const base = state.options?.publicUrl || '';
  const url = buildPrefilledUrl(base, collectEntries(host));
  $('prefill-url').textContent = url;
  ['prefill-copy', 'prefill-open'].forEach(id => grey($(id), base ? '' : I18n.t('form.settings.needPublished')));
}

function renderPrefillBuilder() {
  const host = $('prefill-builder');
  if (!host) return;
  const imported = new Set((state.cfgQuestions || []).map(q => q.importedFrom).filter(x => x != null).map(String));
  const descs = [
    ...natives.filter(n => !imported.has(String(n.id))).map(n => n.desc),
    ...(state.cfgQuestions || []).map(descriptorOfQuestion).filter(Boolean),
  ];
  const base = state.options?.publicUrl || '';
  const sig = JSON.stringify([base, descs]);
  if (sig === renderedSig) return;
  renderedSig = sig;

  $('prefill-empty').classList.toggle('hidden', descs.length > 0);
  $('prefill-result').classList.toggle('hidden', descs.length === 0);
  host.innerHTML = base || !descs.length ? '' : `<p class="muted">${esc(I18n.t('form.prefill.noAddress'))}</p>`;
  if (!descs.length) return;
  host.insertAdjacentHTML('beforeend', descs.map((d, i) => `<div class="prefill-row" data-param="${esc(d.param)}" data-type="${d.type}" data-index="${i}">
      <label class="qf-field-label" for="prefill-c-${i}">${esc(d.label)}${d.hidden ? ` <span class="muted">(${esc(I18n.t('form.prefill.hiddenTag'))})</span>` : ''} <code>${esc(d.param)}</code></label>
      ${controlHtml(d, i)}
    </div>`).join(''));
  host.querySelectorAll('.prefill-row').forEach(row => {
    ['input', 'change'].forEach(evt => row.addEventListener(evt, updateResult));
  });
  updateResult();

  // Choix « depuis une table » : les libellés arrivent après coup. Sans eux (table illisible), une saisie libre du libellé.
  descs.forEach(async (d, i) => {
    if (!d.source) return;
    const row = host.querySelector(`.prefill-row[data-index="${i}"]`);
    if (!row) return;
    try {
      const labels = [...new Set(await loadSourceLabels(d.source))];
      const holder = row.querySelector('select, .prefill-multi');
      if (!holder) return;
      if (d.type === 'multi') holder.innerHTML = labels.map(o => `<label class="checkbox-row"><input type="checkbox" value="${esc(o)}"><span>${esc(o)}</span></label>`).join('');
      else holder.insertAdjacentHTML('beforeend', labels.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join(''));
    } catch (e) {
      diag({ event: 'prefill-source-failed', param: d.param, message: e.message });
      row.querySelector('select, .prefill-multi')?.replaceWith(Object.assign(document.createElement('input'), { type: 'text', id: `prefill-c-${i}`, autocomplete: 'off' }));
      row.insertAdjacentHTML('beforeend', `<p class="muted">${esc(I18n.t('form.prefill.loadFailed', { label: d.label }))}</p>`);
    }
  });
}

async function readNatives() {
  if (state.currentLink?.vsId == null) return [];
  try {
    const form = await fetchNativeForm(state.currentLink.vsId, state.currentLink);
    const all = layoutOrder(form).map(id => [id, form.formFieldsById[id]]).filter(([, fl]) => fl);
    setKnownNativeParams(all.filter(([, fl]) => (fl.options || {}).formAcceptFromUrl && isNativePrefillable(fl)).map(([, fl]) => fl.colId));
    return all.map(([id, fl]) => ({ id, desc: descriptorOfNative(fl) })).filter(n => n.desc);
  } catch (e) {
    diag({ event: 'prefill-natives-failed', message: e.message });
    return [];
  }
}

// À l'ouverture de l'onglet Paramètres et après un réglage d'un champ natif : relit le formulaire natif puis redessine.
export async function loadPrefillBuilder() {
  natives = await readNatives();
  renderPrefillBuilder();
}
// Après un enregistrement (une question vient de changer) : redessine sans relire le formulaire natif, et seulement si
// l'onglet est visible et que la liste des champs a changé.
export function refreshPrefillBuilder() {
  if (!$('tab-settings') || $('tab-settings').classList.contains('hidden')) return;
  renderPrefillBuilder();
}

$('prefill-copy')?.addEventListener('click', async () => {
  const btn = $('prefill-copy');
  try {
    await navigator.clipboard.writeText($('prefill-url').textContent);
    btn.textContent = I18n.t('form.prefill.copiedBtn');
    setTimeout(() => { btn.textContent = I18n.t('form.prefill.copyBtn'); }, 1500);
  } catch (e) { diag({ event: 'prefill-copy-failed', message: e.message }); }
});
$('prefill-open')?.addEventListener('click', () => window.open($('prefill-url').textContent, '_blank', 'noopener'));
