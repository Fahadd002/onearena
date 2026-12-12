import RegisterForm from "@/components/modules/Auth/RegisterForm";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign Up",
  description: "Create your TrufBook account",
};

const SignupPage = async ({ searchParams }: { searchParams: Promise<{ role?: string }> }) => {
  const ownerOnly = (await searchParams).role === "owner";
  return (
    <RegisterForm key={ownerOnly ? "owner" : "default"} ownerOnly={ownerOnly}/>
  )
}

export default SignupPage