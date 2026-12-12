"use server";

import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS, getApiBaseUrlForHost } from "@/lib/api/config";
import type { ApiResponse } from "@/types/api.type";
import { headers } from "next/headers";

export interface UserBooking {
    id: string;
    bookingNumber: string;
    status: string | null;
    numberOfSlot?: number;
    slot: {
        id: string;
        slotDate: string;
        startMinute: number;
        endMinute: number;
        turf: { id: string; name: string };
        slotStatus?: string;
    } | null;
    slots: Array<{
        id: string;
        slotDate: string;
        startMinute: number;
        endMinute: number;
        turf: { id: string; name: string };
        slotStatus?: string;
    }>;
    totalAmount: string | number;
    paymentStatus?: string | null;
    invoice?: { id: string; invoiceNumber: string; status: string } | null;
}

export interface BookingRow extends Record<string, unknown> {
    id: string;
    bookingNumber: string;
    status: string | null;
    numberOfSlot?: number;
    slot: {
        id: string;
        slotDate: string;
        startMinute: number;
        endMinute: number;
        turf: { id: string; name: string };
        slotStatus?: string;
    } | null;
    slots: Array<{
        id: string;
        slotDate: string;
        startMinute: number;
        endMinute: number;
        turf: { id: string; name: string };
        slotStatus?: string;
    }>;
    totalAmount: string | number;
    paymentStatus?: string | null;
    invoice?: { id: string; invoiceNumber: string; status: string } | null;
}

export interface UserBookingsResponse {
    data: UserBooking[];
    meta: { page: number; limit: number; total: number; totalPages: number };
}

export async function getUserBookings(
    page: number,
    limit: number,
    sortBy: string,
    sortOrder: string,
    search?: string,
): Promise<ApiResponse<UserBookingsResponse> | { success: false; message: string }> {
    try {
        const params: Record<string, unknown> = {
            page: String(page),
            limit: String(limit),
            sortBy,
            sortOrder,
        };
        if (search) params.search = search;

        const result = await httpClient.get<UserBookingsResponse>(API_ENDPOINTS.marketplace.bookings, { params });
        return result;
    } catch {
        return { success: false, message: "Could not load bookings" };
    }
}

export async function cancelBooking(
    bookingId: string,
): Promise<{ success: boolean; message: string }> {
    try {
        const result = await httpClient.delete(
            `${API_ENDPOINTS.marketplace.bookings}/${bookingId}`,
        );
        return { success: true, message: result.message ?? "Booking cancelled" };
    } catch {
        return { success: false, message: "Booking could not be cancelled" };
    }
}

export async function downloadInvoicePdf(
  invoiceId: string,
): Promise<{
  success: boolean;
  message: string;
  data?: { url: string };
}> {
  try {
    const endpoint = API_ENDPOINTS.marketplace.bookingInvoiceDownload.replace(
      ":id",
      invoiceId,
    );

    return {
      success: true,
      message: "Invoice preview ready",
      data: { url: `${getApiBaseUrlForHost((await headers()).get("host") ?? "")}${endpoint}` },
    };
  } catch {
    return { success: false, message: "Failed to load invoice preview" };
  }
}
