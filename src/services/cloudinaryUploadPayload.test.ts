import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildCloudinaryFormData } from './cloudinaryUploadPayload';

const signed = {
  apiKey: 'public-api-key',
  timestamp: 1_700_000_000,
  signature: 'signed-value',
  folder: 'agroconnect/products/u1/p1',
  deliveryType: 'upload' as const,
};

describe('Cloudinary multipart payload', () => {
  it('uses a named File/Blob on web instead of an unnamed value', () => {
    const body = buildCloudinaryFormData(
      {
        uri: 'blob:http://localhost:8081/photo',
        name: 'product-photo.jpg',
        mimeType: 'image/jpeg',
        blob: new Blob(['image-bytes'], { type: 'image/jpeg' }),
      },
      signed,
      true,
    );

    const file = body.get('file');
    assert.ok(file instanceof Blob);
    assert.equal((file as File).name, 'product-photo.jpg');
    assert.equal((file as Blob).type, 'image/jpeg');
    assert.equal(body.get('api_key'), signed.apiKey);
    assert.equal(body.get('timestamp'), String(signed.timestamp));
    assert.equal(body.get('signature'), signed.signature);
    assert.equal(body.get('folder'), signed.folder);
    assert.equal(body.get('type'), null);
    assert.equal(JSON.stringify([...body.keys()]).includes('secret'), false);
  });

  it('requires the fetched blob on web', () => {
    assert.throws(
      () =>
        buildCloudinaryFormData(
          { uri: 'blob:http://localhost/photo', name: 'photo.jpg', mimeType: 'image/jpeg' },
          signed,
          true,
        ),
      /CLOUDINARY_UPLOAD_FAILED/,
    );
  });

  it('includes the authenticated flag only for diagnosis-style uploads', () => {
    const body = buildCloudinaryFormData(
      {
        uri: 'blob:http://localhost/photo',
        name: 'photo.jpg',
        mimeType: 'image/jpeg',
        blob: new Blob(['image-bytes'], { type: 'image/jpeg' }),
      },
      { ...signed, deliveryType: 'authenticated' },
      true,
    );

    assert.equal(body.get('type'), 'authenticated');
  });
});
