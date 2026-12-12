/* eslint-disable @typescript-eslint/no-explicit-any */
/* File upload utilities - runs on client side to avoid Next.js body size limits */
import { API_ENDPOINTS } from "@/lib/api/config";
import { httpClient } from "@/lib/axios/httpClient";
import { ApiResponse, ApiErrorResponse } from "@/types/api.type";
import { CouponValidation, PublicOffer, SubscriptionOffer } from "./_types";

export async function uploadDocumentsClient(
  formData: FormData
): Promise<ApiResponse<any> | ApiErrorResponse> {
  try {
    const response = await httpClient.post("/owner-profile/documents/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" }
    });
    return response;
  } catch (error: any) {
    const axiosError = error as any;
    const message =
      axiosError?.response?.data?.message || axiosError?.message || "Failed to upload documents";
    return { success: false, message };
  }
}

export async function activateFreeTrialClient(): Promise<
  ApiResponse<any> | ApiErrorResponse
> {
  try {
    const response = await httpClient.post("active-free", {});
    return response;
  } catch (error: any) {
    const axiosError = error as any;
    const message =
      axiosError?.response?.data?.message ||
      axiosError?.message ||"Failed to activate free trial";
    return { success: false, message };
  }
}


export async function getCurrentSubscriptionClient(): Promise<ApiResponse<unknown> | ApiErrorResponse> {
  try {
    return await httpClient.get(API_ENDPOINTS.subscription.mySubscription);
  } catch (error: unknown) {
    return { success: false, message: error instanceof Error ? error.message : "Failed to fetch subscription" };
  }
}

export async function fetchSubscriptionOfferClient(
  code: string,
): Promise<ApiResponse<SubscriptionOffer> | ApiErrorResponse> {
  try {
    const path = API_ENDPOINTS.offers.publicByCode.replace(
      ":code",
      encodeURIComponent(code),
    );
    const { default: axios } = await import("axios");
    const baseURL = process.env.NEXT_PUBLIC_API_BASE_URL;
    const response = await axios.get<ApiResponse<SubscriptionOffer>>(`${baseURL}${path}`, {
      withCredentials: true,
      validateStatus: (status) => status < 500,
    });
    return response.data;
  } catch (error: any) {
    const status = error?.response?.status;
    if (status === 404) {
      return { success: false, message: "Invalid offer code. Please check and try again." };
    }
    const message =
      error?.response?.data?.message ||
      error?.message ||
      "Failed to fetch offer";
    return { success: false, message };
  }
}

export async function fetchSubscriptionCouponActiveClient(): Promise<
  ApiResponse<boolean> | ApiErrorResponse
> {
  try {
    return await httpClient.get<boolean>(
      API_ENDPOINTS.offers.hasActiveCoupon,
      { params: { offerOn: "SUBSCRIPTION" } },
    );
  } catch (error: any) {
    const axiosError = error as any;
    const message =
      axiosError?.response?.data?.message ||
      axiosError?.message ||
      "Failed to check coupon availability";
    return { success: false, message };
  }
}

export async function validateCouponClient(payload: {
  code: string;
  planId: string;
  period: string;
}): Promise<ApiResponse<CouponValidation> | ApiErrorResponse> {
  try {
    return await httpClient.post<CouponValidation>(
      API_ENDPOINTS.offers.validate,
      payload,
    );
  } catch (error: any) {
    const axiosError = error as any;
    const message =
      axiosError?.response?.data?.message || axiosError?.message || "Failed to apply coupon";
    return { success: false, message };
  }
}


export async function getSubscriptionPlansClient(): Promise<ApiResponse<any> | ApiErrorResponse> {
  try {
    const response = await httpClient.get(API_ENDPOINTS.subscription.subsCriptionPlans);
    return response;
  } catch (error: any) {
    const axiosError = error as any;
    const message =
      axiosError?.response?.data?.message || axiosError?.message || "Failed to fetch subscription plans";
    return { success: false, message };
  }
}

export async function deleteDocumentClient(
  documentType: string
): Promise<ApiResponse<any> | ApiErrorResponse> {
  try {
    const response = await httpClient.delete(
      `/owner-profile/documents/${documentType}`
    );
    return response;
  } catch (error: any) {
    const axiosError = error as any;
    const message =
      axiosError?.response?.data?.message || axiosError?.message || "Failed to delete document";
    return { success: false, message };
  }
}
