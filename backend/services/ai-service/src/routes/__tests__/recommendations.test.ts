import request from 'supertest';
import { app } from '../../app';
import jwt from 'jsonwebtoken';

jest.mock('../../services/recommendation/recommendationService', () => ({
  __esModule: true,
  default: {
    getRecommendations: jest.fn().mockResolvedValue({
      results: [{
        userId: 'candidate-1',
        score: 0.82,
        photoScores: [0.8],
        faceAnalysis: { quality: 0.8, features: {} },
        modeAdjustment: 0,
        reasons: ['Strong profile compatibility'],
      }],
      cached: false,
      ttl: 300,
    }),
  },
}));
jest.mock('../../services/analysis/faceAnalysisService', () => ({
  __esModule: true,
  processImage: jest.fn(),
}));

describe('Recommendations Routes', () => {
  let serviceToken: string;

  beforeAll(() => {
    // Create a valid service token for testing
    serviceToken = jwt.sign(
      {
        sub: 'core-api',
        type: 'service',
        scope: 'recommendations,analysis,discovery',
        userId: 'test-user'
      },
      process.env.SERVICE_JWT_SECRET || 'test-secret',
      { expiresIn: '1h' }
    );
  });

  describe('POST /api/recommendations', () => {
    it('should return 401 without authentication', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('NO_SERVICE_TOKEN');
    });

    it('should return 400 with invalid request body', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${serviceToken}`)
        .send({
          userId: 'user123',
          latitude: 'invalid',
          longitude: -74.0060,
          mode: 'ninja'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 with invalid mode', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${serviceToken}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'invalid-mode',
          limit: 20
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 with invalid latitude', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${serviceToken}`)
        .send({
          userId: 'user123',
          latitude: 100, // Out of range
          longitude: -74.0060,
          mode: 'ninja'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return 400 with invalid longitude', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${serviceToken}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: 200, // Out of range
          mode: 'ninja'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return 400 with invalid limit', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${serviceToken}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 200 // Out of range
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return 200 with valid request', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${serviceToken}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.recommendations).toBeDefined();
      expect(Array.isArray(response.body.recommendations)).toBe(true);
      expect(response.body.cached).toBeDefined();
      expect(response.body.ttl).toBeDefined();
      expect(response.body.count).toBeDefined();
    });

    it('should return recommendations with correct structure', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${serviceToken}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'roam',
          limit: 5
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.recommendations.length).toBeGreaterThan(0);

      // Verify recommendation structure
      const rec = response.body.recommendations[0];
      expect(rec.userId).toBeDefined();
      expect(typeof rec.score).toBe('number');
      expect(Array.isArray(rec.photoScores)).toBe(true);
      expect(rec.faceAnalysis).toBeDefined();
      expect(typeof rec.faceAnalysis.quality).toBe('number');
      expect(typeof rec.modeAdjustment).toBe('number');
    });

    it('should accept optional filters', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${serviceToken}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 10,
          filters: {
            ageRange: { min: 25, max: 35 },
            distance: 50,
            interests: ['travel', 'music']
          }
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should reject invalid age range', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${serviceToken}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          filters: {
            ageRange: { min: 35, max: 25 } // Invalid: min > max
          }
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should support all valid modes', async () => {
      const modes = ['ninja', 'roam', 'backdoor', 'swipesizzle'];

      for (const mode of modes) {
        const response = await request(app)
          .post('/api/recommendations')
          .set('Authorization', `Bearer ${serviceToken}`)
          .send({
            userId: 'user123',
            latitude: 40.7128,
            longitude: -74.0060,
            mode,
            limit: 5
          });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      }
    });
  });
});
