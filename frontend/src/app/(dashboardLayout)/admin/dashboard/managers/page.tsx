import { Metadata } from "next";
import PageClient from "./pageClient";

export const metadata: Metadata = {
  title: "Managers",
  description: "Manage turf managers",
};

export default function Page() {
  return <PageClient />;
}




