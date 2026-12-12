"use server";

import axios, { AxiosError } from "axios";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { ApiErrorResponse, ApiResponse } from "@/types/api.type";
import { offerSchema, type OfferPayload } from "./schema";

function getErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<ApiErrorResponse>;
    if (axiosError.response?.data?.message) {
      return axiosError.response.data.message;
    }
    return axiosError.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

type NormalizedCoupon = Record<string, unknown>;

function normalizeOffer(data: Record<string, unknown>): NormalizedCoupon {
  const payload: NormalizedCoupon = { ...data };

  if (typeof payload.code === "string") {
    payload.code = payload.code.trim().toUpperCase();
  }
  if (typeof payload.campaignStarts === "string" && payload.campaignStarts) {
    payload.campaignStarts = new Date(payload.campaignStarts).toISOString();
  }
  if (typeof payload.campaignEnds === "string" && payload.campaignEnds) {
    payload.campaignEnds = new Date(payload.campaignEnds).toISOString();
  }
  if (payload.usageLimit === 0 || payload.usageLimit === "") {
    payload.usageLimit = null;
  }
  if (payload.cardImage === "") {
    payload.cardImage = null;
  }
  if (payload.termsAndCondition === "") {
    payload.termsAndCondition = null;
  }

  return payload;
}

export async function createCouponAction(payload: OfferPayload): Promise<ApiResponse<unknown> | ApiErrorResponse> {
  const parsed = offerSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid input parameters",
    };
  }
  try {
    const response = await httpClient.post<unknown>(
      API_ENDPOINTS.offers.list,
      normalizeOffer(parsed.data as unknown as Record<string, unknown>),
    );
    return response;
  } catch (error: unknown) {
    return { success: false, message: getErrorMessage(error, "Failed to create coupon") };
  }
}

export async function updateCouponAction(id: string, payload: OfferPayload): Promise<ApiResponse<unknown> | ApiErrorResponse> {
  const parsed = offerSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid update payload",
    };
  }
  try {
    const response = await httpClient.patch<unknown>(
      `${API_ENDPOINTS.offers.list}/${id}`,
      normalizeOffer(parsed.data as unknown as Record<string, unknown>),
    );
    return response;
  } catch (error: unknown) {
    return { success: false, message: getErrorMessage(error, "Failed to update coupon") };
  }
}

export async function uploadCouponImageAction(file: File): Promise<ApiResponse<{ url: string }> | ApiErrorResponse<{ url: string }>> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    return await httpClient.post<{ url: string }>(API_ENDPOINTS.offers.imageUpload, formData);
  } catch (error: unknown) {
    return { success: false, message: getErrorMessage(error, "Failed to upload image") };
  }
}
