/**
 * Lightweight in-memory sliding-window rate limiter middleware.
 * Protects auth reset/verification and email-triggering endpoints from abuse.
 */
export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 10,
  message = 'Too many requests. Please try again later.',
  keyPrefix = 'rl',
  keyGenerator = null,
} = {}) => {
  const hits = new Map();

  const cleanupExpired = (now) => {
    if (hits.size < 5000) return;
    for (const [key, timestamps] of hits.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) hits.delete(key);
      else hits.set(key, fresh);
    }
  };

  const middleware = (req, res, next) => {
    if (process.env.DISABLE_RATE_LIMIT === 'true') {
      return next();
    }

    const now = Date.now();
    cleanupExpired(now);

    const identity =
      typeof keyGenerator === 'function'
        ? keyGenerator(req)
        : `${req.user?.id || 'anon'}:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
    const key = `${keyPrefix}:${identity}`;

    const recent = (hits.get(key) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= max) {
      const oldest = recent[0];
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message,
        retryAfterSeconds: retryAfterSec,
      });
    }

    recent.push(now);
    hits.set(key, recent);
    return next();
  };

  middleware._resetForTest = () => hits.clear();
  return middleware;
};

export const authEmailRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: 'auth-email',
  message: 'Too many password reset or verification email requests. Please wait before trying again.',
});

export const notificationEmailRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 30,
  keyPrefix: 'notif-email',
  message: 'Email dispatch rate limit exceeded. Please wait a few minutes before sending more notifications.',
});

