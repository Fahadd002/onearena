"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Ban,
  Check,
  Clock3,
  Eye,
  ImageIcon,
  Layers,
  Mail,
  MapPin,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { Badge } from "@/components/premium/Badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { getFileUrl } from "@/lib/utils";
import { formatTimeWithPeriod } from "@/lib/time-utils";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Turf = {
  id: string;
  name: string;
  address: string;
  description?: string | null;
  defaultSlotPrice: string | number;
  defaultSlotDuration: number;
  latitude: string | number;
  longitude: string | number;
  status: "ACTIVE" | "INACTIVE";
  category: { id: string; name: string };
  owner: { id: string; name: string; email: string };
  facilities: Array<{ facility: { id: string; name: string } }>;
  images: Array<{ id: string; url: string; altText?: string | null }>;
  priceRules: Array<{
    dayOfWeek: number;
    startMinute: number;
    endMinute: number;
    price: string | number;
    active: boolean;
  }>;
  packages: Array<{
    id: string;
    name: string;
    description?: string | null;
    price: string | number;
    active: boolean;
    facilities: Array<{ facility: { name: string } }>;
  }>;
};

const labels: Record<string, string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  REJECTED: "Rejected",
};
const statusColors: Record<string, string> = {
  ACTIVE: "bg-primary/10 text-primary border-primary/20",
  INACTIVE: "bg-secondary text-muted-foreground border-secondary/20",
  REJECTED: "bg-destructive/10 text-destructive border-destructive/20",
};
const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const imgSrc = (url: string) => getFileUrl(url) ?? "/placeholder.svg";
const money = (value: string | number) => `৳ ${Number(value).toLocaleString()}`;

export default function SuperAdminTurfReviewPage() {
  const params = useParams<{ turfId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [activeImage, setActiveImage] = useState<number | null>(null);

  const { data: turf, isLoading } = useQuery({
    queryKey: ["super-admin-turf", params.turfId],
    enabled: !!params.turfId,
    queryFn: async () =>
      (await httpClient.get<Turf>(`${API_ENDPOINTS.marketplace.superAdminTurfs}/${params.turfId}`))
        .data,
  });

  const update = useMutation({
    mutationFn: (status: "ACTIVE" | "INACTIVE") =>
      httpClient.patch(API_ENDPOINTS.marketplace.superAdminTurfStatus.replace(":turfId", encodeURIComponent(params.turfId)), {
        status,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["super-admin-turf", params.turfId] }),
        queryClient.invalidateQueries({ queryKey: ["super-admin-turfs"] }),
      ]);
      toast.success("Turf status updated");
    },
    onError: () => toast.error("Could not update turf status"),
  });

  /* ───────────────────────── Loading ───────────────────────── */
  if (isLoading) return <ReviewSkeleton />;

  if (!turf)
    return (
      <section className="dashboard-section">
        <p className="dashboard-empty">Turf not found.</p>
      </section>
    );

  const cover = turf.images[0];

  return (
    <section className="dashboard-section space-y-6 pb-10">
      {/* ── Top bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="glass"
          className="h-8 gap-2"
          onClick={() => router.push("/super-admin/dashboard/turfs")}
        >
          <ArrowLeft className="size-4" />
          Back to turfs
        </Button>
        <div className="flex items-center gap-2">
          <Badge variant="outline" size="md" className={statusColors[turf.status]}>
            {labels[turf.status]}
          </Badge>
          <Button
            variant={turf.status === "ACTIVE" ? "outline" : "hero"}
            size="sm"
            className="h-8"
            onClick={() => update.mutate(turf.status === "ACTIVE" ? "INACTIVE" : "ACTIVE")}
            disabled={update.isPending}
          >
            {turf.status === "ACTIVE" ? <Ban className="size-4" /> : <Check className="size-4" />}
            {update.isPending ? "Updating..." : turf.status === "ACTIVE" ? "Make Inactive" : "Make Active"}
          </Button>
        </div>
      </div>

      {/* ── Hero ── */}
      <Card className="overflow-hidden p-0">
        <div className="relative">
          {/* Cover */}
          <div className="relative h-56 w-full overflow-hidden bg-muted sm:h-72 lg:h-80">
            {cover ? (
              <img
                src={imgSrc(cover.url)}
                alt={cover.altText || turf.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex size-full items-center justify-center text-muted-foreground">
                <ImageIcon className="size-10" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" />

            {/* Top badges */}
            <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2 sm:left-6 sm:top-5">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                <Layers className="size-3" />
                {turf.category.name}
              </span>
              {turf.packages.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                  {turf.packages.length} package{turf.packages.length > 1 ? "s" : ""}
                </span>
              )}
            </div>

            {/* Title block */}
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
              <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl">
                {turf.name}
              </h1>
              <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-white/80 sm:text-sm">
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary-glow sm:size-4" />
                <span className="line-clamp-2">{turf.address}</span>
              </p>
            </div>
          </div>

          {/* Thumbnails */}
          {turf.images.length > 1 && (
            <div className="no-scrollbar flex gap-2 overflow-x-auto border-t border-border/60 bg-card p-2.5">
              {turf.images.map((image, i) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className="group relative h-16 w-24 shrink-0 overflow-hidden rounded-md ring-offset-2 ring-offset-card transition hover:ring-2 hover:ring-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label={`View image ${i + 1}`}
                >
                  <img
                    src={imgSrc(image.url)}
                    alt={image.altText || `${turf.name} ${i + 1}`}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* ── Stat strip ── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<Wallet className="size-4" />} label="Starting price" value={money(turf.defaultSlotPrice)} />
        <StatCard icon={<Clock3 className="size-4" />} label="Slot duration" value={`${turf.defaultSlotDuration} min`} />
        <StatCard icon={<ShieldCheck className="size-4" />} label="Facilities" value={String(turf.facilities.length)} />
        <StatCard icon={<Layers className="size-4" />} label="Packages" value={String(turf.packages.length)} />
      </div>

      {/* ── Content grid ── */}
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Left column */}
        <div className="min-w-0 space-y-6">
          {/* Venue information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="size-4 text-primary" />
                Venue information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 text-sm">
              <p className="leading-7 text-muted-foreground">
                {turf.description || (
                  <span className="italic">No description provided.</span>
                )}
              </p>
              <div className="grid gap-4 border-t border-border/60 pt-4 sm:grid-cols-3">
                <InfoBlock label="Starting price" value={money(turf.defaultSlotPrice)} />
                <InfoBlock label="Slot duration" value={`${turf.defaultSlotDuration} min`} />
                <InfoBlock
                  label="Coordinates"
                  value={`${Number(turf.latitude).toFixed(5)}, ${Number(turf.longitude).toFixed(5)}`}
                  mono
                />
              </div>
            </CardContent>
          </Card>

          {/* Pricing rules */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock3 className="size-4 text-primary" />
                Pricing rules
                <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                  {turf.priceRules.length}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {turf.priceRules.length ? (
                <ul className="divide-y divide-border/60">
                  {turf.priceRules.map((rule) => (
                    <Dialog key={`${rule.dayOfWeek}-${rule.startMinute}`}>
                      <li className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/40">
                        <span className="min-w-0 truncate">
                          {dayNames[rule.dayOfWeek]} ·{" "}
                          {formatTimeWithPeriod(rule.startMinute)}–{formatTimeWithPeriod(rule.endMinute)}
                        </span>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="font-semibold">{money(rule.price)}</span>
                          <DialogTrigger asChild>
                            <Button
                              size="icon"
                              variant="glass"
                              className="size-8"
                              aria-label="View pricing rule details"
                            >
                              <Eye className="size-4" />
                            </Button>
                          </DialogTrigger>
                        </div>
                      </li>
                      <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                          <DialogTitle>Pricing rule details</DialogTitle>
                          <DialogDescription>
                            Review the schedule and price configured for this turf.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 rounded-lg border border-border/60 bg-muted/30 p-4 text-sm sm:grid-cols-2">
                          <div>
                            <p className="text-muted-foreground">Day</p>
                            <p className="mt-1 font-semibold">{dayNames[rule.dayOfWeek]}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Status</p>
                            <p className="mt-1 font-semibold">{rule.active ? "Active" : "Inactive"}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Start time</p>
                            <p className="mt-1 font-semibold">{formatTimeWithPeriod(rule.startMinute)}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">End time</p>
                            <p className="mt-1 font-semibold">{formatTimeWithPeriod(rule.endMinute)}</p>
                          </div>
                          <div className="sm:col-span-2">
                            <p className="text-muted-foreground">Price</p>
                            <p className="mt-1 text-xl font-semibold">{money(rule.price)}</p>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-6 text-sm italic text-muted-foreground">No pricing rules.</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column */}
        <aside className="min-w-0 space-y-6">
          {/* Owner */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="size-4 text-primary" />
                Owner
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <User className="size-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{turf.owner.name}</p>
                  <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                    <Mail className="size-3 shrink-0" />
                    <span className="truncate">{turf.owner.email}</span>
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Facilities */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" />
                Facilities
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {turf.facilities.length ? (
                turf.facilities.map(({ facility }) => (
                  <span
                    key={facility.id}
                    className="inline-flex h-8 items-center justify-center rounded-md border border-border/60 bg-muted/40 px-3 text-sm font-medium"
                  >
                    {facility.name}
                  </span>
                ))
              ) : (
                <p className="text-sm italic text-muted-foreground">No facilities.</p>
              )}
            </CardContent>
          </Card>

          {/* Packages */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Layers className="size-4 text-primary" />
                Packages
                <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                  {turf.packages.length}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {turf.packages.length ? (
                turf.packages.map((pkg) => (
                  <Dialog key={pkg.id}>
                    <div className="cursor-pointer rounded-lg border border-border/60 p-3 transition-colors hover:bg-muted/40">
                      <div className="flex items-center justify-between gap-2">
                        <p className="min-w-0 truncate font-medium">{pkg.name}</p>
                        <DialogTrigger asChild>
                          <Button
                            size="icon"
                            variant="glass"
                            className="size-8 shrink-0"
                            aria-label={`View ${pkg.name} details`}
                          >
                            <Eye className="size-4" />
                          </Button>
                        </DialogTrigger>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {money(pkg.price)} · {pkg.active ? "Active" : "Inactive"}
                      </p>
                    </div>
                    <DialogContent className="sm:max-w-md">
                      <DialogHeader>
                        <DialogTitle>{pkg.name}</DialogTitle>
                        <DialogDescription>
                          Full package configuration for this turf.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 text-sm">
                        <div className="grid grid-cols-2 gap-4 rounded-lg border border-border/60 bg-muted/30 p-4">
                          <div>
                            <p className="text-muted-foreground">Price</p>
                            <p className="mt-1 text-xl font-semibold">{money(pkg.price)}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Status</p>
                            <p className="mt-1 font-semibold">{pkg.active ? "Active" : "Inactive"}</p>
                          </div>
                        </div>
                        <div>
                          <p className="font-medium">Description</p>
                          <p className="mt-1 leading-6 text-muted-foreground">
                            {pkg.description || "No description provided."}
                          </p>
                        </div>
                        <div>
                          <p className="font-medium">Included facilities</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {pkg.facilities.length ? (
                              pkg.facilities.map(({ facility }) => (
                                <span
                                  key={facility.name}
                                  className="inline-flex h-8 items-center justify-center rounded-md border border-border/60 bg-muted/40 px-3 text-xs font-medium"
                                >
                                  {facility.name}
                                </span>
                              ))
                            ) : (
                              <span className="text-muted-foreground">No facilities included.</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                ))
              ) : (
                <p className="text-sm italic text-muted-foreground">No packages.</p>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Image viewer — fixed-height modal, full image fitted inside */}
      {activeImage !== null && turf.images[activeImage] && (
        <Dialog open onOpenChange={(open) => !open && setActiveImage(null)}>
          <DialogContent className="h-[80vh] max-h-[90vh] w-[calc(100%-2rem)] max-w-4xl gap-0 overflow-hidden border-white/10 bg-neutral-950 p-0 text-white sm:rounded-xl [&>button]:right-3 [&>button]:top-3 [&>button]:z-10 [&>button]:text-white [&>button]:opacity-80 [&>button]:hover:opacity-100">
            <DialogTitle className="sr-only">Image preview</DialogTitle>
            <div className="relative size-full bg-black">
              <img
                src={imgSrc(turf.images[activeImage].url)}
                alt={turf.images[activeImage].altText || turf.name}
                className="h-full w-full object-contain p-3 sm:p-4"
              />
              <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                {activeImage + 1} / {turf.images.length}
              </span>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}

/* ───────────────────────── Small pieces ───────────────────────── */
function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3.5 shadow-xs">
      <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="truncate text-base font-bold text-foreground">{value}</p>
      </div>
    </div>
  );
}

function InfoBlock({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 truncate font-semibold ${mono ? "font-mono text-xs" : "text-lg"}`}>
        {value}
      </p>
    </div>
  );
}

/* ───────────────────────── Skeleton ───────────────────────── */
function ReviewSkeleton() {
  return (
    <section className="dashboard-section space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-8 w-32 rounded-md" />
        <div className="flex gap-2">
          <Skeleton className="h-7 w-20 rounded-md" />
          <Skeleton className="h-8 w-28 rounded-md" />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border/60 bg-card">
        <Skeleton className="h-56 w-full rounded-none sm:h-72 lg:h-80" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-[68px] rounded-xl" />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
        <aside className="space-y-6">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-52 rounded-xl" />
        </aside>
      </div>
    </section>
  );
}