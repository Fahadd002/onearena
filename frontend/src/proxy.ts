import { NextRequest, NextResponse } from "next/server";
import { getDefaultDashboardRoute, getRouteOwner, isAuthRoute, UserRole } from "./lib/authUtils";
import { jwtUtils } from "./lib/jwtUtils";
import { getNewTokensWithRefreshToken } from "./services/auth.services";
import { isTokenExpiringSoon } from "./lib/token.ulits";

/**
 * Routing claims read from the access token. The proxy must never make a
 * network call on the hot path — every signal it needs to route is already
 * encoded in the (signed) access token. This keeps the proxy fast, removes
 * the /auth/me stampede that triggered backend rate limits (HTTP 429 → 503),
 * and makes the proxy resilient to backend outages.
 */
type AccessTokenClaims = {
    userId?: string;
    role?: UserRole;
    email?: string | null;
    emailVerified?: boolean;
    needPasswordChange?: boolean;
    profileVerified?: boolean;
};

const decodeClaims = (accessToken?: string): AccessTokenClaims | null => {
    if (!accessToken) return null;
    const decoded = jwtUtils.decodedToken(accessToken);
    if (!decoded) return null;

    return {
        userId: decoded.userId,
        role: decoded.role as UserRole | undefined,
        email: decoded.email ?? null,
        emailVerified: Boolean(decoded.emailVerified),
        needPasswordChange: Boolean(decoded.needPasswordChange),
        profileVerified: Boolean(decoded.profileVerified),
    };
};

async function refreshTokenMiddleware(refreshToken: string): Promise<boolean> {
    try {
        return await getNewTokensWithRefreshToken(refreshToken);
    } catch (error) {
        console.error("Error refreshing token in middleware:", error);
        return false;
    }
}

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl; // eg /dashboard, /admin/dashboard,

    try {
        const accessToken = request.cookies.get("accessToken")?.value;
        const refreshToken = request.cookies.get("refreshToken")?.value;

        const claims = decodeClaims(accessToken);
        const isLoggedIn = Boolean(accessToken && claims);

        const routerOwner = getRouteOwner(pathname);
        const isAuth = isAuthRoute(pathname);
        const subscriptionPath = "/admin/dashboard/my-subscription";
        const isSubscriptionPath = pathname.replace(/\/$/, "") === subscriptionPath;

        // Rule 0 — refresh token proactively when access token is about to expire.
        // A failed refresh must never block navigation; we simply continue with
        // the (still valid for now) access token.
        if (accessToken && refreshToken && claims && (await isTokenExpiringSoon(accessToken))) {
            const refreshed = await refreshTokenMiddleware(refreshToken);
            if (refreshed) {
                const requestHeaders = new Headers(request.headers);
                requestHeaders.set("x-token-refreshed", "1");
                return NextResponse.next({ request: { headers: requestHeaders } });
            }
        }

        // Rule 1 — logged-in user hitting an auth route → send to their dashboard.
        // (reset-password / verify-email are handled by their own rules below.)
        if (isAuth && isLoggedIn && claims) {
            if (claims.needPasswordChange && pathname !== "/reset-password") {
                const resetPasswordUrl = new URL("/reset-password", request.url);
                resetPasswordUrl.searchParams.set("email", claims.email ?? "");
                resetPasswordUrl.searchParams.set("sendOtp", "1");
                return NextResponse.redirect(resetPasswordUrl);
            }
            return NextResponse.redirect(
                new URL(getDefaultDashboardRoute(claims.role as UserRole), request.url),
            );
        }

        // Rule 2 — reset-password page
        if (pathname === "/reset-password") {
            const email = request.nextUrl.searchParams.get("email");

            // Logged-in user: only allowed here if they must change their password.
            if (isLoggedIn && claims) {
                if (claims.needPasswordChange) {
                    return NextResponse.next();
                }
                return NextResponse.redirect(
                    new URL(getDefaultDashboardRoute(claims.role as UserRole), request.url),
                );
            }

            // Forgot-password flow lands here with an email query param.
            if (email) {
                return NextResponse.next();
            }

            const loginUrl = new URL("/login", request.url);
            loginUrl.searchParams.set("redirect", pathname);
            return NextResponse.redirect(loginUrl);
        }

        // Rule 3 — public route → allow.
        if (routerOwner === null) {
            return NextResponse.next();
        }

        // Rule 4 — protected route without a valid session → redirect to login.
        if (!isLoggedIn || !claims) {
            const loginUrl = new URL("/login", request.url);
            loginUrl.searchParams.set("redirect", pathname);
            return NextResponse.redirect(loginUrl);
        }

        const userRole = claims.role as UserRole;

        // Rule 5 — enforce email verification.
        if (claims.emailVerified === false) {
            if (pathname !== "/verify-email") {
                const verifyEmailUrl = new URL("/verify-email", request.url);
                verifyEmailUrl.searchParams.set("email", claims.email ?? "");
                return NextResponse.redirect(verifyEmailUrl);
            }
            return NextResponse.next();
        }
        if (claims.emailVerified && pathname === "/verify-email") {
            return NextResponse.redirect(new URL(getDefaultDashboardRoute(userRole), request.url));
        }

        // Rule 6 — enforce password change.
        if (claims.needPasswordChange) {
            if (pathname !== "/reset-password") {
                const resetPasswordUrl = new URL("/reset-password", request.url);
                resetPasswordUrl.searchParams.set("email", claims.email ?? "");
                resetPasswordUrl.searchParams.set("sendOtp", "1");
                return NextResponse.redirect(resetPasswordUrl);
            }
            return NextResponse.next();
        }

        // Rule 7 — owner (ADMIN) onboarding: unverified owners must complete
        // their profile before accessing protected routes.
        if (
            userRole === "ADMIN" &&
            !claims.profileVerified &&
            !pathname.startsWith("/owner-profile") &&
            !isSubscriptionPath
        ) {
            return NextResponse.redirect(new URL("/owner-profile", request.url));
        }

        // Rule 8 — role-based route ownership.
        if (
            routerOwner === "SUPER_ADMIN" ||
            routerOwner === "ADMIN" ||
            routerOwner === "MANAGER" ||
            routerOwner === "USER"
        ) {
            if (routerOwner !== userRole) {
                return NextResponse.redirect(
                    new URL(getDefaultDashboardRoute(userRole), request.url),
                );
            }
        }

        return NextResponse.next();
    } catch (error) {
        // The proxy must never surface a hard error page for transient issues.
        // Log and let the request through; the backend guard is the real
        // enforcement boundary, and the client pages handle their own errors.
        console.error("Error in proxy middleware:", error);
        return NextResponse.next();
    }
}

export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - api (API routes)
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico, sitemap.xml, robots.txt (metadata files)
         */
        '/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.well-known).*)',
    ]
}