"use client";

import { Lottie } from "lottie-react";

import NotFoundAnimation from "../../../public/animation/NotFound.json";

type StatusPageProps = { type: "error" | "not-found"; onRetry?: () => void };


export default function StatusPage({ type }: StatusPageProps) {


  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground relative">
      <div className="absolute inset-0 z-0 flex items-center justify-center overflow-hidden">
          <Lottie src={NotFoundAnimation} loop autoplay className="size-full object-cover opacity-60" />
        </div>
    </main>
  );
}
