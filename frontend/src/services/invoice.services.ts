"use server";

import { API_ENDPOINTS, getApiBaseUrlForHost } from "@/lib/api/config";
import { headers } from "next/headers";
import type {
  InvoicePreviewResponse,
  PaymentReceiptPreviewResponse,
} from "@/types/invoice.type";

/** Returns the preview URL for an invoice PDF so it can be opened in a new tab. */
export async function getInvoicePreviewUrl(
  invoiceId: string,
): Promise<InvoicePreviewResponse> {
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

/** Returns the preview URL for a payment receipt PDF so it can be opened in a new tab. */
export async function getPaymentReceiptPreviewUrl(
  paymentId: string,
  format: 'A4' | 'A5' | '80mm' | '58mm' | '76mm' = 'A4',
): Promise<PaymentReceiptPreviewResponse> {
  try {
    const endpoint = API_ENDPOINTS.marketplace.paymentReceiptDownload.replace(
      ':paymentId',
      paymentId,
    );
    const url = `${getApiBaseUrlForHost((await headers()).get("host") ?? "")}${endpoint}?format=${format}`;

    return {
      success: true,
      message: 'Payment receipt preview ready',
      data: { url },
    };
  } catch {
    return { success: false, message: 'Failed to load payment receipt preview' };
  }
}
