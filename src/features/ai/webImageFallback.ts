import { codedError } from './diagnosisImage';

const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.8;

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(codedError('INVALID_IMAGE_DATA', 'Unable to read the selected image.'));
    };
    reader.onerror = () => reject(codedError('INVALID_IMAGE_DATA', 'Unable to read the selected image.'));
    reader.readAsDataURL(blob);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(codedError('INVALID_IMAGE_DATA', 'Unable to decode the selected image.'));
    image.src = src;
  });
}

/**
 * Browser fallback when expo-image-manipulator cannot return base64. The
 * canvas re-encodes to a bounded JPEG so the backend still receives one of its
 * supported MIME types and a 5 MB-limited payload.
 */
export async function readWebImageAsJpegDataUrl(uri: string): Promise<string> {
  if (typeof window === 'undefined' || typeof FileReader === 'undefined' || typeof document === 'undefined') {
    throw codedError('INVALID_IMAGE_DATA', 'Unable to read the selected image.');
  }

  let blob: Blob;
  try {
    const response = await fetch(uri);
    if (!response.ok) throw new Error('read failed');
    blob = await response.blob();
  } catch {
    throw codedError('INVALID_IMAGE_DATA', 'Unable to read the selected image.');
  }

  // Some browsers return an empty MIME type for picker blobs; canvas can still
  // decode them, and the final payload is always re-encoded as JPEG.
  if (blob.type && !blob.type.startsWith('image/')) {
    throw codedError('INVALID_IMAGE_TYPE', 'Only photos can be reviewed');
  }

  const source = await blobToDataUrl(blob);
  const image = await loadImage(source);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw codedError('INVALID_IMAGE_DATA', 'Unable to process the selected image.');
  }

  context.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}
