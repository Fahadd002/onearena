import axios from "axios";
import { ApiErrorResponse, ApiResponse } from "@/types/api.type";

export function extractErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 429) {
      const retryAfter = error.response.headers["retry-after"];
      const value = typeof retryAfter === "string" || typeof retryAfter === "number"
        ? String(retryAfter).trim()
        : "";
      const seconds = /^\d+$/.test(value)
        ? Number(value)
        : value
          ? Math.ceil((Date.parse(value) - Date.now()) / 1000)
          : NaN;

      if (Number.isFinite(seconds) && seconds > 0) {
        const minutes = Math.ceil(seconds / 60);
        return `Too many requests. Please try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
      }
      return "Too many requests. Please wait a moment and try again.";
    }

    const data = error.response?.data as ApiErrorResponse | undefined;
    if (data?.message) return data.message;
    if (error.message) return error.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export function getSubscriptionCheckoutErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error) && (!error.response || error.response.status >= 500)) {
    return "The payment request may still be processing. Check your subscription status before trying again.";
  }
  return extractErrorMessage(error, "Unable to start payment.");
}

export function handleApiError<TData = unknown>(
  error: unknown,
  fallback: string
): ApiErrorResponse<TData> {
  const message = extractErrorMessage(error, fallback);
  return { success: false, message, meta: undefined, data: null };
}

export async function safeApiCall<TData>(
  fn: () => Promise<ApiResponse<TData>>,
  fallbackMessage: string
): Promise<ApiResponse<TData> | ApiErrorResponse<TData>> {
  try {
    return await fn();
  } catch (error) {
    return handleApiError(error, fallbackMessage);
  }
}