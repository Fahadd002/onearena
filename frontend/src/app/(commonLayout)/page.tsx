import { Metadata } from "next";

import HomePageClient from "./pageClient";
import { TurfExplorerProvider } from "@/components/turfs/TurfExplorerProvider";
import { getTurfs } from "@/services/turfs.services";
import type { TurfListPayload } from "@/lib/turfs/api";
import { startOfToday } from "@/lib/turfs/dateRanges";
import { ymd } from "@/lib/slotsUtils";

export const metadata: Metadata = {
  title: "Turf Booking Platform",
  description: "Find, book and play at verified turfs across Bangladesh. Real-time availability, transparent pricing, instant confirmations.",
  openGraph: {
    title: "Turf Booking Platform",
    description: "Find, book and play at verified turfs across Bangladesh.",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const todayISO = ymd(startOfToday());
  const response = await getTurfs({ date: todayISO, page: 1, limit: 10 });
  const initialData =
    response.success && "data" in response ? (response.data as TurfListPayload | undefined) : undefined;

  return (
    <TurfExplorerProvider initialData={initialData} todayISO={todayISO}>
      <HomePageClient />
    </TurfExplorerProvider>
  );
}
