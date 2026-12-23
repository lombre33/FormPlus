import { I18n } from '../../kit/js/i18n.js';
import './strings.js'; // enregistre form.* avant tout usage de I18n.t() (voir strings.js)

// Les erreurs de réseau et de Grist, en mots (audit d'interface du 23 déc 2026 : « Failed to fetch » et « HTTP 404 » sortaient bruts à l'écran).
// `httpError` : l'erreur d'une réponse refusée, qui garde son code (`status`) à côté du texte technique, que seul le diagnostic montre.
// `plainError` : la phrase à montrer à la personne pour n'importe quelle erreur d'un appel `fetch` ; une erreur qui n'en est pas une garde son texte.
export function httpError(status, detail = '') {
  const e = new Error(`HTTP ${status}${detail ? ` ${detail}` : ''}`);
  e.status = Number(status);
  return e;
}

const NETWORK = /failed to fetch|networkerror|load failed|network request failed|the network connection was lost/i;

export function plainError(e) {
  const message = String((e && e.message) || e || '');
  let status = e && Number.isFinite(Number(e.status)) ? Number(e.status) : NaN;
  if (!Number.isFinite(status)) { const m = /^HTTP (\d{3})\b/.exec(message); if (m) status = Number(m[1]); }
  if (Number.isFinite(status)) {
    if (status === 404 || status === 410) return I18n.t('form.err.notFound');
    if (status === 401 || status === 403) return I18n.t('form.err.denied');
    if (status >= 500) return I18n.t('form.err.server');
    return I18n.t('form.err.other', { status });
  }
  if (NETWORK.test(message)) return I18n.t('form.err.network');
  return message;
}
