import { kv } from "@vercel/kv";

export const redis = kv;

export async function checkRateLimit(userId: string, maxRequests = 30, windowMs = 60_000): Promise<boolean> {
  const now = Date.now();
  const key = `ratelimit:${userId}`;
  const windowStart = now - windowMs;

  try {
    const pipeline = redis.pipeline();
    pipeline.zremrangebyscore(key, 0, windowStart);
    pipeline.zadd(key, { score: now, member: `${now}:${Math.random()}` });
    pipeline.zcard(key);
    pipeline.expire(key, Math.ceil(windowMs / 1000) + 1);
    const results = await pipeline.exec();

    const count = results[2] as number;
    return count <= maxRequests;
  } catch (err) {
    console.warn("[redis] Rate limit check failed, allowing request:", err);
    return true;
  }
}

export async function getKeyMetrics(key: string): Promise<{
  remainingTokens: number;
  remainingRequests: number;
  limitTokens: number;
  limitRequests: number;
  resetTokensAt: number;
  resetRequestsAt: number;
  blockedUntil: number;
  remainingAudios: number;
  limitAudios: number;
  resetAudiosAt: number;
} | null> {
  try {
    const data = await redis.hgetall(`apikey:${key}`);
    if (!data || Object.keys(data).length === 0) return null;
    const parseIntOr = (val: unknown, fallback: number): number => {
      const parsed = parseInt(val as string, 10);
      return Number.isNaN(parsed) ? fallback : parsed;
    };
    return {
      remainingTokens: parseIntOr(data.remainingTokens, 100000),
      remainingRequests: parseIntOr(data.remainingRequests, 1000),
      limitTokens: parseIntOr(data.limitTokens, 100000),
      limitRequests: parseIntOr(data.limitRequests, 1000),
      resetTokensAt: parseIntOr(data.resetTokensAt, 0),
      resetRequestsAt: parseIntOr(data.resetRequestsAt, 0),
      blockedUntil: parseIntOr(data.blockedUntil, 0),
      remainingAudios: parseIntOr(data.remainingAudios, 100),
      limitAudios: parseIntOr(data.limitAudios, 100),
      resetAudiosAt: parseIntOr(data.resetAudiosAt, 0),
    };
  } catch (err) {
    console.warn("[redis] Failed to get key metrics:", err);
    return null;
  }
}

export async function setKeyMetrics(key: string, metrics: {
  remainingTokens?: number;
  remainingRequests?: number;
  limitTokens?: number;
  limitRequests?: number;
  resetTokensAt?: number;
  resetRequestsAt?: number;
  blockedUntil?: number;
  remainingAudios?: number;
  limitAudios?: number;
  resetAudiosAt?: number;
}, ttlSeconds = 86400) {
  try {
    const fields: Record<string, number> = {};
    for (const [field, value] of Object.entries(metrics)) {
      if (value !== undefined) {
        fields[field] = value;
      }
    }
    const pipeline = redis.pipeline();
    if (Object.keys(fields).length > 0) {
      pipeline.hset(`apikey:${key}`, fields);
    }
    pipeline.expire(`apikey:${key}`, ttlSeconds);
    await pipeline.exec();
  } catch (err) {
    console.warn("[redis] Failed to set key metrics:", err);
  }
}

export async function blockKey(key: string, durationSec: number) {
  const blockedUntil = Date.now() + durationSec * 1000;
  await setKeyMetrics(key, { blockedUntil, remainingTokens: 0, remainingRequests: 0 });
}

export async function getAllKeysStatus(): Promise<Array<{
  name: string;
  maskedKey: string;
  remainingTokens: number;
  remainingRequests: number;
  limitTokens: number;
  limitRequests: number;
  resetTokensAt: number;
  resetRequestsAt: number;
  blockedUntil: number;
  remainingAudios: number;
  limitAudios: number;
  resetAudiosAt: number;
}>> {
  try {
    const keys = await redis.keys("apikey:*");
    const results = [];
    for (const redisKey of keys) {
      const key = redisKey.replace("apikey:", "");
      const data = await getKeyMetrics(key);
      if (data) {
        const index = keys.indexOf(redisKey);
        const name = index === 0 ? "GROQ_API_KEY" : `GROQ_API_KEY_${index + 1}`;
        const masked = key.length > 10 ? `${key.slice(0, 7)}...${key.slice(-6)}` : key;
        results.push({ name, maskedKey: masked, ...data });
      }
    }
    return results;
  } catch (err) {
    console.warn("[redis] Failed to get all keys status:", err);
    return [];
  }
}

export function validateEnv() {
  const required = ["KV_REST_API_URL", "KV_REST_API_TOKEN"];
  const missing = required.filter(k => !process.env[k]);
  if (missing.length > 0) {
    console.error(`[redis] Missing required env vars: ${missing.join(", ")}`);
    return false;
  }
  return true;
}