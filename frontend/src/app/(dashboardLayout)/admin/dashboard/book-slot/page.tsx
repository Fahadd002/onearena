import { Metadata } from "next";
import PageClient from "./pageClient";

export const metadata: Metadata = {
  title: "Book Slot",
  description: "Manually book a slot for a customer",
};

export default function Page() {
  return <PageClient />;
}