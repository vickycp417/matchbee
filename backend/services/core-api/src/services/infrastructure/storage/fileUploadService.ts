import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'stream';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export interface UploadedMedia {
  url: string;
  publicId: string;
  width?: number;
  height?: number;
  duration?: number;
  format?: string;
}

function uploadBuffer(
  buffer: Buffer,
  fileName: string,
  folder: string,
  resourceType: 'image' | 'video',
): Promise<UploadedMedia> {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return Promise.reject(new Error('A non-empty file buffer is required'));
  }
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    return Promise.reject(new Error('Cloudinary is not configured'));
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: resourceType, public_id: `${Date.now()}-${fileName.replace(/[^a-zA-Z0-9_-]/g, '_')}` },
      (error, result) => {
        if (error || !result) return reject(error || new Error('Cloudinary returned no upload result'));
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          width: result.width,
          height: result.height,
          duration: result.duration,
          format: result.format,
        });
      },
    );
    Readable.from([buffer]).pipe(stream);
  });
}

export const uploadImageToCloudinary = (buffer: Buffer, fileName: string, folder = 'chat-images') =>
  uploadBuffer(buffer, fileName, folder, 'image');

export const uploadVoiceToCloudinary = (buffer: Buffer, fileName: string, folder = 'voice-messages') =>
  uploadBuffer(buffer, fileName, folder, 'video');

export const uploadFileToCloudinary = (
  filePath: string,
  resourceType: 'image' | 'video' | 'raw' | 'auto' = 'auto',
  options?: Record<string, unknown>,
) => cloudinary.uploader.upload(filePath, { ...options, resource_type: resourceType });

export async function deleteFileFromCloudinary(publicId: string): Promise<boolean> {
  if (!publicId) return false;
  const result = await cloudinary.uploader.destroy(publicId, { resource_type: 'auto' });
  return result.result === 'ok' || result.result === 'not found';
}
