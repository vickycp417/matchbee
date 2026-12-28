import { createHmac, randomInt } from 'crypto';
import { redisClient } from '../../config/redis';

const OTP_TTL_SECONDS = 5 * 60;
const OTP_MAX_ATTEMPTS = 5;
const SEND_COOLDOWN_SECONDS = 30;
const SEND_WINDOW_SECONDS = 15 * 60;
const SEND_MAX_ATTEMPTS = 3;
const IP_SEND_MAX_ATTEMPTS = 10;

function normalizedTarget(target: string): string {
  return target.trim().toLowerCase();
}

function otpKey(target: string): string {
  return `auth:otp:${createHmac('sha256', process.env.OTP_SECRET || '').update(normalizedTarget(target)).digest('hex')}`;
}

function otpDigest(target: string, otp: string): string {
  const secret = process.env.OTP_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('OTP_SECRET must contain at least 32 characters');
  }
  return createHmac('sha256', secret).update(`${normalizedTarget(target)}:${otp}`).digest('hex');
}

const SEND_LIMIT_SCRIPT = `
  if redis.call('EXISTS', KEYS[2]) == 1 then return -1 end
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
  if count > tonumber(ARGV[2]) then return 0 end
  local ipCount = redis.call('INCR', KEYS[3])
  if ipCount == 1 then redis.call('EXPIRE', KEYS[3], ARGV[1]) end
  if ipCount > tonumber(ARGV[4]) then return 0 end
  redis.call('SET', KEYS[2], '1', 'EX', ARGV[3])
  return 1
`;

const VERIFY_SCRIPT = `
  local stored = redis.call('GET', KEYS[1])
  if not stored then return 0 end
  local attempts = redis.call('INCR', KEYS[2])
  if attempts == 1 then
    local ttl = redis.call('TTL', KEYS[1])
    if ttl > 0 then redis.call('EXPIRE', KEYS[2], ttl) end
  end
  if stored == ARGV[1] then
    redis.call('DEL', KEYS[1], KEYS[2])
    return 1
  end
  if attempts >= tonumber(ARGV[2]) then
    redis.call('DEL', KEYS[1], KEYS[2])
    return -1
  end
  return 0
`;

/** Stores a keyed digest only. The raw OTP is returned for immediate delivery. */
export const generateOTP = async (target: string, ipAddress = 'unknown'): Promise<string> => {
  const normalized = normalizedTarget(target);
  if (!normalized) throw new Error('Email or phone is required');
  if (!process.env.OTP_SECRET || process.env.OTP_SECRET.length < 32) {
    throw new Error('OTP_SECRET must contain at least 32 characters');
  }
  const id = otpKey(normalized);
  const quota = Number(await redisClient.eval(SEND_LIMIT_SCRIPT, {
    keys: [`${id}:send-window`, `${id}:send-cooldown`, `auth:otp:ip:${createHmac('sha256', process.env.OTP_SECRET).update(ipAddress).digest('hex')}:send-window`],
    arguments: [String(SEND_WINDOW_SECONDS), String(SEND_MAX_ATTEMPTS), String(SEND_COOLDOWN_SECONDS), String(IP_SEND_MAX_ATTEMPTS)],
  }));
  if (quota !== 1) throw new Error('OTP rate limit exceeded');

  const otp = String(randomInt(100000, 1000000));
  await redisClient.set(id, otpDigest(normalized, otp), { EX: OTP_TTL_SECONDS });
  return otp;
};

export const discardOTP = async (target: string): Promise<void> => {
  await redisClient.del([otpKey(target), `${otpKey(target)}:attempts`]);
};

export const sendOtpEmail = async (email: string, otp: string): Promise<void> => {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.OTP_FROM_EMAIL;
  if (!apiKey || !from) throw new Error('Email delivery is not configured');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [normalizedTarget(email)],
        subject: 'Your MatchBee verification code',
        text: `Your MatchBee verification code is ${otp}. It expires in 5 minutes. If you did not request this code, you can ignore this email.`,
        html: `<p>Your MatchBee verification code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${otp}</p><p>It expires in 5 minutes. If you did not request this code, you can ignore this email.</p>`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const responseBody = await response.text();
      let providerName = 'provider_error';
      let providerMessage = '';
      try {
        const providerError = JSON.parse(responseBody) as { name?: string; message?: string };
        providerName = providerError.name || providerName;
        providerMessage = providerError.message || '';
      } catch {
        // Do not log an unstructured provider response; it may contain recipient data.
      }
      const safeMessage = providerMessage
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
        .replace(/\bre_[A-Za-z0-9_-]+\b/g, '[api-key]')
        .replace(/\b\d{6}\b/g, '[code]')
        .slice(0, 240);
      console.error(`[OTP] Email provider rejected request (HTTP ${response.status}, ${providerName})${safeMessage ? `: ${safeMessage}` : ''}`);
      throw new Error('Email provider rejected request');
    }
  } catch (error) {
    if ((error as Error).message === 'Email provider rejected request') throw error;
    console.error('[OTP] Email delivery request failed');
    throw new Error('Email delivery failed');
  }
};

// SMS remains an independent optional channel; email OTP uses the Resend path above.
export const sendOtpSMS = async (phone: string, otp: string): Promise<void> => {
  if (process.env.NODE_ENV === 'development') throw new Error('SMS delivery is not configured');
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_PHONE_NUMBER;
  if (!accountSid || !authToken || !fromNumber) throw new Error('Twilio credentials not set in environment');
  const twilio = require('twilio')(accountSid, authToken);
  await twilio.messages.create({ body: `Your OTP code is ${otp}`, from: fromNumber, to: phone });
};

export const verifyOTP = async (target: string, otp: string): Promise<boolean> => {
  const normalized = normalizedTarget(target);
  if (!/^\d{6}$/.test(otp)) return false;
  const result = Number(await redisClient.eval(VERIFY_SCRIPT, {
    keys: [otpKey(normalized), `${otpKey(normalized)}:attempts`],
    arguments: [otpDigest(normalized, otp), String(OTP_MAX_ATTEMPTS)],
  }));
  return result === 1;
};
