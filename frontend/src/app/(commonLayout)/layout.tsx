import { SiteFooter } from "@/layout/site-footer";
import { SiteHeader } from "@/layout/site-header";
import { ScrollProgress } from "@/components/common/ScrollProgress";
import { TestimonialsProvider } from "@/context/testimonials-context";
import { AuthProvider } from '@/context/AuthContext';


export default function CommonLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AuthProvider>
      <TestimonialsProvider>
        <div className="min-h-screen">
          <ScrollProgress />
          <SiteHeader />
          <main className="bg-background">{children}</main>
          <SiteFooter />
        </div>
      </TestimonialsProvider>
    </AuthProvider>
  );
}
