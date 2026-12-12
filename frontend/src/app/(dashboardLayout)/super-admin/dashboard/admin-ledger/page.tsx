import { Metadata } from "next";
import PageClient from "./pageClient";

export const metadata: Metadata = {
  title: "Admin Ledger Report",
  description: "View admin (owner) financial ledger report",
};

export default function Page() {
  return <PageClient />;
}