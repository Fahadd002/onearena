import { SiteFooter } from "@/layout/site-footer";
import { AuthProvider } from "@/context/AuthContext";
import { OwnerLandingHeader } from "./_components/OwnerLandingHeader";

export default function OwnerLandingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AuthProvider>
      <div className="min-h-screen">
        <OwnerLandingHeader />
        <main className="bg-background pt-16">{children}</main>
        <SiteFooter />
      </div>
    </AuthProvider>
  );
}
