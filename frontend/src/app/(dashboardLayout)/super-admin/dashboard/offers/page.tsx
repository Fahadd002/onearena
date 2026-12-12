import { Metadata } from "next";
import PageClient from "./pageClient";

export const metadata: Metadata = {
  title: "Offers",
  description: "Manage offer campaigns and benefits",
};

export default function Page() {
  return <PageClient />;
}