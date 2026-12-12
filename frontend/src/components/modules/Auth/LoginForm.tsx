"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Sparkles,
} from "lucide-react";
import { useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { useGoogleReCaptcha } from "react-google-recaptcha-v3";
import { loginAction } from "@/app/(authRouteGroup)/login/_action";
import { API_BASE_URL, API_ENDPOINTS } from "@/lib/api/config";
import { formatFieldErrors } from "@/lib/form-errors";
import { loginZodSchema } from "@/zod/auth.validation";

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

interface LoginFormProps {
  redirectPath?: string;
}

const highlights = [
  "Instant turf discovery and live availability",
  "Secure booking and fast confirmation",
  "Track match-day payments and schedules",
];

export default function LoginForm({ redirectPath }: LoginFormProps) {
  const router = useRouter();
  const { executeRecaptcha } = useGoogleReCaptcha();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const togglePasswordVisibility = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setShowPassword((prev) => !prev);
  };

  const { mutateAsync, isPending } = useMutation({
    mutationFn: (payload: { email: string; password: string; phoneNumber?: string; rememberMe?: boolean; recaptchaToken: string }) =>
      loginAction(payload, redirectPath),
  });

  const form = useForm({
    defaultValues: {
      email: "",
      password: "",
      rememberMe: false,
    },
    onSubmit: async ({ value }) => {
      setServerError(null);
      try {
        if (!executeRecaptcha) {
          throw new Error("reCAPTCHA is not ready. Please try again.");
        }

        const recaptchaToken = await executeRecaptcha("login");
        const result = await mutateAsync({ ...value, recaptchaToken });

        if (result && typeof result === "object" && "success" in result && result.success === false) {
          const message = result.message || "Login failed";
          setServerError(message);
          toast.error(message);
          return;
        }

        if ("needsEmailSetup" in result && result.needsEmailSetup) {
          toast.info("Complete your email and password setup to secure your account");
          router.push(result.redirectPath);
          return;
        }

        toast.success("Login successful");
        if ("redirectPath" in result && result.redirectPath) {
          router.push(result.redirectPath);
          return;
        }

        router.push("/user/dashboard");
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        console.error(`Login failed: ${errorMessage}`);
        const message = `Login failed: ${errorMessage}`;
        setServerError(message);
        toast.error(message);
      }
    },
  });

  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="absolute inset-0 bg-flood opacity-70" />
      <div className="auth-glow animate-float-slow absolute left-[-8%] top-[-5%] h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
      <div className="auth-glow animate-float-slow absolute bottom-[-10%] right-[-5%] h-80 w-80 rounded-full bg-accent/15 blur-3xl [animation-delay:1800ms]" />
      <div className="auth-glow animate-float-slow absolute left-1/2 top-1/3 h-64 w-64 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl [animation-delay:900ms]" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl items-center px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid w-full items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          {/* Left decorative column */}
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
                Welcome back
              </span>
              <h1 className="mt-4 font-display text-3xl leading-tight text-foreground sm:text-4xl">
                <ShinyOverlay text="Play your next match with zero hassle.">
                  Play your next match with zero hassle.
                </ShinyOverlay>
              </h1>
              <p className="mt-4 text-base text-muted-foreground">
                Book verified turfs, manage your schedule, and keep your team ready for the next kick-off.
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

          {/* Login Card */}
          <div className="animate-fade-up mx-auto w-full max-w-md" style={{ animationDelay: "200ms" }}>
            <Card className="group relative overflow-hidden border-border/70 bg-card/80 shadow-elevated backdrop-blur-xl transition-all duration-300 hover:border-primary/40 hover:shadow-glow">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary-glow to-accent" />
              <CardHeader className="space-y-1.5 pb-3 pt-6">
                {/* Title + Sign up on the left, Back to home on the right — mobile only */}
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-2xl font-bold text-foreground">
                    <ShinyOverlay text="Log in">Log in</ShinyOverlay>
                  </CardTitle>

                  <div className="flex items-center gap-3">
                    <Link
                      href="/signup"
                      className="text-sm font-medium text-primary transition-colors hover:text-primary/80"
                    >
                      Sign up
                    </Link>
                    <span className="text-muted-foreground/40 lg:hidden" aria-hidden="true">
                      |
                    </span>
                    <Link
                      href="/"
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground lg:hidden"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      Home
                    </Link>
                  </div>
                </div>

                <CardDescription className="text-sm text-muted-foreground">
                  Access your TrufBook account to manage bookings.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    form.handleSubmit();
                  }}
                  className="space-y-4"
                >
                  {/* Email Field */}
                  <form.Field
                    name="email"
                    validators={{ onChange: loginZodSchema.shape.email }}
                  >
                    {(field) => (
                      <div className="space-y-1.5">
                        <Label htmlFor={field.name} className="text-sm">Email or phone number</Label>
                        <div className="relative">
                          <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            id={field.name}
                            type="text"
                            placeholder="Email or phone number"
                            className="h-10 pl-10 transition-shadow focus-visible:ring-2 focus-visible:ring-primary/40"
                            value={field.state.value}
                            onChange={(e) => field.handleChange(e.target.value)}
                            onBlur={field.handleBlur}
                            aria-invalid={!!field.state.meta.errors.length}
                          />
                        </div>
                        {field.state.meta.errors.length > 0 && (
                          <p className="text-xs text-destructive">
                            {formatFieldErrors(field.state.meta.errors)}
                          </p>
                        )}
                      </div>
                    )}
                  </form.Field>

                  {/* Password Field */}
                  <form.Field
                    name="password"
                    validators={{ onChange: loginZodSchema.shape.password }}
                  >
                    {(field) => (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor={field.name} className="text-sm">Password</Label>
                          <Link href="/forgot-password" className="text-xs text-primary hover:text-primary/80">
                            Forgot password?
                          </Link>
                        </div>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            id={field.name}
                            type={showPassword ? "text" : "password"}
                            placeholder="Enter your password"
                            className="h-10 pl-10 pr-12 transition-shadow focus-visible:ring-2 focus-visible:ring-primary/40"
                            value={field.state.value}
                            onChange={(e) => field.handleChange(e.target.value)}
                            onBlur={field.handleBlur}
                            aria-invalid={!!field.state.meta.errors.length}
                          />
                          <button
                            type="button"
                            onClick={togglePasswordVisibility}
                            className="absolute right-1 top-1/2 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground"
                            aria-label={showPassword ? "Hide password" : "Show password"}
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        {field.state.meta.errors.length > 0 && (
                          <p className="text-xs text-destructive">
                            {formatFieldErrors(field.state.meta.errors)}
                          </p>
                        )}
                      </div>
                    )}
                  </form.Field>

                  <form.Field name="rememberMe">
                    {(field) => (
                      <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={field.state.value}
                          onChange={(e) => field.handleChange(e.target.checked)}
                          className="h-4 w-4 rounded border-border accent-primary"
                        />
                        Remember me
                      </label>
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
                          <LogIn className="h-4 w-4 transition-transform group-hover/btn:translate-x-0.5" />
                        )}
                        {isSubmitting || isPending ? "Logging in…" : "Log in"}
                      </Button>
                    )}
                  </form.Subscribe>
                </form>

                {/* Divider */}
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    <span className="bg-card px-2">Or continue with</span>
                  </div>
                </div>

                {/* Google Sign-In */}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 w-full"
                  onClick={() => {
                    const redirect = redirectPath
                      ? `?redirect=${encodeURIComponent(redirectPath)}`
                      : "";
                    window.location.href = `${API_BASE_URL}${API_ENDPOINTS.auth.googleLogin}${redirect}`;
                  }}
                >
                  <svg className="mr-1 h-4 w-4" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="currentColor"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Continue with Google
                </Button>

                <p className="text-center text-sm text-muted-foreground">
                  Don&apos;t have an account?{" "}
                  <Link href="/signup" className="font-medium text-primary hover:text-primary/80">
                    Create one
                  </Link>
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}