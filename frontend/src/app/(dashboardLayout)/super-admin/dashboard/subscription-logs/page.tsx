import type { Metadata } from "next";
import PageClient from "./pageClient";

export const metadata: Metadata = {
  title: "Subscription Logs",
  description: "View subscription history and invoices",
};

export default function Page() {
  return <PageClient />;
}
