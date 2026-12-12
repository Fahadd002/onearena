import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env') });

const apiPrefix = process.env.API_PREFIX as string;

if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(apiPrefix)) {
    throw new Error('Invalid API_PREFIX: use non-empty URL path segments containing letters, numbers, hyphens or underscores');
}

const getFrontendOrigins = (...urls: Array<string | undefined>): string[] => {
    const origins = new Set<string>();

    const values = urls.flatMap((item) => (item ?? '').split(','));

    for (const value of values) {
        if (!value.trim()) continue;

        try {
            const url = new URL(value.trim());
            origins.add(url.origin);
        } catch {
            throw new Error(`Invalid frontend origin URL: ${value}`);
        }
    }

    return [...origins];
};

const frontendOrigins = getFrontendOrigins(
    process.env.FRONTEND_URL,
    process.env.NON_WWW_FRONTEND_URL,
);

export default {
    env: process.env.NODE_ENV,
    port: process.env.PORT,
    timezone: process.env.TIMEZONE,
    apiPrefix,
  
    salt_round: process.env.SALT_ROUND,
    openRouterApiKey: process.env.OPENROUTER_API_KEY,
    betterAuthUrl: process.env.BETTER_AUTH_URL as string,
    frontendUrl: process.env.FRONTEND_URL as string,
    nonWWWUrl: process.env.NON_WWW_FRONTEND_URL as string,
    frontendOrigins,
    cookieSecure: process.env.COOKIE_SECURE === 'true',
    cookieSameSite: process.env.COOKIE_SAME_SITE === 'none' ? ('none' as const) : ('lax' as const),
    betterAuthtSecret: process.env.BETTER_AUTH_SECRET,
    recaptchaSecretKey: process.env.RECAPTCHA_SECRET_KEY,

    accessTokenSecret: process.env.ACCESS_TOKEN_SECRET,
    refreshTokenSecret: process.env.REFRESH_TOKEN_SECRET,
    accessTokenExpiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN,
    refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN,
    betterAuthSessionTokenExpiresIn: process.env.BETTER_AUTH_SESSION_TOKEN_EXPIRES_IN,
    betterAuthSessionTokenUpdateAge: process.env.BETTER_AUTH_SESSION_TOKEN_UPDATE_AGE,
    emailSenderSmtpUser: process.env.EMAIL_SENDER_SMTP_USER,
    emailSenderSmtpPass: process.env.EMAIL_SENDER_SMTP_PASS,
    emailSenderSmtpHost: process.env.EMAIL_SENDER_SMTP_HOST,
    emailSenderSmtpPort: process.env.EMAIL_SENDER_SMTP_PORT,
    emailSenderFrom: process.env.EMAIL_SENDER_FROM,
    googleClientId: process.env.GOOGLE_CLIENT_ID as string,
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    googleCallbackUrl: process.env.GOOGLE_CALLBACK_URL as string,
    bookingPaymentTimeout: process.env.BOOKING_PAYMENT_TIMEOUT_MINUTES,
   
sslcommerzStoreId: process.env.SSLCOMMERZ_STORE_ID,
    sslcommerzStorePassword: process.env.SSLCOMMERZ_STORE_PASSWORD,
    sslcommerzIsLive: process.env.SSLCOMMERZ_IS_LIVE === 'true',
    sslcommerzCallbackBaseUrl: process.env.SSLCOMMERZ_CALLBACK_BASE_URL,
    sslcommerzIpnAllowList: process.env.SSLCOMMERZ_IPN_ALLOW_LIST?.split(',').map(ip => ip.trim()) ?? [],   

    defaultCurrency: process.env.DEFAULT_CURRENCY,
    defaultCountry: process.env.DEFAULT_COUNTRY,

    jwt: {
        jwt_secret: process.env.JWT_SECRET,
        expires_in: process.env.EXPIRES_IN,
        refresh_token_secret: process.env.REFRESH_TOKEN_SECRET,
        refresh_token_expires_in: process.env.REFRESH_TOKEN_EXPIRES_IN,
        reset_pass_secret: process.env.RESET_PASS_TOKEN,
        reset_pass_token_expires_in: process.env.RESET_PASS_TOKEN_EXPIRES_IN
    },
    emailSender: {
        email: process.env.EMAIL,
        app_pass: process.env.APP_PASS
    },

}
