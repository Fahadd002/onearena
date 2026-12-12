"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Save, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { DataTable, type ColumnDef } from "@/components/premium/DataTable";
import { createHierarchyItemSchema } from "./_schema";

export type HierarchyDrawerKind = "subGroup" | "control" | "subsidiary";

type Props = {
  kind: HierarchyDrawerKind | null;
  parentName: string;
  isSaving: boolean;
  code: string;
  codeLoading?: boolean;
  resetSignal?: number;
  editingName?: string;
  isEditing?: boolean;
  onClose: () => void;
  onSave: (values: { name: string; code: string }) => void;
  listTitle: string;
  columns: ColumnDef<Record<string, unknown>>[];
  rows: Record<string, unknown>[];
};

function titleFor(kind: HierarchyDrawerKind | null) {
  if (kind === "subGroup") return "Accounts Sub-Group Setup";
  if (kind === "control") return "Accounts Control Setup";
  if (kind === "subsidiary") return "Accounts Subsidiary Setup";
  return "";
}

function RequiredMark() {
  return <span className="ml-1 text-red-500">*</span>;
}

export default function AccountHierarchyDrawer({
  kind,
  parentName,
  isSaving,
  code,
  codeLoading,
  resetSignal,
  editingName,
  isEditing,
  onClose,
  onSave,
  listTitle,
  columns,
  rows,
}: Props) {
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    if (kind === null) {
      setName("");
      setSearch("");
      setCurrentPage(1);
    }
  }, [kind]);

  useEffect(() => {
    setName("");
  }, [resetSignal]);

  useEffect(() => {
    if (editingName !== undefined) setName(editingName);
  }, [editingName]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, kind]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rows.filter((row) => {
      if (!q) return true;
      return JSON.stringify(row).toLowerCase().includes(q);
    });

    const getValue = (row: Record<string, unknown>, key: string): string => {
      if (key === "group") {
        const r = row as { accountsGroup?: { name?: string }; accountsSubGroup?: { accountsGroup?: { name?: string } }; accountsControl?: { accountsSubGroup?: { accountsGroup?: { name?: string } } } };
        return r.accountsGroup?.name ?? r.accountsSubGroup?.accountsGroup?.name ?? r.accountsControl?.accountsSubGroup?.accountsGroup?.name ?? "";
      }
      if (key === "subGroup") {
        const r = row as { accountsSubGroup?: { name?: string }; accountsControl?: { accountsSubGroup?: { name?: string } } };
        return r.accountsSubGroup?.name ?? r.accountsControl?.accountsSubGroup?.name ?? "";
      }
      if (key === "control") {
        const r = row as { accountsControl?: { name?: string } };
        return r.accountsControl?.name ?? "";
      }
      const v = row[key];
      return v === null || v === undefined ? "" : String(v);
    };

    return [...filtered].sort((a, b) => {
      const av = getValue(a, sortKey).toLowerCase();
      const bv = getValue(b, sortKey).toLowerCase();
      if (av === bv) return 0;
      const cmp = av < bv ? -1 : 1;
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }, [rows, search, sortKey, sortDirection]);

  const totalItems = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
    setCurrentPage(1);
  };

  const handleSave = () => {
    const parsed = createHierarchyItemSchema.safeParse({ name, code: code || "000" });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    onSave({ name: parsed.data.name, code: code || "000" });
  };

  return (
    <Sheet open={kind !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto p-5 sm:max-w-2xl [&>button.absolute]:hidden">
        <SheetHeader className="space-y-1 border-b border-border/60 pb-3 pr-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <SheetTitle className="text-base font-semibold">{titleFor(kind)}</SheetTitle>
              {parentName ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Under: <span className="font-medium text-foreground/80">{parentName}</span>
                </p>
              ) : null}
            </div>
          </div>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="hierarchy-name" className="text-xs font-medium">
                Name<RequiredMark />
              </Label>
              <Input
                id="hierarchy-name"
                className="h-9"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter name"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hierarchy-code" className="text-xs font-medium">
                Code<RequiredMark />
              </Label>
              <Input
                id="hierarchy-code"
                className="h-9 bg-muted text-muted-foreground"
                value={codeLoading ? "Loading..." : code}
                disabled
                readOnly
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="hero"
              size="sm"
              className="h-8 px-3 text-xs shadow-md shadow-primary/20"
              onClick={handleSave}
              disabled={isSaving}
            >
              <Save className="mr-1.5 size-3.5" />
              {isSaving ? "Saving..." : isEditing ? "Update" : "Save"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-3 text-xs"
              onClick={onClose}
              disabled={isSaving}
            >
              <X className="mr-1.5 size-3.5" />
              Close
            </Button>
          </div>

          <div className="border-t border-border/60 pt-4">
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {listTitle}
              </span>
              <div className="w-full sm:w-96">
                <Input
                  className="h-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    kind === "subGroup"
                      ? "Search group or sub-group..."
                      : kind === "control"
                        ? "Search group, sub-group or control..."
                        : "Search group, sub-group, control or subsidiary..."
                  }
                />
              </div>
            </div>
            <DataTable
              columns={columns}
              data={pagedRows}
              sortKey={sortKey}
              sortDirection={sortDirection}
              onSort={handleSort}
              currentPage={safePage}
              totalPages={totalPages}
              pageSize={pageSize}
              totalItems={totalItems}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setCurrentPage(1);
              }}
              emptyTitle="No records"
              emptyDescription="Created records will appear here."
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

