export async function checkRateLimit(db, bucketKey, limit, windowMs, nowMs = Date.now()) {
  const existing = await db
    .prepare('SELECT count, reset_at FROM rate_limits WHERE bucket_key = ?')
    .bind(bucketKey)
    .first();

  if (!existing || Number(existing.reset_at) <= nowMs) {
    const resetAt = nowMs + windowMs;
    await db
      .prepare(
        `INSERT INTO rate_limits (bucket_key, count, reset_at)
         VALUES (?, 1, ?)
         ON CONFLICT(bucket_key) DO UPDATE SET count = 1, reset_at = excluded.reset_at`,
      )
      .bind(bucketKey, resetAt)
      .run();
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      resetAt,
    };
  }

  const currentCount = Number(existing.count);
  const resetAt = Number(existing.reset_at);
  if (currentCount >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetAt,
    };
  }

  const nextCount = currentCount + 1;
  await db
    .prepare('UPDATE rate_limits SET count = ? WHERE bucket_key = ?')
    .bind(nextCount, bucketKey)
    .run();

  return {
    allowed: true,
    remaining: Math.max(0, limit - nextCount),
    resetAt,
  };
}

export function getClientIp(request) {
  const cfIp = request?.headers?.get?.('cf-connecting-ip');
  if (cfIp && cfIp.trim()) return cfIp.trim();
  const xff = request?.headers?.get?.('x-forwarded-for');
  if (xff && xff.trim()) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  return '127.0.0.1';
}
