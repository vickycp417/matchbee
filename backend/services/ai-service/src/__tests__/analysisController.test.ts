import request from 'supertest';
import express, { Express } from 'express';
import cors from 'cors';
import * as faceAnalysisService from '../services/analysis/faceAnalysisService';
import analysisRouter from '../routes/analysis';
import { errorHandler } from '../middleware/errorHandler';

// Mock the face analysis service
jest.mock('../services/analysis/faceAnalysisService', () => ({
  __esModule: true,
  processImage: jest.fn(),
}));
jest.mock('../services/analysis/photoQualityService');
jest.mock('../middleware/auth', () => ({
  __esModule: true,
  default: () => (_req: any, _res: any, next: any) => next(),
}));

// Create a test app
const createTestApp = (): Express => {
  const app = express();
  
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  
  app.use('/api', analysisRouter);
  
  app.use((err: any, req: any, res: any, next: any) => {
    errorHandler(err, req, res, next);
  });
  
  return app;
};

describe('Analysis Controller', () => {
  let app: Express;

  beforeAll(() => {
    app = createTestApp();
  });

  describe('POST /api/analysis/faces', () => {
    it('should analyze faces and return facial features', async () => {
      const mockFaceAnalysis = {
        url: 'https://example.com/photo.jpg',
        faceRatio: 1.2,
        features: {
          faceShape: 'Oval',
          eyeColor: 'Brown',
          noseLengthType: 'Average',
          mouthWidthType: 'Average',
          eyebrowDistance: 'Average',
          lipFullness: 'Average',
          eyeOpenness: 'Average',
          foreheadHeight: 'Average'
        }
      };

      (faceAnalysisService.processImage as jest.Mock).mockResolvedValue(mockFaceAnalysis);

      const response = await request(app)
        .post('/api/analysis/faces')
        .send({
          photoUrls: ['https://example.com/photo.jpg']
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.results).toHaveLength(1);
      expect(response.body.results[0]).toHaveProperty('url');
      expect(response.body.results[0]).toHaveProperty('faceDetected');
      expect(response.body.results[0]).toHaveProperty('features');
      expect(response.body.results[0].features).toHaveProperty('faceShape');
      expect(response.body.results[0].features).toHaveProperty('eyeColor');
    });

    it('should handle multiple photos', async () => {
      const mockFaceAnalysis1 = {
        url: 'https://example.com/photo1.jpg',
        faceRatio: 1.2,
        features: {
          faceShape: 'Oval',
          eyeColor: 'Brown',
          noseLengthType: 'Average',
          mouthWidthType: 'Average',
          eyebrowDistance: 'Average',
          lipFullness: 'Average',
          eyeOpenness: 'Average',
          foreheadHeight: 'Average'
        }
      };

      const mockFaceAnalysis2 = {
        url: 'https://example.com/photo2.jpg',
        faceRatio: 1.1,
        features: {
          faceShape: 'Round',
          eyeColor: 'Blue',
          noseLengthType: 'Long',
          mouthWidthType: 'Wide',
          eyebrowDistance: 'Close',
          lipFullness: 'Full',
          eyeOpenness: 'Large',
          foreheadHeight: 'High'
        }
      };

      (faceAnalysisService.processImage as jest.Mock)
        .mockResolvedValueOnce(mockFaceAnalysis1)
        .mockResolvedValueOnce(mockFaceAnalysis2);

      const response = await request(app)
        .post('/api/analysis/faces')
        .send({
          photoUrls: ['https://example.com/photo1.jpg', 'https://example.com/photo2.jpg']
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.results).toHaveLength(2);
      expect(response.body.count).toBe(2);
    });

    it('should return validation error for missing photoUrls', async () => {
      const response = await request(app)
        .post('/api/analysis/faces')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return validation error for empty photoUrls array', async () => {
      const response = await request(app)
        .post('/api/analysis/faces')
        .send({
          photoUrls: []
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return validation error for invalid URL', async () => {
      const response = await request(app)
        .post('/api/analysis/faces')
        .send({
          photoUrls: ['not-a-valid-url']
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should handle face analysis errors gracefully', async () => {
      (faceAnalysisService.processImage as jest.Mock).mockRejectedValue(
        new Error('Face analysis failed')
      );

      const response = await request(app)
        .post('/api/analysis/faces')
        .send({
          photoUrls: ['https://example.com/photo.jpg']
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.results[0]).toHaveProperty('error');
      expect(response.body.results[0].faceDetected).toBe(false);
    });
  });

  describe('POST /api/analysis/photos', () => {
    it('should analyze photos and return quality metrics', async () => {
      const mockFaceAnalysis = {
        url: 'https://example.com/photo.jpg',
        faceRatio: 1.2,
        features: {}
      };

      (faceAnalysisService.processImage as jest.Mock).mockResolvedValue(mockFaceAnalysis);

      const response = await request(app)
        .post('/api/analysis/photos')
        .send({
          photoUrls: ['https://example.com/photo.jpg']
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.results).toHaveLength(1);
      expect(response.body.results[0]).toHaveProperty('url');
      expect(response.body.results[0]).toHaveProperty('quality');
      expect(response.body.results[0]).toHaveProperty('faceDetected');
      expect(response.body.results[0]).toHaveProperty('brightness');
      expect(response.body.results[0]).toHaveProperty('clarity');
    });
  });
});
