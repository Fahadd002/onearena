"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  FileImage,
  MoreVertical,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { DataTable } from "@/components/premium/DataTable";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { getFileUrl } from "@/lib/utils";
import { formatDate, formatDdMmmYyyy } from "@/lib/time-utils";
import { validateBangladeshiMobile } from "@/lib/validators";
import { useSort } from "@/hooks/useSort";
import { usePagination } from "@/hooks";
import { useSearch } from "@/context/SearchContext";
import { TableEmptyState } from "@/components/common/TableStates";

const PERMISSIONS = [
  "TURF_MANAGE",
  "SLOT_MANAGE",
  "BOOKING_MANAGE",
  "REVIEW_MANAGE",
] as const;

const managerSchema = z.object({
  name: z.string().trim().min(1, "Full name is required"),
  email: z.string().trim().email("Enter a valid email address"),
  phoneNumber: z.string().trim().min(1, "Phone number is required"),
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
  alternativeNumber: z.string().trim().optional(),
  presentAddress: z.string().trim().optional(),
  permanentAddress: z.string().trim().optional(),
  emergencyContactName: z.string().trim().optional(),
  emergencyContactRelation: z.string().trim().optional(),
  emergencyContactNumber: z.string().trim().optional(),
  nidNumber: z.string().trim().optional(),
})
  .refine((data) => validateBangladeshiMobile(data.phoneNumber) === null, {
    message: "Enter a valid 11-digit phone number.",
    path: ["phoneNumber"],
  })
  .refine((data) => {
    if (!data.alternativeNumber) return true;
    return validateBangladeshiMobile(data.alternativeNumber) === null;
  }, {
    message: "Enter a valid 11-digit phone number.",
    path: ["alternativeNumber"],
  })
  .refine((data) => {
    if (!data.emergencyContactNumber) return true;
    return validateBangladeshiMobile(data.emergencyContactNumber) === null;
  }, {
    message: "Enter a valid 11-digit phone number.",
    path: ["emergencyContactNumber"],
  })
  .refine((data) => {
    const { phoneNumber, alternativeNumber, emergencyContactNumber } = data;
    const numbers = [phoneNumber, alternativeNumber, emergencyContactNumber].filter(Boolean);
    return new Set(numbers).size === numbers.length;
  }, {
    message: "Phone number, Phone number 2, and Emergency contact number cannot be the same.",
    path: ["phoneNumber"],
  });

type ManagerFormValues = z.infer<typeof managerSchema>;
type ManagerPermission = (typeof PERMISSIONS)[number];
type TurfOption = { id: string; name: string };
const NO_TURFS: TurfOption[] = [];
const ALL = "ALL";
type Manager = {
  id: string;
  turfId: string;
  alternativeNumber: string | null;
  presentAddress: string | null;
  permanentAddress: string | null;
  emergencyContactName: string | null;
  emergencyContactRelation: string | null;
  emergencyContactNumber: string | null;
  nidNumber: string | null;
  nidImage: string | null;
  createdAt: string;
  permissions: Array<{ permission: ManagerPermission }>;
  turf: TurfOption;
  user: {
    id: string;
    name: string;
    email: string | null;
    phoneNumber: string | null;
    address: string | null;
    dateOfBirth: string | null;
    gender: string | null;
    image: string | null;
    status: string;
  };
};
type ManagerAssignmentResult = {
  assignment: Manager;
  temporaryPassword?: string;
};

const emptyValues: ManagerFormValues = {
  name: "",
  email: "",
  phoneNumber: "",
  dateOfBirth: "",
  gender: "MALE",
  alternativeNumber: "",
  presentAddress: "",
  permanentAddress: "",
  emergencyContactName: "",
  emergencyContactRelation: "",
  emergencyContactNumber: "",
  nidNumber: "",
};

const assignmentEndpoint = (turfId: string) => API_ENDPOINTS.marketplace.ownerManagerAssignmentList.replace(":turfId", turfId);
const managerEndpoint = (turfId: string, userId: string) =>
  API_ENDPOINTS.marketplace.ownerManagerAssignment.replace(":turfId", turfId).replace(":managerId", userId);

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    const message = error.response?.data?.message;
    return Array.isArray(message) ? message.join(", ") : message ?? error.message;
  }
  return error instanceof Error ? error.message : "Something went wrong";
}


function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="space-y-0.5">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</span>
      {children}
      {error && <p className="text-[10px] text-destructive">{error}</p>}
    </label>
  );
}

export default function Page() {
  const queryClient = useQueryClient();
  const [turfId, setTurfId] = useState("");
  const [mode, setMode] = useState<"create" | "edit">("create");
  const [editingManager, setEditingManager] = useState<Manager | null>(null);
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [permissions, setPermissions] = useState<ManagerPermission[]>([]);
  const [profileImage, setProfileImage] = useState<File | null>(null);
  const [nidImage, setNidImage] = useState<File | null>(null);
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);
  const [nidImagePreview, setNidImagePreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [detailsManager, setDetailsManager] = useState<Manager | null>(null);
  const [permissionManager, setPermissionManager] = useState<Manager | null>(null);
  const [permissionDraft, setPermissionDraft] = useState<ManagerPermission[]>([]);
  const [pendingAction, setPendingAction] = useState<{
    manager: Manager;
    action: "deactivate" | "activate";
  } | null>(null);
  const [newCredentials, setNewCredentials] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [altPhoneError, setAltPhoneError] = useState<string | null>(null);
  const [emergencyPhoneError, setEmergencyPhoneError] = useState<string | null>(null);
  const [isSameAddress, setIsSameAddress] = useState(false);
  const [editManagerId, setEditManagerId] = useState<{ id: string; turfId: string } | null>(null);
  const [permissionManagerId, setPermissionManagerId] = useState<{ id: string; turfId: string } | null>(null);

  const form = useForm<ManagerFormValues>({
    resolver: zodResolver(managerSchema),
    defaultValues: emptyValues,
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    control,
  } = form;

  const { registerHandler, unregisterHandler, setPlaceholder } = useSearch();

  const turfsQuery = useQuery({
    queryKey: ["owner-turfs"],
    queryFn: async () => (await httpClient.get<TurfOption[]>(API_ENDPOINTS.marketplace.ownerTurfs)).data,
  });
  const turfs = turfsQuery.data ?? NO_TURFS;
  useEffect(() => {
    if (!turfId && turfs.length) setTurfId(turfs[0].id);
  }, [turfs, turfId]);

  type ManagerRow = {
    id: string;
    name: string;
    email: string;
    phoneNumber: string | null;
    image: string | null;
    status: string;
    managedTurfs: { turf: { id: string; name: string } } | null;
  };

  type ManagerPage = {
    data: ManagerRow[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  };

  const [managerTurfFilter, setManagerTurfFilter] = useState<string>(ALL);
  const { sortField: mSortField, sortDirection: mSortDirection, handleSort: mHandleSort, getSortParams: mGetSortParams } = useSort("name", "asc");
  const managerPagination = usePagination(10);
  const [managerSearch, setManagerSearch] = useState("");

  useEffect(() => {
    setPlaceholder("Search managers...");
    const onManagerSearch = (query: string) => {
      setManagerSearch(query);
      managerPagination.resetPage();
    };
    registerHandler(onManagerSearch);
    return () => unregisterHandler();
  }, [registerHandler, unregisterHandler, setPlaceholder, managerPagination]);

  const { data: managersPage, isLoading: isLoadingManagers } = useQuery({
    queryKey: ["admin-managers", managerSearch, managerTurfFilter, mSortField, mSortDirection, managerPagination.page, managerPagination.pageSize],
    queryFn: async () => {
      const { sortBy, sortOrder } = mGetSortParams();
      const result = await httpClient.get<ManagerPage>(API_ENDPOINTS.marketplace.managers, {
        params: {
          search: managerSearch,
          turfId: managerTurfFilter !== ALL ? managerTurfFilter : undefined,
          sortBy,
          sortOrder,
          page: String(managerPagination.page),
          limit: String(managerPagination.pageSize),
        },
      });
      return result.data ?? { data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } };
    },
  });

  const managers: ManagerRow[] = managersPage?.data ?? [];
  const managerMeta = managersPage?.meta;

  useEffect(() => {
    if (managerMeta?.total !== undefined) managerPagination.setTotal(managerMeta.total);
  }, [managerMeta?.total, managerPagination]);

  useEffect(() => {
    if (!editManagerId) return;
    const fetchAndEdit = async () => {
      try {
        const result = await httpClient.get<Manager>(
          API_ENDPOINTS.marketplace.ownerManagerAssignment
            .replace(":turfId", editManagerId.turfId)
            .replace(":managerId", editManagerId.id)
        );
        startEditing(result.data);
      } catch {
        toast.error("Failed to load manager profile");
      } finally {
        setEditManagerId(null);
      }
    };
    void fetchAndEdit();
  }, [editManagerId]);

  useEffect(() => {
    if (!permissionManagerId) return;
    const fetchAndSetPermissions = async () => {
      try {
        const result = await httpClient.get<Manager>(
          API_ENDPOINTS.marketplace.ownerManagerAssignment
            .replace(":turfId", permissionManagerId.turfId)
            .replace(":managerId", permissionManagerId.id)
        );
        setPermissionManager(result.data);
        setPermissionDraft(result.data.permissions.map(({ permission }) => permission));
      } catch {
        toast.error("Failed to load manager permissions");
      } finally {
        setPermissionManagerId(null);
      }
    };
    void fetchAndSetPermissions();
  }, [permissionManagerId]);

  const managerMutation = useMutation({
    mutationFn: async (values: ManagerFormValues) => {
      if (mode !== "edit" && !profileImage) {
        throw new Error("Profile image is required");
      }
      if (!turfId) throw new Error("Select a turf first");

      const payload = new FormData();
      Object.entries(values).forEach(([key, value]) => payload.append(key, value ?? ""));
      if (profileImage) payload.append("profileImage", profileImage);
      if (nidImage) payload.append("nidImage", nidImage);

      const url = mode === "edit" && editingManager
        ? managerEndpoint(turfId, editingManager.user.id)
        : assignmentEndpoint(turfId);
      const result = mode === "edit"
        ? await httpClient.patch<Manager>(url, payload)
        : await httpClient.post<ManagerAssignmentResult>(url, payload);
      return result.data;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["admin-managers"] });
      if ("assignment" in result && result.temporaryPassword) {
        setNewCredentials({
          email: result.assignment.user.email ?? "",
          password: result.temporaryPassword,
        });
      }
      toast.success(mode === "edit" ? "Manager profile updated" : "Manager assigned");
      closeCreateDrawer();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const permissionsMutation = useMutation({
    mutationFn: async () => {
      if (!permissionManager || !turfId) throw new Error("Select a manager first");
      return httpClient.patch<Manager>(
        API_ENDPOINTS.marketplace.ownerManagerPermissions
          .replace(":turfId", turfId)
          .replace(":managerId", permissionManager.user.id),
        { permissions: permissionDraft },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-managers"] });
      toast.success("Manager permissions updated");
      setPermissionManager(null);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const actionMutation = useMutation({
    mutationFn: async () => {
      if (!pendingAction || !turfId) throw new Error("Select a manager first");
      const userId = pendingAction.manager.user.id;
      return httpClient.patch(
        API_ENDPOINTS.marketplace.ownerManagerStatus
          .replace(":turfId", turfId)
          .replace(":managerId", userId),
        { active: pendingAction.action === "activate" },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-managers"] });
      toast.success("Manager status updated");
      setPendingAction(null);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const onSubmit = (values: ManagerFormValues) => {
    setFileError("");
    if (mode !== "edit" && !profileImage) {
      setFileError("Upload a profile image.");
      return;
    }
    managerMutation.mutate(values);
  };

  const closeCreateDrawer = () => {
    setCreateDrawerOpen(false);
    setMode("create");
    setEditingManager(null);
    setPhoneError(null);
    setAltPhoneError(null);
    setEmergencyPhoneError(null);
    setIsSameAddress(false);
    reset(emptyValues);
    setProfileImagePreview(null);
    setNidImagePreview(null);
  };

  const startEditing = (manager: Manager) => {
    setDetailsManager(null);
    setMode("edit");
    setEditingManager(manager);
    setPermissions(manager.permissions.map(({ permission }) => permission));
    setProfileImage(null);
    setNidImage(null);
    setFileError("");
    setPhoneError(null);
    setAltPhoneError(null);
    setEmergencyPhoneError(null);
    setIsSameAddress(false);
    setProfileImagePreview(null);
    setNidImagePreview(null);
    reset({
      name: manager.user.name,
      email: manager.user.email ?? "",
      phoneNumber: manager.user.phoneNumber ?? "",
      dateOfBirth: manager.user.dateOfBirth?.slice(0, 10) ?? "",
      gender: manager.user.gender === "FEMALE" || manager.user.gender === "OTHER"
        ? manager.user.gender
        : "MALE",
      alternativeNumber: manager.alternativeNumber ?? "",
      presentAddress: manager.presentAddress ?? "",
      permanentAddress: manager.permanentAddress ?? "",
      emergencyContactName: manager.emergencyContactName ?? "",
      emergencyContactRelation: manager.emergencyContactRelation ?? "",
      emergencyContactNumber: manager.emergencyContactNumber ?? "",
      nidNumber: manager.nidNumber ?? "",
    });
    setCreateDrawerOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const isPending = managerMutation.isPending;

  return (
    <section className="dashboard-section space-y-2 sm:space-y-3">
      {/* Manager drawer: turf selector + create/assign/edit form + assigned managers table */}
      <AnimatePresence>
        {createDrawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={closeCreateDrawer}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              onClick={(e) => e.stopPropagation()}
              className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-card shadow-2xl sm:w-1/2"
            >
              <div className="shrink-0 border-b border-border bg-secondary/30 p-4">
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-foreground">
                      {mode === "edit"
                        ? `Edit ${editingManager?.user.name ?? "manager"}`
                        : "Create new manager"}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <Field label="" error={turfsQuery.isError ? "Could not load your turfs." : undefined}>
                      <Select
                        value={turfId}
                        onValueChange={(value) => setTurfId(value ?? "")}
                        disabled={turfsQuery.isLoading}
                      >
                        <SelectTrigger className="h-8 min-w-48 text-sm sm:h-9">
                          <SelectValue placeholder="Select a turf" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">Select a turf</SelectItem>
                          {turfs.map((turf) => (
                            <SelectItem key={turf.id} value={turf.id}>{turf.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <button type="button" onClick={closeCreateDrawer} className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close">
                      <X className="size-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none]">
                {turfId ? (
                  <>
                    {/* Create / Assign form */}
                    <Card className="surface-card overflow-hidden">
                      <CardContent className="p-0">
                        <div className="space-y-2 sm:space-y-3 p-3 sm:p-4">

                          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                            {/* Personal Info */}
                            <section className="space-y-3">
                              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Personal information</h3>
                              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-2">
                                <Field label="Full name *" error={errors.name?.message}><Input className="h-8 text-sm sm:h-9" {...register("name")} /></Field>
                                <Field label="Email *" error={errors.email?.message}><Input type="email" className="h-8 text-sm sm:h-9" {...register("email")} /></Field>
                                <Field label="Phone number *" error={phoneError || errors.phoneNumber?.message}><Input type="tel" className="h-8 text-sm sm:h-9" {...register("phoneNumber")} onChange={(e) => { setPhoneError(e.target.value ? validateBangladeshiMobile(e.target.value) : null); form.setValue("phoneNumber", e.target.value); }} /></Field>
                                <Field label="Phone number 2" error={altPhoneError || errors.alternativeNumber?.message}><Input type="tel" className="h-8 text-sm sm:h-9" {...register("alternativeNumber")} onChange={(e) => { setAltPhoneError(e.target.value ? validateBangladeshiMobile(e.target.value) : null); form.setValue("alternativeNumber", e.target.value); }} /></Field>

                                <Field label="Gender *" error={errors.gender?.message}>
                                  <Select
                                    value={form.getValues("gender")}
                                    onValueChange={(value) => form.setValue("gender", (value ?? "MALE") as ManagerFormValues["gender"])}
                                  >
                                    <SelectTrigger className="h-8 w-full text-sm sm:h-9">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="MALE">Male</SelectItem>
                                      <SelectItem value="FEMALE">Female</SelectItem>
                                      <SelectItem value="OTHER">Other</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </Field>
                                <Field label="Date of birth *" error={errors.dateOfBirth?.message}>
                                  <Controller
                                    control={control}
                                    name="dateOfBirth"
                                    render={({ field }) => (
                                      <DatePicker
                                        value={field.value}
                                        onChange={field.onChange}
                                        placeholder="Pick a date"
                                        className="h-8 w-full text-sm sm:h-9"
                                      />
                                    )}
                                  />
                                </Field>
                                <div className="lg:col-span-2 space-y-2">
                                  <div className="flex items-center gap-2">
                                    <input type="checkbox" checked={isSameAddress} onChange={(e) => { setIsSameAddress(e.target.checked); if (e.target.checked) form.setValue("permanentAddress", form.getValues("presentAddress")); }} className="size-4 rounded accent-primary" />
                                    <label className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Same as present address</label>
                                  </div>
                                  <div className="grid gap-3 grid-cols-2">
                                    <Field label="Present address" error={errors.presentAddress?.message}><Input className="h-9 text-sm" {...register("presentAddress")} onChange={(e) => { form.setValue("presentAddress", e.target.value); if (isSameAddress) form.setValue("permanentAddress", e.target.value); }} /></Field>
                                    <Field label="Permanent address" error={errors.permanentAddress?.message}><Input className={`h-9 text-sm ${isSameAddress ? "opacity-50 cursor-not-allowed" : ""}`} {...register("permanentAddress")} disabled={isSameAddress} /></Field>
                                  </div>
                                </div>
                              </div>
                            </section>

                            {/* Emergency Contact */}
                            <section className="space-y-3">
                              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Emergency contact</h3>
                              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-3">
                                <Field label="Emergency contact name" error={errors.emergencyContactName?.message}><Input className="h-8 text-sm sm:h-9" {...register("emergencyContactName")} /></Field>
                                <Field label="Relation" error={errors.emergencyContactRelation?.message}><Input className="h-8 text-sm sm:h-9" {...register("emergencyContactRelation")} /></Field>
                                <Field label="Emergency contact number" error={emergencyPhoneError || errors.emergencyContactNumber?.message}><Input type="tel" className="h-8 text-sm sm:h-9" {...register("emergencyContactNumber")} onChange={(e) => { setEmergencyPhoneError(e.target.value ? validateBangladeshiMobile(e.target.value) : null); form.setValue("emergencyContactNumber", e.target.value); }} /></Field>
                              </div>
                            </section>

                            {/* Documents */}
                            <section className="space-y-3">
                              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Documents</h3>
                              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-3">
                                <Field label="NID number" error={errors.nidNumber?.message}><Input className="h-8 text-sm sm:h-9" {...register("nidNumber")} /></Field>
                                <Field label={mode === "edit" ? "Replace profile image" : "Profile image *"} error={undefined}>
                                  <Input type="file" className="h-8 text-sm sm:h-9 cursor-pointer" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0] ?? null; setProfileImage(file); setProfileImagePreview(file ? URL.createObjectURL(file) : null); }} />
                                  {profileImagePreview && (
                                    <div className="mt-2 flex flex-col items-center gap-1">
                                      <img src={profileImagePreview} alt="Preview" className="h-24 w-24 rounded object-cover border border-border" />
                                      <button type="button" onClick={() => { setProfileImage(null); setProfileImagePreview(null); }} className="text-[10px] text-destructive hover:underline">Remove</button>
                                    </div>
                                  )}
                                </Field>
                                <Field label={mode === "edit" ? "Replace NID image (optional)" : "NID image (optional)"} error={undefined}>
                                  <Input type="file" className="h-8 text-sm sm:h-9 cursor-pointer" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0] ?? null; setNidImage(file); setNidImagePreview(file ? URL.createObjectURL(file) : null); }} />
                                  {nidImagePreview && (
                                    <div className="mt-2 flex flex-col items-center gap-1">
                                      <img src={nidImagePreview} alt="Preview" className="h-24 w-24 rounded object-cover border border-border" />
                                      <button type="button" onClick={() => { setNidImage(null); setNidImagePreview(null); }} className="text-[10px] text-destructive hover:underline">Remove</button>
                                    </div>
                                  )}
                                </Field>
                              </div>
                            </section>

                            {fileError && <p role="alert" className="text-sm text-destructive">{fileError}</p>}

                            <div className="flex flex-wrap justify-end gap-2 pt-4 border-t border-border">
                              <Button type="button" variant="outline" size="sm" className="h-8 px-3 text-xs" onClick={closeCreateDrawer}>
                                Cancel
                              </Button>
                              <Button
                                type="submit"
                                size="sm"
                                variant="hero"
                                className="h-8 px-3 text-xs shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5"
                                disabled={isPending || !turfId}
                              >
                                {isPending ? "Saving…" : mode === "edit" ? "Save profile" : "Create manager"}
                              </Button>
                            </div>
                          </form>
                        </div>
                      </CardContent>
                    </Card>
                  </>
                ) : null}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Permissions Drawer */}
      <AnimatePresence>
        {permissionManager && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setPermissionManager(null)}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              onClick={(e) => e.stopPropagation()}
              className="fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-hidden border-l border-border bg-card shadow-2xl sm:w-1/2"
            >
              <div className="shrink-0 border-b border-border bg-secondary/30 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-foreground">Manage permissions</h2>
                    <p className="text-[10px] text-muted-foreground">{permissionManager.user.name} · {permissionManager.turf.name}</p>
                  </div>
                  <button type="button" onClick={() => setPermissionManager(null)} className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close">
                    <X className="size-4" />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none] p-4 space-y-3">
                {PERMISSIONS.map((permission) => (
                  <label key={permission} className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-3.5 rounded accent-primary"
                      checked={permissionDraft.includes(permission)}
                      onChange={(event) => setPermissionDraft((current) =>
                        event.target.checked ? [...current, permission] : current.filter((value) => value !== permission),
                      )}
                    />
                    {permission.replaceAll("_", " ")}
                  </label>
                ))}
              </div>

              <div className="shrink-0 border-t border-border bg-card p-4">
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" size="sm" className="h-8 px-3 text-xs" onClick={() => setPermissionManager(null)}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="hero"
                    className="h-8 px-3 text-xs shadow-md shadow-primary/20"
                    onClick={() => permissionsMutation.mutate()}
                    disabled={permissionsMutation.isPending}
                  >
                    {permissionsMutation.isPending ? "Saving…" : "Save permissions"}
                  </Button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <h2 className="text-base font-semibold">Managers</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="hero"
            className="h-8 px-3 text-xs shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5"
            onClick={() => {
              setCreateDrawerOpen(true);
              reset(emptyValues);
            }}
          >
            <UserPlus className="mr-1 size-3.5" /> Create new manager
          </Button>
        </div>
      </div>

      {/* Assigned managers */}
      <Card className="surface-card overflow-hidden">
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Assigned Managers</CardTitle>
            <Select value={managerTurfFilter} onValueChange={setManagerTurfFilter}>
              <SelectTrigger className="w-64 text-sm h-8">
                <SelectValue placeholder="All turfs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All turfs</SelectItem>
                {turfs.map((turf) => (
                  <SelectItem key={turf.id} value={turf.id}>
                    {turf.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="space-y-2 sm:space-y-3 p-3 sm:p-4">
            {isLoadingManagers ? (
              <div className="overflow-x-auto border rounded-xl bg-card p-4 space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-20" />
                  </div>
                ))}
              </div>
            ) : managers.length === 0 ? (
              <TableEmptyState message="No managers found" description={managerSearch ? "Try adjusting your search." : "Managers will appear here when assigned to turfs."} />
            ) : (
              <DataTable
                columns={[
                  {
                    key: "name",
                    header: "Manager",
                    sortable: true,
                    render: (row) => {
                      const avatar = row.image ? getFileUrl(row.image) : undefined;
                      return (
                        <div className="flex items-center gap-3">
                          {avatar ? (
                            <img
                              src={avatar}
                              alt={`${row.name} profile`}
                              width={40}
                              height={40}
                              className="h-10 w-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
                              {row.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-medium">{row.name}</p>
                          </div>
                        </div>
                      );
                    },
                  },
                  {
                    key: "email",
                    header: "Email",
                    sortable: true,
                    render: (row) => <p className="truncate text-sm text-muted-foreground">{row.email ?? "—"}</p>,
                  },
                  {
                    key: "phoneNumber",
                    header: "Phone",
                    sortable: true,
                    render: (row) => <p className="truncate text-sm text-muted-foreground">{row.phoneNumber ?? "—"}</p>,
                  },
                  {
                    key: "managedTurfs.turf.name",
                    header: "Assigned Turf",
                    sortable: true,
                    render: (row) => {
                      const turf = row.managedTurfs?.turf;
                      return <p className="truncate text-sm">{turf?.name ?? "—"}</p>;
                    },
                  },
                  {
                    key: "status",
                    header: "Status",
                    sortable: true,
                    render: (row) => (
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs ${row.status === "ACTIVE" ? "bg-emerald-500/10 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                        {row.status}
                      </span>
                    ),
                  },
                  {
                    key: "actions",
                    header: "Actions",
                    render: (row) => {
                      const turfId = row.managedTurfs?.turf?.id;
                      const isActive = row.status === "ACTIVE";
                      return (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" className="h-9 w-9 rounded-md p-0 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                              <MoreVertical className="size-5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuItem
                              onSelect={() => {
                                if (!turfId) return;
                                setEditManagerId({ id: row.id, turfId });
                              }}
                            >
                              Edit Profile
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => {
                                if (!turfId) return;
                                setPermissionManagerId({ id: row.id, turfId });
                              }}
                            >
                              Manage Permissions
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() =>
                                setPendingAction({
                                  manager: {
                                    id: row.id,
                                    turfId: turfId ?? "",
                                    alternativeNumber: "",
                                    presentAddress: "",
                                    permanentAddress: "",
                                    emergencyContactName: "",
                                    emergencyContactRelation: "",
                                    emergencyContactNumber: "",
                                    nidNumber: "",
                                    nidImage: "",
                                    createdAt: "",
                                    permissions: [],
                                    turf: { id: turfId ?? "", name: row.managedTurfs?.turf?.name ?? "" },
                                    user: {
                                      id: row.id,
                                      name: row.name,
                                      email: row.email,
                                      phoneNumber: row.phoneNumber,
                                      address: null,
                                      dateOfBirth: null,
                                      gender: null,
                                      image: row.image,
                                      status: row.status,
                                    },
                                  },
                                  action: isActive ? "deactivate" : "activate",
                                })
                              }
                            >
                              {isActive ? "Deactivate" : "Activate"}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      );
                    },
                  },
                ]}
                data={managers}
                minWidth={900}
                sortKey={mSortField as keyof ManagerRow}
                sortDirection={mSortDirection}
                onSort={mHandleSort}
                currentPage={managerPagination.page}
                totalPages={managerMeta?.totalPages ?? 0}
                pageSize={managerPagination.pageSize}
                totalItems={managerMeta?.total ?? 0}
                onPageChange={managerPagination.setPage}
                onPageSizeChange={managerPagination.setPageSize}
                emptyTitle="No managers found"
                emptyDescription={managerSearch ? "Try adjusting your search." : "Managers will appear here when assigned to turfs."}
              />
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={Boolean(detailsManager)} onOpenChange={(open) => !open && setDetailsManager(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Manager details</DialogTitle>
            <DialogDescription>Profile and assignment information.</DialogDescription>
          </DialogHeader>
          {detailsManager && (
            <div className="space-y-3 text-sm">
              <p><strong>Name:</strong> {detailsManager.user.name}</p>
              <p><strong>Email:</strong> {detailsManager.user.email}</p>
              <p><strong>Phone:</strong> {detailsManager.user.phoneNumber}</p>
              <p><strong>Address:</strong> {detailsManager.user.address}</p>
              <p><strong>Date of birth:</strong> {detailsManager.user.dateOfBirth ? formatDdMmmYyyy(detailsManager.user.dateOfBirth) : "—"}</p>
              <p><strong>Gender:</strong> {detailsManager.user.gender}</p>
              <p><strong>Manager contact:</strong> {detailsManager.alternativeNumber || "—"}</p>
              <p><strong>Present address:</strong> {detailsManager.presentAddress || "—"}</p>
              <p><strong>Permanent address:</strong> {detailsManager.permanentAddress || "—"}</p>
              <p><strong>Emergency contact:</strong> {detailsManager.emergencyContactName || detailsManager.emergencyContactRelation || detailsManager.emergencyContactNumber ? `${detailsManager.emergencyContactName || "—"}${detailsManager.emergencyContactRelation ? ` (${detailsManager.emergencyContactRelation})` : ""} · ${detailsManager.emergencyContactNumber || "—"}` : "—"}</p>
              <p><strong>NID number:</strong> {detailsManager.nidNumber || "—"}</p>
              <p><strong>Assigned turf:</strong> {detailsManager.turf.name}</p>
              <p><strong>Created:</strong> {formatDate(detailsManager.createdAt, { dateStyle: "medium", timeStyle: "medium" })}</p>
              {detailsManager.nidImage && (
                <a
                  className="inline-flex items-center gap-2 text-primary underline"
                  href={getFileUrl(API_ENDPOINTS.marketplace.ownerManagerNidImage.replace(":turfId", turfId).replace(":managerId", detailsManager.user.id)) ?? ""}
                  target="_blank"
                  rel="noreferrer"
                >
                  <FileImage className="h-4 w-4" /> View NID image
                </a>
              )}
            </div>
          )}
          <DialogFooter>
            {detailsManager && <Button size="sm" variant="hero" className="h-8 px-3 text-xs shadow-md shadow-primary/20" onClick={() => startEditing(detailsManager)}>Edit profile</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(pendingAction)} onOpenChange={(open) => !open && setPendingAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {`${pendingAction?.action === "deactivate" ? "Deactivate" : "Activate"} manager?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {`${pendingAction?.manager.user.name} will ${pendingAction?.action === "deactivate" ? "lose access to" : "regain access to"} this manager account.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionMutation.isPending} className="h-8 px-3 text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={actionMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                actionMutation.mutate();
              }}
              className="h-8 px-3 text-xs bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {actionMutation.isPending ? "Saving…" : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={Boolean(newCredentials)} onOpenChange={(open) => {
        if (!open) {
          setNewCredentials(null);
          setCopied(false);
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manager account created</DialogTitle>
            <DialogDescription>
              Share this temporary password with the manager through a secure channel. It must be changed after login.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
            <p><strong>Email:</strong> {newCredentials?.email}</p>
            <p className="break-all"><strong>Temporary password:</strong> {newCredentials?.password}</p>
          </div>
          <DialogFooter>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                if (!newCredentials) return;
                try {
                  await navigator.clipboard.writeText(newCredentials.password);
                  setCopied(true);
                  toast.success("Temporary password copied");
                } catch {
                  toast.error("Clipboard unavailable. Select and copy the password manually.");
                }
              }}
            >{copied ? "Copied" : "Copy password"}</Button>
            <Button size="sm" variant="hero" className="h-8 px-3 text-xs shadow-md shadow-primary/20" onClick={() => { setNewCredentials(null); setCopied(false); }}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

