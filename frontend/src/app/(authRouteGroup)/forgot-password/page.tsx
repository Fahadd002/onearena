import { Metadata } from "next";
import ForgotPasswordClient from "./ForgotPasswordClient";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Reset your TrufBook account password",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordClient />;
}


