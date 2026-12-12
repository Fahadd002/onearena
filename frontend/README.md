# TurfBook

## Production host and authentication

Authentication cookies are host-only. When `NEXT_PUBLIC_API_BASE_URL` uses an HTTPS
`www` host without a custom port, browser API requests from the matching apex host use
that apex host, keeping its session cookies on the same origin. Other API configurations
are unchanged. Both hosts must route the configured API path to the backend without
redirecting or dropping cookies. If the apex API path reaches Next.js instead, a
host-matched rewrite forwards it to the configured API origin. The production reverse
proxy must preserve the original `Host` header. Google sign-in uses the configured
`BETTER_AUTH_URL` callback and may navigate to the `www` host.

## Subscription logs

Super admins can open **Management → Subscription Logs** to search owner subscription
history and preview available invoice PDFs. The listed plan is the owner's current
plan; historical plan names are not stored with subscription logs.
