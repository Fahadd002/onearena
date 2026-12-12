import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { bearer, emailOTP } from "better-auth/plugins";
import prisma from "../../shared/prisma";
import config from "../../config/index";
import { UserRole, UserStatus } from "../../generated/prisma/browser";
import { sendEmail } from "../utils/email";

export const auth = betterAuth({
    baseURL: config.betterAuthUrl,
    secret: config.betterAuthtSecret,
    database: prismaAdapter(prisma, {
        provider: "postgresql", // or "mysql", "postgresql", ...etc
        transaction: true,
    }),

    emailAndPassword: {
        enabled: true,
        requireEmailVerification: true,
    },
    socialProviders: {
        google: {
            clientId: config.googleClientId,
            clientSecret: config.googleClientSecret,
            mapProfileToUser: () => {
                return {
                    role: UserRole.USER,
                    status: UserStatus.ACTIVE,
                    needPasswordChange: false,
                    emailVerified: true,
                    isDeleted: false,
                    deletedAt: null,
                };
            }
        }
    },

    emailVerification: {
        // Registration sends the OTP after the account and owner profile are saved.
        sendOnSignUp: false,
        sendOnSignIn: true,
        autoSignInAfterVerification: true,
    },

    user: {
        additionalFields: {
            role: {
                type: "string",
                required: true,
                defaultValue: UserRole.USER
            },

            status: {
                type: "string",
                required: true,
                defaultValue: UserStatus.ACTIVE
            },

            needPasswordChange: {
                type: "boolean",
                required: true,
                defaultValue: false
            },

            isDeleted: {
                type: "boolean",
                required: true,
                defaultValue: false
            },

            deletedAt: {
                type: "date",
                required: false,
                defaultValue: null
            }
        }
    },

    plugins: [
        bearer(),
        emailOTP({
            overrideDefaultEmailVerification: true,
            async sendVerificationOTP({ email, otp, type }) {
                if (type === "email-verification") {
                    const user = await prisma.user.findUnique({ where: { email } });
                    if (user && !user.emailVerified) {
                        await sendEmail({
                            to: email,
                            subject: "Verify your email",
                            templateName: "otp",
                            templateData: {
                                name: user.name,
                                otp: otp
                            }
                        });
                    }
                }
                else if (type === "forget-password") {
                    const user = await prisma.user.findUnique({
                        where: {
                            email,
                        }
                    })

                    if (user) {
                        await sendEmail({
                            to: email,
                            subject: "Password Reset OTP",
                            templateName: "forgetPassword",
                            templateData: {
                                name: user.name,
                                otp,
                            }
                        })
                    }
                }
            },
            expiresIn: 5 * 60, // 5 minutes in seconds
            otpLength: 6,
        })
    ],

    session: {
        expiresIn: 60 * 60 * 60 * 24, // 1 day in seconds
        updateAge: 60 * 60 * 60 * 24, // 1 day in seconds
        cookieCache: {
            enabled: true,
            maxAge: 60 * 60 * 60 * 24, // 1 day in seconds
        }
    },
    
    redirectURLs: {
        signIn: `${config.betterAuthUrl}/${config.apiPrefix}/auth/google/success`,
    },

    trustedOrigins: [...new Set([new URL(config.betterAuthUrl).origin, ...config.frontendOrigins])],

    advanced: {
        useSecureCookies: config.cookieSecure,
        cookies: {
            state: {
                attributes: {
                    sameSite: config.cookieSameSite,
                    secure: config.cookieSecure,
                    httpOnly: true,
                    path: "/",
                }
            },
            sessionToken: {
                attributes: {
                    sameSite: config.cookieSameSite,
                    secure: config.cookieSecure,
                    httpOnly: true,
                    path: "/",
                }
            }
        }
    }

});
