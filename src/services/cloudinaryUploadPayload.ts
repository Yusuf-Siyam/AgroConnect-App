export type CloudinaryUploadFile = {
  uri: string;
  name: string;
  mimeType: string;
  /** Required on web; native React Native FormData uses the uri/name/type object. */
  blob?: Blob;
};

type SignedUploadFields = {
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  deliveryType: 'upload' | 'authenticated';
};

function appendSignedFields(body: FormData, signed: SignedUploadFields): void {
  body.append('api_key', signed.apiKey);
  body.append('timestamp', String(signed.timestamp));
  body.append('signature', signed.signature);
  body.append('folder', signed.folder);
  if (signed.deliveryType === 'authenticated') body.append('type', 'authenticated');
}

/**
 * Browser multipart uploads need a real File (or named Blob). React Native's
 * FormData instead expects `{ uri, name, type }`; mixing the two is what made
 * the web upload unreliable.
 */
export function buildCloudinaryFormData(
  file: CloudinaryUploadFile,
  signed: SignedUploadFields,
  isWeb: boolean,
): FormData {
  const body = new FormData();
  appendSignedFields(body, signed);

  if (isWeb) {
    if (!file.blob) {
      throw Object.assign(new Error('CLOUDINARY_UPLOAD_FAILED'), { code: 'CLOUDINARY_UPLOAD_FAILED' });
    }
    const uploadFile =
      typeof File === 'undefined'
        ? file.blob
        : new File([file.blob], file.name, { type: file.mimeType });
    body.append('file', uploadFile, file.name);
    return body;
  }

  body.append(
    'file',
    { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob,
  );
  return body;
}
