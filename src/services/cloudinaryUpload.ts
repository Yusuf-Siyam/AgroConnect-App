import { Platform } from 'react-native';

import { api, assertApiConfigured, toApiError } from '@/services/api';
import {
  buildCloudinaryFormData,
  type CloudinaryUploadFile,
} from '@/services/cloudinaryUploadPayload';

export type UploadPurpose = 'product' | 'diagnosis';

export type SignedUpload = {
  provider: 'cloudinary';
  purpose: UploadPurpose;
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  resourceType: 'image';
  deliveryType: 'upload' | 'authenticated';
  signedParams: Record<string, string | number>;
  uploadUrl: string;
  expiresAt: string;
};

export type UploadConfig = { provider: 'cloudinary'; enabled: boolean };

export type { CloudinaryUploadFile };

export async function getUploadConfig(): Promise<UploadConfig> {
  assertApiConfigured();
  try {
    return (await api.get<UploadConfig>('/api/uploads/config')).data;
  } catch (error) {
    throw toApiError(error);
  }
}

export async function signUpload(input: { purpose: 'product'; productId: string } | { purpose: 'diagnosis' }): Promise<SignedUpload> {
  assertApiConfigured();
  try {
    return (await api.post<SignedUpload>('/api/uploads/sign', input)).data;
  } catch (error) {
    throw toApiError(error);
  }
}

export async function uploadToCloudinary(
  file: CloudinaryUploadFile,
  signed: SignedUpload,
  onProgress?: (fraction: number) => void,
): Promise<{ secureUrl: string; publicId: string; version: number; format: string }> {
  const body = buildCloudinaryFormData(file, signed, Platform.OS === 'web');

  const json = await new Promise<any>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', signed.uploadUrl);
    xhr.timeout = 60_000;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    xhr.onerror = () => reject(Object.assign(new Error('CLOUDINARY_UPLOAD_FAILED'), { code: 'CLOUDINARY_UPLOAD_FAILED' }));
    xhr.ontimeout = () => reject(Object.assign(new Error('CLOUDINARY_UPLOAD_FAILED'), { code: 'CLOUDINARY_UPLOAD_FAILED' }));
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(parsed);
        else reject(Object.assign(new Error(parsed?.error?.message ?? 'CLOUDINARY_UPLOAD_FAILED'), { code: 'CLOUDINARY_UPLOAD_FAILED' }));
      } catch {
        reject(Object.assign(new Error('CLOUDINARY_UPLOAD_FAILED'), { code: 'CLOUDINARY_UPLOAD_FAILED' }));
      }
    };
    xhr.send(body);
  });

  return {
    secureUrl: String(json.secure_url),
    publicId: String(json.public_id),
    version: Number(json.version),
    format: String(json.format ?? 'jpg'),
  };
}
