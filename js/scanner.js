// Camera barcode scanner. Uses the native BarcodeDetector where it exists,
// otherwise ZXing (iPhone Safari has no BarcodeDetector).
import { h, openSheet, toast } from './ui.js';

let zxingLoaded = null;
function loadZXing() {
  if (window.ZXing) return Promise.resolve();
  zxingLoaded ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'vendor/zxing-library.min.js';
    s.onload = resolve; s.onerror = () => reject(new Error('Scanner failed to load'));
    document.head.append(s);
  });
  return zxingLoaded;
}

export function scanBarcode(onCode) {
  const video = h('video', { class: 'scan-video', playsInline: true, muted: true, autoplay: true });
  video.setAttribute('playsinline', '');
  const msg = h('p', { class: 'muted small center', text: 'Point the camera at the barcode.' });
  const manual = h('input', { class: 'input', type: 'text', inputMode: 'numeric', placeholder: 'Or type the barcode number', pattern: '[0-9]*' });
  let stream = null, stopped = false, timer = null;
  const stop = () => {
    stopped = true; clearTimeout(timer);
    if (stream) for (const t of stream.getTracks()) t.stop();
  };
  const done = code => { stop(); sheet.close(); onCode(code); };
  const body = h('div', {}, h('div', { class: 'scan-frame' }, video, h('div', { class: 'scan-guide', 'aria-hidden': 'true' })), msg,
    h('form', { class: 'row gap', onsubmit: e => { e.preventDefault(); const v = manual.value.replace(/\D/g, ''); if (v.length >= 6) done(v); else toast('Enter the full barcode'); } },
      manual, h('button', { class: 'btn', type: 'submit', text: 'Look up' })));
  const sheet = openSheet('Scan barcode', body);
  // stop the camera however the sheet gets closed (✕, backdrop, Escape, tab switch)
  const innerClose = sheet.el._close;
  sheet.el._close = () => { stop(); innerClose(); };
  sheet.close = sheet.el._close;
  sheet.el.querySelector('.sheet-head button').addEventListener('click', stop);
  sheet.el.addEventListener('click', e => { if (e.target === sheet.el) stop(); });

  (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) {
      msg.textContent = 'Camera not available: allow camera access for this app in Settings › Safari (or type the number below).';
      return;
    }
    if (stopped) { stop(); return; }
    video.srcObject = stream;
    await video.play().catch(() => {});

    let detect;
    if ('BarcodeDetector' in window) {
      const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
      detect = async () => (await det.detect(video))[0]?.rawValue;
    } else {
      await loadZXing();
      const Z = window.ZXing;
      const hints = new Map();
      hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E, Z.BarcodeFormat.CODE_128]);
      hints.set(Z.DecodeHintType.TRY_HARDER, true);
      const reader = new Z.MultiFormatReader(); reader.setHints(hints);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      detect = async () => {
        const w = video.videoWidth, hgt = video.videoHeight;
        if (!w) return null;
        // scan the middle band, where the guide box is
        const cw = Math.round(w * 0.8), ch = Math.round(hgt * 0.4);
        canvas.width = cw; canvas.height = ch;
        ctx.drawImage(video, (w - cw) / 2, (hgt - ch) / 2, cw, ch, 0, 0, cw, ch);
        try {
          const src = new Z.HTMLCanvasElementLuminanceSource(canvas);
          return reader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(src))).getText();
        } catch { return null; }
      };
    }
    const loop = async () => {
      if (stopped) return;
      const code = await detect().catch(() => null);
      if (code && /^\d{6,14}$/.test(code)) { navigator.vibrate?.(60); done(code); return; }
      timer = setTimeout(loop, 180);
    };
    loop();
  })();
}
