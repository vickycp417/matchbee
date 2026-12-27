import { Request, Response } from 'express';
import { queueNotification } from './notificationController';

describe('Notification Controller', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let jsonMock: jest.Mock;
  let statusMock: jest.Mock;

  beforeEach(() => {
    jsonMock = jest.fn().mockReturnValue(undefined);
    statusMock = jest.fn().mockReturnValue({ json: jsonMock });
    
    mockReq = {
      body: {}
    };
    
    mockRes = {
      status: statusMock,
      json: jsonMock
    };
  });

  describe('queueNotification', () => {
    it('should queue a valid notification successfully', async () => {
      mockReq.body = {
        userId: 'user123',
        type: 'match',
        title: 'New Match!',
        body: 'You matched with Sarah',
        data: { matchId: 'match123' },
        channels: ['push', 'email', 'inapp']
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          queued: true,
          channels: ['push', 'email', 'inapp']
        })
      );
    });

    it('should use default channels if not provided', async () => {
      mockReq.body = {
        userId: 'user123',
        type: 'match',
        title: 'New Match!',
        body: 'You matched with Sarah'
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          channels: ['push', 'inapp']
        })
      );
    });

    it('should reject missing userId', async () => {
      mockReq.body = {
        type: 'match',
        title: 'New Match!',
        body: 'You matched with Sarah'
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INVALID_USER_ID'
        })
      );
    });

    it('should reject missing type', async () => {
      mockReq.body = {
        userId: 'user123',
        title: 'New Match!',
        body: 'You matched with Sarah'
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INVALID_TYPE'
        })
      );
    });

    it('should reject missing title', async () => {
      mockReq.body = {
        userId: 'user123',
        type: 'match',
        body: 'You matched with Sarah'
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INVALID_TITLE'
        })
      );
    });

    it('should reject missing body', async () => {
      mockReq.body = {
        userId: 'user123',
        type: 'match',
        title: 'New Match!'
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INVALID_BODY'
        })
      );
    });

    it('should reject invalid channels', async () => {
      mockReq.body = {
        userId: 'user123',
        type: 'match',
        title: 'New Match!',
        body: 'You matched with Sarah',
        channels: ['push', 'invalid_channel']
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INVALID_CHANNELS'
        })
      );
    });

    it('should reject non-array channels', async () => {
      mockReq.body = {
        userId: 'user123',
        type: 'match',
        title: 'New Match!',
        body: 'You matched with Sarah',
        channels: 'push'
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INVALID_CHANNELS_FORMAT'
        })
      );
    });

    it('should reject invalid data format', async () => {
      mockReq.body = {
        userId: 'user123',
        type: 'match',
        title: 'New Match!',
        body: 'You matched with Sarah',
        data: 'invalid'
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INVALID_DATA'
        })
      );
    });

    it('should reject empty userId', async () => {
      mockReq.body = {
        userId: '',
        type: 'match',
        title: 'New Match!',
        body: 'You matched with Sarah'
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INVALID_USER_ID'
        })
      );
    });

    it('should reject empty type', async () => {
      mockReq.body = {
        userId: 'user123',
        type: '',
        title: 'New Match!',
        body: 'You matched with Sarah'
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INVALID_TYPE'
        })
      );
    });

    it('should reject empty title', async () => {
      mockReq.body = {
        userId: 'user123',
        type: 'match',
        title: '',
        body: 'You matched with Sarah'
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INVALID_TITLE'
        })
      );
    });

    it('should reject empty body', async () => {
      mockReq.body = {
        userId: 'user123',
        type: 'match',
        title: 'New Match!',
        body: ''
      };

      await queueNotification(mockReq as Request, mockRes as Response);

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INVALID_BODY'
        })
      );
    });

    it('should generate unique notification IDs', async () => {
      mockReq.body = {
        userId: 'user123',
        type: 'match',
        title: 'New Match!',
        body: 'You matched with Sarah'
      };

      await queueNotification(mockReq as Request, mockRes as Response);
      const firstCall = jsonMock.mock.calls[0][0];

      jsonMock.mockClear();
      statusMock.mockClear();

      await queueNotification(mockReq as Request, mockRes as Response);
      const secondCall = jsonMock.mock.calls[0][0];

      expect(firstCall.notificationId).not.toBe(secondCall.notificationId);
    });
  });
});
