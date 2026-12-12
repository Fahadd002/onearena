"use client";

import type React from "react";
import { createContext, useState, useContext } from "react";

type TestimonialsContextType = {
  hasTestimonials: boolean;
  setHasTestimonials: (hasTestimonials: boolean) => void;
};

const TestimonialsContext = createContext<TestimonialsContextType | undefined>(
  undefined,
);

export const TestimonialsProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [hasTestimonials, setHasTestimonials] = useState(false);

  return (
    <TestimonialsContext.Provider
      value={{ hasTestimonials, setHasTestimonials }}
    >
      {children}
    </TestimonialsContext.Provider>
  );
};

export const useTestimonials = () => {
  const context = useContext(TestimonialsContext);
  if (context === undefined) {
    throw new Error("useTestimonials must be used within a TestimonialsProvider");
  }
  return context;
};
