import type { Metadata } from "next";
import SlotsPageClient from "./pageClient";

export const metadata: Metadata = {
  title: "Manager Slot Management",
  description: "Manage availability and pricing for assigned turf slots.",
};

export default function Page() {
  return <SlotsPageClient />;
}
