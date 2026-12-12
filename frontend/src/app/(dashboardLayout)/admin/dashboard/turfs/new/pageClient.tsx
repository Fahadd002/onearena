"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Phone,
  Plus,
  X,
  Check,
  MapPin,
  ShieldCheck,
  LocateFixed,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCategoryOptions } from "@/hooks/useCategoryOptions";
import { httpClient } from "@/lib/axios/httpClient";
import { validateBangladeshiMobile } from "@/lib/validators";
import { API_ENDPOINTS } from "@/lib/api/config";
import { formatFieldErrors } from "@/lib/form-errors";
import { getFileUrl } from "@/lib/utils";
import {
  formatTimeWithPeriod,
  minutesToTime,
  timeToMinutes,
} from "@/lib/time-utils";
import { turfPaymentZodSchema, turfZodSchema } from "@/zod/auth.validation";
import {
  assignTurfFacilitiesAction,
  createTurfAction,
  deleteTurfImageAction,
  uploadTurfImagesAction,
  updateTurfAction,
} from "../_actions";
import LocationPicker, {
  LocationSearch,
  reverseGeocodeLocation,
  type TurfLocation,
} from "@/components/common/LocationPicker";
import {
  getDivisions,
  getDistricts,
  getThanas,
  getAreas,
} from "@/services/locations.services";

type TurfForm = {
  name: string;
  categoryId: string;
  playingFormat: string;
  description: string;
  address: string;
  timezone: string;
  establishedSinceYear: string;
  establishedSinceMonth: string;
  openingTime: string;
  closingTime: string;
  defaultSlotPrice: string;
  defaultSlotDuration: string;
  latitude: string;
  longitude: string;
  divisionId: string;
  districtId: string;
  thanaId: string;
  areaId: string;
};

type PaymentNumberRow = { method: string; number: string };

const paymentOptions = [
  { id: "BKASH", name: "bKash", icon: "/marchent-icon/bKash.svg" },
  { id: "NAGAD", name: "Nagad", icon: "/marchent-icon/nagad.svg" },
  { id: "ROKET", name: "Rocket", icon: "/marchent-icon/rocket.svg" },
] as const;

type Facility = { id: string; name: string };
type TurfImageFile = { file: File; preview: string };
type EditTurf = {
  name: string;
  categoryId?: string;
  category?: { id?: string; name?: string };
  playingFormat?: string;
  address: string;
  description?: string | null;
  timezone?: string;
  establishedSince?: string | null;
  openingTime: number;
  closingTime: number;
  defaultSlotPrice: string | number;
  defaultSlotDuration: number;
  allowAdvancePayment?: boolean;
  advancePaymentAmount?: number | string;
  paymentPhoneNumbers?: PaymentNumberRow[];
  latitude: string | number;
  longitude: string | number;
  facilities: Array<{ facility: { id: string } }>;
  images: Array<{ id: string; url: string }>;
  area?: {
    id: string;
    name: string;
    thana: {
      id: string;
      name: string;
      district: {
        id: string;
        name: string;
        division: {
          id: string;
          name: string;
        };
      };
    };
  };
};

const steps = ["Turf details", "Facilities", "Turf images"];
const timezoneOptions = [
  { label: "(GMT+06:00) Asia/Dhaka", value: "Asia/Dhaka" },
];
const establishedSinceMonths = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];
const currentYear = new Date().getFullYear();
const establishedSinceYears = Array.from(
  { length: currentYear - 1990 + 1 },
  (_, index) => String(currentYear - index),
);

export function AdminTurfFormPage({ turfId }: { turfId?: string }) {
  const router = useRouter();
  const { options: categories, loading: categoriesLoading } =
    useCategoryOptions();

  const [step, setStep] = useState(0);
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [images, setImages] = useState<TurfImageFile[]>([]);
  const [location, setLocation] = useState<TurfLocation | null>(null);
  const [existingImages, setExistingImages] = useState<
    Array<{ id: string; url: string }>
  >([]);
  const [removedImageIds, setRemovedImageIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [allowAdvancePayment, setAllowAdvancePayment] = useState(false);
  const [advancePaymentAmount, setAdvancePaymentAmount] = useState("");
  const [advancePaymentError, setAdvancePaymentError] = useState("");
  const [paymentRows, setPaymentRows] = useState<PaymentNumberRow[]>([]);
  const [paymentMobileErrors, setPaymentMobileErrors] = useState<string[]>([]);
  const [selectedDivisionId, setSelectedDivisionId] = useState("");
  const [selectedDistrictId, setSelectedDistrictId] = useState("");
  const [selectedThanaId, setSelectedThanaId] = useState("");
  const [selectedAreaId, setSelectedAreaId] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [locating, setLocating] = useState(false);
  const submitIntent = useRef(false);

  const editQuery = useQuery({
    queryKey: ["turf-edit", turfId],
    enabled: !!turfId,
    queryFn: async () => {
      const response = await httpClient.get<EditTurf>(
        `${API_ENDPOINTS.marketplace.ownerTurfs}/${turfId}`,
      );
      const turf = response.data;
      return {
        ...turf,
        images: (turf.images ?? []).map((image) => ({
          ...image,
          url: getFileUrl(image.url) ?? image.url,
        })),
      };
    },
  });

  const { data: facilitiesResult, isLoading: facilitiesLoading } = useQuery({
    queryKey: ["turf-create-facilities"],
    queryFn: async () =>
      (
        await httpClient.get<{ data: Facility[] }>(
          API_ENDPOINTS.marketplace.facilities,
          {
            params: {
              page: "1",
              limit: "100",
              sortBy: "name",
              sortOrder: "asc",
            },
          },
        )
      ).data,
  });
  const facilities = facilitiesResult?.data ?? [];

  const { data: divisions = [], isLoading: divisionsLoading = false } =
    useQuery({
      queryKey: ["locations-divisions"],
      queryFn: getDivisions,
    });

  const { data: districts = [], isLoading: districtsLoading = false } =
    useQuery({
      queryKey: ["locations-districts", selectedDivisionId],
      queryFn: () => getDistricts(selectedDivisionId || undefined),
      enabled: !!selectedDivisionId,
    });

  const { data: thanas = [], isLoading: thanasLoading = false } = useQuery({
    queryKey: ["locations-thanas", selectedDistrictId],
    queryFn: () => getThanas(selectedDistrictId || undefined),
    enabled: !!selectedDistrictId,
  });

  const { data: areas = [], isLoading: areasLoading = false } = useQuery({
    queryKey: ["locations-areas", selectedThanaId],
    queryFn: () => getAreas(selectedThanaId || undefined),
    enabled: !!selectedThanaId,
  });

  const editCategoryId =
    editQuery.data?.categoryId || editQuery.data?.category?.id || "";
  const editCategoryOption =
    editCategoryId &&
    !categories.some((option) => option.value === editCategoryId)
      ? {
          label: editQuery.data?.category?.name || "Current sport",
          value: editCategoryId,
        }
      : null;
  const categoryOptions = editCategoryOption
    ? [...categories, editCategoryOption]
    : categories;

  const form = useForm({
    defaultValues: {
      name: "",
      categoryId: "",
      playingFormat: "",
      description: "",
      address: "",
      timezone: "Asia/Dhaka",
      establishedSinceYear: "",
      establishedSinceMonth: "",
      openingTime: "",
      closingTime: "",
      defaultSlotPrice: "",
      defaultSlotDuration: "90",
      latitude: "",
      longitude: "",
      divisionId: "",
      districtId: "",
      thanaId: "",
      areaId: "",
    },
    onSubmit: async ({ value }) => {
      setSaving(true);
      let createdTurfId: string | undefined;

      try {
        turfZodSchema.parse(value);
        turfPaymentZodSchema.parse({
          enabled: allowAdvancePayment,
          amount: advancePaymentAmount,
          defaultSlotPrice: value.defaultSlotPrice,
          paymentRows,
        });
        if (timeToMinutes(value.closingTime) === timeToMinutes(value.openingTime)) {
          throw new Error("Opening and closing times must differ");
        }

        if (turfId) {
          for (const imageId of removedImageIds) {
            const deleteResult = await deleteTurfImageAction(imageId);
            if (!deleteResult.success) {
              throw new Error(
                deleteResult.message || "Could not delete turf image",
              );
            }
          }
          const clearResult = await assignTurfFacilitiesAction(turfId, []);
          if (!clearResult.success) {
            throw new Error(
              clearResult.message || "Could not clear existing facilities",
            );
          }
        }

        const defaultSlotPrice = Number(value.defaultSlotPrice);
        const advancePaymentAmountVal = Number(advancePaymentAmount) || 0;

        const {
          establishedSinceYear,
          establishedSinceMonth,
          ...turfValues
        } = value;
        const payload = {
          ...turfValues,
          name: value.name.trim(),
          playingFormat: value.playingFormat.trim(),
          address: value.address.trim(),
          description: value.description.trim() || undefined,
          establishedSince: `${establishedSinceYear}-${establishedSinceMonth}-01`,
          openingTime: timeToMinutes(value.openingTime),
          closingTime: timeToMinutes(value.closingTime),
          defaultSlotPrice,
          defaultSlotDuration: Number(value.defaultSlotDuration),
          allowAdvancePayment,
          advancePaymentAmount: advancePaymentAmountVal,
          paymentPhoneNumbers: allowAdvancePayment ? paymentRows : [],
          latitude: Number(value.latitude),
          longitude: Number(value.longitude),
          areaId: value.areaId,
        };

        const result = turfId
          ? await updateTurfAction(turfId, payload)
          : await createTurfAction(payload);

        if (!("data" in result)) {
          throw new Error(result.message);
        }

        const savedTurfId = turfId || (result.data as { id: string }).id;
        createdTurfId = turfId ? undefined : savedTurfId;

        if (selectedFacilities.length) {
          const facilitiesResult = await assignTurfFacilitiesAction(
            savedTurfId,
            selectedFacilities,
          );
          if (!facilitiesResult.success) {
            throw new Error(
              facilitiesResult.message || "Could not save turf facilities",
            );
          }
        }

        if (images.length) {
          const imagesResult = await uploadTurfImagesAction(
            savedTurfId,
            images.map(({ file }) => file),
          );
          if (!imagesResult.success) {
            throw new Error(
              imagesResult.message || "Could not save turf images",
            );
          }
        }

        toast.success(
          turfId ? "Turf updated successfully" : "Turf submitted for review",
        );
        router.push("/admin/dashboard/turfs");
      } catch (error: unknown) {
        toast.error(
          error instanceof Error ? error.message : "Could not save turf",
        );
      } finally {
        setSaving(false);
      }
    },
  });

  useEffect(() => {
    if (!editQuery.data || categoriesLoading) return;
    const current = editQuery.data;

    form.setFieldValue("name", current.name);
    form.setFieldValue("playingFormat", current.playingFormat || "");
    form.setFieldValue("description", current.description || "");
    form.setFieldValue("address", current.address);
    form.setFieldValue("timezone", current.timezone || "Asia/Dhaka");
    form.setFieldValue(
      "establishedSinceYear",
      current.establishedSince?.slice(0, 4) || "",
    );
    form.setFieldValue(
      "establishedSinceMonth",
      current.establishedSince?.slice(5, 7) || "",
    );
    form.setFieldValue("openingTime", minutesToTime(current.openingTime));
    form.setFieldValue("closingTime", minutesToTime(current.closingTime));
    form.setFieldValue("defaultSlotPrice", String(current.defaultSlotPrice));
    form.setFieldValue(
      "defaultSlotDuration",
      String(current.defaultSlotDuration),
    );
    form.setFieldValue("latitude", String(current.latitude));
    form.setFieldValue("longitude", String(current.longitude));

    const apiCategoryId = current.categoryId || current.category?.id;
    let resolvedCategoryId = apiCategoryId || "";
    if (categories.length > 0) {
      const exactMatch = categories.find((opt) => opt.value === apiCategoryId);
      const nameMatch = categories.find(
        (opt) =>
          opt.label.trim().toLowerCase() ===
          current.category?.name?.trim().toLowerCase(),
      );
      const matched = exactMatch || nameMatch;
      if (matched) {
        resolvedCategoryId = matched.value;
      } else if (apiCategoryId) {
        console.warn(
          `Category with ID ${apiCategoryId} not found in dropdown options. ` +
            `This may happen if the category is archived or not visible.`,
        );
        resolvedCategoryId = apiCategoryId;
      }
    }
    setSelectedCategoryId(resolvedCategoryId);
    form.setFieldValue("categoryId", resolvedCategoryId, {
      dontValidate: true,
    });

    if (current.area) {
      const area = current.area;
      const thana = area.thana;
      const district = thana?.district;
      const division = district?.division;

      setSelectedDivisionId(division?.id || "");
      setSelectedDistrictId(district?.id || "");
      setSelectedThanaId(thana?.id || "");
      setSelectedAreaId(area.id);
      form.setFieldValue("divisionId", division?.id || "", {
        dontValidate: true,
      });
      form.setFieldValue("districtId", district?.id || "", {
        dontValidate: true,
      });
      form.setFieldValue("thanaId", thana?.id || "", { dontValidate: true });
      form.setFieldValue("areaId", area.id, { dontValidate: true });
    }

    setAllowAdvancePayment(!!current.allowAdvancePayment);
    setAdvancePaymentAmount(String(current.advancePaymentAmount ?? ""));
    const existingRows = (current.paymentPhoneNumbers ?? []).slice(0, 3);
    setPaymentRows(existingRows);
    setPaymentMobileErrors(
      existingRows.map((row) => validateBangladeshiMobile(row.number) ?? ""),
    );

    setLocation({
      address: current.address,
      latitude: Number(current.latitude),
      longitude: Number(current.longitude),
      city: "",
      district: "",
      country: "",
    });

    setSelectedFacilities(current.facilities.map(({ facility }) => facility.id));
    setExistingImages(current.images);
    setRemovedImageIds([]);
    setImages([]);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editQuery.data, categories, categoriesLoading]);

  useEffect(() => {
    const division = divisions.find((d) => d.id === selectedDivisionId);
    const district = districts.find((d) => d.id === selectedDistrictId);
    const thana = thanas.find((t) => t.id === selectedThanaId);
    const area = areas.find((a) => a.id === selectedAreaId);

    const parts = [
      area?.name,
      thana?.name,
      district?.name,
      division?.name,
    ].filter(Boolean);
    const address = parts.join(", ");
    setFullAddress(address);
    if (address) {
      form.setFieldValue("address", address, { dontValidate: true });
    } else {
      form.setFieldValue("address", "", { dontValidate: true });
    }
  }, [
    selectedDivisionId,
    selectedDistrictId,
    selectedThanaId,
    selectedAreaId,
    divisions,
    districts,
    thanas,
    areas,
    form,
  ]);

  useEffect(() => {
    return () => {
      images.forEach(({ preview }) => URL.revokeObjectURL(preview));
    };
  }, [images]);

  const validLocation = useCallback(
    (values: TurfForm) =>
      turfZodSchema.safeParse(values).success &&
      timeToMinutes(values.closingTime) !== timeToMinutes(values.openingTime),
    [],
  );

  const handleLocationChange = useCallback(
    (nextLocation: TurfLocation) => {
      setLocation(nextLocation);
      form.setFieldValue("latitude", nextLocation.latitude.toFixed(7));
      form.setFieldValue("longitude", nextLocation.longitude.toFixed(7));
    },
    [form],
  );

  const handleCoordinateBlur = async () => {
    const { latitude, longitude } = form.state.values;
    if (
      !turfZodSchema.shape.latitude.safeParse(latitude).success ||
      !turfZodSchema.shape.longitude.safeParse(longitude).success
    ) {
      return;
    }

    setLocation({
      address: "",
      city: "",
      district: "",
      country: "",
      latitude: Number(latitude),
      longitude: Number(longitude),
    });
    try {
      const next = await reverseGeocodeLocation(Number(latitude), Number(longitude));
      if (
        form.state.values.latitude === latitude &&
        form.state.values.longitude === longitude
      ) {
        setLocation(next);
      }
    } catch {
      toast.error("Could not retrieve the address for these coordinates");
    }
  };

  const handleUseMyLocation = useCallback(async () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported in this browser");
      return;
    }
    setLocating(true);
    try {
      const position = await new Promise<GeolocationPosition>(
        (resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10_000,
          }),
      );
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      const next = await reverseGeocodeLocation(lat, lng);
      handleLocationChange(next);
      toast.success("Using your current location");
    } catch {
      toast.error("Could not get your location");
    } finally {
      setLocating(false);
    }
  }, [handleLocationChange]);

  const field = (name: keyof TurfForm, label: string, type = "text") => (
    <form.Field
      name={name}
      validators={{
        onChange: ({ value }) => {
          const result = turfZodSchema.shape[name].safeParse(value);
          return result.success
            ? undefined
            : result.error.issues[0]?.message;
        },
      }}
    >
      {(control) => (
        <div className="space-y-1">
          <Label
            htmlFor={control.name}
            className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold"
          >
            {label} <span className="text-destructive">*</span>
          </Label>
          <Input
            id={control.name}
            type={type}
            required={type === "time"}
            value={control.state.value}
            onChange={(event) => control.handleChange(event.target.value)}
            aria-invalid={!!control.state.meta.errors.length}
            className="h-9 text-sm"
          />
          {control.state.meta.errors.length > 0 && (
            <p className="text-[10px] text-destructive">
              {formatFieldErrors(control.state.meta.errors)}
            </p>
          )}
        </div>
      )}
    </form.Field>
  );

  const descriptionField = (
    <form.Field
      name="description"
      validators={{ onChange: turfZodSchema.shape.description }}
    >
      {(control) => (
        <div className="space-y-1">
          <Label
            htmlFor={control.name}
            className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold"
          >
            About the venue{" "}
            <span className="font-normal opacity-70">(optional)</span>
          </Label>
          <textarea
            id={control.name}
            value={control.state.value}
            onChange={(event) => control.handleChange(event.target.value)}
            className="min-h-16 w-full resize-y rounded-md border border-input bg-background/60 px-3 py-1.5 text-sm"
          />
        </div>
      )}
    </form.Field>
  );

  if (turfId && editQuery.isLoading) {
    return (
      <section className="dashboard-section">
        <p className="dashboard-empty">Loading turf editor...</p>
      </section>
    );
  }

  if (turfId && !editQuery.data) {
    return (
      <section className="dashboard-section">
        <p className="dashboard-empty">Turf not found.</p>
      </section>
    );
  }

  return (
    <section className="dashboard-section space-y-2 sm:space-y-3">
      <div className="flex items-center gap-1.5 sm:gap-2">
        <div className="shrink-0">
          <h1 className="text-base font-semibold">
            {turfId ? "Edit turf" : "Add a new turf"}
          </h1>
        </div>

        <div className="flex flex-1 justify-center">
          <div className="flex items-center gap-0.5 sm:gap-1">
            {steps.map((label, index) => (
              <div key={label} className="flex items-center gap-0.5 sm:gap-1">
                <div
                  className={`flex size-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold transition-colors sm:size-5 sm:text-[10px] ${
                    index < step
                      ? "bg-primary text-primary-foreground"
                      : index === step
                        ? "bg-primary text-primary-foreground ring-2 ring-primary/30"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {index < step ? (
                    <Check className="size-2 sm:size-2.5" />
                  ) : (
                    index + 1
                  )}
                </div>
                <span
                  className={`hidden text-[10px] font-medium sm:block sm:text-[11px] ${
                    index === step ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {label}
                </span>
                {index < steps.length - 1 && (
                  <div
                    className={`h-px w-4 sm:w-6 ${
                      index < step ? "bg-primary" : "bg-border"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="w-24 sm:w-28 shrink-0 flex justify-end">
          <Button
            variant="hero"
            size="sm"
            className="h-7 px-2 text-[11px] sm:h-8 sm:px-3 sm:text-xs shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5"
            asChild
          >
            <Link
              href={
                turfId
                  ? `/admin/dashboard/turfs/${turfId}`
                  : "/admin/dashboard/turfs"
              }
              aria-label="Back"
            >
              <ChevronLeft className="mr-0.5 size-3 sm:mr-1" />
              <span className="hidden sm:inline">Back</span>
            </Link>
          </Button>
        </div>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!submitIntent.current || step !== 2) return;
          submitIntent.current = false;
          void form.handleSubmit();
        }}
      >
        <Card className="surface-card overflow-hidden">
          <CardContent className="p-0">
            <div className="space-y-2 p-3 sm:space-y-3 sm:p-4">
              {/* ---------- Step 0: Two-column equal height ---------- */}
              {step === 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4 items-stretch">
                  {/* LEFT: Turf details */}
                  <section className="flex h-full flex-col rounded-lg border border-border/60 bg-muted/20 p-3 sm:p-4">
                    <div className="mb-2 flex items-center gap-1.5">
                      <div className="rounded-md bg-primary/10 p-1 text-primary">
                        <Plus className="size-3" />
                      </div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Turf details
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col gap-2.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="col-span-2">
                          {field("name", "Turf name")}
                        </div>

                        <div className="col-span-2">
                          <form.Field
                            name="playingFormat"
                            validators={{
                              onChange: turfZodSchema.shape.playingFormat,
                            }}
                          >
                            {(control) => (
                              <div className="space-y-1">
                                <Label
                                  htmlFor={control.name}
                                  className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold"
                                >
                                  Playing format <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                  id={control.name}
                                  value={control.state.value}
                                  onChange={(event) =>
                                    control.handleChange(event.target.value)
                                  }
                                  placeholder="5-a-side, 7-a-side, 9-a-side, 11-a-side"
                                  aria-invalid={
                                    !!control.state.meta.errors.length
                                  }
                                  className="h-9 text-sm"
                                />
                                {control.state.meta.errors.length > 0 && (
                                  <p className="text-[10px] text-destructive">
                                    {formatFieldErrors(
                                      control.state.meta.errors,
                                    )}
                                  </p>
                                )}
                              </div>
                            )}
                          </form.Field>
                        </div>

                        <div className="min-w-0">
                          <form.Field
                            name="categoryId"
                            validators={{
                              onChange: turfZodSchema.shape.categoryId,
                            }}
                          >
                            {(control) => (
                              <div className="space-y-1">
                                <Label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                                  Sport <span className="text-destructive">*</span>
                                </Label>
                                <Select
                                  value={
                                    selectedCategoryId ||
                                    (turfId ? editCategoryId : "") ||
                                    control.state.value
                                  }
                                  onValueChange={(value) => {
                                    setSelectedCategoryId(value);
                                    control.handleChange(value);
                                  }}
                                  disabled={categoriesLoading}
                                >
                                  <SelectTrigger
                                    className="h-9 text-sm"
                                    aria-invalid={
                                      !!control.state.meta.errors.length
                                    }
                                  >
                                    <SelectValue placeholder="Choose a sport" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {categoryOptions.map((category) => (
                                      <SelectItem
                                        key={category.value}
                                        value={category.value}
                                      >
                                        {category.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                {control.state.meta.errors.length > 0 && (
                                  <p className="text-[10px] text-destructive">
                                    {formatFieldErrors(
                                      control.state.meta.errors,
                                    )}
                                  </p>
                                )}
                              </div>
                            )}
                          </form.Field>
                        </div>

                        <div className="min-w-0 space-y-1">
                          <form.Field
                            name="timezone"
                            validators={{
                              onChange: turfZodSchema.shape.timezone,
                            }}
                          >
                            {(control) => (
                              <div className="space-y-1">
                                <Label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                                  Timezone <span className="text-destructive">*</span>
                                </Label>
                                <Select
                                  value={control.state.value}
                                  onValueChange={control.handleChange}
                                >
                                  <SelectTrigger className="h-9 text-sm">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {timezoneOptions.map((option) => (
                                      <SelectItem
                                        key={option.value}
                                        value={option.value}
                                      >
                                        {option.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            )}
                          </form.Field>
                        </div>

                        <div className="space-y-1">
                          {field(
                            "defaultSlotDuration",
                            "Slot duration (min)",
                            "number",
                          )}
                        </div>

                        <div className="space-y-1">
                          {field(
                            "defaultSlotPrice",
                            "Default slot price (৳)",
                            "number",
                          )}
                        </div>

                        <div className="space-y-1">
                          {field("openingTime", "Open at", "time")}
                        </div>

                        <div className="space-y-1">
                          {field("closingTime", "Close at", "time")}
                        </div>

                        <form.Subscribe
                          selector={(state) =>
                            [
                              state.values.openingTime,
                              state.values.closingTime,
                            ] as const
                          }
                        >
                          {([openingTime, closingTime]) =>
                            openingTime &&
                            closingTime &&
                            timeToMinutes(closingTime) ===
                              timeToMinutes(openingTime) ? (
                              <p className="col-span-2 text-[10px] text-destructive">
                                Closing time must be later than opening time.
                              </p>
                            ) : null
                          }
                        </form.Subscribe>

                          <div className="col-span-2 space-y-1">
                            <Label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                              Established since <span className="text-destructive">*</span>
                            </Label>
                            <div className="grid grid-cols-2 gap-2">
                              <form.Field
                                name="establishedSinceMonth"
                                validators={{
                                  onChange:
                                    turfZodSchema.shape.establishedSinceMonth,
                                }}
                              >
                                {(control) => (
                                  <div className="space-y-1">
                                    <Select
                                      value={control.state.value}
                                      onValueChange={control.handleChange}
                                    >
                                      <SelectTrigger
                                        aria-label="Established since month"
                                        className="h-9 text-sm"
                                        aria-invalid={
                                          !!control.state.meta.errors.length
                                        }
                                      >
                                        <SelectValue placeholder="Month" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {establishedSinceMonths.map((month) => (
                                          <SelectItem
                                            key={month.value}
                                            value={month.value}
                                          >
                                            {month.label}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                    {control.state.meta.errors.length > 0 && (
                                      <p className="text-[10px] text-destructive">
                                        {formatFieldErrors(control.state.meta.errors)}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </form.Field>
                              <form.Field
                                name="establishedSinceYear"
                                validators={{
                                  onChange:
                                    turfZodSchema.shape.establishedSinceYear,
                                }}
                              >
                                {(control) => (
                                  <div className="space-y-1">
                                    <Select
                                      value={control.state.value}
                                      onValueChange={control.handleChange}
                                    >
                                      <SelectTrigger
                                        aria-label="Established since year"
                                        className="h-9 text-sm"
                                        aria-invalid={
                                          !!control.state.meta.errors.length
                                        }
                                      >
                                        <SelectValue placeholder="Year" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {establishedSinceYears.map((year) => (
                                          <SelectItem key={year} value={year}>
                                            {year}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                    {control.state.meta.errors.length > 0 && (
                                      <p className="text-[10px] text-destructive">
                                        {formatFieldErrors(control.state.meta.errors)}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </form.Field>
                            </div>
                          </div>

                        <div className="col-span-2">{descriptionField}</div>

                        {/* Advance payment */}
                        <div className="col-span-2 rounded-md border border-border/60 bg-background/40 p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <Label
                              htmlFor="allow-advance-payment"
                              className="cursor-pointer text-xs font-medium"
                            >
                              Allow advance payment
                            </Label>
                            <Switch
                              id="allow-advance-payment"
                              checked={allowAdvancePayment}
                              onCheckedChange={(checked) => {
                                setAllowAdvancePayment(checked);
                                if (!checked) setAdvancePaymentError("");
                              }}
                            />
                          </div>

                          {allowAdvancePayment && (
                            <div className="mt-2 space-y-2">
                              <div className="space-y-1">
                                <Label className="text-[10px] font-medium text-muted-foreground">
                                  Advance amount (৳) <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                  type="number"
                                  value={advancePaymentAmount}
                                  onChange={(event) => {
                                    const val = event.target.value;
                                    setAdvancePaymentAmount(val);
                                    const defaultSlotPriceVal = Number(
                                      form.state.values.defaultSlotPrice,
                                    );
                                    const amountVal = Number(val) || 0;
                                    if (
                                      allowAdvancePayment &&
                                      defaultSlotPriceVal > 0 &&
                                      amountVal > defaultSlotPriceVal
                                    ) {
                                      setAdvancePaymentError(
                                        "Advance payment amount cannot be greater than default slot price",
                                      );
                                    } else if (
                                      allowAdvancePayment &&
                                      defaultSlotPriceVal > 0 &&
                                      !amountVal
                                    ) {
                                      setAdvancePaymentError(
                                        "Advance payment amount is required",
                                      );
                                    } else {
                                      setAdvancePaymentError("");
                                    }
                                  }}
                                  className="h-8 text-sm"
                                />
                                {advancePaymentError && (
                                  <p className="text-[10px] text-destructive">
                                    {advancePaymentError}
                                  </p>
                                )}
                              </div>

                              <p className="text-[10px] font-medium text-muted-foreground">
                                Payment method and phone number <span className="text-destructive">*</span>
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                {paymentOptions.map((opt) => {
                                  const isSelected = paymentRows.some(
                                    (row) => row.method === opt.id,
                                  );
                                  return (
                                    <button
                                      type="button"
                                      key={opt.id}
                                      className="flex cursor-pointer items-center transition-all duration-200"
                                      onClick={() => {
                                        if (isSelected) {
                                          setPaymentRows((rows) =>
                                            rows.filter(
                                              (row) =>
                                                row.method !== opt.id,
                                            ),
                                          );
                                          setPaymentMobileErrors((errors) => {
                                            const idx = paymentRows.findIndex(
                                              (row) => row.method === opt.id,
                                            );
                                            return errors.filter(
                                              (_, i) => i !== idx,
                                            );
                                          });
                                        } else if (paymentRows.length < 3) {
                                          setPaymentRows((rows) => [
                                            ...rows,
                                            { method: opt.id, number: "" },
                                          ]);
                                          setPaymentMobileErrors((errors) => [
                                            ...errors,
                                            "",
                                          ]);
                                        }
                                      }}
                                    >
                                      <img
                                        src={opt.icon}
                                        alt={opt.name}
                                        className={`h-8 w-18 shrink-0 rounded-md bg-white transition-all duration-200 ${
                                          isSelected
                                            ? "scale-105 drop-shadow-[0_0_8px_rgba(128,0,255,0.5)]"
                                            : "hover:scale-105"
                                        }`}
                                      />
                                    </button>
                                  );
                                })}
                                {paymentRows.length >= 3 && (
                                  <span className="text-[10px] text-muted-foreground">
                                    Max 3
                                  </span>
                                )}
                              </div>

                              {paymentRows.map((row, index) => {
                                const opt = paymentOptions.find(
                                  (o) => o.id === row.method,
                                );
                                if (!opt) return null;
                                const error = paymentMobileErrors[index];
                                return (
                                  <div key={opt.id}>
                                    <div className="relative">
                                      <div className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground">
                                        <Phone className="size-3" />
                                      </div>
                                      <Input
                                        type="tel"
                                        inputMode="tel"
                                        placeholder={`01XXXXXXXXX (${opt.name})`}
                                        value={row.number}
                                        onChange={(event) => {
                                          const val = event.target.value;
                                          setPaymentRows((rows) =>
                                            rows.map((r, i) =>
                                              i === index
                                                ? { ...r, number: val }
                                                : r,
                                            ),
                                          );
                                          setPaymentMobileErrors((errors) =>
                                            errors.map((e, i) =>
                                              i === index
                                                ? validateBangladeshiMobile(
                                                    val,
                                                  ) ?? ""
                                                : e,
                                            ),
                                          );
                                        }}
                                        aria-invalid={!!error}
                                        className="h-8 pl-7 pr-8 text-sm"
                                      />
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="absolute right-0.5 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground hover:text-destructive"
                                        onClick={() => {
                                          setPaymentRows((rows) =>
                                            rows.filter(
                                              (_, i) => i !== index,
                                            ),
                                          );
                                          setPaymentMobileErrors((errors) =>
                                            errors.filter(
                                              (_, i) => i !== index,
                                            ),
                                          );
                                        }}
                                        aria-label={`Remove ${opt.name}`}
                                      >
                                        <X className="size-3.5" />
                                      </Button>
                                    </div>
                                    {error && (
                                      <p className="mt-0.5 pl-7 text-[10px] text-destructive">
                                        {error}
                                      </p>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* RIGHT: Location */}
                  <section className="flex h-full flex-col rounded-lg border border-border/60 bg-muted/20 p-3 sm:p-4">
                    <div className="mb-2 flex items-center gap-1.5">
                      <div className="rounded-md bg-primary/10 p-1 text-primary">
                        <MapPin className="size-3" />
                      </div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Location
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col gap-2.5">
                      {/* Region cascade (2-col, compact) */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <form.Field name="divisionId" validators={{ onChange: turfZodSchema.shape.divisionId }}>
                          {(control) => (
                            <div className="space-y-1">
                              <Label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                                Division <span className="text-destructive">*</span>
                              </Label>
                              <Select
                                value={selectedDivisionId}
                                onValueChange={(val) => {
                                  setSelectedDivisionId(val);
                                  setSelectedDistrictId("");
                                  setSelectedThanaId("");
                                  setSelectedAreaId("");
                                  form.setFieldValue("divisionId", val);
                                  form.setFieldValue("districtId", "");
                                  form.setFieldValue("thanaId", "");
                                  form.setFieldValue("areaId", "");
                                  control.handleChange(val);
                                }}
                                disabled={categoriesLoading}
                              >
                                <SelectTrigger className="h-9 text-sm" aria-invalid={!!control.state.meta.errors.length}>
                                  <SelectValue placeholder="Select division" />
                                </SelectTrigger>
                                <SelectContent>
                                  {divisions.map((division) => (
                                    <SelectItem key={division.id} value={division.id}>
                                      {division.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {control.state.meta.errors.length > 0 && (
                                <p className="text-[10px] text-destructive">{formatFieldErrors(control.state.meta.errors)}</p>
                              )}
                            </div>
                          )}
                        </form.Field>

                        <form.Field name="districtId" validators={{ onChange: turfZodSchema.shape.districtId }}>
                          {(control) => (
                            <div className="space-y-1">
                              <Label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                                District <span className="text-destructive">*</span>
                              </Label>
                              <Select
                                value={selectedDistrictId}
                                onValueChange={(val) => {
                                  setSelectedDistrictId(val);
                                  setSelectedThanaId("");
                                  setSelectedAreaId("");
                                  form.setFieldValue("districtId", val);
                                  form.setFieldValue("thanaId", "");
                                  form.setFieldValue("areaId", "");
                                  control.handleChange(val);
                                }}
                                disabled={!selectedDivisionId || districtsLoading}
                              >
                                <SelectTrigger className="h-9 text-sm" aria-invalid={!!control.state.meta.errors.length}>
                                  <SelectValue placeholder="Select district" />
                                </SelectTrigger>
                                <SelectContent>
                                  {districts.map((district) => (
                                    <SelectItem key={district.id} value={district.id}>
                                      {district.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {control.state.meta.errors.length > 0 && (
                                <p className="text-[10px] text-destructive">{formatFieldErrors(control.state.meta.errors)}</p>
                              )}
                            </div>
                          )}
                        </form.Field>

                        <form.Field name="thanaId" validators={{ onChange: turfZodSchema.shape.thanaId }}>
                          {(control) => (
                            <div className="space-y-1">
                              <Label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                                Thana / Upazila <span className="text-destructive">*</span>
                              </Label>
                              <Select
                                value={selectedThanaId}
                                onValueChange={(val) => {
                                  setSelectedThanaId(val);
                                  setSelectedAreaId("");
                                  form.setFieldValue("thanaId", val);
                                  form.setFieldValue("areaId", "");
                                  control.handleChange(val);
                                }}
                                disabled={!selectedDistrictId || thanasLoading}
                              >
                                <SelectTrigger className="h-9 text-sm" aria-invalid={!!control.state.meta.errors.length}>
                                  <SelectValue placeholder="Select thana" />
                                </SelectTrigger>
                                <SelectContent>
                                  {thanas.map((thana) => (
                                    <SelectItem key={thana.id} value={thana.id}>
                                      {thana.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {control.state.meta.errors.length > 0 && (
                                <p className="text-[10px] text-destructive">{formatFieldErrors(control.state.meta.errors)}</p>
                              )}
                            </div>
                          )}
                        </form.Field>

                        <form.Field name="areaId" validators={{ onChange: turfZodSchema.shape.areaId }}>
                          {(control) => (
                            <div className="space-y-1">
                              <Label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                                Area <span className="text-destructive">*</span>
                              </Label>
                              <Select
                                value={selectedAreaId}
                                onValueChange={(val) => {
                                  setSelectedAreaId(val);
                                  form.setFieldValue("areaId", val);
                                  control.handleChange(val);
                                }}
                                disabled={!selectedThanaId || areasLoading}
                              >
                                <SelectTrigger className="h-9 text-sm" aria-invalid={!!control.state.meta.errors.length}>
                                  <SelectValue placeholder="Select area" />
                                </SelectTrigger>
                                <SelectContent>
                                  {areas.map((area) => (
                                    <SelectItem key={area.id} value={area.id}>
                                      {area.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {control.state.meta.errors.length > 0 && (
                                <p className="text-[10px] text-destructive">{formatFieldErrors(control.state.meta.errors)}</p>
                              )}
                            </div>
                          )}
                        </form.Field>
                      </div>

                      {/* Full address (read-only) */}
                      <form.Field
                        name="address"
                        validators={{ onChange: turfZodSchema.shape.address }}
                      >
                        {(control) => (
                          <div className="space-y-1">
                            <Label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                              Full address <span className="text-destructive">*</span>
                            </Label>
                            <Input
                              value={fullAddress}
                              readOnly
                              aria-label="Full address"
                              className="h-9 bg-background/50 text-sm"
                              aria-invalid={!!control.state.meta.errors.length}
                            />
                            {control.state.meta.errors.length > 0 && (
                              <p className="text-[10px] text-destructive">
                                {formatFieldErrors(control.state.meta.errors)}
                              </p>
                            )}
                          </div>
                        )}
                      </form.Field>

                      {/* Search + My location button */}
                      <div className="flex items-center gap-2">
                        <LocationSearch
                          value={location}
                          onChange={handleLocationChange}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-9 shrink-0 px-3 text-xs"
                          onClick={() => void handleUseMyLocation()}
                          disabled={locating}
                        >
                          {locating ? (
                            <Loader2 className="mr-1 size-3.5 animate-spin" />
                          ) : (
                            <LocateFixed className="mr-1 size-3.5" />
                          )}
                          My location
                        </Button>
                      </div>

                      {/* Full width map */}
                      <div className="min-h-[240px] w-full overflow-hidden rounded-md border border-border/50">
                        <LocationPicker
                          value={location}
                          onChange={handleLocationChange}
                        />
                      </div>

                      {/* Coordinates + city/district in 2×2 grid */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <form.Field
                          name="latitude"
                          validators={{ onChange: turfZodSchema.shape.latitude }}
                        >
                          {(control) => (
                            <div className="space-y-1">
                              <Label
                                htmlFor="latitude"
                                className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold"
                              >
                                Latitude <span className="text-destructive">*</span>
                              </Label>
                              <Input
                                id="latitude"
                                value={control.state.value}
                                onChange={(event) => control.handleChange(event.target.value)}
                                onBlur={() => void handleCoordinateBlur()}
                                placeholder="e.g. 23.8103"
                                className="h-9 text-sm"
                                aria-invalid={!!control.state.meta.errors.length}
                              />
                              {control.state.meta.errors.length > 0 && (
                                <p className="text-[10px] text-destructive">
                                  {formatFieldErrors(control.state.meta.errors)}
                                </p>
                              )}
                            </div>
                          )}
                        </form.Field>

                        <form.Field
                          name="longitude"
                          validators={{ onChange: turfZodSchema.shape.longitude }}
                        >
                          {(control) => (
                            <div className="space-y-1">
                              <Label
                                htmlFor="longitude"
                                className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold"
                              >
                                Longitude <span className="text-destructive">*</span>
                              </Label>
                              <Input
                                id="longitude"
                                value={control.state.value}
                                onChange={(event) => control.handleChange(event.target.value)}
                                onBlur={() => void handleCoordinateBlur()}
                                placeholder="e.g. 90.4125"
                                className="h-9 text-sm"
                                aria-invalid={!!control.state.meta.errors.length}
                              />
                              {control.state.meta.errors.length > 0 && (
                                <p className="text-[10px] text-destructive">
                                  {formatFieldErrors(control.state.meta.errors)}
                                </p>
                              )}
                            </div>
                          )}
                        </form.Field>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {/* Step 1 */}
              {step === 1 && (
                <div className="space-y-2 sm:space-y-3">
                  <div className="flex items-center gap-1.5 mb-1">
                    <div className="p-1 rounded-lg bg-emerald-500/10 text-emerald-600">
                      <ShieldCheck className="size-3" />
                    </div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                      Facilities
                    </p>
                  </div>
                  {facilitiesLoading ? (
                    <p className="text-[11px] text-muted-foreground">
                      Loading facilities...
                    </p>
                  ) : facilities.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">
                      No facilities have been created yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {facilities.map((facility) => {
                        const checked = selectedFacilities.includes(
                          facility.id,
                        );
                        return (
                          <span
                            key={facility.id}
                            className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                              checked
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border/50 text-foreground hover:border-primary/50"
                            }`}
                            onClick={() => {
                              if (checked) {
                                setSelectedFacilities((prev) =>
                                  prev.filter((id) => id !== facility.id),
                                );
                              } else {
                                setSelectedFacilities((prev) => [
                                  ...prev,
                                  facility.id,
                                ]);
                              }
                            }}
                          >
                            {facility.name}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Step 2 */}
              {step === 2 && (
                <div className="space-y-2 sm:space-y-3">
                  <label
                    htmlFor="turf-images"
                    className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed px-4 py-3 sm:py-4 transition-colors hover:border-primary/50 hover:bg-primary/5"
                  >
                    <div className="flex size-5 items-center justify-center rounded-full bg-primary/10 sm:size-6">
                      <Plus className="size-3 text-primary sm:size-3.5" />
                    </div>
                    <span className="text-xs font-medium">
                      Choose {turfId ? "additional" : "turf"} images
                      {!turfId && <span className="text-destructive"> *</span>}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      Up to 10 images · JPG, PNG, or WebP
                    </span>
                  </label>
                  <Input
                    id="turf-images"
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={(event) => {
                      const files = Array.from(event.target.files ?? []);
                      const remainingSlots = 10 - images.length;
                      const selected = files.slice(0, remainingSlots);
                      setImages((current) => [
                        ...current,
                        ...selected.map((file) => ({
                          file,
                          preview: URL.createObjectURL(file),
                        })),
                      ]);
                      event.target.value = "";
                    }}
                  />

                  {existingImages.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                        Current images
                      </p>
                      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
                        {existingImages.map((image) => (
                          <div
                            key={image.id}
                            className="group relative overflow-hidden rounded-md border"
                          >
                            <img
                              src={image.url}
                              alt="Current turf"
                              className="aspect-square w-full object-cover"
                            />
                            <Button
                              type="button"
                              size="icon"
                              variant="destructive"
                              className="absolute right-1 top-1 h-8 w-8 opacity-0 transition-opacity group-hover:opacity-100"
                              onClick={() => {
                                setExistingImages((current) =>
                                  current.filter(
                                    ({ id }) => id !== image.id,
                                  ),
                                );
                                setRemovedImageIds((current) =>
                                  current.includes(image.id)
                                    ? current
                                    : [...current, image.id],
                                );
                              }}
                              aria-label="Remove current image"
                            >
                              <X className="size-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {images.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                        New images ({images.length})
                      </p>
                      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
                        {images.map(({ file, preview }, index) => (
                          <div
                            key={`${file.name}-${index}`}
                            className="group relative overflow-hidden rounded-md border"
                          >
                            <img
                              src={preview}
                              alt={`Turf image ${index + 1}`}
                              className="aspect-square w-full object-cover"
                            />
                            <Button
                              type="button"
                              size="icon"
                              variant="destructive"
                              className="absolute right-1 top-1 h-8 w-8 opacity-0 transition-opacity group-hover:opacity-100"
                              onClick={() => {
                                URL.revokeObjectURL(preview);
                                setImages((current) =>
                                  current.filter((_, i) => i !== index),
                                );
                              }}
                              aria-label="Remove image"
                            >
                              <X className="size-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {!turfId && images.length === 0 && (
                    <p className="text-center text-[11px] text-muted-foreground">
                      Add at least one clear image of the playing area.
                    </p>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Navigation buttons */}
        <form.Subscribe
          selector={(state) => [state.values, state.isSubmitting] as const}
        >
          {([values, isSubmitting]) => (
            <div className="mt-2 flex flex-col gap-2 sm:mt-3 sm:flex-row sm:justify-between sm:gap-3">
              <Button
                type="button"
                variant="glass"
                size="sm"
                className="h-8 px-3 text-xs border-border/70 shadow-sm transition-transform hover:-translate-y-0.5"
                onClick={() =>
                  step === 0
                    ? router.push(
                        turfId
                          ? `/admin/dashboard/turfs/${turfId}`
                          : "/admin/dashboard/turfs",
                      )
                    : setStep((current) => current - 1)
                }
              >
                {step === 0 ? (
                  "Cancel"
                ) : (
                  <>
                    <ChevronLeft className="mr-1 size-3" />
                    Back
                  </>
                )}
              </Button>

              {step < 2 ? (
                <Button
                  type="button"
                  variant="hero"
                  size="sm"
                  className="h-8 px-3 text-xs shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5"
                  onClick={() => {
                    void form.validateAllFields("change");
                    const paymentResult = turfPaymentZodSchema.safeParse({
                      enabled: allowAdvancePayment,
                      amount: advancePaymentAmount,
                      defaultSlotPrice: values.defaultSlotPrice,
                      paymentRows,
                    });
                    if (!validLocation(values) || !paymentResult.success) {
                      setStep(0);
                      return;
                    }
                    setStep((current) => current + 1);
                  }}
                >
                  Continue
                  <ChevronRight className="ml-1 size-3" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  variant="hero"
                  size="sm"
                  className="h-8 min-w-28 px-3 text-xs shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5"
                  onClick={() => {
                    void form.validateAllFields("change");
                    const paymentResult = turfPaymentZodSchema.safeParse({
                      enabled: allowAdvancePayment,
                      amount: advancePaymentAmount,
                      defaultSlotPrice: values.defaultSlotPrice,
                      paymentRows,
                    });
                    if (!validLocation(values) || !paymentResult.success) {
                      setStep(0);
                      submitIntent.current = false;
                      return;
                    }
                    if (!turfId && images.length === 0) {
                      toast.error("At least one turf image is required");
                      submitIntent.current = false;
                      return;
                    }
                    submitIntent.current = true;
                  }}
                  disabled={saving || isSubmitting}
                >
                  {saving || isSubmitting ? (
                    <Loader2 className="mr-1 size-3 animate-spin" />
                  ) : null}
                  {saving || isSubmitting
                    ? "Saving..."
                    : turfId
                      ? "Save changes"
                      : "Submit"}
                </Button>
              )}
            </div>
          )}
        </form.Subscribe>
      </form>
    </section>
  );
}

export default function AdminNewTurfPage() {
  return <AdminTurfFormPage />;
}