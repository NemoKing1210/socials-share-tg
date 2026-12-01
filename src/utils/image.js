/**
 * Image helpers for the screenshot pipeline: data URL <-> Blob conversion,
 * image loading, downscaling into a canvas and canvas -> Blob encoding.
 *
 * Browser constructors are read from `window` at call time (falling back to
 * the Node globals), so the module can be imported before a DOM exists and
 * tested against a jsdom window without caching anything.
 */

const IMAGE_TIMEOUT_MS = 10000;

function getWindow() {
  return typeof window !== 'undefined' ? window : globalThis;
}

function getDocument() {
  const win = getWindow();
  if (win && win.document) return win.document;
  if (typeof document !== 'undefined') return document;
  return null;
}

function getBlob() {
  const win = getWindow();
  if (typeof win.Blob === 'function') return win.Blob;
  if (typeof Blob === 'function') return Blob;
  throw new Error('blob-unsupported');
}

/**
 * Decode a data URL into a Blob carrying the declared MIME type.
 *
 * @param {string} dataUrl
 * @returns {Blob}
 */
export function dataUrlToBlob(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    throw new TypeError('invalid-data-url');
  }
  const comma = dataUrl.indexOf(',');
  if (comma < 0) throw new TypeError('invalid-data-url');
  const meta = dataUrl.slice('data:'.length, comma);
  const payload = dataUrl.slice(comma + 1);
  const parts = meta.split(';');
  const isBase64 = parts.length > 1 && parts[parts.length - 1].toLowerCase() === 'base64';
  const type = parts[0] || 'application/octet-stream';
  const BlobCtor = getBlob();

  if (!isBase64) {
    return new BlobCtor([decodeURIComponent(payload)], { type });
  }

  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new BlobCtor([bytes], { type });
}

/**
 * Encode a Blob as a data URL.
 *
 * @param {Blob} blob
 * @returns {Promise<string>}
 */
export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const win = getWindow();
    const FileReaderCtor = typeof win.FileReader === 'function'
      ? win.FileReader
      : globalThis.FileReader;
    if (typeof FileReaderCtor !== 'function') {
      reject(new Error('file-reader-unsupported'));
      return;
    }
    const reader = new FileReaderCtor();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('file-read-failed'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Load an image, preferring `decode()` and falling back to the load event.
 * Rejects on an error event or after ten seconds.
 *
 * @param {string} src
 * @returns {Promise<HTMLImageElement>}
 */
export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const win = getWindow();
    const ImageCtor = typeof win.Image === 'function' ? win.Image : globalThis.Image;
    if (typeof ImageCtor !== 'function') {
      reject(new Error('image-unsupported'));
      return;
    }

    const image = new ImageCtor();
    let settled = false;
    let timer = null;

    function finish(action) {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      action();
    }

    timer = setTimeout(() => finish(() => reject(new Error('image-timeout'))), IMAGE_TIMEOUT_MS);
    image.onload = () => finish(() => resolve(image));
    image.onerror = () => finish(() => reject(new Error('image-load-failed')));
    image.src = src;

    if (typeof image.decode === 'function') {
      try {
        Promise.resolve(image.decode()).then(
          () => finish(() => resolve(image)),
          () => {
            /* decode() rejected; the load event remains the fallback */
          },
        );
      } catch {
        /* decode() threw synchronously; wait for the load event */
      }
    }
  });
}

/**
 * Fit an image into a fresh canvas, downscaling only when a cap is exceeded.
 *
 * @param {{ naturalWidth?: number, naturalHeight?: number, width?: number, height?: number }} image
 * @param {{ maxWidth?: number, maxHeight?: number }} [caps]
 * @returns {HTMLCanvasElement}
 */
export function fitCanvas(image, { maxWidth, maxHeight } = {}) {
  const documentRef = getDocument();
  if (!documentRef) throw new Error('canvas-unsupported');

  const width = image.naturalWidth || image.width || 0;
  const height = image.naturalHeight || image.height || 0;
  const widthCap = typeof maxWidth === 'number' && maxWidth > 0 ? maxWidth : Infinity;
  const heightCap = typeof maxHeight === 'number' && maxHeight > 0 ? maxHeight : Infinity;
  const scale = Math.min(1, widthCap / width, heightCap / height);

  const canvas = documentRef.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);

  if (typeof canvas.getContext === 'function') {
    const context = canvas.getContext('2d');
    if (context) {
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    }
  }
  return canvas;
}

/**
 * Encode a canvas as a Blob.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {string} [type='image/png']
 * @returns {Promise<Blob>}
 */
export function canvasToBlob(canvas, type = 'image/png') {
  return new Promise((resolve, reject) => {
    if (!canvas || typeof canvas.toBlob !== 'function') {
      reject(new Error('canvas-unsupported'));
      return;
    }
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('canvas-to-blob-failed'));
    }, type);
  });
}
