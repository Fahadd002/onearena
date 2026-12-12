export interface StoredInvoice {
  id: string;
  invoiceNumber: string;
  bookingId: string;
  status: string;
  subtotal: string;
  discount: string;
  totalAmount: string;
  paidAmount: string;
  isFullPaid: boolean;
  remainingAmount: number;
  invoiceDate: string;
  booking: {
    id: string;
    bookingNumber: string;
    status: string;
    slot: {
      id: string;
      slotDate: string;
      startMinute: number;
      endMinute: number;
      turf: { id: string; name: string; timezone?: string };
    } | null;
    slots: {
      id: string;
      slotDate: string;
      startMinute: number;
      endMinute: number;
      turf: { id: string; name: string; timezone?: string };
    }[];
    user: { id: string; name: string; email: string; phoneNumber: string | null } | null;
  } | null;
  payments?: StoredPayment[];
  [key: string]: unknown;
}

export interface StoredPayment {
  id: string;
  paymentNumber: string;
  bookingId: string;
  amount: string;
  method: string;
  type: string;
  status: string;
  paidAt?: string | null;
  reference?: string | null;
  note?: string | null;
  receivedBy?: { id: string; name: string; email: string } | null;
  createdAt: string;
  [key: string]: unknown;
}

export interface InvoicesListResponse {
  data: StoredInvoice[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface InvoicePreviewResponse {
  success: boolean;
  message: string;
  data?: { url: string };
}

export interface PaymentReceiptPreviewResponse {
  success: boolean;
  message: string;
  data?: { url: string };
}
