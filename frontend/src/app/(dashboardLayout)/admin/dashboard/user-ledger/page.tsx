import { Metadata } from "next";
import PageClient from "./pageClient";

export const metadata: Metadata = {
  title: "User Ledger Report",
  description: "View user financial ledger report",
};

export default function Page() {
  return <PageClient />;
}