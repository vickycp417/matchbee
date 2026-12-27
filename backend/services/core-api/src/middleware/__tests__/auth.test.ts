import { authMiddleware, serviceAuthMiddleware } from '../auth';
import JWTHandler from '../../utils/jwt';
import config from '../../config/environment';

describe('authentication middleware', () => {
  const jwtHandler = new JWTHandler(config.jwtSecret, config.serviceJwtSecret);

  const makeRequest = (authorization: string) => ({
    header: jest.fn().mockReturnValue(authorization),
  }) as any;

  const makeResponse = () => {
    const response: any = { status: jest.fn(), json: jest.fn() };
    response.status.mockReturnValue(response);
    return response;
  };

  it('maps the generated user token subject onto req.user.id', async () => {
    const req = makeRequest(`Bearer ${jwtHandler.generateUserToken('user-42')}`);
    const res = makeResponse();
    const next = jest.fn();

    await authMiddleware(req, res, next);

    expect(req.user.id).toBe('user-42');
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('rejects a service token on a user-authenticated route', async () => {
    const req = makeRequest(`Bearer ${jwtHandler.generateServiceToken('worker-service')}`);
    const res = makeResponse();

    await authMiddleware(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('maps service user context from userId onto req.user.id', async () => {
    const req = makeRequest(`Bearer ${jwtHandler.generateServiceToken('ai-service', [], 'user-42')}`);
    const res = makeResponse();
    const next = jest.fn();

    await serviceAuthMiddleware(req, res, next);

    expect(req.user.id).toBe('user-42');
    expect(next).toHaveBeenCalledTimes(1);
  });
});
