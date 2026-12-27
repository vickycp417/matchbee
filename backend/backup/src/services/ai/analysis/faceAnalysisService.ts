import * as faceapi from 'face-api.js';
import fetch from 'node-fetch';
import * as canvas from 'canvas';

// Type assertions for the monkeyPatch
const { Canvas, Image, ImageData } = canvas;
faceapi.env.monkeyPatch({
  Canvas: Canvas as any,
  Image: Image as any,
  ImageData: ImageData as any,
  fetch: fetch as any,
});

// Initialize TensorFlow.js backend (CPU-only, no native bindings)
let backendInitialized = false;
async function initializeTensorFlowBackend() {
  if (!backendInitialized) {
    try {
      // Use TensorFlow.js Node backend (with native bindings)
      const tf = require('@tensorflow/tfjs-node');
      await tf.ready();

      console.log('[FaceAnalysis] TensorFlow.js Node backend initialized successfully');
      backendInitialized = true;
    } catch (error: any) {
      console.error('[FaceAnalysis] Failed to initialize TensorFlow.js backend:', error);
      throw new Error('TensorFlow.js backend initialization failed');
    }
  }
}

/**
 * Fetches an image from a URL and returns a Canvas image.
 */
async function fetchImage(url: string): Promise<canvas.Canvas> {
  console.log(`[FaceAnalysis] Fetching image from URL: ${url}`);
  const res = await fetch(url);
  const buffer = await res.buffer();
  const img = new Image();
  img.src = buffer;
  const c = canvas.createCanvas(img.width, img.height);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, img.width, img.height);
  return c;
}

/**
 * Returns the face ratio (width/height) of the detected face in the image.
 */
export async function getFaceRatio(url: string): Promise<number | null> {
  console.log(`[FaceAnalysis] Calculating face ratio for: ${url}`);
  await faceapi.nets.ssdMobilenetv1.loadFromDisk('./facemodels');
  const image = await fetchImage(url);
  const detection = await faceapi.detectSingleFace(image as any);
  if (!detection) {
    console.log(`[FaceAnalysis] No face detected for: ${url}`);
    return null;
  }
  const box = detection.box;
  const ratio = box.width / box.height;
  console.log(`[FaceAnalysis] Face ratio for ${url}: ${ratio}`);
  return ratio;
}

/**
 * Verifies a selfie pic against a list of pic URLs and returns match scores and ratios.
 */
export async function verifyFaceWithPics(selfieUrl: string, picUrls: string[]) {
  console.log(`[FaceAnalysis] Verifying selfie (${selfieUrl}) against ${picUrls.length} pictures`);
  await faceapi.nets.ssdMobilenetv1.loadFromDisk('./facemodels');
  await faceapi.nets.faceLandmark68Net.loadFromDisk('./facemodels');
  await faceapi.nets.faceRecognitionNet.loadFromDisk('./facemodels');

  const selfieImage = await fetchImage(selfieUrl);
  const selfieDetection = await faceapi
    .detectSingleFace(selfieImage as any)
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!selfieDetection) {
    console.log('[FaceAnalysis] No face detected in selfie.');
    return { error: 'No face detected in selfie.' };
  }

  const selfieDescriptor = selfieDetection.descriptor;
  const selfieBox = selfieDetection.detection.box;
  const selfieRatio = selfieBox.width / selfieBox.height;

  const results = [];

  for (const url of picUrls) {
    console.log(`[FaceAnalysis] Comparing selfie to: ${url}`);
    const img = await fetchImage(url);
    const detection = await faceapi
      .detectSingleFace(img as any)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) {
      console.log(`[FaceAnalysis] No face detected in: ${url}`);
      results.push({
        url,
        match: false,
        score: 0,
        faceRatio: null,
        reason: 'No face detected',
      });
      continue;
    }

    const descriptor = detection.descriptor;
    const score = faceapi.euclideanDistance(selfieDescriptor, descriptor);
    const match = score < 0.6; // Threshold for "match"
    const faceRatio = detection.detection.box.width / detection.detection.box.height;

    console.log(`[FaceAnalysis] Compared to ${url} - match: ${match}, score: ${score}, faceRatio: ${faceRatio}`);

    results.push({ url, match, score, faceRatio });
  }

  console.log('[FaceAnalysis] Verification complete.');
  return { selfieRatio, results };
}

/**
 * Extracts 10 essential facial landmark groups from an image URL.
 * Returns an object with arrays of points for each group.
 */
export async function extractFacialLandmarks(url: string) {
  await ensureModelsLoaded();
  const image = await fetchImage(url);
  const detection = await faceapi.detectSingleFace(image as any).withFaceLandmarks();
  if (!detection) {
    console.log(`[FaceAnalysis] No face detected for landmarks in: ${url}`);
    return null;
  }
  const landmarks = detection.landmarks;

  // New features
  const faceShape = classifyFaceShape(landmarks);
  const noseLengthType = estimateNoseLength(landmarks);
  const eyeColor = estimateEyeColor(image, landmarks);
  const mouthWidthType = estimateMouthWidth(landmarks);
  const eyebrowDistance = estimateEyebrowDistance(landmarks);
  const lipFullness = estimateLipFullness(landmarks);
  const eyeOpenness = estimateEyeOpenness(landmarks);
  const foreheadHeight = estimateForeheadHeight(landmarks);

  return {
    jawline: landmarks.getJawOutline(),
    rightEyebrow: landmarks.getRightEyeBrow(),
    leftEyebrow: landmarks.getLeftEyeBrow(),
    noseBridge: landmarks.getNose(),



    lowerNose: landmarks.getNose(),
    rightEye: landmarks.getRightEye(),
    leftEye: landmarks.getLeftEye(),
    outerLips: landmarks.getMouth(),
    innerLips: landmarks.getMouth(),
    faceOutline: landmarks.getJawOutline(),
    faceShape,
    noseLengthType,
    eyeColor,
    mouthWidthType,
    eyebrowDistance,
    lipFullness,
    eyeOpenness,
    foreheadHeight
  };
}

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
  const cheekToFace = cheekboneWidth / faceHeight;
  const foreheadToFace = foreheadWidth / faceHeight;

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

let modelsLoaded = false;
async function ensureModelsLoaded() {
  if (!modelsLoaded) {
    try {
      // Initialize TensorFlow backend first (with fallback)
      try {
        await initializeTensorFlowBackend();
      } catch (backendError) {
        console.warn('[FaceAnalysis] TensorFlow backend initialization failed, continuing without it:', backendError);
      }

      // Check if models directory exists
      const fs = require('fs');
      const path = require('path');
      const modelsPath = path.resolve('./models');

      if (!fs.existsSync(modelsPath)) {
        console.warn('[FaceAnalysis] Models directory not found, creating it...');
        fs.mkdirSync(modelsPath, { recursive: true });

        // Download models if they don't exist
        await downloadModels(modelsPath);
      }

      console.log('[FaceAnalysis] Loading face-api.js models...');
      await faceapi.nets.ssdMobilenetv1.loadFromDisk('./models');
      await faceapi.nets.faceLandmark68Net.loadFromDisk('./models');
      await faceapi.nets.faceRecognitionNet.loadFromDisk('./models');

      modelsLoaded = true;
      console.log('[FaceAnalysis] All models loaded successfully');
    } catch (error: any) {
      console.error('[FaceAnalysis] Failed to load models:', error);
      throw new Error(`Model loading failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

async function downloadModels(modelsPath: string) {
  console.log('[FaceAnalysis] Downloading face-api.js models...');

  const modelUrls = {
    'ssd_mobilenetv1_model-weights_manifest.json': 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/ssd_mobilenetv1_model-weights_manifest.json',
    'ssd_mobilenetv1_model-shard1': 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/ssd_mobilenetv1_model-shard1',
    'ssd_mobilenetv1_model-shard2': 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/ssd_mobilenetv1_model-shard2',
    'face_landmark_68_model-weights_manifest.json': 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_landmark_68_model-weights_manifest.json',
    'face_landmark_68_model-shard1': 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_landmark_68_model-shard1',
    'face_recognition_model-weights_manifest.json': 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_recognition_model-weights_manifest.json',
    'face_recognition_model-shard1': 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_recognition_model-shard1',
    'face_recognition_model-shard2': 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_recognition_model-shard2'
  };

  const fs = require('fs');
  const path = require('path');

  try {
    for (const [filename, url] of Object.entries(modelUrls)) {
      const filePath = path.join(modelsPath, filename);

      if (!fs.existsSync(filePath)) {
        console.log(`[FaceAnalysis] Downloading ${filename}...`);
        const response = await fetch(url);

        if (!response.ok) {
          throw new Error(`Failed to download ${filename}: ${response.statusText}`);
        }

        const buffer = await response.buffer();
        fs.writeFileSync(filePath, buffer);
        console.log(`[FaceAnalysis] Downloaded ${filename} successfully`);
      }
    }

    console.log('[FaceAnalysis] All models downloaded successfully');
  } catch (error: any) {
    console.error('[FaceAnalysis] Model download failed:', error);
    throw error;
  }
}

/**
 * Processes an image URL to detect face, landmarks, and extract features.
 * Automatically downloads models if they don't exist and initializes TensorFlow.js backend.
 */
export async function processImage(url: string) {
  try {
    console.log(`[FaceAnalysis] Processing image: ${url}`);

    await ensureModelsLoaded();
    const image = await fetchImage(url);

    // Detect face, landmarks, descriptor
    const detection = await faceapi
      .detectSingleFace(image as any)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) {
      console.log(`[FaceAnalysis] No face detected in: ${url}`);
      return {
        url,
        faceRatio: null,
        descriptor: null,
        features: {
          faceShape: "Unknown",
          noseLengthType: "Unknown",
          eyeColor: "Unknown",
          mouthWidthType: "Unknown",
          eyebrowDistance: "Unknown",
          lipFullness: "Unknown",
          eyeOpenness: "Unknown",
          foreheadHeight: "Unknown"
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

    console.log(`[FaceAnalysis] Successfully processed: ${url}`);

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
  } catch (error: any) {
    console.error(`[FaceAnalysis] Error processing ${url}:`, error);

    // Return default values on error
    return {
      url,
      faceRatio: null,
      descriptor: null,
      features: {
        faceShape: "Unknown",
        noseLengthType: "Unknown",
        eyeColor: "Unknown",
        mouthWidthType: "Unknown",
        eyebrowDistance: "Unknown",
        lipFullness: "Unknown",
        eyeOpenness: "Unknown",
        foreheadHeight: "Unknown"
      }
    };
  }

  // Original implementation commented out due to TensorFlow.js native binding issues
  /*
  try {
    console.log(`[FaceAnalysis] Processing image: ${url}`);

    await ensureModelsLoaded();
    const image = await fetchImage(url);

    const detection = await faceapi
      .detectSingleFace(image as any)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) {
      console.log(`[FaceAnalysis] No face detected in: ${url}`);
      return {
        url,
        faceRatio: null,
        descriptor: null,
        features: {
          faceShape: "Unknown",
          noseLengthType: "Unknown",
          eyeColor: "Unknown",
          mouthWidthType: "Unknown",
          eyebrowDistance: "Unknown",
          lipFullness: "Unknown",
          eyeOpenness: "Unknown",
          foreheadHeight: "Unknown"
        }
      };
    }

    const { box } = detection.detection;
    const faceRatio = box.width / box.height;
    const landmarks = detection.landmarks;
    const descriptor = detection.descriptor;

    const faceShape = classifyFaceShape(landmarks);
    const noseLengthType = estimateNoseLength(landmarks);
    const eyeColor = estimateEyeColor(image, landmarks);
    const mouthWidthType = estimateMouthWidth(landmarks);
    const eyebrowDistance = estimateEyebrowDistance(landmarks);
    const lipFullness = estimateLipFullness(landmarks);
    const eyeOpenness = estimateEyeOpenness(landmarks);
    const foreheadHeight = estimateForeheadHeight(landmarks);

    console.log(`[FaceAnalysis] Successfully processed: ${url}`);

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
  } catch (error: any) {
    console.error(`[FaceAnalysis] Error processing ${url}:`, error);

    return {
      url,
      faceRatio: null,
      descriptor: null,
      features: {
        faceShape: "Unknown",
        noseLengthType: "Unknown",
        eyeColor: "Unknown",
        mouthWidthType: "Unknown",
        eyebrowDistance: "Unknown",
        lipFullness: "Unknown",
        eyeOpenness: "Unknown",
        foreheadHeight: "Unknown"
      }
    };
  }
  */
}

// Original implementation commented out to prevent TensorFlow.js errors
/*
await ensureModelsLoaded();
const image = await fetchImage(url);
const detection = await faceapi
  .detectSingleFace(image as any)
  .withFaceLandmarks()
  .withFaceDescriptor();

if (!detection) return { url, detection: null };

const { box } = detection.detection;
const faceRatio = box.width / box.height;
const landmarks = detection.landmarks;
const descriptor = detection.descriptor;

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
*/
// }
