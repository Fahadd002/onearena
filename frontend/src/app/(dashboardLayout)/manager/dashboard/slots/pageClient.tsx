"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { TableEmptyState, TableLoadingState } from "@/components/common/TableStates";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";

type ManagerOverview = {
  assignedTurfs: Array<{ id: string; name: string; permissions: string[] }>;
};
type TurfSlot = {
  id: string;
  slotDate: string;
  startMinute: number;
  endMinute: number;
  price: string | number;
  active: boolean;
  slotStatus: string;
};

function slotEndpoint(turfId: string) {
  return API_ENDPOINTS.marketplace.managerTurfSlots.replace(":turfId", turfId);
}

export default function SlotsPageClient() {
  const queryClient = useQueryClient();
  const [turfId, setTurfId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  const overviewQuery = useQuery({
    queryKey: ["manager-overview"],
    queryFn: async () =>
      (await httpClient.get<ManagerOverview>(API_ENDPOINTS.marketplace.managerDashboard)).data,
  });
  const slotTurfs = useMemo(
    () => (overviewQuery.data?.assignedTurfs ?? []).filter((turf) => turf.permissions.includes("SLOT_MANAGE")),
    [overviewQuery.data],
  );
  useEffect(() => {
    if (!turfId && slotTurfs.length) setTurfId(slotTurfs[0].id);
  }, [slotTurfs, turfId]);

  const slotsQuery = useQuery({
    queryKey: ["manager-slots", turfId, date],
    enabled: Boolean(turfId && date),
    queryFn: async () =>
      (await httpClient.get<TurfSlot[]>(slotEndpoint(turfId), { params: { date } })).data,
  });

  const updateMutation = useMutation({
    mutationFn: async (change: { slotId: string; active?: boolean; price?: number }) =>
      httpClient.patch(
        API_ENDPOINTS.marketplace.managerSlot.replace(":slotId", change.slotId),
        { active: change.active, price: change.price },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["manager-slots", turfId, date] });
      toast.success("Slot updated");
    },
    onError: () => toast.error("Could not update this slot. Please retry."),
  });

  const slots = slotsQuery.data ?? [];
  return (
    <section className="dashboard-section space-y-8">
      <div>
        <h1 className="dashboard-title">Slot management</h1>
        <p className="mt-3 text-muted-foreground">Update availability and price for assigned turf slots.</p>
      </div>
      <Card className="dashboard-panel">
        <CardHeader><CardTitle>Filter slots</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-sm font-medium">Turf</span>
            <select
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={turfId}
              onChange={(event) => setTurfId(event.target.value)}
              disabled={overviewQuery.isLoading}
            >
              <option value="">Select a turf</option>
              {slotTurfs.map((turf) => <option key={turf.id} value={turf.id}>{turf.name}</option>)}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="text-sm font-medium">Date</span>
            <DatePicker value={date} onChange={setDate} />
          </label>
        </CardContent>
      </Card>
      <Card className="dashboard-panel">
        <CardHeader><CardTitle>Slots</CardTitle></CardHeader>
        <CardContent>
          {overviewQuery.isError || slotsQuery.isError ? (
            <p role="alert" className="py-8 text-center text-sm text-destructive">Could not load slots. Please retry.</p>
          ) : overviewQuery.isLoading || slotsQuery.isLoading ? (
            <TableLoadingState message="Loading slots…" />
          ) : !slotTurfs.length ? (
            <TableEmptyState message="No slot management access" description="Ask the turf owner to grant SLOT_MANAGE permission." />
          ) : slots.length === 0 ? (
            <TableEmptyState message="No slots found" description="There are no generated slots for this turf and date." />
          ) : (
            <div className="space-y-3">
              {slots.map((slot) => (
                <div key={slot.id} className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium">{slot.startMinute}–{slot.endMinute}</p>
                    <p className="text-xs text-muted-foreground">{slot.slotStatus} · {slot.active ? "Available" : "Inactive"}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      aria-label="Slot price"
                      type="number"
                      min="0"
                      step="0.01"
                      className="w-32"
                      value={priceDrafts[slot.id] ?? String(slot.price)}
                      onChange={(event) => setPriceDrafts((drafts) => ({ ...drafts, [slot.id]: event.target.value }))}
                    />
                    <Button
                      variant="outline"
                      disabled={updateMutation.isPending || !priceDrafts[slot.id] || Number(priceDrafts[slot.id]) === Number(slot.price)}
                      onClick={() => updateMutation.mutate({ slotId: slot.id, price: Number(priceDrafts[slot.id]) })}
                    >Save price</Button>
                    <Button
                      variant={slot.active ? "secondary" : "default"}
                      disabled={updateMutation.isPending || slot.slotStatus === "BOOKED"}
                      onClick={() => updateMutation.mutate({ slotId: slot.id, active: !slot.active })}
                    >{slot.active ? "Deactivate" : "Activate"}</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
