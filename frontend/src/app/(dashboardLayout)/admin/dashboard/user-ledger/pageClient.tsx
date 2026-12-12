"use client";

import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, startOfMonth } from "date-fns";
import { formatDateTimeInTimezone, formatDdMmmYyyyHms } from "@/lib/time-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DatePicker } from "@/components/ui/date-picker";
import { Badge } from "@/components/premium/Badge";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
} from "@/components/ui/table";
import {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { usePagination } from "@/hooks/usePagination";
import { useSearch } from "@/context/SearchContext";
import { toast } from "sonner";
import { Search, Download, FileText, Printer, RefreshCw, ChevronLeft, ChevronRight, CreditCard, ArrowLeft, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS, getBrowserApiBaseUrl } from "@/lib/api/config";
import type {
  LedgerTransaction,
  UserLedgerReportResponse,
  UserLedgerDropdownOption,
  UserLedgerSummary,
} from "@/types/user-ledger.type";

const drCrVariant: Record<string, string> = {
  Cr: "text-success font-mono",
  Dr: "text-destructive font-mono",
};

const typeTextColor: Record<string, string> = {
  Sales: "text-success text-xs",
  Collection: "text-primary text-xs",
  Refund: "text-destructive text-xs",
  Adjustment: "text-muted-foreground text-xs",
  Opening: "text-muted-foreground text-xs",
  Discount: "text-success text-xs",
  Free: "text-success text-xs",
};



function formatDateTime(dateStr: string, timezone: string): string {
  return formatDateTimeInTimezone(dateStr, timezone);
}

function formatAmount(amount: string): string {
  const num = Number(amount);
  return num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function AdminUserLedgerPage() {
  const pagination = usePagination(25);
  const { registerHandler, unregisterHandler, setPlaceholder } = useSearch();

  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedUserOption, setSelectedUserOption] = useState<UserLedgerDropdownOption | null>(null);
  const [userDialogOpen, setUserDialogOpen] = useState(false);
  const [startDate, setStartDate] = useState<string>(() => format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [endDate, setEndDate] = useState<string>(() => format(new Date(), "yyyy-MM-dd"));
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [debouncedUserSearch, setDebouncedUserSearch] = useState("");

  useEffect(() => {
    setPlaceholder("Search transactions by type, particular, or transaction no...");
    const onSearch = (query: string) => {
      setSearch(query);
      pagination.resetPage();
    };
    registerHandler(onSearch);
    return () => unregisterHandler();
  }, [registerHandler, unregisterHandler, setPlaceholder, pagination]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      pagination.resetPage();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, pagination]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedUserSearch(userSearch.trim()), 300);
    return () => clearTimeout(timer);
  }, [userSearch]);

  const {
    data: users = [],
    isLoading: usersLoading,
    isError: usersError,
  } = useQuery({
    queryKey: ["admin-user-ledger-users", debouncedUserSearch],
    queryFn: async () => {
      const result = await httpClient.get<UserLedgerDropdownOption[]>(
        API_ENDPOINTS.marketplace.userLedgerUsers,
        { params: debouncedUserSearch ? { search: debouncedUserSearch } : undefined },
      );
      return result.data ?? [];
    },
    enabled: !debouncedUserSearch || debouncedUserSearch.length >= 2,
    staleTime: 5 * 60 * 1000,
  });

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: [
      "admin-user-ledger-report",
      selectedUserId,
      pagination.page,
      pagination.pageSize,
      startDate,
      endDate,
    ],
    queryFn: async () => {
      if (!selectedUserId) return null;

      const params: Record<string, string> = {
        userId: selectedUserId,
        page: String(pagination.page),
        limit: String(pagination.pageSize),
      };
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const result = await httpClient.get<UserLedgerReportResponse>(
        API_ENDPOINTS.marketplace.userLedgerReport,
        { params },
      );
      return result.data;
    },
    enabled: !!selectedUserId,
    staleTime: 60 * 1000,
    placeholderData: (previous) => (previous?.user.id === selectedUserId ? previous : undefined),
  });

  const handleUserChange = (user: UserLedgerDropdownOption) => {
    setSelectedUserId(user.id);
    setSelectedUserOption(user);
    pagination.resetPage();
  };

  const handleRefresh = async () => {
    if (startDate || endDate) {
      setStartDate("");
      setEndDate("");
      pagination.resetPage();
      return;
    }

    try {
      await refetch({ throwOnError: true });
    } catch (refreshError) {
      console.error("Ledger refresh failed:", refreshError);
      toast.error("Failed to refresh ledger");
    }
  };

  const handleExport = async () => {
    if (!selectedUserId) {
      toast.error("Please select a user first");
      return;
    }

    try {
      const params: Record<string, string> = {
        userId: selectedUserId,
        page: "1",
        limit: "10000",
      };
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const result = await httpClient.get<UserLedgerReportResponse>(
        API_ENDPOINTS.marketplace.userLedgerReport,
        { params },
      );

      if (result.data) {
        const csv = generateCSV(result.data);
        downloadCSV(csv, `user-ledger-${result.data.user.name}-${format(new Date(), "yyyy-MM-dd")}.csv`);
        toast.success("Ledger exported successfully");
      }
    } catch (err) {
      console.error("Export failed:", err);
      toast.error("Failed to export ledger");
    }
  };

  const handleExportPDF = () => {
    if (!selectedUserId) {
      toast.error("Please select a user first");
      return;
    }

    const params = new URLSearchParams({ userId: selectedUserId });
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);

    const url = `${getBrowserApiBaseUrl()}${API_ENDPOINTS.marketplace.userLedgerReportPdf}?${params.toString()}`;
    const previewWindow = window.open(url, "_blank");
    if (!previewWindow) {
      toast.error("Allow pop-ups to preview the ledger PDF");
      return;
    }
    previewWindow.opener = null;
  };

  const generateCSV = (report: UserLedgerReportResponse): string => {
    const headers = ["Date", "Type", "Turf", "Particular", "Transaction No.", "Dr", "Cr", "Balance", "Dr/Cr"];
    const rows = report.transactions.map((tx) => [
      formatDateTime(tx.date, tx.timezone),
      tx.transactionType,
      tx.turfName,
      tx.particular,
      tx.transactionNo,
      formatAmount(tx.dr),
      formatAmount(tx.cr),
      formatAmount(String(Math.abs(Number(tx.balance)))),
      tx.drCr,
    ]);

    const closing = Number(report.summary.closingBalance);
    const summaryRows = [
      [
        "",
        "",
        "",
        "Total",
        "",
        formatAmount(report.summary.totalDr),
        formatAmount(report.summary.totalCr),
        formatAmount(String(Math.abs(closing))),
        closing > 0 ? "Cr" : closing < 0 ? "Dr" : "",
      ],
    ];

    return [headers, ...rows, ...summaryRows].map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
  };

  const downloadCSV = (csv: string, filename: string) => {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const transactions: LedgerTransaction[] = data?.transactions ?? [];
  const summary: UserLedgerSummary = data?.summary ?? {
    totalDr: "0",
    totalCr: "0",
    openingBalance: "0",
    closingBalance: "0",
  };

  const filteredTransactions = useMemo(() => {
    if (!debouncedSearch) return transactions;
    const searchLower = debouncedSearch.toLowerCase();
    return transactions.filter(
      (tx) =>
        tx.particular.toLowerCase().includes(searchLower) ||
        tx.transactionNo.toLowerCase().includes(searchLower) ||
        tx.transactionType.toLowerCase().includes(searchLower),
    );
  }, [transactions, debouncedSearch]);

  const userPicker = (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setUserDialogOpen(true)}
        className="whitespace-nowrap"
      >
        <Search className="mr-1.5 size-3.5" />
        {selectedUserOption ? "Change user" : "Select user"}
      </Button>
      <CommandDialog open={userDialogOpen} onOpenChange={setUserDialogOpen}>
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search users by name, email or phone..."
            value={userSearch}
            onValueChange={setUserSearch}
          />
          <CommandList>
            <CommandEmpty>
              {userSearch.trim().length === 1
                ? "Enter at least 2 characters to search"
                : usersError
                  ? "Unable to load users. Please try again."
                  : "No users found"}
            </CommandEmpty>
            <CommandGroup>
              {userSearch.trim().length === 1 ? (
                <CommandItem disabled>Enter at least 2 characters to search</CommandItem>
              ) : userSearch.trim() !== debouncedUserSearch ? (
                <CommandItem disabled>Searching users...</CommandItem>
              ) : usersLoading ? (
                <CommandItem disabled>Loading users...</CommandItem>
              ) : usersError ? (
                <CommandItem disabled>Unable to load users. Please try again.</CommandItem>
              ) : users.length === 0 ? (
                <CommandItem disabled>No users found</CommandItem>
              ) : (
                users.map((user) => (
                  <CommandItem
                    key={user.id}
                    value={user.label}
                    onSelect={() => {
                      handleUserChange(user);
                      setUserDialogOpen(false);
                    }}
                  >
                    {user.label}
                  </CommandItem>
                ))
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );

  if (isLoading && !data) {
    return (
      <section className="dashboard-section">
        <Card className="surface-elevated">
          <CardHeader>
            <CardTitle>User Ledger Report</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto border rounded-xl bg-card">
              <Table>
                <TableHeader className="bg-muted/40 border-b border-border">
                  <TableRow className="hover:bg-transparent border-b border-border">
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-20 rounded" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-40 rounded" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-16 rounded" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-16 rounded" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-16 rounded" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-16 rounded" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-12 rounded" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-16 rounded" />
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...Array(5)].map((_, i) => (
                    <TableRow key={i} className="border-b border-border">
                      <TableCell className="py-3.5"><Skeleton className="h-8 w-24 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-40 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-10 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </section>
    );
  }

  if (!selectedUserId) {
    return (
      <section className="dashboard-section">
        <Card className="surface-elevated">
          <CardHeader>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>User Ledger Report</CardTitle>
              <div className="flex flex-wrap items-center gap-3">{userPicker}</div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p className="text-lg">Select a user from the dropdown to view their financial ledger</p>
              <p className="text-sm mt-2">The ledger includes booking payments, subscription payments, and refunds</p>
            </div>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="dashboard-section">
      <Card className="surface-elevated">
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
              <CardTitle>User Ledger Report</CardTitle>
              {selectedUserOption && (
                <Badge variant="outline" size="sm">
                  {selectedUserOption.label}
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {userPicker}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-4">
            <div className="flex flex-wrap items-center gap-3">
              <DatePicker
                value={startDate}
                onChange={setStartDate}
                placeholder="Start date"
                className="text-[11px]"
              />

              <DatePicker
                value={endDate}
                onChange={setEndDate}
                placeholder="End date"
                className="text-[11px]"
              />
            </div>
            <div className="flex flex-nowrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExport}
                disabled={isLoading || transactions.length === 0}
                className="whitespace-nowrap"
              >
                <Download className="mr-1.5 size-3.5" />
                Export CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportPDF}
                disabled={isLoading || transactions.length === 0}
                className="whitespace-nowrap"
              >
                <Printer className="mr-1.5 size-3.5" />
                Print / Save PDF
              </Button>
              <Button variant="ghost" size="sm" onClick={handleRefresh} disabled={isFetching}>
                <RefreshCw className={`mr-1.5 size-3.5 ${isFetching ? "animate-spin" : ""}`} />
                {isFetching ? "Refreshing..." : "Refresh"}
              </Button>
            </div>
          </div>

          {isLoading ? (
            <div className="overflow-x-auto border rounded-xl bg-card">
              <Table>
                <TableHeader className="bg-muted/40 border-b border-border">
                  <TableRow className="hover:bg-transparent border-b border-border">
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border"><Skeleton className="h-3 w-20 rounded" /></TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border"><Skeleton className="h-3 w-40 rounded" /></TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border"><Skeleton className="h-3 w-16 rounded" /></TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border"><Skeleton className="h-3 w-16 rounded" /></TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border"><Skeleton className="h-3 w-16 rounded" /></TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border"><Skeleton className="h-3 w-12 rounded" /></TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border"><Skeleton className="h-3 w-16 rounded" /></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...Array(5)].map((_, i) => (
                    <TableRow key={i} className="border-b border-border">
                      <TableCell className="py-3.5"><Skeleton className="h-8 w-24 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-40 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-10 rounded" /></TableCell>
                      <TableCell className="py-3.5"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p className="text-lg">No transactions found</p>
              <p className="text-sm mt-2">Try adjusting your filters or date range</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto border rounded-xl bg-card">
                <Table>
                  <TableHeader className="bg-muted/40 border-b border-border">
                    <TableRow className="hover:bg-transparent border-b border-border">
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border w-32">Date</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border w-24">Type</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border w-32">Turf</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">Particular</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border w-36">Tran. No.</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border text-right w-24">Dr</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border text-right w-24">Cr</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border text-right w-24">Balance</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border text-center w-14">{""}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTransactions.map((tx, index) => (
                      <TableRow
                        key={tx.id}
                        className={`border-b border-border ${tx.type === 'adjustment' ? 'bg-muted/30 font-medium' : ''}`}
                      >
                        <TableCell className="py-2 text-xs font-mono whitespace-nowrap">
                          {formatDdMmmYyyyHms(tx.date, tx.timezone)}
                        </TableCell>
                        <TableCell className="py-2 text-left">
                          <span className={typeTextColor[tx.transactionType] ?? "text-muted-foreground font-medium text-xs"}>{tx.transactionType}</span>
                        </TableCell>
                        <TableCell className="py-2 text-xs">
                          <p className="truncate max-w-[10rem] text-muted-foreground" title={tx.turfName}>
                            {tx.turfName}
                          </p>
                        </TableCell>
                        <TableCell className="py-2">
                          <p className="text-xs truncate max-w-xs font-medium" title={tx.particular}>
                            {tx.particular}
                          </p>
                        </TableCell>
                        <TableCell className="py-2 text-xs text-muted-foreground font-mono">
                          {tx.transactionNo}
                        </TableCell>
                        <TableCell className="py-2 text-right font-mono text-destructive text-xs">
                          {Number(tx.dr) > 0 ? `৳ ${formatAmount(tx.dr)}` : "—"}
                        </TableCell>
                        <TableCell className="py-2 text-right font-mono text-success text-xs">
                          {Number(tx.cr) > 0 ? `৳ ${formatAmount(tx.cr)}` : "—"}
                        </TableCell>
                        <TableCell className="py-2 text-right font-mono font-semibold text-xs">
                          ৳ {formatAmount(String(Math.abs(Number(tx.balance))))}
                        </TableCell>
                        <TableCell className="py-2 text-center">
                          <span className={`flex items-center justify-center gap-1 italic ${drCrVariant[tx.drCr] ?? "text-muted-foreground font-mono text-[11px]"}`}>
                            {tx.drCr === "Cr" && <TrendingUp className="h-3 w-3" />}
                            {tx.drCr === "Dr" && <TrendingDown className="h-3 w-3" />}
                            {tx.drCr}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableBody className="bg-muted/40 border-t border-border font-bold">
                    <TableRow>
                      <TableCell className="py-2 text-right text-xs" colSpan={5}>
                        Total:
                      </TableCell>
                      <TableCell className="py-2 text-right font-mono text-destructive text-xs">
                        ৳ {formatAmount(summary.totalDr)}
                      </TableCell>
                      <TableCell className="py-2 text-right font-mono text-success text-xs">
                        ৳ {formatAmount(summary.totalCr)}
                      </TableCell>
                      <TableCell className="py-2 text-right font-mono text-xs">
                        ৳ {formatAmount(String(Math.abs(Number(summary.closingBalance))))}
                      </TableCell>
                      <TableCell className="py-2 text-center">
                        <span className={`flex items-center justify-center gap-1 italic ${drCrVariant[Number(summary.closingBalance) > 0 ? "Cr" : Number(summary.closingBalance) < 0 ? "Dr" : ""] ?? "text-muted-foreground font-mono text-[11px]"}`}>
                          {Number(summary.closingBalance) > 0 && <TrendingUp className="h-3 w-3" />}
                          {Number(summary.closingBalance) < 0 && <TrendingDown className="h-3 w-3" />}
                          {Number(summary.closingBalance) === 0 && <Minus className="h-3 w-3" />}
                          {Number(summary.closingBalance) > 0 ? "Cr" : Number(summary.closingBalance) < 0 ? "Dr" : ""}
                        </span>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 p-4 bg-muted/30 rounded-xl border border-border">
                <div className="flex flex-wrap items-center gap-6 text-[12px]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-muted-foreground">Total Dr:</span>
                    <span className="font-bold text-destructive font-mono text-[12px] flex items-center gap-1">
                      <TrendingDown className="h-3 w-3" />
                      ৳ {formatAmount(summary.totalDr)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-muted-foreground">Total Cr:</span>
                    <span className="font-bold text-success font-mono text-[12px] flex items-center gap-1">
                      <TrendingUp className="h-3 w-3" />
                      ৳ {formatAmount(summary.totalCr)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-muted-foreground">Closing Balance:</span>
                    <span className={`font-bold font-mono text-[12px] ${Number(summary.closingBalance) > 0 ? "text-success" : Number(summary.closingBalance) < 0 ? "text-destructive" : "text-foreground"} flex items-center gap-1`}>
                      {Number(summary.closingBalance) > 0 && <TrendingUp className="h-3 w-3" />}
                      {Number(summary.closingBalance) < 0 && <TrendingDown className="h-3 w-3" />}
                      {Number(summary.closingBalance) === 0 && <Minus className="h-3 w-3" />}
                      ৳ {formatAmount(String(Math.abs(Number(summary.closingBalance))))}
                    </span>
                    <span className={`flex items-center gap-1 ${Number(summary.closingBalance) > 0 ? "text-success" : Number(summary.closingBalance) < 0 ? "text-destructive" : "text-muted-foreground"} font-mono text-[10px]`}>
                      {Number(summary.closingBalance) > 0 ? "Cr" : Number(summary.closingBalance) < 0 ? "Dr" : ""}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                  Showing {filteredTransactions.length} of {transactions.length} transactions
                  {pagination.totalPages > 1 && (
                    <>
                      <span>• Page {pagination.page} of {pagination.totalPages}</span>
                    </>
                  )}
                </div>
              </div>

              {pagination.totalPages > 1 && (
                <div className="mt-4 flex items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => pagination.setPage(pagination.page - 1)}
                    disabled={pagination.page === 1}
                  >
                    <ChevronLeft className="size-4" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => pagination.setPage(pagination.page + 1)}
                    disabled={pagination.page === pagination.totalPages}
                  >
                    Next
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
