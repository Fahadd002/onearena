import { Metadata } from "next";
import ChangePasswordClient from "./ChangePasswordClient";

export const metadata: Metadata = {
  title: "Change Password",
  description: "Change your TrufBook account password",
};

export default function ChangePasswordPage() {
  return <ChangePasswordClient />;
}


