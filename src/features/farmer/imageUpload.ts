import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import {
  signUpload,
  uploadToCloudinary,
  type CloudinaryUploadFile,
} from '@/services/cloudinaryUpload';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_DIMENSION = 1600;

export type UploadProgress = { progress: number; total: number; index: number };
export type StagedProductImage = { uri: string; blob?: Blob };

export class UploadValidationError extends Error {
  code: 'UPLOAD_IMAGE_TYPE' | 'UPLOAD_IMAGE_SIZE' | 'UPLOAD_IMAGE_LIMIT' | 'UPLOAD_READ_FAILED';
  constructor(code: UploadValidationError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

/** Browser picker URIs are blob/data URLs; fetch returns the real bytes. */
async function uriToBlob(uri: string): Promise<Blob> {
  const response = await fetch(uri);
  if (!response.ok) throw new UploadValidationError('UPLOAD_READ_FAILED', 'Unable to read the selected image.');
  return response.blob();
}

function uploadName(productId: string, index: number): string {
  return `product-${productId}-${Date.now()}-${index + 1}.jpg`;
}

/** Picks, validates and compresses images locally so they can be previewed before a product exists. */
export async function pickProductImages(limit: number): Promise<StagedProductImage[]> {
  if (limit <= 0) return [];

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 0.85,
  });

  if (result.canceled || !result.assets?.length) return [];
  if (result.assets.length > limit) {
    throw new UploadValidationError('UPLOAD_IMAGE_LIMIT', `Select at most ${limit} images.`);
  }

  const staged: StagedProductImage[] = [];

  for (const asset of result.assets) {
    const mimeType = asset.mimeType?.toLowerCase();
    if (!mimeType || !ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new UploadValidationError('UPLOAD_IMAGE_TYPE', 'Only JPEG, PNG and WebP images are supported.');
    }
    if (asset.fileSize && asset.fileSize > MAX_IMAGE_BYTES) {
      throw new UploadValidationError('UPLOAD_IMAGE_SIZE', 'Each image must be 5 MB or smaller.');
    }

    const compressed = await manipulateAsync(asset.uri, [{ resize: { width: MAX_DIMENSION } }], {
      compress: 0.82,
      format: SaveFormat.JPEG,
    });

    const item: StagedProductImage = { uri: compressed.uri };
    if (Platform.OS === 'web') {
      item.blob = await uriToBlob(compressed.uri);
      if (item.blob.size > MAX_IMAGE_BYTES) {
        throw new UploadValidationError('UPLOAD_IMAGE_SIZE', 'Each image must be 5 MB or smaller.');
      }
    }
    staged.push(item);
  }

  return staged;
}

/**
 * Uploads staged images for an already-saved product, signing each upload through
 * the backend. Continues past individual failures and reports how many failed.
 */
export async function uploadStagedProductImages(
  productId: string,
  staged: StagedProductImage[],
  onProgress?: (value: UploadProgress) => void,
): Promise<{ urls: string[]; failed: number }> {
  const urls: string[] = [];
  let failed = 0;

  for (const [index, item] of staged.entries()) {
    try {
      const signed = await signUpload({ purpose: 'product', productId });
      const file: CloudinaryUploadFile = {
        uri: item.uri,
        name: uploadName(productId, index),
        mimeType: 'image/jpeg',
        ...(item.blob ? { blob: item.blob } : {}),
      };
      const uploaded = await uploadToCloudinary(file, signed, (progress) => {
        onProgress?.({ progress, total: staged.length, index: index + 1 });
      });
      urls.push(uploaded.secureUrl);
    } catch {
      failed += 1;
    }
  }

  return { urls, failed };
}
