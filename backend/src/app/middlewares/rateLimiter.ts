import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { Express, Request, Response } from "express";
import jwt from "jsonwebtoken";

// Routes that must never be throttled by the general API limiter: liveness
// probes, health checks, and better-auth's session endpoints (the proxy and
// client poll these frequently and they already enforce their own protection).
const EXEMPT_PATHS = new Set([
    "/",
    "/health",
    "/api/auth/session",
    "/api/auth/get-session",
]);

// Per-client identity for the general limiter.
//
// Authenticated requests are bucketed by the `userId` claim in the access
// token so a single noisy client cannot exhaust a shared NAT/proxy IP, and an
// attacker cannot evade the limit by rotating IPs while reusing one token.
// We only *decode* (not verify) here — the CheckAuthGuard verifies the
// signature later; a tampered token just yields a bogus bucket for that
// attacker. Anonymous requests fall back to the (IPv6-subnet-aware) IP.
const apiKeyGenerator = (req: Request): string => {
    const accessToken = req.cookies?.accessToken;
    if (typeof accessToken === "string" && accessToken.length > 0) {
        const decoded = jwt.decode(accessToken);
        if (decoded && typeof decoded === "object" && typeof decoded.userId === "string" && decoded.userId) {
            return `user:${decoded.userId}`;
        }
    }

    return `ip:${ipKeyGenerator(req.ip ?? "")}`;
};

// Standard 429 body matching the project envelope (sendResponse contract).
const tooManyRequestsMessage = (message: string) => ({
    success: false,
    message,
    meta: null,
    data: null,
});

// Human-readable duration from a millisecond value, e.g. 60000 -> "1 minute",
// 900000 -> "15 minutes", 3600000 -> "1 hour". Falls back to seconds.
const humanizeDuration = (ms: number): string => {
    if (ms <= 0) return "a moment";

    const totalSeconds = Math.ceil(ms / 1000);
    if (totalSeconds < 60) return `${totalSeconds} second${totalSeconds === 1 ? "" : "s"}`;

    const minutes = Math.ceil(totalSeconds / 60);
    if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;

    const hours = Math.ceil(minutes / 60);
    if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"}`;

    const days = Math.ceil(hours / 24);
    return `${days} day${days === 1 ? "" : "s"}`;
};

// Seconds until the limiter's window resets for this client. Uses the precise
// reset time from req.rateLimit when available, else falls back to windowMs.
const secondsUntilReset = (req: Request, windowMs: number): number => {
    const resetAt = (req as Request & { rateLimit?: { reset?: Date } }).rateLimit?.reset;
    if (resetAt instanceof Date) {
        const ms = resetAt.getTime() - Date.now();
        if (ms > 0) return Math.ceil(ms / 1000);
    }
    return Math.ceil(windowMs / 1000);
};

export function registerRateLimiters(app: Express, apiPrefix: string) {
    // General API Limiter: up to 200 requests per 1 minute (60 * 1000 ms).
    // Generous enough for normal SPA browsing while still protecting the API.
    const apiLimiter = rateLimit({
        windowMs: 60 * 1000,
        limit: 200,
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator: apiKeyGenerator,
        // OPTIONS preflight + exempt paths must never consume quota.
        skip: (req: Request) => req.method === "OPTIONS" || EXEMPT_PATHS.has(req.path),
        handler: (req: Request, res: Response, _next, optionsUsed) => {
            const retryAfter = secondsUntilReset(req, optionsUsed.windowMs);
            res.setHeader("Retry-After", String(retryAfter));
            res.status(429).json(
                tooManyRequestsMessage(
                    `Too many requests. Please try again in ${humanizeDuration(optionsUsed.windowMs)}.`,
                ),
            );
        },
    });

    // Auth Limiter: up to 5 login attempts per 1 minute. Counts every attempt
    // (successful or not) so a valid credential cannot bypass the brute-force
    // ceiling. Mounted with app.use on the login path so it actually runs.
    const authLimiter = rateLimit({
        windowMs: 60 * 1000,
        limit: 5,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (req: Request, res: Response, _next, optionsUsed) => {
            const retryAfter = secondsUntilReset(req, optionsUsed.windowMs);
            res.setHeader("Retry-After", String(retryAfter));
            res.status(429).json(
                tooManyRequestsMessage(
                    `Too many login attempts. Please try again in ${humanizeDuration(optionsUsed.windowMs)}.`,
                ),
            );
        },
    });

    // Payment Limiter: up to 5 payment/refund requests per 5 minutes (5 * 60 * 1000 ms).
    const paymentLimiter = rateLimit({
        windowMs: 5 * 60 * 1000,
        limit: 5,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (req: Request, res: Response, _next, optionsUsed) => {
            const retryAfter = secondsUntilReset(req, optionsUsed.windowMs);
            res.setHeader("Retry-After", String(retryAfter));
            res.status(429).json(
                tooManyRequestsMessage(
                    `Too many payment attempts. Please try again in ${humanizeDuration(optionsUsed.windowMs)}.`,
                ),
            );
        },
    });

    // Apply the general limiter to every API route. `app.use('/api/', ...)` in
    // Express matches any path beginning with `/api/`, which covers the versioned
    // prefix (e.g. `/api/v1/...`) and the better-auth mount (`/api/auth/...`).
    // registered BEFORE body parsing so it runs early and cheaply.
    app.use("/api/", apiLimiter);

    // Apply strict route-specific limiters. `app.use(path, mw)` is used instead
    // of `app.post(path, mw)` because the latter returns the Express app and
    // never registers middleware.
    app.use(`/${apiPrefix}/auth/login`, authLimiter);
    app.use(`/${apiPrefix}/sslcommerz/subscription/initiate`, paymentLimiter);
    app.use(`/${apiPrefix}/sslcommerz/refund/initiate`, paymentLimiter);
}