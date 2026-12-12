import type { PaginationMeta } from "./api.type";

export interface AdminLedgerTransaction {
  id: string;
  date: string;
  transactionType: "Sales" | "Collection" | "Adjustment" | "Opening" | "Discount" | "Gateway";
  particular: string;
  companyName: string;
  transactionNo: string;
  dr: string;
  cr: string;
  balance: string;
  drCr: "Dr" | "Cr" | "-";
  type: "invoice" | "payment" | "adjustment";
  referenceId: string;
  timezone: string;
}

export interface AdminLedgerUser {
  id: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  companyName: string | null;
}

export interface AdminLedgerSummary {
  totalDr: string;
  totalCr: string;
  openingBalance: string;
  closingBalance: string;
}

export interface AdminLedgerReportResponse {
  user: AdminLedgerUser;
  transactions: AdminLedgerTransaction[];
  summary: AdminLedgerSummary;
  meta: PaginationMeta;
}

export interface AdminLedgerDropdownOption {
  id: string;
  label: string;
}

export interface AdminLedgerReportQueryParams {
  userId: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}