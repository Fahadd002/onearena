import type { PaginationMeta } from "./api.type";

export interface LedgerTransaction {
  id: string;
  date: string;
  transactionType: "Sales" | "Collection" | "Refund" | "Adjustment" | "Opening";
  particular: string;
  turfName: string;
  transactionNo: string;
  dr: string;
  cr: string;
  balance: string;
  drCr: "Dr" | "Cr" | "-";
  type: "invoice" | "payment" | "refund" | "adjustment";
  referenceId: string;
  timezone: string;
}

export interface UserLedgerUser {
  id: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
}

export interface UserLedgerSummary {
  totalDr: string;
  totalCr: string;
  openingBalance: string;
  closingBalance: string;
}

export interface UserLedgerReportResponse {
  user: UserLedgerUser;
  transactions: LedgerTransaction[];
  summary: UserLedgerSummary;
  meta: PaginationMeta;
}

export interface UserLedgerDropdownOption {
  id: string;
  label: string;
}

export interface UserLedgerReportQueryParams {
  userId: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}