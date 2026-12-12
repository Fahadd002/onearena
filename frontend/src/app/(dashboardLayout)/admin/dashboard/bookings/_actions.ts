/* eslint-disable @typescript-eslint/no-explicit-any */
"use server";

import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { ApiErrorResponse, ApiResponse } from "@/types/api.type";
import { z } from "zod";

const bookingStatusSchema = z.enum(["PREBOOKED", "CONFIRMED", "CANCELLED"]);

const paymentStatusSchema = z.enum([
  "PENDING",
  "PROCESSING",
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
  "UNPAID",
  "PARTIALLY_PAID",
  "PAID",
]);

const paymentMethodSchema = z.enum(["CASH", "BKASH", "NAGAD", "ROCKET", "CARD", "BANK_TRANSFER"]);

const manualPaymentSchema = z.object({
  amount: z.number().min(0.01, "Payment amount must be greater than 0"),
  method: paymentMethodSchema,
  reference: z.string().optional(),
  note: z.string().optional(),
});

function errorMessage(error: any, fallback: string) {
  return error?.response?.data?.message || fallback;
}

export type BookingStatusValue = z.infer<typeof bookingStatusSchema>;
export type PaymentStatusValue = z.infer<typeof paymentStatusSchema>;
export type PaymentMethodValue = z.infer<typeof paymentMethodSchema>;
export type ManualPaymentPayload = z.infer<typeof manualPaymentSchema>;

export interface StoredPayment {
  id: string;
  paymentNumber: string;
  amount: string;
  method: string;
  type: string;
  status: string;
  paidAt?: string | null;
  reference?: string | null;
  note?: string | null;
  payerMobileNumber?: string | null;
  providerTransactionId?: string | null;
  paymentIntentId?: string | null;
  checkoutSessionId?: string | null;
  receivedBy?: { id: string; name: string } | null;
  createdAt: string;
}

export interface StoredInvoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  invoiceFor?: string;
  status: string;
  subtotal: string;
  discount: string;
  totalAmount: string;
  paidAmount: string;
  isFullPaid: boolean;
  payments: StoredPayment[];
}

export interface StoredBookingSlot {
  id: string;
  slotDate: string;
  startMinute: number;
  endMinute: number;
  price?: string | number;
  isPeakTime?: boolean;
  slotStatus: "AVAILABLE" | "WAITLIST" | "BOOKED";
  turf: { id: string; name: string };
}

export type StoredBooking = {
  id: string;
  bookingNumber: string;
  userId: string;
  mobile: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  status: BookingStatusValue | null;
  paymentStatus: PaymentStatusValue;
  baseAmount?: string;
  packageAmount?: string;
  discountAmount?: string;
  subtotal?: string;
  totalAmount: string;
  numberOfSlot: number;
  bookingExpiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
  slot: StoredBookingSlot | null;
  slots: StoredBookingSlot[];
  invoice?: StoredInvoice | null;
  offer?: {
    id: string;
    name: string;
    code: string | null;
    benefitType: string;
    discountType: string | null;
    discountValue: string | null;
    description?: string | null;
    declaredBy?: "SUPER_ADMIN" | "OWNER";
    declaredByUser?: { id: string; name: string; email: string } | null;
    eligibilityType?: string | null;
    minimumBookings?: number | null;
    campaignStarts?: string | null;
    campaignEnds?: string | null;
    couponApplicableDateFrom?: string | null;
    couponApplicableDateTo?: string | null;
    usageLimit?: number | null;
    usageLimitPerUser?: number;
    usedCount?: number;
    status?: "ACTIVE" | "INACTIVE";
  } | null;
  offerRewards?: Array<{
    id: string;
    offerId: string;
    benefitType: "GIFT" | "FREE_BOOKING";
    quantity: number;
    status: "EARNED" | "CLAIMED" | "FULFILLED" | "CANCELLED";
    giftName: string | null;
    giftQuantity: number | null;
    monthKey: string;
    offer: {
      id: string;
      name: string;
      code: string | null;
      description?: string | null;
      benefitType?: string;
      declaredBy?: "SUPER_ADMIN" | "OWNER";
      declaredByUser?: { id: string; name: string; email: string } | null;
      eligibilityType?: string | null;
      minimumBookings?: number | null;
      campaignStarts?: string | null;
      campaignEnds?: string | null;
      couponApplicableDateFrom?: string | null;
      couponApplicableDateTo?: string | null;
      usageLimit?: number | null;
      usageLimitPerUser?: number;
      usedCount?: number;
      status?: "ACTIVE" | "INACTIVE";
    };
  }>;
};

export async function addManualPaymentAction(
  bookingId: string,
  payload: ManualPaymentPayload
): Promise<ApiResponse<StoredPayment> | ApiErrorResponse> {
  const parsed = manualPaymentSchema.safeParse(payload);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message || "Invalid payment amount" };
  }
  try {
    const response = await httpClient.post<StoredPayment>(
      `${API_ENDPOINTS.marketplace.bookings}/${bookingId}/manual-payment`,
      parsed.data
    );
    return response;
  } catch (error: any) {
    return { success: false, message: errorMessage(error, "Failed to record payment") };
  }
}

export async function confirmBookingAction(
  bookingId: string
): Promise<ApiResponse<unknown> | ApiErrorResponse> {
  try {
    const response = await httpClient.post<unknown>(
      `${API_ENDPOINTS.marketplace.bookings}/${bookingId}/confirm`,
      undefined
    );
    return response;
  } catch (error: any) {
    return { success: false, message: errorMessage(error, "Failed to confirm booking") };
  }
}

export async function confirmBookingWithPaymentAction(
  bookingId: string,
  payload: { paymentAmount: number; paymentMethod: string; reference?: string; note?: string }
): Promise<ApiResponse<unknown> | ApiErrorResponse> {
  try {
    const response = await httpClient.post<unknown>(
      `${API_ENDPOINTS.marketplace.adminBookings}/${bookingId}/confirm-with-payment`,
      payload
    );
    return response;
  } catch (error: any) {
    return { success: false, message: errorMessage(error, "Failed to confirm booking with payment") };
  }
}

export async function verifyAdvancePaymentAction(
  bookingId: string
): Promise<ApiResponse<unknown> | ApiErrorResponse> {
  try {
    const response = await httpClient.patch<unknown>(
      `${API_ENDPOINTS.marketplace.bookings}/${bookingId}/verify-advance`,
      {}
    );
    return response;
  } catch (error: any) {
    return { success: false, message: errorMessage(error, "Failed to verify advance payment") };
  }
}