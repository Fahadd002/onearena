"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ShinyOverlay } from "@/components/ui/ShinyText";

import { forgotPassword, resetPassword } from "@/services/auth.services";
import { resetPasswordZodSchema, IResetPasswordPayload } from "@/zod/auth.validation";

interface ResetPasswordFormProps {
  email: string;
  sendOtp?: boolean;
}

const highlights = [
  "Secure OTP verification",
  "Strong password requirements",
  "Instant access after reset",
];

export default function ResetPasswordForm({ email, sendOtp }: ResetPasswordFormProps) {
  const router = useRouter();
  const otpRequestedRef = useRef(false);

  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const { mutateAsync, isPending } = useMutation({
    mutationFn: (payload: IResetPasswordPayload) =>
      resetPassword(payload.email, payload.otp, payload.newPassword),
  });

  const { mutateAsync: sendOtpMutate, isPending: isSendingOtp } = useMutation({
    mutationFn: (targetEmail: string) => forgotPassword(targetEmail),
  });

  const requestOtp = async (targetEmail: string) => {
    const result = (await sendOtpMutate(targetEmail)) as any;
    if (result?.success) {
      toast.success(result.message || "OTP sent to your email");
    } else {
      toast.error(result?.message || "Failed to send OTP");
    }
  };

  useEffect(() => {
    if (!sendOtp || !email || otpRequestedRef.current) return;
    otpRequestedRef.current = true;
    void requestOtp(email);
    router.replace(`/reset-password?email=${encodeURIComponent(email)}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendOtp, email]);

  const form = useForm({
    defaultValues: {
      email,
      otp: "",
      newPassword: "",
      confirmPassword: "",
    },
    onSubmit: async ({ value }) => {
      setServerError(null);
      setSuccessMessage(null);
      try {
        const result = (await mutateAsync(value)) as any;
        if (!result?.success) {
          const msg = result?.message || "Password reset failed";
          setServerError(msg);
          toast.error(msg);
          return;
        }
        const msg = "Password reset successful. You can log in now.";
        setSuccessMessage(msg);
        toast.success(msg);
      } catch (error: any) {
        const msg = error?.response?.data?.message || error?.message || "Password reset failed";
        setServerError(msg);
        toast.error(msg);
      }
    },
  });

  const fieldError = (errors: unknown[]) =>
    errors.map((err) => (err as any)?.message ?? String(err)).join(", ");

  const cardTitle = successMessage ? "Password Reset" : "Reset Password";

  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="absolute inset-0 bg-flood opacity-70" />
      <div className="auth-glow animate-float-slow absolute left-[-8%] top-[-5%] h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
      <div className="auth-glow animate-float-slow absolute bottom-[-10%] right-[-5%] h-80 w-80 rounded-full bg-accent/15 blur-3xl [animation-delay:1800ms]" />
      <div className="auth-glow animate-float-slow absolute left-1/2 top-1/3 h-64 w-64 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl [animation-delay:900ms]" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl items-center px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid w-full items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="animate-fade-up hidden lg:block" style={{ animationDelay: "100ms" }}>
            <Link
              href="/"
              className="group inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className="grid size-7 place-items-center rounded-full border border-border/70 bg-card/60 transition-transform group-hover:-translate-x-0.5">
                <ArrowLeft className="h-4 w-4" />
              </span>
              Back to home
            </Link>

            <div className="mt-8 max-w-md">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                Reset your password
              </span>
              <h1 className="mt-4 font-display text-3xl leading-tight text-foreground sm:text-4xl">
                <ShinyOverlay text="Create a new password.">Create a new password.</ShinyOverlay>
              </h1>
              <p className="mt-4 text-base text-muted-foreground">
                Enter the OTP sent to your email and set a strong new password. Check your{" "}
                <span className="font-semibold text-foreground">inbox</span> and{" "}
                <span className="font-semibold text-foreground">spam folder</span>.
              </p>

              <div className="mt-6 space-y-3">
                {highlights.map((item, index) => (
                  <div
                    key={item}
                    className="group animate-fade-up flex items-center gap-3 rounded-xl border border-border/70 bg-card/60 p-3 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-glow"
                    style={{ animationDelay: `${200 + index * 90}ms` }}
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-primary transition-transform group-hover:scale-110">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                    <span className="text-sm text-foreground">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="animate-fade-up mx-auto w-full max-w-md" style={{ animationDelay: "200ms" }}>
            <Card className="group relative overflow-hidden border-border/70 bg-card/80 shadow-elevated backdrop-blur-xl transition-all duration-300 hover:border-primary/40 hover:shadow-glow">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary-glow to-accent" />
              <CardHeader className="space-y-1.5 pb-3 pt-6">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-2xl font-bold text-foreground">
                    <ShinyOverlay text={cardTitle}>{cardTitle}</ShinyOverlay>
                  </CardTitle>
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground lg:hidden"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    Home
                  </Link>
                </div>
                {!successMessage && (
                  <CardDescription className="text-sm text-muted-foreground">
                    Enter the 6-digit code sent to{" "}
                    {email ? <span className="font-semibold text-foreground">{email}</span> : "your email"} and
                    choose a new password.
                  </CardDescription>
                )}
              </CardHeader>

              <CardContent className="space-y-4">
                {successMessage ? (
                  <div className="py-4 text-center">
                    <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <h3 className="font-semibold text-foreground">{successMessage}</h3>
                    <div className="mt-4">
                      <Link href="/login" className="font-medium text-primary hover:underline">
                        Back to Login
                      </Link>
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      form.handleSubmit();
                    }}
                    className="space-y-4"
                  >
                    <form.Field name="email" validators={{ onChange: resetPasswordZodSchema.shape.email }}>
                      {(field) => (
                        <div className="space-y-1.5">
                          <Label htmlFor={field.name} className="text-sm">Email address</Label>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id={field.name}
                              type="email"
                              placeholder="you@example.com"
                              className="h-10 pl-10 transition-shadow focus-visible:ring-2 focus-visible:ring-primary/40"
                              value={field.state.value}
                              onChange={(e) => field.handleChange(e.target.value)}
                              onBlur={field.handleBlur}
                              disabled={!!email}
                              aria-invalid={!!field.state.meta.errors.length}
                            />
                          </div>
                          {field.state.meta.errors.length > 0 && (
                            <p className="text-xs text-destructive">{fieldError(field.state.meta.errors)}</p>
                          )}
                        </div>
                      )}
                    </form.Field>

                    <form.Field name="otp" validators={{ onChange: resetPasswordZodSchema.shape.otp }}>
                      {(field) => (
                        <div className="space-y-1.5">
                          <Label htmlFor={field.name} className="text-sm">OTP</Label>
                          <div className="relative">
                            <ShieldCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id={field.name}
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              placeholder="Enter 6-digit OTP"
                              className="h-10 pl-10 transition-shadow focus-visible:ring-2 focus-visible:ring-primary/40"
                              value={field.state.value}
                              onChange={(e) =>
                                field.handleChange(e.target.value.replace(/\D/g, "").slice(0, 6))
                              }
                              onBlur={field.handleBlur}
                              aria-invalid={!!field.state.meta.errors.length}
                            />
                          </div>
                          {field.state.meta.errors.length > 0 && (
                            <p className="text-xs text-destructive">{fieldError(field.state.meta.errors)}</p>
                          )}
                          <button
                            type="button"
                            className="text-sm text-primary hover:underline disabled:opacity-50"
                            disabled={isSendingOtp || !form.getFieldValue("email")}
                            onClick={() => requestOtp(form.getFieldValue("email"))}
                          >
                            {isSendingOtp ? "Sending OTP..." : "Resend OTP"}
                          </button>
                        </div>
                      )}
                    </form.Field>

                    <form.Field name="newPassword" validators={{ onChange: resetPasswordZodSchema.shape.newPassword }}>
                      {(field) => (
                        <div className="space-y-1.5">
                          <Label htmlFor={field.name} className="text-sm">New Password</Label>
                          <div className="relative">
                            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id={field.name}
                              type={showPassword ? "text" : "password"}
                              placeholder="Enter new password"
                              className="h-10 pl-10 pr-10 transition-shadow focus-visible:ring-2 focus-visible:ring-primary/40"
                              value={field.state.value}
                              onChange={(e) => field.handleChange(e.target.value)}
                              onBlur={field.handleBlur}
                              aria-invalid={!!field.state.meta.errors.length}
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                setShowPassword((v) => !v);
                              }}
                              className="absolute right-1 top-1/2 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground"
                              aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                          {field.state.meta.errors.length > 0 && (
                            <p className="text-xs text-destructive">{fieldError(field.state.meta.errors)}</p>
                          )}
                        </div>
                      )}
                    </form.Field>

                    <form.Field
                      name="confirmPassword"
                      validators={{ onChange: resetPasswordZodSchema.shape.confirmPassword }}
                    >
                      {(field) => (
                        <div className="space-y-1.5">
                          <Label htmlFor={field.name} className="text-sm">Confirm Password</Label>
                          <div className="relative">
                            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id={field.name}
                              type={showConfirmPassword ? "text" : "password"}
                              placeholder="Confirm new password"
                              className="h-10 pl-10 pr-10 transition-shadow focus-visible:ring-2 focus-visible:ring-primary/40"
                              value={field.state.value}
                              onChange={(e) => field.handleChange(e.target.value)}
                              onBlur={field.handleBlur}
                              aria-invalid={!!field.state.meta.errors.length}
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                setShowConfirmPassword((v) => !v);
                              }}
                              className="absolute right-1 top-1/2 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground"
                              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                            >
                              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                          {field.state.meta.errors.length > 0 && (
                            <p className="text-xs text-destructive">{fieldError(field.state.meta.errors)}</p>
                          )}
                        </div>
                      )}
                    </form.Field>

                    {serverError && (
                      <Alert variant="destructive">
                        <AlertDescription className="text-sm">{serverError}</AlertDescription>
                      </Alert>
                    )}

                    <form.Subscribe selector={(s) => [s.canSubmit, s.isSubmitting] as const}>
                      {([canSubmit, isSubmitting]) => (
                        <Button
                          type="submit"
                          variant="hero"
                          size="sm"
                          className="group/btn h-9 w-full"
                          disabled={!canSubmit || isSubmitting || isPending}
                        >
                          {isSubmitting || isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <KeyRound className="h-4 w-4 transition-transform group-hover/btn:translate-x-0.5" />
                          )}
                          {isSubmitting || isPending ? "Resetting Password..." : "Reset Password"}
                        </Button>
                      )}
                    </form.Subscribe>
                  </form>
                )}
              </CardContent>

              {!successMessage && (
                <div className="px-6 pb-6 text-center">
                  <Link href="/login" className="text-sm font-medium text-primary hover:text-primary/80">
                    Back to Login
                  </Link>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}