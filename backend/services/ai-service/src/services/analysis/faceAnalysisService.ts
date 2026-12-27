const faceapi = require('@vladmandic/face-api/dist/face-api.node-wasm.js') as typeof import('@vladmandic/face-api');
import fetch from 'node-fetch';
import * as canvas from 'canvas';
import * as tf from '@tensorflow/tfjs';
import { setFaceModelStatus } from './faceModelStatus';
import config from '../../config/environment';

// Type assertions for the monkeyPatch
const { Canvas, Image, ImageData } = canvas;
faceapi.env.monkeyPatch({
  Canvas: Canvas as any,
  Image: Image as any,
  ImageData: ImageData as any,
  fetch: fetch as any,
});

/**
 * Fetches an image from a URL and returns a Canvas image.
 */
async function fetchImage(url: string): Promise<canvas.Canvas> {
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new Error('Image URL is invalid'); }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('Image URL must use HTTP or HTTPS');
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host === '::1' || host.startsWith('[') || host.endsWith('.localhost') ||
      /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
    throw new Error('Image URL host must be publicly reachable');
  }
  const res = await fetch(parsed.toString(), { timeout: 10000, size: 10 * 1024 * 1024 });
  if (!res.ok) throw new Error(`Image request failed with status ${res.status}`);
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) throw new Error('URL did not return an image');
  const buffer = await res.buffer();
  const img = new Image();
  img.src = buffer;
  if (!img.width || !img.height || img.width * img.height > 16_000_000) throw new Error('Image dimensions exceed the supported limit');
  const c = canvas.createCanvas(img.width, img.height);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, img.width, img.height);
  return c;
}

/**
 * Classify face shape based on facial landmarks
 */
function classifyFaceShape(landmarks: any): string {
  const jaw = landmarks.getJawOutline();
  const leftJaw = jaw[0];
  const rightJaw = jaw[jaw.length - 1];
  const chin = jaw[Math.floor(jaw.length / 2)];
  const leftCheekbone = jaw[3];
  const rightCheekbone = jaw[jaw.length - 4];

  // Approximate forehead using eyebrows
  const leftBrow = landmarks.getLeftEyeBrow();
  const rightBrow = landmarks.getRightEyeBrow();
  const leftForehead = leftBrow[0];
  const rightForehead = rightBrow[rightBrow.length - 1];

  // Widths
  const jawWidth = Math.abs(leftJaw.x - rightJaw.x);
  const cheekboneWidth = Math.abs(leftCheekbone.x - rightCheekbone.x);
  const foreheadWidth = Math.abs(leftForehead.x - rightForehead.x);

  // Height
  const faceHeight = Math.abs(chin.y - ((leftForehead.y + rightForehead.y) / 2));

  // Ratios
  const jawToFace = jawWidth / faceHeight;
  // Heuristic rules for face shape
  if (Math.abs(jawWidth - cheekboneWidth) < 10 && Math.abs(cheekboneWidth - foreheadWidth) < 10) {
    if (jawToFace > 0.95) return 'Round';
    if (jawToFace > 0.85) return 'Square';
  }
  if (faceHeight > cheekboneWidth * 1.35) return 'Oblong';
  if (foreheadWidth > cheekboneWidth && cheekboneWidth > jawWidth) return 'Heart';
  if (cheekboneWidth > foreheadWidth && cheekboneWidth > jawWidth) return 'Diamond';
  if (faceHeight > cheekboneWidth) return 'Oval';
  return 'Oval';
}

/**
 * Estimate nose length type
 */
function estimateNoseLength(landmarks: any): string {
  const nose = landmarks.getNose();
  const jaw = landmarks.getJawOutline();

  // Face height: chin to midpoint of eyebrows
  const chin = jaw[Math.floor(jaw.length / 2)];
  const leftBrow = landmarks.getLeftEyeBrow();
  const rightBrow = landmarks.getRightEyeBrow();
  const browMidY = (leftBrow[0].y + rightBrow[rightBrow.length - 1].y) / 2;
  const faceHeight = Math.abs(chin.y - browMidY);

  // Nose bridge: top to bottom of nose
  const noseTop = nose[0];
  const noseBottom = nose[nose.length - 1];
  const noseLength = Math.abs(noseBottom.y - noseTop.y);

  // Nose width: leftmost to rightmost nose point
  const noseLeft = nose.reduce((min: any, pt: any) => pt.x < min.x ? pt : min, nose[0]);
  const noseRight = nose.reduce((max: any, pt: any) => pt.x > max.x ? pt : max, nose[0]);
  const noseWidth = Math.abs(noseRight.x - noseLeft.x);

  // Face width: jaw left to jaw right
  const faceWidth = Math.abs(jaw[0].x - jaw[jaw.length - 1].x);

  // Ratios
  const lengthRatio = noseLength / faceHeight;
  const widthRatio = noseWidth / faceWidth;

  // Heuristic: prioritize length, but consider width for "average"
  if (lengthRatio > 0.36) return 'Long';
  if (lengthRatio < 0.23) return 'Short';
  if (widthRatio > 0.35 && lengthRatio < 0.28) return 'Short';
  return 'Average';
}

/**
 * Estimate eye color from image
 */
function estimateEyeColor(image: canvas.Canvas, landmarks: any): string {
  const leftEye = landmarks.getLeftEye();
  const ctx = image.getContext('2d');
  let r = 0, g = 0, b = 0, count = 0;

  // Get bounding box for the left eye
  const minX = Math.min(...leftEye.map((pt: any) => pt.x));
  const maxX = Math.max(...leftEye.map((pt: any) => pt.x));
  const minY = Math.min(...leftEye.map((pt: any) => pt.y));
  const maxY = Math.max(...leftEye.map((pt: any) => pt.y));

  for (let x = Math.floor(minX); x < Math.ceil(maxX); x++) {
    for (let y = Math.floor(minY); y < Math.ceil(maxY); y++) {
      const pixel = ctx.getImageData(x, y, 1, 1).data;
      r += pixel[0];
      g += pixel[1];
      b += pixel[2];
      count++;
    }
  }
  if (count === 0) return 'Unknown';

  r /= count; g /= count; b /= count;

  // Improved mapping for common eye colors
  if (b > 90 && b > r && b > g) return 'Blue';
  if (g > 80 && g > r && g > b) return 'Green';
  if (r > 80 && g > 60 && b < 80 && r > b && r > g) return 'Brown';
  if (r > 90 && g > 80 && b > 60 && Math.abs(r - g) < 25 && b < r && b < g) return 'Hazel';
  if (r > 120 && g > 120 && b > 120 && Math.abs(r - g) < 15 && Math.abs(g - b) < 15) return 'Gray';
  return 'Unknown';
}

/**
 * Estimate mouth width type
 */
function estimateMouthWidth(landmarks: any): string {
  const mouth = landmarks.getMouth();
  const jaw = landmarks.getJawOutline();
  const faceWidth = Math.abs(jaw[0].x - jaw[jaw.length - 1].x);
  const mouthWidth = Math.abs(mouth[0].x - mouth[mouth.length - 1].x);
  const ratio = mouthWidth / faceWidth;
  if (ratio > 0.5) return 'Wide';
  if (ratio < 0.35) return 'Narrow';
  return 'Average';
}

/**
 * Estimate eyebrow distance
 */
function estimateEyebrowDistance(landmarks: any): string {
  const leftBrow = landmarks.getLeftEyeBrow();
  const rightBrow = landmarks.getRightEyeBrow();
  // Inner-most points (closest to nose)
  const leftInner = leftBrow[leftBrow.length - 1];
  const rightInner = rightBrow[0];
  const jaw = landmarks.getJawOutline();
  const faceWidth = Math.abs(jaw[0].x - jaw[jaw.length - 1].x);
  const distance = Math.abs(leftInner.x - rightInner.x);
  const ratio = distance / faceWidth;
  if (ratio < 0.18) return 'Close';
  if (ratio > 0.28) return 'Wide';
  return 'Average';
}

/**
 * Estimate lip fullness
 */
function estimateLipFullness(landmarks: any): string {
  const mouth = landmarks.getMouth();
  const jaw = landmarks.getJawOutline();
  const faceHeight = Math.abs(jaw[0].y - jaw[Math.floor(jaw.length / 2)].y);
  // Top and bottom of mouth
  const mouthTop = mouth[13].y;
  const mouthBottom = mouth[19].y;
  const lipHeight = Math.abs(mouthBottom - mouthTop);
  const ratio = lipHeight / faceHeight;
  if (ratio > 0.18) return 'Full';
  if (ratio < 0.11) return 'Thin';
  return 'Average';
}

/**
 * Estimate eye openness
 */
function estimateEyeOpenness(landmarks: any): string {
  const leftEye = landmarks.getLeftEye();
  // Top and bottom points of left eye
  const eyeTop = leftEye[1].y;
  const eyeBottom = leftEye[5].y;
  const openness = Math.abs(eyeBottom - eyeTop);
  if (openness > 13) return 'Large';
  if (openness < 7) return 'Small';
  return 'Average';
}

/**
 * Estimate forehead height
 */
function estimateForeheadHeight(landmarks: any): string {
  const jaw = landmarks.getJawOutline();
  const leftBrow = landmarks.getLeftEyeBrow();
  const rightBrow = landmarks.getRightEyeBrow();
  const faceTop = Math.min(...jaw.map((pt: any) => pt.y));
  const browY = (leftBrow[0].y + rightBrow[rightBrow.length - 1].y) / 2;
  const faceHeight = Math.abs(jaw[0].y - jaw[Math.floor(jaw.length / 2)].y);
  const foreheadHeight = Math.abs(browY - faceTop);
  const ratio = foreheadHeight / faceHeight;
  if (ratio > 0.32) return 'High';
  if (ratio < 0.18) return 'Low';
  return 'Average';
}

let modelLoadPromise: Promise<void> | undefined;

/**
 * Ensure face detection models are loaded
 */
async function ensureModelsLoaded() {
  if (!modelLoadPromise) {
    modelLoadPromise = (async () => {
      setFaceModelStatus('loading');
      await tf.setBackend('wasm');
      await tf.ready();
      console.log('[FaceAnalysis] Loading face analysis models...');
      
      // Try to load from models directory
      try {
        await faceapi.nets.ssdMobilenetv1.loadFromDisk(config.faceModelsPath);
        await faceapi.nets.faceLandmark68Net.loadFromDisk(config.faceModelsPath);
        await faceapi.nets.faceRecognitionNet.loadFromDisk(config.faceModelsPath);
      } catch (diskError) {
        console.warn('[FaceAnalysis] Failed to load from disk, attempting to load from web...');
        // Fallback to loading from web
        await faceapi.nets.ssdMobilenetv1.loadFromUri(config.faceModelsUri);
        await faceapi.nets.faceLandmark68Net.loadFromUri(config.faceModelsUri);
        await faceapi.nets.faceRecognitionNet.loadFromUri(config.faceModelsUri);
      }

      setFaceModelStatus('loaded');
      console.log('[FaceAnalysis] All models loaded successfully');
    })().catch((error: unknown) => {
      setFaceModelStatus('failed');
      console.error('[FaceAnalysis] Failed to load models:', error);
      throw new Error(`Model loading failed: ${error instanceof Error ? error.message : String(error)}`);
    });
  }
  return modelLoadPromise;
}

/**
 * Process an image URL to detect face and extract facial features
 */
export async function processImage(url: string) {
  try {
    await ensureModelsLoaded();
    const image = await fetchImage(url);

    // Detect face, landmarks, descriptor
    const detection = await faceapi
      .detectSingleFace(image as any)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) {
      return {
        url,
        faceRatio: null,
        descriptor: null,
        features: {
          faceShape: 'Unknown',
          noseLengthType: 'Unknown',
          eyeColor: 'Unknown',
          mouthWidthType: 'Unknown',
          eyebrowDistance: 'Unknown',
          lipFullness: 'Unknown',
          eyeOpenness: 'Unknown',
          foreheadHeight: 'Unknown'
        }
      };
    }

    const { box } = detection.detection;
    const faceRatio = box.width / box.height;
    const landmarks = detection.landmarks;
    const descriptor = detection.descriptor;

    // Extract features
    const faceShape = classifyFaceShape(landmarks);
    const noseLengthType = estimateNoseLength(landmarks);
    const eyeColor = estimateEyeColor(image, landmarks);
    const mouthWidthType = estimateMouthWidth(landmarks);
    const eyebrowDistance = estimateEyebrowDistance(landmarks);
    const lipFullness = estimateLipFullness(landmarks);
    const eyeOpenness = estimateEyeOpenness(landmarks);
    const foreheadHeight = estimateForeheadHeight(landmarks);

    return {
      url,
      faceRatio,
      descriptor,
      features: {
        faceShape,
        noseLengthType,
        eyeColor,
        mouthWidthType,
        eyebrowDistance,
        lipFullness,
        eyeOpenness,
        foreheadHeight
      }
    };
  } catch (error: unknown) {
    console.error('[FaceAnalysis] Image analysis failed:', error);
    throw error;
  }
}
