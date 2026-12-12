"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  LifeBuoy,
  Loader2,
  Mail,
  MapPin,
  Send,
  Trophy,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ShinyOverlay } from "@/components/ui/ShinyText";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { contactZodSchema, type IContactPayload } from "@/zod/contact.validation";
import { usePost } from "@/hooks/api/useApi";
import { API_ENDPOINTS } from "@/lib/api/config";

export const CONTACT_EMAIL = "info.onersys@gmail.com";

const topics = [
  { value: "BOOKING", label: "Booking or slot issue" },
  { value: "REFUND", label: "Refund or payment" },
  { value: "OWNER_REGISTRATION", label: "List my turf" },
  { value: "FEEDBACK", label: "Feedback" },
  { value: "OTHER", label: "Something else" },
];

const lanes = [
  {
    icon: Trophy,
    title: "Already booked?",
    body: "Manage, reschedule or cancel from your dashboard.",
    cta: "My bookings",
    href: "/user/dashboard/bookings",
    accent: "from-primary to-emerald-600",
    featured: true,
  },
  {
    icon: UserPlus,
    title: "Register your turf",
    body: "Register your venue and start taking bookings.",
    cta: "Create account",
    href: "/signup",
    accent: "from-violet-500 to-purple-600",
    featured: false,
  },
  {
    icon: LifeBuoy,
    title: "Something else?",
    body: "Send us a message — we'll get back to you.",
    cta: "Jump to form",
    href: "#contact-form",
    accent: "from-sky-500 to-blue-600",
    featured: false,
  },
];

export function ContactUsSection() {
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<IContactPayload>({
    resolver: zodResolver(contactZodSchema),
    defaultValues: { name: "", email: "", topic: "BOOKING", message: "" },
    mode: "onBlur",
  });

  const { mutate: sendContact, isPending } = usePost<null, IContactPayload>();

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the address");
    }
  };

  const onSubmit = (values: IContactPayload) => {
    sendContact(
      { endpoint: API_ENDPOINTS.contact.send, data: values },
      {
        onSuccess: () => {
          setSent(true);
          reset();
          toast.success("Your message has been sent");
        },
        onError: () => {
          toast.error("Could not send your message. Please try again.");
        },
      },
    );
  };

  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <div className="pb-20 pt-12">
      {/* ================= HERO ================= */}
      <header className="relative overflow-hidden">
        <div className="pointer-events-none absolute -left-40 top-0 size-[520px] rounded-full bg-primary/15 blur-[120px]" />
        <div className="pointer-events-none absolute -right-40 top-10 size-[420px] rounded-full bg-accent/15 blur-[120px]" />

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease }}
          className="relative mx-auto flex w-full max-w-3xl flex-col items-center px-4 pb-14 text-center sm:px-6 sm:pb-16"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium uppercase tracking-[0.2em] text-primary">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>
            Contact
          </span>

          <h1 className="mt-5 text-3xl font-bold leading-[1.05] tracking-tight whitespace-nowrap text-foreground sm:text-4xl lg:text-5xl">
            <ShinyOverlay text="WE'RE HERE TO HELP YOU PLAY">
              WE&apos;RE HERE TO{" "}
              <span className="text-gradient-pitch">HELP YOU PLAY</span>
            </ShinyOverlay>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
            Booking trouble, a refund query, or you want to list your venue? Pick a route below or
            send us a message.
          </p>

          {/* Email pill */}
          <div className="mx-auto mt-7 inline-flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card/80 p-1.5 pl-4 shadow-sm backdrop-blur-sm">
            <Mail className="size-4 shrink-0 text-primary" />
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="font-mono text-sm font-semibold text-foreground transition-colors hover:text-primary"
            >
              {CONTACT_EMAIL}
            </a>
            <Button
              type="button"
              variant="glass"
              size="sm"
              onClick={copyEmail}
              className="rounded-xl"
              aria-label="Copy email address"
            >
              {copied ? <Check /> : <Copy />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </motion.div>

        <div className="mx-auto h-px w-full max-w-6xl bg-gradient-to-r from-transparent via-border to-transparent" />
      </header>

      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        {/* ================= 3 LANES ================= */}
        <section className="mt-12">
          <div className="grid gap-3 sm:grid-cols-3">
            {lanes.map((lane, index) => {
              const Icon = lane.icon;
              const Wrapper = lane.href.startsWith("#") ? "a" : Link;
              return (
                <motion.div
                  key={lane.title}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.5, delay: index * 0.08, ease }}
                >
                  <Wrapper
                    href={lane.href}
                    className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${
                      lane.featured
                        ? "border-primary/30 bg-gradient-to-br from-primary/[0.06] to-transparent shadow-md shadow-primary/10"
                        : "border-border/70 bg-card/80 hover:border-primary/30 hover:shadow-primary/10"
                    }`}
                  >
                    {lane.featured && (
                      <div className="pointer-events-none absolute -right-12 -top-12 size-32 rounded-full bg-primary/20 blur-2xl" />
                    )}

                    <div className="relative flex items-center justify-between">
                      <div
                        className={`grid size-10 place-items-center rounded-lg bg-gradient-to-br ${lane.accent} text-white shadow-md transition-transform duration-300 group-hover:scale-105`}
                      >
                        <Icon className="size-4" />
                      </div>
                      <ArrowUpRight className="size-4 text-muted-foreground/50 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                    </div>

                    <h3 className="relative mt-4 font-display text-base font-semibold text-foreground">
                      {lane.title}
                    </h3>
                    <p className="relative mt-1.5 flex-1 text-sm text-muted-foreground">
                      {lane.body}
                    </p>

                    <span className="relative mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                      {lane.cta}
                      <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </Wrapper>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* ================= FORM ================= */}
        <motion.section
          id="contact-form"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6, ease }}
          className="mt-12 scroll-mt-24"
        >
          <div className="relative mx-auto max-w-3xl overflow-hidden rounded-3xl border border-border/70 bg-card p-6 shadow-xl shadow-primary/5 sm:p-8">
            {/* Top accent hairline */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary-glow to-accent" />

            <div className="relative flex items-start gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-primary to-emerald-600 text-white shadow-lg shadow-primary/30">
                <LifeBuoy className="size-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-xl font-semibold tracking-wide text-foreground sm:text-2xl">
                  Send us a message
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  No account needed — just your name and email.
                </p>
              </div>
            </div>

            {sent ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, ease }}
                className="relative mt-8 rounded-2xl border border-primary/20 bg-primary/5 p-6 text-center"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.1, type: "spring", stiffness: 200, damping: 15 }}
                  className="mx-auto grid size-14 place-items-center rounded-full bg-primary text-white shadow-lg shadow-primary/30"
                >
                  <CheckCircle2 className="size-7" />
                </motion.div>
                <h3 className="mt-4 font-display text-lg font-semibold">
                  Message sent
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Thanks for reaching out. We&apos;ll get back to you soon.
                </p>
                <Button
                  variant="glass"
                  size="sm"
                  className="mt-4"
                  onClick={() => setSent(false)}
                >
                  Send another message
                </Button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="relative mt-7 space-y-5" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-name">Your name</Label>
                    <Input
                      id="contact-name"
                      placeholder="e.g. Arif Hossain"
                      aria-invalid={Boolean(errors.name)}
                      {...register("name")}
                    />
                    {errors.name && (
                      <p className="text-xs text-destructive">{errors.name.message}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="contact-email">Email address</Label>
                    <Input
                      id="contact-email"
                      type="email"
                      placeholder="you@example.com"
                      aria-invalid={Boolean(errors.email)}
                      {...register("email")}
                    />
                    {errors.email && (
                      <p className="text-xs text-destructive">{errors.email.message}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contact-topic">What is this about?</Label>
                  <Controller
                    control={control}
                    name="topic"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="contact-topic" className="h-10 w-full">
                          <SelectValue placeholder="Choose a topic" />
                        </SelectTrigger>
                        <SelectContent>
                          {topics.map((topic) => (
                            <SelectItem key={topic.value} value={topic.value}>
                              {topic.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contact-message">Message</Label>
                  <Textarea
                    id="contact-message"
                    rows={6}
                    placeholder="Tell us what happened, including the booking number if you have one."
                    aria-invalid={Boolean(errors.message)}
                    {...register("message")}
                  />
                  {errors.message && (
                    <p className="text-xs text-destructive">{errors.message.message}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    type="submit"
                    variant="hero"
                    size="sm"
                    className="group h-9 px-5"
                    disabled={isPending}
                  >
                    {isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    )}
                    {isPending ? "Sending…" : "Send message"}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    We&apos;ll reply to the email you provide.
                  </p>
                </div>
              </form>
            )}
          </div>
        </motion.section>
      </div>
    </div>
  );
}