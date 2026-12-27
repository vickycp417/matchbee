import fetch from 'node-fetch';
import * as canvas from 'canvas';

/**
 * Photo Quality Service
 * Analyzes photos for quality metrics including brightness, clarity, and overall quality
 */

/**
 * Calculate photo quality metrics
 * @param photoUrl - URL of the photo to analyze
 * @returns Quality metrics including brightness, clarity, and overall quality score
 */
export async function calculatePhotoQuality(photoUrl: string): Promise<{
  overallQuality: number;
  brightness: number;
  clarity: number;
  contrast: number;
  saturation: number;
}> {
  try {
    let imageUrl: URL;
    try { imageUrl = new URL(photoUrl); } catch { throw new Error('Image URL is invalid'); }
    const host = imageUrl.hostname.toLowerCase();
    if (!['http:', 'https:'].includes(imageUrl.protocol) || host === 'localhost' || host === '::1' || host.startsWith('[') || host.endsWith('.localhost') ||
        /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
      throw new Error('Image URL host must be publicly reachable over HTTP or HTTPS');
    }
    const response = await fetch(imageUrl.toString(), { timeout: 10000, size: 10 * 1024 * 1024 });
    if (!response.ok) {
      throw new Error(`Failed to fetch image: HTTP ${response.status}`);
    }
    if (!(response.headers.get('content-type') || '').startsWith('image/')) throw new Error('URL did not return an image');

    const buffer = await response.buffer();
    const img = new canvas.Image();
    img.src = buffer;
    if (!img.width || !img.height || img.width * img.height > 16_000_000) throw new Error('Image dimensions exceed the supported limit');

    // Create canvas and draw image
    const c = canvas.createCanvas(img.width, img.height);
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, img.width, img.height);

    // Get image data
    const imageData = ctx.getImageData(0, 0, img.width, img.height);
    const data = imageData.data;

    // Calculate quality metrics
    const metrics = calculateMetrics(data, img.width, img.height);

    return metrics;
  } catch (error) {
    console.error('[PhotoQuality] Image quality analysis failed:', error);
    throw error;
  }
}

/**
 * Calculate quality metrics from image pixel data
 */
function calculateMetrics(
  data: Uint8ClampedArray,
  width: number,
  height: number
): {
  overallQuality: number;
  brightness: number;
  clarity: number;
  contrast: number;
  saturation: number;
} {
  let totalBrightness = 0;
  let totalSaturation = 0;
  let pixelCount = 0;

  // Sample every 4th pixel for performance
  for (let i = 0; i < data.length; i += 16) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    // Calculate brightness (luminance)
    const brightness = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    totalBrightness += brightness;

    // Calculate saturation
    const max = Math.max(r, g, b) / 255;
    const min = Math.min(r, g, b) / 255;
    const saturation = max === 0 ? 0 : (max - min) / max;
    totalSaturation += saturation;

    pixelCount++;
  }

  const avgBrightness = pixelCount > 0 ? totalBrightness / pixelCount : 0.5;
  const avgSaturation = pixelCount > 0 ? totalSaturation / pixelCount : 0.5;

  // Calculate contrast using edge detection
  const contrast = calculateContrast(data, width, height);

  // Calculate clarity (inverse of blur)
  const clarity = calculateClarity(data, width, height);

  // Calculate overall quality as weighted average
  const overallQuality = (
    avgBrightness * 0.2 +
    clarity * 0.4 +
    contrast * 0.2 +
    avgSaturation * 0.2
  );

  return {
    overallQuality: Math.min(1, Math.max(0, overallQuality)),
    brightness: Math.min(1, Math.max(0, avgBrightness)),
    clarity: Math.min(1, Math.max(0, clarity)),
    contrast: Math.min(1, Math.max(0, contrast)),
    saturation: Math.min(1, Math.max(0, avgSaturation))
  };
}

/**
 * Calculate contrast using Laplacian edge detection
 */
function calculateContrast(
  data: Uint8ClampedArray,
  width: number,
  height: number
): number {
  let edgeSum = 0;
  let edgeCount = 0;

  // Apply Laplacian kernel to detect edges
  const kernel = [
    [0, -1, 0],
    [-1, 4, -1],
    [0, -1, 0]
  ];

  for (let y = 1; y < height - 1; y += 4) {
    for (let x = 1; x < width - 1; x += 4) {
      let sum = 0;

      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const idx = ((y + ky) * width + (x + kx)) * 4;
          const gray = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
          sum += gray * kernel[ky + 1][kx + 1];
        }
      }

      edgeSum += Math.abs(sum);
      edgeCount++;
    }
  }

  // Normalize contrast to 0-1 range
  const avgEdge = edgeCount > 0 ? edgeSum / edgeCount : 0;
  return Math.min(1, avgEdge / 255);
}

/**
 * Calculate clarity (inverse of blur) using variance of Laplacian
 */
function calculateClarity(
  data: Uint8ClampedArray,
  width: number,
  height: number
): number {
  let laplacianSum = 0;
  let laplacianCount = 0;

  // Apply Laplacian kernel
  const kernel = [
    [0, -1, 0],
    [-1, 4, -1],
    [0, -1, 0]
  ];

  for (let y = 1; y < height - 1; y += 4) {
    for (let x = 1; x < width - 1; x += 4) {
      let sum = 0;

      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const idx = ((y + ky) * width + (x + kx)) * 4;
          const gray = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
          sum += gray * kernel[ky + 1][kx + 1];
        }
      }

      laplacianSum += sum * sum;
      laplacianCount++;
    }
  }

  // Variance of Laplacian indicates sharpness
  const variance = laplacianCount > 0 ? laplacianSum / laplacianCount : 0;
  
  // Normalize to 0-1 range (higher variance = sharper image)
  return Math.min(1, variance / 10000);
}
