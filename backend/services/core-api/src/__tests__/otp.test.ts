import { redisClient } from '../config/redis';
import { generateOTP, sendOtpEmail, verifyOTP } from '../services/auth/otp';

describe('email OTP service', () => {
  const originalSecret = process.env.OTP_SECRET;
  const originalApiKey = process.env.RESEND_API_KEY;
  const originalFrom = process.env.OTP_FROM_EMAIL;

  beforeEach(() => {
    process.env.OTP_SECRET = 'test-secret-with-at-least-32-characters';
    jest.restoreAllMocks();
  });

  afterAll(() => {
    process.env.OTP_SECRET = originalSecret;
    process.env.RESEND_API_KEY = originalApiKey;
    process.env.OTP_FROM_EMAIL = originalFrom;
  });

  it('creates a six-digit code and stores only its digest with a five-minute expiry', async () => {
    jest.spyOn(redisClient, 'eval').mockResolvedValue(1 as never);
    const set = jest.spyOn(redisClient, 'set').mockResolvedValue('OK' as never);

    const code = await generateOTP(' Person@Example.com ', '127.0.0.1');

    expect(code).toMatch(/^\d{6}$/);
    expect(set).toHaveBeenCalledWith(expect.any(String), expect.not.stringMatching(code), { EX: 300 });
  });

  it('rejects a send request when the Redis rate limiter blocks it', async () => {
    jest.spyOn(redisClient, 'eval').mockResolvedValue(0 as never);
    const set = jest.spyOn(redisClient, 'set');

    await expect(generateOTP('person@example.com', '127.0.0.1')).rejects.toThrow('OTP rate limit exceeded');
    expect(set).not.toHaveBeenCalled();
  });

  it('consumes a verified OTP through the atomic Redis verification script', async () => {
    const evalSpy = jest.spyOn(redisClient, 'eval').mockResolvedValue(1 as never);

    await expect(verifyOTP('person@example.com', '123456')).resolves.toBe(true);
    expect(evalSpy).toHaveBeenCalledWith(expect.stringContaining("redis.call('DEL', KEYS[1], KEYS[2])"), expect.any(Object));
  });

  it('sends the OTP using the server-side Resend API credentials', async () => {
    process.env.RESEND_API_KEY = 'test-resend-key';
    process.env.OTP_FROM_EMAIL = 'MatchBee <login@example.com>';
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, status: 200 } as Response);

    await expect(sendOtpEmail('person@example.com', '123456')).resolves.toBeUndefined();
    expect(fetchSpy).toHaveBeenCalledWith('https://api.resend.com/emails', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer test-resend-key' }),
    }));
  });
});
