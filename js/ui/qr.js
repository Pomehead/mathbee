/*
 * QR helpers: draw codes (qrcode-generator) and scan them with the camera
 * (BarcodeDetector where the browser has it, otherwise jsQR). The libraries load only
 * when the Transfer screen needs them, so normal play stays light.
 */
(function () {
  'use strict';
  const loaded = {};

  const qr = MB.qr = {
    base: 'js/vendor/',

    loadScript(file) {
      if (!loaded[file]) {
        loaded[file] = new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = qr.base + file;
          s.onload = resolve;
          s.onerror = () => { delete loaded[file]; reject(new Error('Could not load ' + file)); };
          document.head.appendChild(s);
        });
      }
      return loaded[file];
    },

    /** Draw `text` as a QR code into `canvas` (re-usable for animation). */
    async draw(canvas, text, sizePx) {
      if (typeof window.qrcode !== 'function') await qr.loadScript('qrcode.js');
      const code = window.qrcode(0, 'L');
      code.addData(text, 'Byte');
      code.make();
      const n = code.getModuleCount();
      const quiet = 4;
      const scale = Math.max(2, Math.floor((sizePx || 320) / (n + quiet * 2)));
      const px = (n + quiet * 2) * scale;
      if (canvas.width !== px) { canvas.width = px; canvas.height = px; }
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, px, px);
      ctx.fillStyle = '#000';
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) if (code.isDark(r, c)) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
      return canvas;
    },

    /** Returns an async decode(source) -> string|null that works on a canvas. */
    async decoder() {
      if ('BarcodeDetector' in window) {
        try {
          const formats = await window.BarcodeDetector.getSupportedFormats();
          if (formats.indexOf('qr_code') >= 0) {
            const det = new window.BarcodeDetector({ formats: ['qr_code'] });
            return async (canvas) => {
              const found = await det.detect(canvas);
              return found.length ? found[0].rawValue : null;
            };
          }
        } catch (e) { /* fall back to jsQR */ }
      }
      if (typeof window.jsQR !== 'function') await qr.loadScript('jsQR.js');
      return async (canvas) => {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const res = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        return res ? res.data : null;
      };
    },

    cameraSupported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); },

    /**
     * Start scanning into `video`. Calls onText(text) for every decoded frame.
     * Resolves to stop(). Rejects with a friendly message if the camera is unavailable.
     */
    async scan(video, onText) {
      if (!qr.cameraSupported()) throw new Error('This browser can\'t use the camera here. Use the file option instead.');
      const decode = await qr.decoder();
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch (e) {
        if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) throw new Error('Camera permission was denied. Allow the camera for MathBee, or use the file option.');
        if (e && e.name === 'NotFoundError') throw new Error('No camera found on this device. Use "Show QR" on this device instead, or the file option.');
        throw new Error('The camera could not be started.');
      }
      video.setAttribute('playsinline', '');
      video.muted = true;
      video.srcObject = stream;
      await video.play().catch(() => {});
      const canvas = document.createElement('canvas');
      let stopped = false;
      let busy = false;
      const timer = setInterval(async () => {
        if (stopped || busy || video.readyState < 2 || !video.videoWidth) return;
        busy = true;
        try {
          const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          canvas.getContext('2d', { willReadFrequently: true }).drawImage(video, 0, 0, canvas.width, canvas.height);
          const text = await decode(canvas);
          if (text && !stopped) onText(text);
        } catch (e) { /* keep scanning */ } finally { busy = false; }
      }, 90);
      return function stop() {
        stopped = true;
        clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
        video.srcObject = null;
      };
    },

    /** Keep the screen on while a code is shown (where supported). Resolves to release(). */
    async keepAwake() {
      try {
        if (navigator.wakeLock) { const lock = await navigator.wakeLock.request('screen'); return () => lock.release().catch(() => {}); }
      } catch (e) { /* not allowed */ }
      return () => {};
    },
  };
})();
