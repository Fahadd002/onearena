"use client";

import { useQuery } from "@tanstack/react-query";
import { differenceInCalendarDays, parseISO } from "date-fns";
import Link from "next/link";
import { Clock3 } from "lucide-react";

import { formatDate } from "@/lib/time-utils";
import { API_ENDPOINTS } from "@/lib/api/config";
import { httpClient } from "@/lib/axios/httpClient";
import { useAuth } from "@/context/AuthContext";

interface CurrentSubscription {
  endDate: string;
}

/** Show the banner only within a week of expiry (including expired). */
const EXPIRY_WARNING_DAYS = 7;

export function SubscriptionExpiryBanner() {
  const { session } = useAuth();

  const { data: subscription } = useQuery({
    queryKey: ["current-subscription"],
    queryFn: async () => {
      const response = await httpClient.get<CurrentSubscription | null>(
        API_ENDPOINTS.subscription.mySubscription,
      );
      if (!response.success) {
        throw new Error(response.message || "Failed to fetch current subscription");
      }
      return response.data;
    },
    enabled: !!session,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  if (!session || !subscription) return null;

  const endDate = parseISO(subscription.endDate.slice(0, 10));
  if (Number.isNaN(endDate.getTime())) return null;

  const daysRemaining = differenceInCalendarDays(endDate, new Date());
  if (daysRemaining > EXPIRY_WARNING_DAYS) return null;

  const endDateLabel = formatDate(subscription.endDate, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const message =
    daysRemaining < 0
      ? `Your subscription expired on ${endDateLabel}. Renew your subscription.`
      : daysRemaining === 0
        ? `Your subscription expires today (${endDateLabel}). Renew now.`
        : `Your subscription expires in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"} (${endDateLabel}). Renew now.`;

  return (
    <Link
      href="/admin/dashboard/my-subscription"
      aria-label={message}
      className="block overflow-hidden border-b border-amber-300/60 bg-amber-50 text-amber-700 transition-colors hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/60"
    >
      <div className="overflow-hidden px-4 py-1.5">
        <div className="flex w-max animate-subscription-ticker items-center gap-8">
          {[0, 1].map((copy) => (
            <span
              key={copy}
              aria-hidden={copy === 1}
              className="flex items-center gap-2 whitespace-nowrap text-xs font-semibold sm:text-sm"
            >
              <Clock3 className="size-4 shrink-0" />
              {message}
            </span>
          ))}
        </div>
      </div>
      <style>{`
        @keyframes subscription-ticker {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        .animate-subscription-ticker {
          animation: subscription-ticker 30s linear infinite;
        }
      `}</style>
    </Link>
  );
}