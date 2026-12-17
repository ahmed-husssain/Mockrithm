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
    return {
      remainingTokens: parseInt(data.remainingTokens as string, 10) || 100000,
      remainingRequests: parseInt(data.remainingRequests as string, 10) || 1000,
      limitTokens: parseInt(data.limitTokens as string, 10) || 100000,
      limitRequests: parseInt(data.limitRequests as string, 10) || 1000,
      resetTokensAt: parseInt(data.resetTokensAt as string, 10) || 0,
      resetRequestsAt: parseInt(data.resetRequestsAt as string, 10) || 0,
      blockedUntil: parseInt(data.blockedUntil as string, 10) || 0,
      remainingAudios: parseInt(data.remainingAudios as string, 10) || 100,
      limitAudios: parseInt(data.limitAudios as string, 10) || 100,
      resetAudiosAt: parseInt(data.resetAudiosAt as string, 10) || 0,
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
    const pipeline = redis.pipeline();
    if (metrics.remainingTokens !== undefined) pipeline.hset(`apikey:${key}`, "remainingTokens", metrics.remainingTokens);
    if (metrics.remainingRequests !== undefined) pipeline.hset(`apikey:${key}`, "remainingRequests", metrics.remainingRequests);
    if (metrics.limitTokens !== undefined) pipeline.hset(`apikey:${key}`, "limitTokens", metrics.limitTokens);
    if (metrics.limitRequests !== undefined) pipeline.hset(`apikey:${key}`, "limitRequests", metrics.limitRequests);
    if (metrics.resetTokensAt !== undefined) pipeline.hset(`apikey:${key}`, "resetTokensAt", metrics.resetTokensAt);
    if (metrics.resetRequestsAt !== undefined) pipeline.hset(`apikey:${key}`, "resetRequestsAt", metrics.resetRequestsAt);
    if (metrics.blockedUntil !== undefined) pipeline.hset(`apikey:${key}`, "blockedUntil", metrics.blockedUntil);
    if (metrics.remainingAudios !== undefined) pipeline.hset(`apikey:${key}`, "remainingAudios", metrics.remainingAudios);
    if (metrics.limitAudios !== undefined) pipeline.hset(`apikey:${key}`, "limitAudios", metrics.limitAudios);
    if (metrics.resetAudiosAt !== undefined) pipeline.hset(`apikey:${key}`, "resetAudiosAt", metrics.resetAudiosAt);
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