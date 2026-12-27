import * as faceapi from 'face-api.js';
import fetch from 'node-fetch';
import * as canvas from 'canvas';
import { extractFacialLandmarks,processImage } from './faceAnalysisService';

// Type assertions for the monkeyPatch
const { Canvas, Image, ImageData } = canvas;
faceapi.env.monkeyPatch({
  Canvas: Canvas as any,
  Image: Image as any,
  ImageData: ImageData as any,
  fetch: fetch as any,
});

export interface AdvancedFacialFeatures {
  // Basic features from existing service
  faceShape: string;
  noseLengthType: string;
  eyeColor: string;
  mouthWidthType: string;
  eyebrowDistance: string;
  lipFullness: string;
  eyeOpenness: string;
  foreheadHeight: string;
  
  // Advanced features
  symmetryScore: number;
  attractivenessScore: number;
  facialHarmonyScore: number;
  goldenRatioScore: number;
  skinQualityScore: number;
  
  // Detailed measurements
  measurements: {
    faceWidth: number;
    faceHeight: number;
    eyeDistance: number;
    noseWidth: number;
    mouthWidth: number;
    jawlineSharpness: number;
    cheekboneProminence: number;
  };
  
  // Confidence scores for each feature
  confidence: {
    symmetry: number;
    attractiveness: number;
    harmony: number;
    goldenRatio: number;
    skinQuality: number;
  };
}

export interface FacialCompatibilityResult {
  compatibilityScore: number;
  harmonyScore: number;
  complementaryScore: number;
  attractivenessBalance: number;
  confidenceScore: number;
  explanation: string[];
}

/**
 * Fetches an image from a URL and returns a Canvas image.
 */
async function fetchImage(url: string): Promise<canvas.Canvas> {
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
 * Enhanced facial feature extraction with symmetry analysis and attractiveness scoring
 */
export async function extractAdvancedFacialFeatures(url: string): Promise<AdvancedFacialFeatures | null> {
  try {
    // Load models
    await ensureModelsLoaded();
    
    // Get basic features from existing service
    const basicResult = await processImage(url);
    if (!basicResult || !basicResult.features) {
      return null;
    }

    const image = await fetchImage(url);
    const detection = await faceapi.detectSingleFace(image as any).withFaceLandmarks();
    
    if (!detection) {
      return null;
    }

    const landmarks = detection.landmarks;
    
    // Calculate advanced features
    const symmetryScore = calculateFacialSymmetry(landmarks);
    const attractivenessScore = calculateAttractivenessScore(landmarks, image);
    const facialHarmonyScore = calculateFacialHarmony(landmarks);
    const goldenRatioScore = calculateGoldenRatioScore(landmarks);
    const skinQualityScore = calculateSkinQuality(image, landmarks);
    
    // Calculate detailed measurements
    const measurements = calculateDetailedMeasurements(landmarks);
    
    // Calculate confidence scores
    const confidence = calculateConfidenceScores(landmarks, image);

    return {
      // Basic features from existing service
      faceShape: basicResult.features.faceShape,
      noseLengthType: basicResult.features.noseLengthType,
      eyeColor: basicResult.features.eyeColor,
      mouthWidthType: basicResult.features.mouthWidthType,
      eyebrowDistance: basicResult.features.eyebrowDistance,
      lipFullness: basicResult.features.lipFullness,
      eyeOpenness: basicResult.features.eyeOpenness,
      foreheadHeight: basicResult.features.foreheadHeight,
      
      // Advanced features
      symmetryScore,
      attractivenessScore,
      facialHarmonyScore,
      goldenRatioScore,
      skinQualityScore,
      measurements,
      confidence
    };
  } catch (error) {
    console.error('Error extracting advanced facial features:', error);
    return null;
  }
}

/**
 * Calculate facial symmetry score using landmark analysis
 */
function calculateFacialSymmetry(landmarks: any): number {
  try {
    const jaw = landmarks.getJawOutline();
    const leftEye = landmarks.getLeftEye();
    const rightEye = landmarks.getRightEye();
    const nose = landmarks.getNose();
    const mouth = landmarks.getMouth();
    
    // Calculate face center line
    const faceCenter = calculateFaceCenter(jaw);
    
    let symmetryScores: number[] = [];
    
    // Eye symmetry
    const eyeSymmetry = calculateEyeSymmetry(leftEye, rightEye, faceCenter);
    symmetryScores.push(eyeSymmetry);
    
    // Nose symmetry
    const noseSymmetry = calculateNoseSymmetry(nose, faceCenter);
    symmetryScores.push(noseSymmetry);
    
    // Mouth symmetry
    const mouthSymmetry = calculateMouthSymmetry(mouth, faceCenter);
    symmetryScores.push(mouthSymmetry);
    
    // Jawline symmetry
    const jawSymmetry = calculateJawlineSymmetry(jaw, faceCenter);
    symmetryScores.push(jawSymmetry);
    
    // Calculate weighted average
    const weights = [0.3, 0.2, 0.3, 0.2]; // Eyes and mouth are more important
    const weightedScore = symmetryScores.reduce((sum, score, index) => 
      sum + (score * weights[index]), 0
    );
    
    return Math.min(100, Math.max(0, weightedScore));
  } catch (error) {
    console.error('Error calculating facial symmetry:', error);
    return 50; // Default neutral score
  }
}

/**
 * Calculate attractiveness score using ML-based algorithms
 */
function calculateAttractivenessScore(landmarks: any, image: canvas.Canvas): number {
  try {
    let attractivenessFactors: number[] = [];
    
    // Golden ratio proportions
    const goldenRatio = calculateGoldenRatioScore(landmarks);
    attractivenessFactors.push(goldenRatio * 0.25);
    
    // Facial symmetry
    const symmetry = calculateFacialSymmetry(landmarks);
    attractivenessFactors.push(symmetry * 0.25);
    
    // Feature harmony
    const harmony = calculateFacialHarmony(landmarks);
    attractivenessFactors.push(harmony * 0.2);
    
    // Skin quality
    const skinQuality = calculateSkinQuality(image, landmarks);
    attractivenessFactors.push(skinQuality * 0.15);
    
    // Eye attractiveness
    const eyeScore = calculateEyeAttractiveness(landmarks);
    attractivenessFactors.push(eyeScore * 0.15);
    
    const totalScore = attractivenessFactors.reduce((sum, score) => sum + score, 0);
    return Math.min(100, Math.max(0, totalScore));
  } catch (error) {
    console.error('Error calculating attractiveness score:', error);
    return 50;
  }
}

/**
 * Calculate facial harmony score based on feature proportions
 */
function calculateFacialHarmony(landmarks: any): number {
  try {
    const jaw = landmarks.getJawOutline();
    const leftEye = landmarks.getLeftEye();
    const rightEye = landmarks.getRightEye();
    const nose = landmarks.getNose();
    const mouth = landmarks.getMouth();
    
    let harmonyScores: number[] = [];
    
    // Face proportions (rule of thirds)
    const faceProportions = calculateFaceProportions(jaw, leftEye, rightEye, nose, mouth);
    harmonyScores.push(faceProportions);
    
    // Feature size relationships
    const featureSizeHarmony = calculateFeatureSizeHarmony(leftEye, rightEye, nose, mouth);
    harmonyScores.push(featureSizeHarmony);
    
    // Vertical alignment
    const verticalAlignment = calculateVerticalAlignment(nose, mouth, jaw);
    harmonyScores.push(verticalAlignment);
    
    // Horizontal balance
    const horizontalBalance = calculateHorizontalBalance(leftEye, rightEye, mouth);
    harmonyScores.push(horizontalBalance);
    
    return harmonyScores.reduce((sum, score) => sum + score, 0) / harmonyScores.length;
  } catch (error) {
    console.error('Error calculating facial harmony:', error);
    return 50;
  }
}

/**
 * Calculate golden ratio score based on facial proportions
 */
function calculateGoldenRatioScore(landmarks: any): number {
  try {
    const jaw = landmarks.getJawOutline();
    const leftEye = landmarks.getLeftEye();
    const rightEye = landmarks.getRightEye();
    const nose = landmarks.getNose();
    const mouth = landmarks.getMouth();
    
    const goldenRatio = 1.618;
    let ratioScores: number[] = [];
    
    // Face width to height ratio
    const faceWidth = Math.abs(jaw[0].x - jaw[jaw.length - 1].x);
    const faceHeight = Math.abs(jaw[Math.floor(jaw.length / 2)].y - jaw[0].y);
    const faceRatio = faceHeight / faceWidth;
    const faceRatioScore = 100 - Math.abs(faceRatio - goldenRatio) * 50;
    ratioScores.push(Math.max(0, faceRatioScore));
    
    // Eye to mouth distance vs mouth to chin distance
    const eyeLevel = (leftEye[0].y + rightEye[0].y) / 2;
    const mouthLevel = mouth[3].y;
    const chinLevel = jaw[Math.floor(jaw.length / 2)].y;
    
    const eyeToMouth = Math.abs(mouthLevel - eyeLevel);
    const mouthToChin = Math.abs(chinLevel - mouthLevel);
    const verticalRatio = eyeToMouth / mouthToChin;
    const verticalRatioScore = 100 - Math.abs(verticalRatio - goldenRatio) * 30;
    ratioScores.push(Math.max(0, verticalRatioScore));
    
    // Nose width to mouth width ratio
    const noseWidth = Math.abs(nose[4].x - nose[0].x);
    const mouthWidth = Math.abs(mouth[0].x - mouth[6].x);
    const noseToMouthRatio = mouthWidth / noseWidth;
    const noseRatioScore = 100 - Math.abs(noseToMouthRatio - goldenRatio) * 25;
    ratioScores.push(Math.max(0, noseRatioScore));
    
    return ratioScores.reduce((sum, score) => sum + score, 0) / ratioScores.length;
  } catch (error) {
    console.error('Error calculating golden ratio score:', error);
    return 50;
  }
}

/**
 * Calculate skin quality score based on image analysis
 */
function calculateSkinQuality(image: canvas.Canvas, landmarks: any): number {
  try {
    const ctx = image.getContext('2d');
    const jaw = landmarks.getJawOutline();
    
    // Sample skin areas (cheeks, forehead)
    const skinAreas = getSkinSampleAreas(landmarks);
    let qualityScores: number[] = [];
    
    for (const area of skinAreas) {
      const { x, y, width, height } = area;
      const imageData = ctx.getImageData(x, y, width, height);
      
      // Calculate smoothness (variance in pixel values)
      const smoothness = calculateSkinSmoothness(imageData);
      qualityScores.push(smoothness);
      
      // Calculate evenness (color consistency)
      const evenness = calculateSkinEvenness(imageData);
      qualityScores.push(evenness);
    }
    
    return qualityScores.reduce((sum, score) => sum + score, 0) / qualityScores.length;
  } catch (error) {
    console.error('Error calculating skin quality:', error);
    return 50;
  }
}

/**
 * Calculate detailed facial measurements
 */
function calculateDetailedMeasurements(landmarks: any): AdvancedFacialFeatures['measurements'] {
  const jaw = landmarks.getJawOutline();
  const leftEye = landmarks.getLeftEye();
  const rightEye = landmarks.getRightEye();
  const nose = landmarks.getNose();
  const mouth = landmarks.getMouth();
  
  return {
    faceWidth: Math.abs(jaw[0].x - jaw[jaw.length - 1].x),
    faceHeight: Math.abs(jaw[Math.floor(jaw.length / 2)].y - jaw[0].y),
    eyeDistance: Math.abs(leftEye[3].x - rightEye[0].x),
    noseWidth: Math.abs(nose[4].x - nose[0].x),
    mouthWidth: Math.abs(mouth[0].x - mouth[6].x),
    jawlineSharpness: calculateJawlineSharpness(jaw),
    cheekboneProminence: calculateCheekboneProminence(jaw)
  };
}

/**
 * Calculate confidence scores for each feature analysis
 */
function calculateConfidenceScores(landmarks: any, image: canvas.Canvas): AdvancedFacialFeatures['confidence'] {
  // Calculate confidence based on landmark quality and image clarity
  const landmarkQuality = calculateLandmarkQuality(landmarks);
  const imageClarity = calculateImageClarity(image);
  
  const baseConfidence = (landmarkQuality + imageClarity) / 2;
  
  return {
    symmetry: Math.min(100, baseConfidence * 1.1), // Symmetry is easier to measure
    attractiveness: Math.min(100, baseConfidence * 0.8), // Attractiveness is more subjective
    harmony: Math.min(100, baseConfidence * 0.9),
    goldenRatio: Math.min(100, baseConfidence * 1.0),
    skinQuality: Math.min(100, baseConfidence * 0.7) // Skin quality depends on image quality
  };
}

/**
 * Enhanced facial compatibility engine with confidence scoring
 */
export async function calculateEnhancedFacialCompatibility(
  userFeatures: AdvancedFacialFeatures,
  candidateFeatures: AdvancedFacialFeatures
): Promise<FacialCompatibilityResult> {
  try {
    let compatibilityFactors: number[] = [];
    let explanations: string[] = [];
    
    // Direct feature matching (similar features)
    const directMatch = calculateDirectFeatureMatch(userFeatures, candidateFeatures);
    compatibilityFactors.push(directMatch * 0.3);
    if (directMatch > 70) {
      explanations.push('Similar facial features');
    }
    
    // Complementary features (opposite can be attractive)
    const complementaryMatch = calculateComplementaryMatch(userFeatures, candidateFeatures);
    compatibilityFactors.push(complementaryMatch * 0.25);
    if (complementaryMatch > 70) {
      explanations.push('Complementary facial harmony');
    }
    
    // Attractiveness balance
    const attractivenessBalance = calculateAttractivenessBalance(
      userFeatures.attractivenessScore,
      candidateFeatures.attractivenessScore
    );
    compatibilityFactors.push(attractivenessBalance * 0.2);
    if (attractivenessBalance > 75) {
      explanations.push('Balanced attractiveness levels');
    }
    
    // Symmetry compatibility
    const symmetryMatch = calculateSymmetryCompatibility(
      userFeatures.symmetryScore,
      candidateFeatures.symmetryScore
    );
    compatibilityFactors.push(symmetryMatch * 0.15);
    if (symmetryMatch > 80) {
      explanations.push('Compatible facial symmetry');
    }
    
    // Harmony compatibility
    const harmonyMatch = calculateHarmonyCompatibility(
      userFeatures.facialHarmonyScore,
      candidateFeatures.facialHarmonyScore
    );
    compatibilityFactors.push(harmonyMatch * 0.1);
    
    const compatibilityScore = compatibilityFactors.reduce((sum, score) => sum + score, 0);
    
    // Calculate overall confidence
    const confidenceScore = (
      userFeatures.confidence.attractiveness +
      candidateFeatures.confidence.attractiveness +
      userFeatures.confidence.harmony +
      candidateFeatures.confidence.harmony
    ) / 4;
    
    return {
      compatibilityScore: Math.round(compatibilityScore),
      harmonyScore: Math.round(harmonyMatch),
      complementaryScore: Math.round(complementaryMatch),
      attractivenessBalance: Math.round(attractivenessBalance),
      confidenceScore: Math.round(confidenceScore),
      explanation: explanations
    };
  } catch (error) {
    console.error('Error calculating enhanced facial compatibility:', error);
    return {
      compatibilityScore: 50,
      harmonyScore: 50,
      complementaryScore: 50,
      attractivenessBalance: 50,
      confidenceScore: 30,
      explanation: ['Basic compatibility assessment']
    };
  }
}

// Helper functions for calculations

function calculateFaceCenter(jaw: any[]): { x: number; y: number } {
  const leftJaw = jaw[0];
  const rightJaw = jaw[jaw.length - 1];
  return {
    x: (leftJaw.x + rightJaw.x) / 2,
    y: (leftJaw.y + rightJaw.y) / 2
  };
}

function calculateEyeSymmetry(leftEye: any[], rightEye: any[], faceCenter: any): number {
  const leftEyeCenter = getPointsCenter(leftEye);
  const rightEyeCenter = getPointsCenter(rightEye);
  
  const leftDistance = Math.abs(leftEyeCenter.x - faceCenter.x);
  const rightDistance = Math.abs(rightEyeCenter.x - faceCenter.x);
  
  const symmetryRatio = Math.min(leftDistance, rightDistance) / Math.max(leftDistance, rightDistance);
  return symmetryRatio * 100;
}

function calculateNoseSymmetry(nose: any[], faceCenter: any): number {
  const noseTip = nose[nose.length - 1];
  const noseBase = nose[0];
  
  const noseCenter = { x: (noseTip.x + noseBase.x) / 2, y: (noseTip.y + noseBase.y) / 2 };
  const deviation = Math.abs(noseCenter.x - faceCenter.x);
  
  // Lower deviation = higher symmetry
  return Math.max(0, 100 - (deviation * 5));
}

function calculateMouthSymmetry(mouth: any[], faceCenter: any): number {
  const leftCorner = mouth[0];
  const rightCorner = mouth[6];
  
  const leftDistance = Math.abs(leftCorner.x - faceCenter.x);
  const rightDistance = Math.abs(rightCorner.x - faceCenter.x);
  
  const symmetryRatio = Math.min(leftDistance, rightDistance) / Math.max(leftDistance, rightDistance);
  return symmetryRatio * 100;
}

function calculateJawlineSymmetry(jaw: any[], faceCenter: any): number {
  const leftJaw = jaw.slice(0, Math.floor(jaw.length / 2));
  const rightJaw = jaw.slice(Math.ceil(jaw.length / 2));
  
  let symmetryScores: number[] = [];
  
  for (let i = 0; i < Math.min(leftJaw.length, rightJaw.length); i++) {
    const leftPoint = leftJaw[i];
    const rightPoint = rightJaw[rightJaw.length - 1 - i];
    
    const leftDistance = Math.abs(leftPoint.x - faceCenter.x);
    const rightDistance = Math.abs(rightPoint.x - faceCenter.x);
    
    const ratio = Math.min(leftDistance, rightDistance) / Math.max(leftDistance, rightDistance);
    symmetryScores.push(ratio * 100);
  }
  
  return symmetryScores.reduce((sum, score) => sum + score, 0) / symmetryScores.length;
}

function calculateFaceProportions(jaw: any[], leftEye: any[], rightEye: any[], nose: any[], mouth: any[]): number {
  // Implement rule of thirds for face proportions
  const faceHeight = Math.abs(jaw[Math.floor(jaw.length / 2)].y - jaw[0].y);
  const upperThird = faceHeight / 3;
  const middleThird = faceHeight / 3;
  const lowerThird = faceHeight / 3;
  
  // Check if features align with rule of thirds
  const eyeLevel = (leftEye[0].y + rightEye[0].y) / 2;
  const noseLevel = nose[nose.length - 1].y;
  const mouthLevel = mouth[3].y;
  
  // Calculate deviations from ideal proportions
  const eyeDeviation = Math.abs((eyeLevel - jaw[0].y) - upperThird);
  const noseDeviation = Math.abs((noseLevel - jaw[0].y) - (upperThird + middleThird));
  
  const avgDeviation = (eyeDeviation + noseDeviation) / 2;
  return Math.max(0, 100 - (avgDeviation / faceHeight) * 200);
}

function calculateFeatureSizeHarmony(leftEye: any[], rightEye: any[], nose: any[], mouth: any[]): number {
  // Calculate relative sizes of features
  const eyeSize = getFeatureSize(leftEye) + getFeatureSize(rightEye);
  const noseSize = getFeatureSize(nose);
  const mouthSize = getFeatureSize(mouth);
  
  // Ideal ratios (simplified)
  const idealEyeToNose = 1.2;
  const idealMouthToNose = 1.5;
  
  const eyeToNoseRatio = eyeSize / noseSize;
  const mouthToNoseRatio = mouthSize / noseSize;
  
  const eyeScore = 100 - Math.abs(eyeToNoseRatio - idealEyeToNose) * 50;
  const mouthScore = 100 - Math.abs(mouthToNoseRatio - idealMouthToNose) * 30;
  
  return (Math.max(0, eyeScore) + Math.max(0, mouthScore)) / 2;
}

function calculateVerticalAlignment(nose: any[], mouth: any[], jaw: any[]): number {
  const noseTip = nose[nose.length - 1];
  const mouthCenter = getPointsCenter(mouth);
  const chinPoint = jaw[Math.floor(jaw.length / 2)];
  
  // Check if nose, mouth, and chin are vertically aligned
  const noseToMouthDeviation = Math.abs(noseTip.x - mouthCenter.x);
  const mouthToChinDeviation = Math.abs(mouthCenter.x - chinPoint.x);
  
  const avgDeviation = (noseToMouthDeviation + mouthToChinDeviation) / 2;
  return Math.max(0, 100 - avgDeviation * 2);
}

function calculateHorizontalBalance(leftEye: any[], rightEye: any[], mouth: any[]): number {
  const leftEyeCenter = getPointsCenter(leftEye);
  const rightEyeCenter = getPointsCenter(rightEye);
  const mouthCenter = getPointsCenter(mouth);
  
  const eyeCenterX = (leftEyeCenter.x + rightEyeCenter.x) / 2;
  const deviation = Math.abs(eyeCenterX - mouthCenter.x);
  
  return Math.max(0, 100 - deviation * 3);
}

function calculateEyeAttractiveness(landmarks: any): number {
  const leftEye = landmarks.getLeftEye();
  const rightEye = landmarks.getRightEye();
  
  // Eye size and shape factors
  const leftEyeSize = getFeatureSize(leftEye);
  const rightEyeSize = getFeatureSize(rightEye);
  const eyeSizeBalance = Math.min(leftEyeSize, rightEyeSize) / Math.max(leftEyeSize, rightEyeSize);
  
  // Eye spacing (ideal is about 1 eye width apart)
  const eyeDistance = Math.abs(leftEye[3].x - rightEye[0].x);
  const avgEyeWidth = (leftEyeSize + rightEyeSize) / 2;
  const spacingRatio = eyeDistance / avgEyeWidth;
  const spacingScore = 100 - Math.abs(spacingRatio - 1.0) * 50;
  
  return (eyeSizeBalance * 100 * 0.6) + (Math.max(0, spacingScore) * 0.4);
}

function getSkinSampleAreas(landmarks: any): Array<{x: number, y: number, width: number, height: number}> {
  const jaw = landmarks.getJawOutline();
  const leftEye = landmarks.getLeftEye();
  const rightEye = landmarks.getRightEye();
  
  // Sample areas on cheeks and forehead
  const leftCheek = {
    x: Math.floor(jaw[2].x),
    y: Math.floor((leftEye[0].y + jaw[2].y) / 2),
    width: 20,
    height: 20
  };
  
  const rightCheek = {
    x: Math.floor(jaw[jaw.length - 3].x),
    y: Math.floor((rightEye[0].y + jaw[jaw.length - 3].y) / 2),
    width: 20,
    height: 20
  };
  
  return [leftCheek, rightCheek];
}

function calculateSkinSmoothness(imageData: canvas.ImageData): number {
  const data = imageData.data;
  let variance = 0;
  let mean = 0;
  
  // Calculate mean brightness
  for (let i = 0; i < data.length; i += 4) {
    const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
    mean += brightness;
  }
  mean /= (data.length / 4);
  
  // Calculate variance
  for (let i = 0; i < data.length; i += 4) {
    const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
    variance += Math.pow(brightness - mean, 2);
  }
  variance /= (data.length / 4);
  
  // Lower variance = smoother skin
  return Math.max(0, 100 - Math.sqrt(variance));
}

function calculateSkinEvenness(imageData: canvas.ImageData): number {
  const data = imageData.data;
  let colorVariance = 0;
  
  // Calculate color consistency
  for (let i = 0; i < data.length - 4; i += 4) {
    const r1 = data[i], g1 = data[i + 1], b1 = data[i + 2];
    const r2 = data[i + 4], g2 = data[i + 5], b2 = data[i + 6];
    
    const colorDiff = Math.sqrt(
      Math.pow(r2 - r1, 2) + Math.pow(g2 - g1, 2) + Math.pow(b2 - b1, 2)
    );
    colorVariance += colorDiff;
  }
  
  colorVariance /= (data.length / 4 - 1);
  return Math.max(0, 100 - colorVariance / 2);
}

function calculateJawlineSharpness(jaw: any[]): number {
  // Calculate angles at jaw corners to determine sharpness
  const leftJaw = jaw[0];
  const leftMid = jaw[2];
  const chin = jaw[Math.floor(jaw.length / 2)];
  const rightMid = jaw[jaw.length - 3];
  const rightJaw = jaw[jaw.length - 1];
  
  const leftAngle = calculateAngle(leftJaw, leftMid, chin);
  const rightAngle = calculateAngle(rightJaw, rightMid, chin);
  
  // Sharper angles = higher sharpness score
  const avgAngle = (leftAngle + rightAngle) / 2;
  return Math.min(100, avgAngle / 90 * 100);
}

function calculateCheekboneProminence(jaw: any[]): number {
  // Estimate cheekbone prominence based on jaw width variation
  const jawWidths: number[] = [];
  
  for (let i = 1; i < jaw.length - 1; i++) {
    const oppositeIndex = jaw.length - 1 - i;
    if (oppositeIndex > i) {
      const width = Math.abs(jaw[i].x - jaw[oppositeIndex].x);
      jawWidths.push(width);
    }
  }
  
  if (jawWidths.length === 0) return 50;
  
  const maxWidth = Math.max(...jawWidths);
  const minWidth = Math.min(...jawWidths);
  const prominence = (maxWidth - minWidth) / maxWidth * 100;
  
  return Math.min(100, prominence);
}

function calculateLandmarkQuality(landmarks: any): number {
  // Assess landmark detection quality based on point distribution
  const allPoints = [
    ...landmarks.getJawOutline(),
    ...landmarks.getLeftEyeBrow(),
    ...landmarks.getRightEyeBrow(),
    ...landmarks.getLeftEye(),
    ...landmarks.getRightEye(),
    ...landmarks.getNose(),
    ...landmarks.getMouth()
  ];
  
  // Check for reasonable point distribution
  const xCoords = allPoints.map((p: any) => p.x);
  const yCoords = allPoints.map((p: any) => p.y);
  
  const xRange = Math.max(...xCoords) - Math.min(...xCoords);
  const yRange = Math.max(...yCoords) - Math.min(...yCoords);
  
  // Good landmarks should have reasonable face proportions
  const aspectRatio = yRange / xRange;
  const qualityScore = aspectRatio > 1.0 && aspectRatio < 2.0 ? 90 : 60;
  
  return qualityScore;
}

function calculateImageClarity(image: canvas.Canvas): number {
  // Simple image clarity assessment based on edge detection
  const ctx = image.getContext('2d');
  const imageData = ctx.getImageData(0, 0, Math.min(100, image.width), Math.min(100, image.height));
  const data = imageData.data;
  
  let edgeStrength = 0;
  const width = imageData.width;
  
  for (let i = 0; i < data.length - width * 4; i += 4) {
    const current = (data[i] + data[i + 1] + data[i + 2]) / 3;
    const below = (data[i + width * 4] + data[i + width * 4 + 1] + data[i + width * 4 + 2]) / 3;
    edgeStrength += Math.abs(current - below);
  }
  
  // Higher edge strength indicates clearer image
  return Math.min(100, edgeStrength / (data.length / 4) * 2);
}

function calculateDirectFeatureMatch(user: AdvancedFacialFeatures, candidate: AdvancedFacialFeatures): number {
  let matchScores: number[] = [];
  
  // Basic feature matching
  const basicFeatures = ['faceShape', 'eyeColor', 'noseLengthType', 'mouthWidthType'];
  basicFeatures.forEach(feature => {
    if (user[feature as keyof AdvancedFacialFeatures] === candidate[feature as keyof AdvancedFacialFeatures]) {
      matchScores.push(100);
    } else {
      matchScores.push(0);
    }
  });
  
  // Numerical feature similarity
  const symmetryMatch = 100 - Math.abs(user.symmetryScore - candidate.symmetryScore);
  const attractivenessMatch = 100 - Math.abs(user.attractivenessScore - candidate.attractivenessScore);
  const harmonyMatch = 100 - Math.abs(user.facialHarmonyScore - candidate.facialHarmonyScore);
  
  matchScores.push(symmetryMatch, attractivenessMatch, harmonyMatch);
  
  return matchScores.reduce((sum, score) => sum + score, 0) / matchScores.length;
}

function calculateComplementaryMatch(user: AdvancedFacialFeatures, candidate: AdvancedFacialFeatures): number {
  // Define complementary feature pairs
  const complementaryPairs: Record<string, Record<string, number>> = {
    faceShape: {
      'Round-Oval': 85,
      'Square-Round': 80,
      'Heart-Oval': 90,
      'Diamond-Oval': 85
    },
    noseLengthType: {
      'Long-Short': 75,
      'Short-Average': 80,
      'Average-Long': 70
    }
  };
  
  let complementaryScores: number[] = [];
  
  // Check complementary face shapes
  const faceShapePair = `${user.faceShape}-${candidate.faceShape}`;
  const reverseFaceShapePair = `${candidate.faceShape}-${user.faceShape}`;
  
  const faceShapeScore = complementaryPairs.faceShape[faceShapePair] || 
                        complementaryPairs.faceShape[reverseFaceShapePair] || 50;
  complementaryScores.push(faceShapeScore);
  
  // Check complementary nose types
  const nosePair = `${user.noseLengthType}-${candidate.noseLengthType}`;
  const reverseNosePair = `${candidate.noseLengthType}-${user.noseLengthType}`;
  
  const noseScore = complementaryPairs.noseLengthType[nosePair] || 
                   complementaryPairs.noseLengthType[reverseNosePair] || 50;
  complementaryScores.push(noseScore);
  
  return complementaryScores.reduce((sum, score) => sum + score, 0) / complementaryScores.length;
}

function calculateAttractivenessBalance(userScore: number, candidateScore: number): number {
  // People tend to match with others of similar attractiveness levels
  const difference = Math.abs(userScore - candidateScore);
  return Math.max(0, 100 - difference * 2);
}

function calculateSymmetryCompatibility(userSymmetry: number, candidateSymmetry: number): number {
  const difference = Math.abs(userSymmetry - candidateSymmetry);
  return Math.max(0, 100 - difference * 1.5);
}

function calculateHarmonyCompatibility(userHarmony: number, candidateHarmony: number): number {
  const difference = Math.abs(userHarmony - candidateHarmony);
  return Math.max(0, 100 - difference * 1.2);
}

// Utility functions
function getPointsCenter(points: any[]): { x: number; y: number } {
  const x = points.reduce((sum, p) => sum + p.x, 0) / points.length;
  const y = points.reduce((sum, p) => sum + p.y, 0) / points.length;
  return { x, y };
}

function getFeatureSize(points: any[]): number {
  const xCoords = points.map((p: any) => p.x);
  const yCoords = points.map((p: any) => p.y);
  const width = Math.max(...xCoords) - Math.min(...xCoords);
  const height = Math.max(...yCoords) - Math.min(...yCoords);
  return width * height;
}

function calculateAngle(p1: any, p2: any, p3: any): number {
  const a = Math.sqrt(Math.pow(p2.x - p3.x, 2) + Math.pow(p2.y - p3.y, 2));
  const b = Math.sqrt(Math.pow(p1.x - p3.x, 2) + Math.pow(p1.y - p3.y, 2));
  const c = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
  
  const angle = Math.acos((a * a + c * c - b * b) / (2 * a * c));
  return angle * (180 / Math.PI);
}

let modelsLoaded = false;
async function ensureModelsLoaded() {
  if (!modelsLoaded) {
    await faceapi.nets.ssdMobilenetv1.loadFromDisk('./facemodels');
    await faceapi.nets.faceLandmark68Net.loadFromDisk('./facemodels');
    await faceapi.nets.faceRecognitionNet.loadFromDisk('./facemodels');
    modelsLoaded = true;
  }
}