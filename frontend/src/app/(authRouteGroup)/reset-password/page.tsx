import { Metadata } from "next";
import ResetPasswordForm from "@/components/modules/Auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Reset your TrufBook account password",
};

interface ResetPasswordParams {
  searchParams: Promise<{ email?: string; sendOtp?: string }>;
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordParams) {
  const params = await searchParams;
  const email = params.email ? decodeURIComponent(params.email) : "";
  const sendOtp = params.sendOtp === "1";

  return <ResetPasswordForm email={email} sendOtp={sendOtp} />;
}
