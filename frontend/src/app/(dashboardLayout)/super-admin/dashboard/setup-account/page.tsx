import type { Metadata } from "next";
import SetupAccountPageClient from "@/components/setup-account/SetupAccountPageClient";

export const metadata: Metadata = {
  title: "Setup Account",
};

export default function SuperAdminSetupAccountPage() {
  return <SetupAccountPageClient isTurfRequired={false} />;
}
