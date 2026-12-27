import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'stream';

// Initialize Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Upload image to Cloudinary
export async function uploadImageToCloudinary(
  fileBuffer: Buffer,
  fileName: string,
  folder: string = 'chat-images'
): Promise<{ url: string; publicId: string; width?: number; height?: number; bytes?: number }> {
  try {
    console.log(`[uploadImageToCloudinary] Starting image upload:`, {
      fileName,
      folder,
      bufferSize: fileBuffer?.length,
      hasBuffer: !!fileBuffer
    });

    if (!fileBuffer || fileBuffer.length === 0) {
      console.error(`[uploadImageToCloudinary] Invalid file buffer:`, {
        hasBuffer: !!fileBuffer,
        bufferLength: fileBuffer?.length
      });
      throw new Error('Invalid file buffer provided');
    }

    // Check Cloudinary config
    console.log(`[uploadImageToCloudinary] Cloudinary config:`, {
      hasCloudName: !!process.env.CLOUDINARY_CLOUD_NAME,
      hasApiKey: !!process.env.CLOUDINARY_API_KEY,
      hasApiSecret: !!process.env.CLOUDINARY_API_SECRET
    });

    return new Promise((resolve, reject) => {
      const uploadOptions = {
        folder: folder,
        public_id: `${Date.now()}-${fileName}`,
        resource_type: 'image' as const,
        quality: 'auto',
        fetch_format: 'auto',
        transformation: [
          { width: 1200, height: 1200, crop: 'limit' }, // Limit max size
          { quality: 'auto:good' }
        ]
      };

      console.log(`[uploadImageToCloudinary] Upload options:`, uploadOptions);

      const uploadStream = cloudinary.uploader.upload_stream(
        uploadOptions,
        (error, result) => {
          if (error) {
            console.error(`[uploadImageToCloudinary] Cloudinary upload error:`, {
              message: error.message,
              http_code: error.http_code,
              error: error
            });
            reject(new Error(`Failed to upload image: ${error.message}`));
          } else if (result) {
            console.log(`[uploadImageToCloudinary] Upload successful:`, {
              url: result.secure_url,
              publicId: result.public_id,
              width: result.width,
              height: result.height,
              bytes: result.bytes,
              format: result.format
            });
            resolve({
              url: result.secure_url,
              publicId: result.public_id,
              width: result.width,
              height: result.height,
              bytes: result.bytes
            });
          } else {
            console.error(`[uploadImageToCloudinary] Upload failed - no result`);
            reject(new Error('Upload failed - no result'));
          }
        }
      );

      // Convert buffer to stream and pipe to Cloudinary
      try {
        console.log(`[uploadImageToCloudinary] Creating buffer stream...`);
        const bufferStream = Readable.from(fileBuffer);
        bufferStream.pipe(uploadStream);
        console.log(`[uploadImageToCloudinary] Buffer stream piped to upload stream`);
      } catch (streamError: any) {
        console.error(`[uploadImageToCloudinary] Stream error:`, streamError);
        reject(new Error(`Stream error: ${streamError?.message || 'Unknown stream error'}`));
      }
    });
  } catch (error: any) {
    console.error(`[uploadImageToCloudinary] Unexpected error:`, {
      message: error?.message || 'Unknown error',
      stack: error?.stack,
      fileName,
      folder,
      bufferSize: fileBuffer?.length
    });
    throw new Error(`Failed to upload image: ${error?.message || 'Unknown error'}`);
  }
}

// Upload voice message to Cloudinary
export async function uploadVoiceToCloudinary(
  fileBuffer: Buffer,
  fileName: string,
  folder: string = 'voice-messages'
): Promise<{ url: string; publicId: string; duration?: number; format?: string; bytes?: number }> {
  try {
    console.log(`[uploadVoiceToCloudinary] Starting voice upload:`, {
      fileName,
      folder,
      bufferSize: fileBuffer?.length,
      hasBuffer: !!fileBuffer
    });

    if (!fileBuffer || fileBuffer.length === 0) {
      console.error(`[uploadVoiceToCloudinary] Invalid file buffer:`, {
        hasBuffer: !!fileBuffer,
        bufferLength: fileBuffer?.length
      });
      throw new Error('Invalid voice file buffer provided');
    }

    // Check Cloudinary config
    console.log(`[uploadVoiceToCloudinary] Cloudinary config check:`, {
      hasCloudName: !!process.env.CLOUDINARY_CLOUD_NAME,
      hasApiKey: !!process.env.CLOUDINARY_API_KEY,
      hasApiSecret: !!process.env.CLOUDINARY_API_SECRET
    });

    return new Promise((resolve, reject) => {
      const uploadOptions = {
        folder: folder,
        public_id: `voice-${Date.now()}-${fileName}`,
        resource_type: 'video' as const, // Cloudinary uses 'video' for audio files
        quality: 'auto',
      };

      console.log(`[uploadVoiceToCloudinary] Upload options:`, uploadOptions);

      const uploadStream = cloudinary.uploader.upload_stream(
        uploadOptions,
        (error, result) => {
          if (error) {
            console.error(`[uploadVoiceToCloudinary] Cloudinary upload error:`, {
              message: error.message,
              http_code: error.http_code,
              error: error
            });
            reject(new Error(`Failed to upload voice message: ${error.message}`));
          } else if (result) {
            console.log(`[uploadVoiceToCloudinary] Upload successful:`, {
              url: result.secure_url,
              publicId: result.public_id,
              duration: result.duration,
              format: result.format,
              bytes: result.bytes,
              resource_type: result.resource_type
            });
            resolve({
              url: result.secure_url,
              publicId: result.public_id,
              duration: result.duration,
              format: result.format,
              bytes: result.bytes
            });
          } else {
            console.error(`[uploadVoiceToCloudinary] Upload failed - no result`);
            reject(new Error('Voice upload failed - no result'));
          }
        }
      );

      // Convert buffer to stream and pipe to Cloudinary
      try {
        console.log(`[uploadVoiceToCloudinary] Creating buffer stream for voice file...`);
        const bufferStream = Readable.from(fileBuffer);
        bufferStream.pipe(uploadStream);
        console.log(`[uploadVoiceToCloudinary] Voice buffer stream piped to upload stream`);
      } catch (streamError: any) {
        console.error(`[uploadVoiceToCloudinary] Stream error:`, streamError);
        reject(new Error(`Voice stream error: ${streamError?.message || 'Unknown stream error'}`));
      }
    });
  } catch (error: any) {
    console.error(`[uploadVoiceToCloudinary] Unexpected error:`, {
      message: error?.message || 'Unknown error',
      stack: error?.stack,
      fileName,
      folder,
      bufferSize: fileBuffer?.length
    });
    throw new Error(`Failed to upload voice message: ${error?.message || 'Unknown error'}`);
  }
}

// Delete file from Cloudinary
export async function deleteFromCloudinary(publicId: string, resourceType: 'image' | 'video' = 'image') {
  try {
    const result = await cloudinary.uploader.destroy(publicId, { 
      resource_type: resourceType 
    });
    return result;
  } catch (error) {
    console.error('Error deleting from Cloudinary:', error);
    throw new Error('Failed to delete file');
  }
}

// Get file info from Cloudinary
export async function getCloudinaryFileInfo(publicId: string, resourceType: 'image' | 'video' = 'image') {
  try {
    const result = await cloudinary.api.resource(publicId, { 
      resource_type: resourceType 
    });
    return result;
  } catch (error) {
    console.error('Error getting file info from Cloudinary:', error);
    return null;
  }
}