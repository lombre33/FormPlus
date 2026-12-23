// Code QR de l'adresse publique (onglet « Paramètres ») : `qrcode-generator` 2.0.4 (Kazuhiko Arase,
// licence MIT), la bibliothèque de la suite (consigne GFS 049, règle 19 (d) du guide des apps ;
// décision du porteur du 23/12/2026 : « Celle de la suite, mise à jour »). Elle remplace
// `poc/qrcode.js` (qrcodejs, sans version), retiré.
//
// Chargée chez le CDN de la suite, comme Leaflet, et jamais copiée dans le dépôt : le script n'est
// posé qu'au premier affichage du code QR (règle 9), plus au chargement de la page. La politique de
// sécurité de poc/widget.html nomme CETTE adresse exacte dans script-src (jamais cdn.jsdelivr.net
// entier, règle S4) ; changer de version, c'est changer ici ET dans cette politique.
export const QR_CDN_URL = 'https://cdn.jsdelivr.net/npm/qrcode-generator@2.0.4/dist/qrcode.js';
// Empreinte SRI (règle S5) : celle que GFS a calculée le 23/12/2026 sur dist/qrcode.js du paquet npm
// (56 694 octets), refaite à l'identique le même jour sur ce que jsDelivr sert pour la version exacte.
export const QR_CDN_INTEGRITY = 'sha384-e9EFD6BGC90bkW9aDV5xbbBfzwN7G8YImHao2lfLVKV/hPB0E0go+H3I64h7oHtA';

// Mêmes réglages qu'avec qrcodejs : correction d'erreur M, environ 220 px, PNG au téléchargement.
export const QR_SIZE = 220;
export const QR_ERROR_LEVEL = 'M';
// Bord blanc autour du code, en modules : 4, le minimum de la norme, pour que le PNG téléchargé se
// lise aussi posé sur un fond sombre ou imprimé sans marge.
export const QR_QUIET_ZONE = 4;

// L'élément <script> du CDN, sans le poser dans la page (testable hors ligne : la suite #test
// n'appelle jamais le réseau).
export function qrScriptElement() {
  const script = document.createElement('script');
  script.src = QR_CDN_URL;
  script.integrity = QR_CDN_INTEGRITY; script.crossOrigin = 'anonymous'; // règle S5 : empreinte vérifiée par le navigateur
  return script;
}

// Charge la bibliothèque une seule fois (même appelée deux fois pendant le chargement). Un échec
// (réseau coupé, adresse bloquée, empreinte refusée) n'est PAS mémorisé : le clic suivant réessaie.
let pending = null;
export function loadQrLibrary() {
  if (typeof window.qrcode === 'function') return Promise.resolve(window.qrcode);
  if (!pending) {
    const loading = new Promise((resolve, reject) => {
      const script = qrScriptElement();
      script.onload = () => {
        if (typeof window.qrcode === 'function') resolve(window.qrcode);
        else { script.remove(); reject(new Error('qrcode-generator chargé, mais sans fonction qrcode')); }
      };
      script.onerror = () => { script.remove(); reject(new Error('Impossible de charger qrcode-generator depuis le CDN')); };
      document.head.appendChild(script);
    });
    pending = loading;
    const forget = () => { if (pending === loading) pending = null; };
    loading.then(forget, forget);
  }
  return pending;
}

// Dessine le code de `text` sur un <canvas> de `size` × `size` (blanc, bord de QR_QUIET_ZONE modules,
// modules noirs en carrés entiers de la même taille, le code centré) et le rend. Les couleurs sont
// celles du produit que l'app fabrique (comme un PDF), jamais celles de l'ambiance : noir pur sur
// blanc pur, pour rester lisible quel que soit le thème.
// La bibliothèque donne le code, pas l'image : `isDark(ligne, colonne)` ; ligne = y, colonne = x.
export function drawQr(qrcode, text, size = QR_SIZE) {
  // qrcodejs encodait en UTF-8 ; la bibliothèque encode par défaut chaque caractère sur un octet.
  if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const qr = qrcode(0, QR_ERROR_LEVEL); // 0 : la plus petite version qui contient le texte
  qr.addData(text);
  qr.make();
  const modules = qr.getModuleCount();
  const cell = Math.max(1, Math.floor(size / (modules + 2 * QR_QUIET_ZONE)));
  const side = Math.max(size, (modules + 2 * QR_QUIET_ZONE) * cell);
  const origin = Math.floor((side - modules * cell) / 2);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  canvas.setAttribute('role', 'img');
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, side, side);
  ctx.fillStyle = '#000000';
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      if (qr.isDark(row, col)) ctx.fillRect(origin + col * cell, origin + row * cell, cell, cell);
    }
  }
  return canvas;
}

// Le geste du bouton : charger (la première fois), puis dessiner.
export async function renderQr(text) {
  return drawQr(await loadQrLibrary(), text);
}
