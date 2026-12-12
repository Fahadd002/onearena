"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ListTree, Plus, RotateCcw, Save, SquarePen } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DataTable, type ColumnDef } from "@/components/premium/DataTable";
import { usePagination } from "@/hooks";
import { useSort } from "@/hooks/useSort";
import AccountHierarchyDrawer, {
  type HierarchyDrawerKind,
} from "./AccountHierarchyDrawer";
import { API_BASE_URL, API_ENDPOINTS } from "@/lib/api/config";
import { z } from "zod";
import { createAccountSchema } from "./_schema";
import {
  createAccount,
  createControl,
  createSubGroup,
  createSubsidiary,
  getAccounts,
  getCategorizationDropdown,
  getControlDropdown,
  getControls,
  getGroupDropdown,
  getNextControlCode,
  getNextSubGroupCode,
  getNextSubsidiaryCode,
  getOwnerTurfs,
  getSubGroupDropdown,
  getSubGroups,
  getSubsidiaries,
  getSubsidiaryDropdown,
  updateAccount,
  updateControl,
  updateSubGroup,
  updateSubsidiary,
  type ControlRow,
  type SetupAccountRow,
  type SubGroupRow,
  type SubsidiaryRow,
} from "./_server";



function RequiredMark() {
  return <span className="ml-1 text-red-500">*</span>;
}

type Props = {
  isTurfRequired?: boolean;
};

export default function SetupAccountPageClient({ isTurfRequired = true }: Props) {
  const queryClient = useQueryClient();

  const [selectedTurfId, setSelectedTurfId] = useState("");
  const [groupId, setGroupId] = useState("");
  const [subGroupId, setSubGroupId] = useState("");
  const [controlId, setControlId] = useState("");
  const [subsidiaryId, setSubsidiaryId] = useState("");

  const [accountName, setAccountName] = useState("");
  const [categorization, setCategorization] = useState("");
  const [accountSearch, setAccountSearch] = useState("");
  const { sortField, sortDirection, handleSort, getSortParams } = useSort("name", "asc");
  const pagination = usePagination(10);

  useEffect(() => {
    pagination.resetPage();
  }, [selectedTurfId, pagination.resetPage]);

  const [drawerKind, setDrawerKind] = useState<HierarchyDrawerKind | null>(null);
  const [drawerResetSignal, setDrawerResetSignal] = useState(0);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [editingDrawerId, setEditingDrawerId] = useState<string | null>(null);
  const [editingDrawerName, setEditingDrawerName] = useState("");
  const [editingDrawerCode, setEditingDrawerCode] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const turfsQuery = useQuery({
    queryKey: ["owner-turfs"],
    queryFn: getOwnerTurfs,
    enabled: isTurfRequired,
  });

  const turfs = useMemo(() => turfsQuery.data ?? [], [turfsQuery.data]);
  const turfScopeReady = !isTurfRequired || !!selectedTurfId;

  useEffect(() => {
    if (isTurfRequired && !selectedTurfId && turfs.length === 1) {
      setSelectedTurfId(turfs[0].id);
    }
  }, [isTurfRequired, turfs, selectedTurfId]);

  const groupsQuery = useQuery({
    queryKey: ["setup-account-groups-dropdown", selectedTurfId],
    queryFn: () => getGroupDropdown(selectedTurfId),
    enabled: turfScopeReady,
  });

  const categorizationQuery = useQuery({
    queryKey: ["setup-account-categorization-dropdown", selectedTurfId, groupId],
    queryFn: () => getCategorizationDropdown(selectedTurfId, groupId),
    enabled: turfScopeReady && !!groupId,
  });

  const accountsQuery = useQuery({
    queryKey: ["setup-accounts-list", selectedTurfId, accountSearch, sortField, sortDirection, pagination.page, pagination.pageSize],
    queryFn: () => {
      const { sortBy, sortOrder } = getSortParams();
      return getAccounts(selectedTurfId, {
        search: accountSearch,
        sortBy,
        sortOrder,
        page: pagination.page,
        limit: pagination.pageSize,
      });
    },
    enabled: turfScopeReady,
  });

  useEffect(() => {
    if (accountsQuery.data?.meta?.total !== undefined) {
      pagination.setTotal(accountsQuery.data.meta.total);
    }
  }, [accountsQuery.data?.meta?.total, pagination]);

  const subGroupListQuery = useQuery({
    queryKey: ["setup-account-sub-groups-list", selectedTurfId],
    queryFn: () => getSubGroups(selectedTurfId),
    enabled: turfScopeReady && drawerKind === "subGroup",
  });
  const controlListQuery = useQuery({
    queryKey: ["setup-account-controls-list", selectedTurfId],
    queryFn: () => getControls(selectedTurfId),
    enabled: turfScopeReady && drawerKind === "control",
  });
  const subsidiaryListQuery = useQuery({
    queryKey: ["setup-account-subsidiaries-list", selectedTurfId],
    queryFn: () => getSubsidiaries(selectedTurfId),
    enabled: turfScopeReady && drawerKind === "subsidiary",
  });

  const nextSubGroupCodeQuery = useQuery({
    queryKey: ["setup-account-sub-group-next-code", selectedTurfId],
    queryFn: () => getNextSubGroupCode(selectedTurfId),
    enabled: turfScopeReady && drawerKind === "subGroup",
  });
  const nextControlCodeQuery = useQuery({
    queryKey: ["setup-account-control-next-code", selectedTurfId],
    queryFn: () => getNextControlCode(selectedTurfId),
    enabled: turfScopeReady && drawerKind === "control",
  });
  const nextSubsidiaryCodeQuery = useQuery({
    queryKey: ["setup-account-subsidiary-next-code", selectedTurfId],
    queryFn: () => getNextSubsidiaryCode(selectedTurfId),
    enabled: turfScopeReady && drawerKind === "subsidiary",
  });

  const subGroupsQuery = useQuery({
    queryKey: ["setup-account-sub-groups-dropdown", selectedTurfId, groupId],
    queryFn: () => getSubGroupDropdown(selectedTurfId, groupId),
    enabled: turfScopeReady && !!groupId,
  });

  const controlsQuery = useQuery({
    queryKey: ["setup-account-controls-dropdown", selectedTurfId, subGroupId],
    queryFn: () => getControlDropdown(selectedTurfId, subGroupId),
    enabled: turfScopeReady && !!subGroupId,
  });

  const subsidiariesQuery = useQuery({
    queryKey: ["setup-account-subsidiaries-dropdown", selectedTurfId, controlId],
    queryFn: () => getSubsidiaryDropdown(selectedTurfId, controlId),
    enabled: turfScopeReady && !!controlId,
  });

  const groups = useMemo(() => groupsQuery.data ?? [], [groupsQuery.data]);
  const categorizations = useMemo(() => categorizationQuery.data ?? [], [categorizationQuery.data]);
  const subGroups = useMemo(() => subGroupsQuery.data ?? [], [subGroupsQuery.data]);
  const controls = useMemo(() => controlsQuery.data ?? [], [controlsQuery.data]);
  const subsidiaries = useMemo(() => subsidiariesQuery.data ?? [], [subsidiariesQuery.data]);
  const accountRows = useMemo(
    () => (accountsQuery.data?.data ?? []) as (SetupAccountRow & Record<string, unknown>)[],
    [accountsQuery.data],
  );

  const startEditAccount = (row: SetupAccountRow & Record<string, unknown>) => {
    const r = row as unknown as {
      accountsId?: string; name?: string; categorizationId?: number;
      accountsSubsidiary?: { accountsSubsidiaryId?: string; name?: string; accountsControl?: { accountsControlId?: string; name?: string; accountsSubGroup?: { accountsSubGroupId?: string; name?: string; accountsGroup?: { accountsGroupId?: string; name?: string } } } };
    };
    setEditingAccountId(String(r.accountsId ?? ""));
    setAccountName(r.name ?? "");
    setCategorization(r.categorizationId ? String(r.categorizationId) : "");
    const group = r.accountsSubsidiary?.accountsControl?.accountsSubGroup?.accountsGroup;
    const subGroup = r.accountsSubsidiary?.accountsControl?.accountsSubGroup;
    const control = r.accountsSubsidiary?.accountsControl;
    const subsidiary = r.accountsSubsidiary;
    if (group?.accountsGroupId) setGroupId(String(group.accountsGroupId));
    if (subGroup?.accountsSubGroupId) setSubGroupId(String(subGroup.accountsSubGroupId));
    if (control?.accountsControlId) setControlId(String(control.accountsControlId));
    if (subsidiary?.accountsSubsidiaryId) setSubsidiaryId(String(subsidiary.accountsSubsidiaryId));
  };

  const accountColumns: ColumnDef<SetupAccountRow & Record<string, unknown>>[] = [
    { key: "group", header: "Group", sortable: true, render: (row) => { const r = row as unknown as { accountsSubsidiary?: { accountsControl?: { accountsSubGroup?: { accountsGroup?: { name?: string } } } } }; return r.accountsSubsidiary?.accountsControl?.accountsSubGroup?.accountsGroup?.name ?? "â€”"; } },
    { key: "subGroup", header: "Sub-Group", sortable: true, render: (row) => { const r = row as unknown as { accountsSubsidiary?: { accountsControl?: { accountsSubGroup?: { name?: string } } } }; return r.accountsSubsidiary?.accountsControl?.accountsSubGroup?.name ?? "â€”"; } },
    { key: "control", header: "Control", sortable: true, render: (row) => { const r = row as unknown as { accountsSubsidiary?: { accountsControl?: { name?: string } } }; return r.accountsSubsidiary?.accountsControl?.name ?? "â€”"; } },
    { key: "subsidiary", header: "Subsidiary", sortable: true, render: (row) => { const r = row as unknown as { accountsSubsidiary?: { name?: string } }; return r.accountsSubsidiary?.name ?? "â€”"; } },
    { key: "name", header: "Accounts", sortable: true },
    { key: "categorizationName", header: "Categorization", sortable: true, render: (row) => (row as SetupAccountRow).categorizationName ?? "â€”" },
    { key: "openingBalance", header: "Opening Balance", sortable: true, render: (row) => String((row as SetupAccountRow).openingBalance ?? 0) },
    {
      key: "actions",
      header: "",
      render: (row) => (
        <button
          type="button"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-sky-500 text-white shadow-sm transition-colors hover:bg-sky-600"
          onClick={() => startEditAccount(row)}
          aria-label="Edit"
          title="Edit"
        >
          <SquarePen className="size-3.5" />
        </button>
      ),
      className: "w-12",
      cellClassName: "text-right",
    },
  ];

  const selectedGroup = useMemo(() => groups.find((g) => g.value === groupId), [groups, groupId]);
  const selectedSubGroup = useMemo(
    () => subGroups.find((s) => s.value === subGroupId),
    [subGroups, subGroupId],
  );
  const selectedControl = useMemo(
    () => controls.find((c) => c.value === controlId),
    [controls, controlId],
  );

  const resetFromGroup = () => {
    setSubGroupId("");
    setControlId("");
    setSubsidiaryId("");
  };
  const resetFromSubGroup = () => {
    setControlId("");
    setSubsidiaryId("");
  };
  const resetFromControl = () => {
    setSubsidiaryId("");
  };

  const onGroupChange = (value: string) => {
    setGroupId(value);
    setCategorization("");
    resetFromGroup();
  };
  const onSubGroupChange = (value: string) => {
    setSubGroupId(value);
    resetFromSubGroup();
  };
  const onControlChange = (value: string) => {
    setControlId(value);
    resetFromControl();
  };

  const closeDrawer = () => {
    setDrawerKind(null);
    setEditingDrawerId(null);
    setEditingDrawerName("");
  };

  const createSubGroupMutation = useMutation({
    mutationFn: (values: { name: string; code: string }) =>
      createSubGroup({ ...values, turfId: selectedTurfId || undefined, accountsGroupId: groupId }),
    onSuccess: (created) => {
      toast.success("Sub-group created");
      void queryClient.invalidateQueries({ queryKey: ["setup-account-sub-groups-dropdown", selectedTurfId, groupId] });
      void queryClient.invalidateQueries({ queryKey: ["setup-account-sub-groups-list", selectedTurfId] });
      void queryClient.invalidateQueries({ queryKey: ["setup-account-sub-group-next-code", selectedTurfId] });
      setSubGroupId(String(created.accountsSubGroupId));
      setDrawerResetSignal((n) => n + 1);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to create sub-group"),
  });

  const createControlMutation = useMutation({
    mutationFn: (values: { name: string; code: string }) =>
      createControl({ ...values, turfId: selectedTurfId || undefined, accountsSubGroupId: subGroupId }),
    onSuccess: (created) => {
      toast.success("Control created");
      void queryClient.invalidateQueries({ queryKey: ["setup-account-controls-dropdown", selectedTurfId, subGroupId] });
      void queryClient.invalidateQueries({ queryKey: ["setup-account-controls-list", selectedTurfId] });
      void queryClient.invalidateQueries({ queryKey: ["setup-account-control-next-code", selectedTurfId] });
      setControlId(String(created.accountsControlId));
      setDrawerResetSignal((n) => n + 1);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to create control"),
  });

  const createSubsidiaryMutation = useMutation({
    mutationFn: (values: { name: string; code: string }) =>
      createSubsidiary({ ...values, turfId: selectedTurfId || undefined, accountsControlId: controlId }),
    onSuccess: (created) => {
      toast.success("Subsidiary created");
      void queryClient.invalidateQueries({ queryKey: ["setup-account-subsidiaries-dropdown", selectedTurfId, controlId] });
      void queryClient.invalidateQueries({ queryKey: ["setup-account-subsidiaries-list", selectedTurfId] });
      void queryClient.invalidateQueries({ queryKey: ["setup-account-subsidiary-next-code", selectedTurfId] });
      setSubsidiaryId(String(created.accountsSubsidiaryId));
      setDrawerResetSignal((n) => n + 1);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to create subsidiary"),
  });

  const createAccountMutation = useMutation({
    mutationFn: () =>
      createAccount({
        accountsSubsidiaryId: subsidiaryId,
        name: accountName.trim(),
        openingBalance: 0,
        turfId: selectedTurfId || undefined,
        categorizationId: categorization ? Number(categorization) : null,
      }),
    onSuccess: () => {
      toast.success("Account created");
      void queryClient.invalidateQueries({ queryKey: ["setup-accounts-list", selectedTurfId] });
      setAccountName("");
      setCategorization("");
      setGroupId("");
      setSubGroupId("");
      setControlId("");
      setSubsidiaryId("");
      setEditingAccountId(null);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to create account"),
  });

  const updateAccountMutation = useMutation({
    mutationFn: () =>
      updateAccount(editingAccountId as string, {
        accountsSubsidiaryId: subsidiaryId,
        name: accountName.trim(),
        turfId: selectedTurfId || undefined,
        categorizationId: categorization ? Number(categorization) : null,
      }),
    onSuccess: () => {
      toast.success("Account updated");
      void queryClient.invalidateQueries({ queryKey: ["setup-accounts-list", selectedTurfId] });
      setAccountName("");
      setCategorization("");
      setGroupId("");
      setSubGroupId("");
      setControlId("");
      setSubsidiaryId("");
      setEditingAccountId(null);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to update account"),
  });

  const drawerCode = editingDrawerId
    ? editingDrawerCode
    : drawerKind === "subGroup"
      ? nextSubGroupCodeQuery.data ?? ""
      : drawerKind === "control"
        ? nextControlCodeQuery.data ?? ""
        : drawerKind === "subsidiary"
          ? nextSubsidiaryCodeQuery.data ?? ""
          : "";

  const startEditDrawerRow = (row: Record<string, unknown>) => {
    const r = row as { accountsSubGroupId?: string; accountsControlId?: string; accountsSubsidiaryId?: string; name?: string; code?: string };
    if (drawerKind === "subGroup") setEditingDrawerId(String(r.accountsSubGroupId ?? ""));
    if (drawerKind === "control") setEditingDrawerId(String(r.accountsControlId ?? ""));
    if (drawerKind === "subsidiary") setEditingDrawerId(String(r.accountsSubsidiaryId ?? ""));
    setEditingDrawerName(r.name ?? "");
    setEditingDrawerCode(r.code ?? "");
  };

  const editActionColumn: ColumnDef<Record<string, unknown>> = {
    key: "actions",
    header: "",
    render: (row) => (
      <button
        type="button"
        className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-sky-500 text-white shadow-sm transition-colors hover:bg-sky-600"
        onClick={() => startEditDrawerRow(row as Record<string, unknown>)}
        aria-label="Edit"
        title="Edit"
      >
        <SquarePen className="size-3.5" />
      </button>
    ),
    className: "w-12",
    cellClassName: "text-right",
  };

  const subGroupColumns: ColumnDef<Record<string, unknown>>[] = [
    { key: "group", header: "Group", sortable: true, render: (row) => ((row as SubGroupRow).accountsGroup?.name ?? "â€”") },
    { key: "name", header: "Sub-Group", sortable: true },
    editActionColumn,
  ];

  const controlColumns: ColumnDef<Record<string, unknown>>[] = [
    { key: "group", header: "Group", sortable: true, render: (row) => ((row as ControlRow).accountsSubGroup?.accountsGroup?.name ?? "â€”") },
    { key: "subGroup", header: "Sub-Group", sortable: true, render: (row) => ((row as ControlRow).accountsSubGroup?.name ?? "â€”") },
    { key: "name", header: "Control", sortable: true },
    editActionColumn,
  ];

  const subsidiaryColumns: ColumnDef<Record<string, unknown>>[] = [
    { key: "group", header: "Group", sortable: true, render: (row) => ((row as SubsidiaryRow).accountsControl?.accountsSubGroup?.accountsGroup?.name ?? "â€”") },
    { key: "subGroup", header: "Sub-Group", sortable: true, render: (row) => ((row as SubsidiaryRow).accountsControl?.accountsSubGroup?.name ?? "â€”") },
    { key: "control", header: "Control", sortable: true, render: (row) => ((row as SubsidiaryRow).accountsControl?.name ?? "â€”") },
    { key: "name", header: "Subsidiary", sortable: true },
    editActionColumn,
  ];

  const drawerListTitle =
    drawerKind === "subGroup"
      ? "List of Sub-Groups"
      : drawerKind === "control"
        ? "List of Controls"
        : drawerKind === "subsidiary"
          ? "List of Subsidiaries"
          : "";

  const drawerColumns =
    drawerKind === "subGroup" ? subGroupColumns : drawerKind === "control" ? controlColumns : subsidiaryColumns;

  const drawerRows = useMemo(() => {
    if (drawerKind === "subGroup") return (subGroupListQuery.data ?? []) as unknown as Record<string, unknown>[];
    if (drawerKind === "control") return (controlListQuery.data ?? []) as unknown as Record<string, unknown>[];
    if (drawerKind === "subsidiary") return (subsidiaryListQuery.data ?? []) as unknown as Record<string, unknown>[];
    return [];
  }, [drawerKind, subGroupListQuery.data, controlListQuery.data, subsidiaryListQuery.data]);

  const drawerParentName =
    drawerKind === "subGroup"
      ? selectedGroup?.label ?? ""
      : drawerKind === "control"
        ? selectedSubGroup?.label ?? ""
        : drawerKind === "subsidiary"
          ? selectedControl?.label ?? ""
          : "";

  const updateSubGroupMutation = useMutation({
    mutationFn: (values: { name: string }) => updateSubGroup(editingDrawerId as string, { accountsGroupId: groupId, name: values.name }),
    onSuccess: () => { toast.success("Sub-group updated"); void queryClient.invalidateQueries({ queryKey: ["setup-account-sub-groups-dropdown", selectedTurfId, groupId] }); void queryClient.invalidateQueries({ queryKey: ["setup-account-sub-groups-list", selectedTurfId] }); setEditingDrawerId(null); setEditingDrawerName(""); setEditingDrawerCode(""); setDrawerResetSignal((n) => n + 1); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to update sub-group"),
  });
  const updateControlMutation = useMutation({
    mutationFn: (values: { name: string }) => updateControl(editingDrawerId as string, { accountsSubGroupId: subGroupId, name: values.name }),
    onSuccess: () => { toast.success("Control updated"); void queryClient.invalidateQueries({ queryKey: ["setup-account-controls-dropdown", selectedTurfId, subGroupId] }); void queryClient.invalidateQueries({ queryKey: ["setup-account-controls-list", selectedTurfId] }); setEditingDrawerId(null); setEditingDrawerName(""); setEditingDrawerCode(""); setDrawerResetSignal((n) => n + 1); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to update control"),
  });
  const updateSubsidiaryMutation = useMutation({
    mutationFn: (values: { name: string }) => updateSubsidiary(editingDrawerId as string, { accountsControlId: controlId, name: values.name }),
    onSuccess: () => { toast.success("Subsidiary updated"); void queryClient.invalidateQueries({ queryKey: ["setup-account-subsidiaries-dropdown", selectedTurfId, controlId] }); void queryClient.invalidateQueries({ queryKey: ["setup-account-subsidiaries-list", selectedTurfId] }); setEditingDrawerId(null); setEditingDrawerName(""); setEditingDrawerCode(""); setDrawerResetSignal((n) => n + 1); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to update subsidiary"),
  });

  const drawerSaving =
    createSubGroupMutation.isPending ||
    createControlMutation.isPending ||
    createSubsidiaryMutation.isPending ||
    updateSubGroupMutation.isPending ||
    updateControlMutation.isPending ||
    updateSubsidiaryMutation.isPending;

  const handleDrawerSave = (values: { name: string; code: string }) => {
    if (drawerKind === "subGroup") return editingDrawerId ? updateSubGroupMutation.mutate(values) : createSubGroupMutation.mutate(values);
    if (drawerKind === "control") return editingDrawerId ? updateControlMutation.mutate(values) : createControlMutation.mutate(values);
    if (drawerKind === "subsidiary") return editingDrawerId ? updateSubsidiaryMutation.mutate(values) : createSubsidiaryMutation.mutate(values);
  };

  const handleCreateAccount = () => {
    const schema = isTurfRequired
      ? createAccountSchema.extend({
          turfId: z.string().trim().min(1, "Turf is required"),
        })
      : createAccountSchema;

    const parsed = schema.safeParse({
      turfId: selectedTurfId || undefined,
      accountsGroupId: groupId,
      accountsSubGroupId: subGroupId,
      accountsControlId: controlId,
      accountsSubsidiaryId: subsidiaryId,
      name: accountName,
      categorization,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    if (editingAccountId) updateAccountMutation.mutate();
    else createAccountMutation.mutate();
  };

  const handleNew = () => {
    setAccountName("");
    setCategorization("");
    setGroupId("");
    setSubGroupId("");
    setControlId("");
    setSubsidiaryId("");
    setEditingAccountId(null);
    setFieldErrors({});
  };

  const handleAccountsChart = () => {
    if (isTurfRequired && !selectedTurfId) {
      toast.error("Select a turf first");
      return;
    }

    const params = new URLSearchParams();
    if (selectedTurfId) params.set("turfId", selectedTurfId);
    if (groupId) params.set("accountsGroupId", groupId);
    if (subGroupId) params.set("accountsSubGroupId", subGroupId);
    if (controlId) params.set("accountsControlId", controlId);
    if (subsidiaryId) params.set("accountsSubsidiaryId", subsidiaryId);

    window.open(`${API_BASE_URL}${API_ENDPOINTS.setupAccount.chartOfAccountsReportPdf}?${params.toString()}`, "_blank");
  };

  return (
    <div className="space-y-4 px-4 md:px-6">
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2 items-stretch">
        <section className="flex h-full flex-col rounded-lg border border-border/60 bg-muted/20 p-3 sm:p-4">
          <div className="mb-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Account Hierarchy
            </span>
          </div>

          <div className="space-y-3">
            {isTurfRequired && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">
                  Turf<RequiredMark />
                </Label>
                <Select
                  value={selectedTurfId}
                  onValueChange={(value) => {
                    setSelectedTurfId(value);
                    setGroupId("");
                    resetFromGroup();
                    setFieldErrors((prev) => ({ ...prev, turfId: "" }));
                  }}
                >
                  <SelectTrigger className={`h-9 w-full ${fieldErrors.turfId ? "border-destructive" : ""}`}>
                    <SelectValue placeholder={turfsQuery.isLoading ? "Loading turfs..." : "Select turf"} />
                  </SelectTrigger>
                  <SelectContent>
                    {turfs.map((turf) => (
                      <SelectItem key={turf.id} value={turf.id}>
                        {turf.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldErrors.turfId ? <p className="text-xs text-destructive">{fieldErrors.turfId}</p> : null}
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                Group<RequiredMark />
              </Label>
              <Select
                value={groupId}
                onValueChange={(value) => {
                  onGroupChange(value);
                  setFieldErrors((prev) => ({ ...prev, accountsGroupId: "" }));
                }}
                disabled={!turfScopeReady}
              >
                <SelectTrigger className={`h-9 w-full ${fieldErrors.accountsGroupId ? "border-destructive" : ""}`}>
                  <SelectValue placeholder={groupsQuery.isLoading ? "Loading..." : "Select group"} />
                </SelectTrigger>
                <SelectContent>
                  {groups.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors.accountsGroupId ? <p className="text-xs text-destructive">{fieldErrors.accountsGroupId}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                Sub-Group<RequiredMark />
              </Label>
              <div className="flex items-center gap-2">
                <Select
                  value={subGroupId}
                  onValueChange={(value) => {
                    onSubGroupChange(value);
                    setFieldErrors((prev) => ({ ...prev, accountsSubGroupId: "" }));
                  }}
                  disabled={!groupId}
                >
                  <SelectTrigger className={`h-9 w-full ${fieldErrors.accountsSubGroupId ? "border-destructive" : ""}`}>
                    <SelectValue placeholder={subGroupsQuery.isLoading ? "Loading..." : "Select sub-group"} />
                  </SelectTrigger>
                  <SelectContent>
                    {subGroups.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="hero"
                  size="icon"
                  className="h-9 w-9 shrink-0 shadow-md shadow-primary/20"
                  onClick={() => { setEditingDrawerId(null); setEditingDrawerName(""); setEditingDrawerCode(""); setDrawerKind("subGroup"); }}
                  disabled={!groupId}
                  aria-label="Add sub-group"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {fieldErrors.accountsSubGroupId ? <p className="text-xs text-destructive">{fieldErrors.accountsSubGroupId}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                Control<RequiredMark />
              </Label>
              <div className="flex items-center gap-2">
                <Select
                  value={controlId}
                  onValueChange={(value) => {
                    onControlChange(value);
                    setFieldErrors((prev) => ({ ...prev, accountsControlId: "" }));
                  }}
                  disabled={!subGroupId}
                >
                  <SelectTrigger className={`h-9 w-full ${fieldErrors.accountsControlId ? "border-destructive" : ""}`}>
                    <SelectValue placeholder={controlsQuery.isLoading ? "Loading..." : "Select control"} />
                  </SelectTrigger>
                  <SelectContent>
                    {controls.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="hero"
                  size="icon"
                  className="h-9 w-9 shrink-0 shadow-md shadow-primary/20"
                  onClick={() => { setEditingDrawerId(null); setEditingDrawerName(""); setEditingDrawerCode(""); setDrawerKind("control"); }}
                  disabled={!subGroupId}
                  aria-label="Add control"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {fieldErrors.accountsControlId ? <p className="text-xs text-destructive">{fieldErrors.accountsControlId}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                Subsidiary<RequiredMark />
              </Label>
              <div className="flex items-center gap-2">
                <Select
                  value={subsidiaryId}
                  onValueChange={(value) => {
                    setSubsidiaryId(value);
                    setFieldErrors((prev) => ({ ...prev, accountsSubsidiaryId: "" }));
                  }}
                  disabled={!controlId}
                >
                  <SelectTrigger className={`h-9 w-full ${fieldErrors.accountsSubsidiaryId ? "border-destructive" : ""}`}>
                    <SelectValue placeholder={subsidiariesQuery.isLoading ? "Loading..." : "Select subsidiary"} />
                  </SelectTrigger>
                  <SelectContent>
                    {subsidiaries.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="hero"
                  size="icon"
                  className="h-9 w-9 shrink-0 shadow-md shadow-primary/20"
                  onClick={() => { setEditingDrawerId(null); setEditingDrawerName(""); setEditingDrawerCode(""); setDrawerKind("subsidiary"); }}
                  disabled={!controlId}
                  aria-label="Add subsidiary"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {fieldErrors.accountsSubsidiaryId ? <p className="text-xs text-destructive">{fieldErrors.accountsSubsidiaryId}</p> : null}
            </div>
          </div>
        </section>

        <section className="flex h-full flex-col rounded-lg border border-border/60 bg-muted/20 p-3 sm:p-4">
          <div className="mb-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Account Details
            </span>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="accountName" className="text-xs font-medium">
                Name<RequiredMark />
              </Label>
              <Input
                id="accountName"
                className={`h-9 ${fieldErrors.name ? "border-destructive" : ""}`}
                value={accountName}
                onChange={(e) => {
                  setAccountName(e.target.value);
                  if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: "" }));
                }}
                placeholder="Account name"
              />
              {fieldErrors.name ? <p className="text-xs text-destructive">{fieldErrors.name}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                Categorization<RequiredMark />
              </Label>
              <Select
                value={categorization}
                onValueChange={(value) => {
                  setCategorization(value);
                  setFieldErrors((prev) => ({ ...prev, categorization: "" }));
                }}
                disabled={!groupId}
              >
                <SelectTrigger className={`h-9 w-full ${fieldErrors.categorization ? "border-destructive" : ""}`}>
                  <SelectValue placeholder={categorizationQuery.isLoading ? "Loading..." : "Select categorization"} />
                </SelectTrigger>
                <SelectContent>
                  {categorizations.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors.categorization ? <p className="text-xs text-destructive">{fieldErrors.categorization}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="openingBalance" className="text-xs font-medium">
                Opening Bal.
              </Label>
              <Input
                id="openingBalance"
                type="number"
                value={0}
                disabled
                readOnly
                className="h-9 bg-muted text-muted-foreground"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                type="button"
                variant="hero"
                size="sm"
                className="h-8 px-3 text-xs shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5"
                onClick={handleCreateAccount}
                disabled={createAccountMutation.isPending || updateAccountMutation.isPending}
              >
                <Save className="mr-1 size-3.5" />
                {createAccountMutation.isPending || updateAccountMutation.isPending ? "Saving..." : editingAccountId ? "Update" : "Save"}
              </Button>

              <Button
                type="button"
                variant="hero"
                size="sm"
                className="h-8 px-3 text-xs shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5"
                onClick={handleNew}
              >
                <RotateCcw className="mr-1 size-3.5" />
                New
              </Button>

              <Button
                type="button"
                variant="hero"
                size="sm"
                className="h-8 px-3 text-xs shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5"
                onClick={handleAccountsChart}
                disabled={isTurfRequired && !selectedTurfId}
              >
                <ListTree className="mr-1 size-3.5" />
                Accounts Chart
              </Button>
            </div>
          </div>
        </section>
      </div>

      <div className="border-t border-border/60 pt-4">
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            List of Setup Accounts
          </span>
          <div className="w-full sm:w-96">
            <Input
              className="h-9"
              value={accountSearch}
              onChange={(e) => {
                setAccountSearch(e.target.value);
                pagination.resetPage();
              }}
              placeholder="Search by account name, code or full code..."
            />
          </div>
        </div>
        <DataTable
          columns={accountColumns}
          data={accountRows}
          sortKey={sortField}
          sortDirection={sortDirection}
          onSort={(key) => {
            handleSort(key);
            pagination.resetPage();
          }}
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          totalItems={pagination.total}
          onPageChange={pagination.setPage}
          onPageSizeChange={pagination.setPageSize}
          emptyTitle="No accounts"
          emptyDescription="Created accounts will appear here."
        />
      </div>

      <AccountHierarchyDrawer
        kind={drawerKind}
        parentName={drawerParentName}
        isSaving={drawerSaving}
        code={drawerCode}
        codeLoading={nextSubGroupCodeQuery.isLoading || nextControlCodeQuery.isLoading || nextSubsidiaryCodeQuery.isLoading}
        resetSignal={drawerResetSignal}
        editingName={editingDrawerName}
        isEditing={!!editingDrawerId}
        onClose={closeDrawer}
        onSave={handleDrawerSave}
        listTitle={drawerListTitle}
        columns={drawerColumns}
        rows={drawerRows}
      />
    </div>
  );
}



