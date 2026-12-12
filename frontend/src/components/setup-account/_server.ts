import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import type { DropdownOption } from "@/types/dropdown";

export type TurfOption = { id: string; name: string };

export type AccountsSubGroup = { accountsSubGroupId: string; name: string };
export type AccountsControl = { accountsControlId: string; name: string };
export type AccountsSubsidiary = { accountsSubsidiaryId: string; name: string };

export type CreateSubGroupPayload = {
  turfId: string | undefined;
  accountsGroupId: string;
  name: string;
  code: string;
};

export type CreateControlPayload = {
  turfId: string | undefined;
  accountsSubGroupId: string;
  name: string;
  code: string;
};

export type CreateSubsidiaryPayload = {
  turfId: string | undefined;
  accountsControlId: string;
  name: string;
  code: string;
};

export type CreateAccountPayload = {
  accountsSubsidiaryId: string;
  name: string;
  openingBalance: number;
  turfId: string | undefined;
  categorizationId: number | null;
};

function extractList<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object" && Array.isArray((value as { data?: unknown }).data)) {
    return (value as { data: T[] }).data;
  }
  return [];
}

function extractOne<T>(value: unknown): T {
  if (value && typeof value === "object" && "data" in (value as Record<string, unknown>)) {
    return (value as { data: T }).data;
  }
  return value as T;
}

export async function getOwnerTurfs(): Promise<TurfOption[]> {
  const res = await httpClient.get<TurfOption[]>(API_ENDPOINTS.marketplace.ownerTurfs);
  return extractList<TurfOption>(res.data);
}

export async function getGroupDropdown(turfId: string | undefined): Promise<DropdownOption[]> {
  const res = await httpClient.get<DropdownOption[]>(API_ENDPOINTS.setupAccount.groupsDropdown, {
    params: { ...(turfId ? { turfId } : {}) },
  });
  return extractList<DropdownOption>(res.data);
}

export async function getCategorizationDropdown(
  turfId: string | undefined,
  accountsGroupId: string,
): Promise<DropdownOption[]> {
  const res = await httpClient.get<DropdownOption[]>(API_ENDPOINTS.setupAccount.categorizationDropdown, {
    params: { ...(turfId ? { turfId } : {}), accountsGroupId },
  });
  return extractList<DropdownOption>(res.data);
}

export async function getSubGroupDropdown(
  turfId: string | undefined,
  accountsGroupId: string,
): Promise<DropdownOption[]> {
  const res = await httpClient.get<DropdownOption[]>(API_ENDPOINTS.setupAccount.subGroupsDropdown, {
    params: { ...(turfId ? { turfId } : {}), accountsGroupId },
  });
  return extractList<DropdownOption>(res.data);
}

export async function getNextSubGroupCode(turfId: string | undefined): Promise<string> {
  const res = await httpClient.get<{ code: string }>(API_ENDPOINTS.setupAccount.subGroupsNextCode, {
    params: { ...(turfId ? { turfId } : {}) },
  });
  const data = res.data as unknown as { code?: string; data?: { code?: string } };
  return data?.code ?? data?.data?.code ?? "";
}

export async function getControlDropdown(
  turfId: string | undefined,
  accountsSubGroupId: string,
): Promise<DropdownOption[]> {
  const res = await httpClient.get<DropdownOption[]>(API_ENDPOINTS.setupAccount.controlsDropdown, {
    params: { ...(turfId ? { turfId } : {}), accountsSubGroupId },
  });
  return extractList<DropdownOption>(res.data);
}

export async function getNextControlCode(turfId: string | undefined): Promise<string> {
  const res = await httpClient.get<{ code: string }>(API_ENDPOINTS.setupAccount.controlsNextCode, {
    params: { ...(turfId ? { turfId } : {}) },
  });
  const data = res.data as unknown as { code?: string; data?: { code?: string } };
  return data?.code ?? data?.data?.code ?? "";
}

export async function getSubsidiaryDropdown(
  turfId: string | undefined,
  accountsControlId: string,
): Promise<DropdownOption[]> {
  const res = await httpClient.get<DropdownOption[]>(API_ENDPOINTS.setupAccount.subsidiariesDropdown, {
    params: { ...(turfId ? { turfId } : {}), accountsControlId },
  });
  return extractList<DropdownOption>(res.data);
}

export async function getNextSubsidiaryCode(turfId: string | undefined): Promise<string> {
  const res = await httpClient.get<{ code: string }>(API_ENDPOINTS.setupAccount.subsidiariesNextCode, {
    params: { ...(turfId ? { turfId } : {}) },
  });
  const data = res.data as unknown as { code?: string; data?: { code?: string } };
  return data?.code ?? data?.data?.code ?? "";
}

export async function createSubGroup(payload: CreateSubGroupPayload): Promise<AccountsSubGroup> {
  const res = await httpClient.post<AccountsSubGroup>(API_ENDPOINTS.setupAccount.subGroups, payload);
  return extractOne<AccountsSubGroup>(res.data);
}

export async function createControl(payload: CreateControlPayload): Promise<AccountsControl> {
  const res = await httpClient.post<AccountsControl>(API_ENDPOINTS.setupAccount.controls, payload);
  return extractOne<AccountsControl>(res.data);
}

export async function createSubsidiary(payload: CreateSubsidiaryPayload): Promise<AccountsSubsidiary> {
  const res = await httpClient.post<AccountsSubsidiary>(API_ENDPOINTS.setupAccount.subsidiaries, payload);
  return extractOne<AccountsSubsidiary>(res.data);
}

export type SetupAccountRow = {
  accountsId: string;
  name: string;
  openingBalance: string | number;
  categorizationName?: string | null;
  accountsSubsidiary?: {
    name?: string;
    accountsControl?: {
      name?: string;
      accountsSubGroup?: {
        name?: string;
        accountsGroup?: { name?: string };
      };
    };
  };
};

export type SubGroupRow = {
  accountsSubGroupId: string;
  name: string;
  code: string;
  accountsGroup?: { name?: string };
};

export type ControlRow = {
  accountsControlId: string;
  name: string;
  code: string;
  accountsSubGroup?: { name?: string; accountsGroup?: { name?: string } };
};

export type SubsidiaryRow = {
  accountsSubsidiaryId: string;
  name: string;
  code: string;
  accountsControl?: { name?: string; accountsSubGroup?: { name?: string; accountsGroup?: { name?: string } } };
};

export async function getSubGroups(turfId: string | undefined, accountsGroupId?: string): Promise<SubGroupRow[]> {
  const res = await httpClient.get<SubGroupRow[]>(API_ENDPOINTS.setupAccount.subGroups, {
    params: { ...(turfId ? { turfId } : {}), ...(accountsGroupId ? { accountsGroupId } : {}) },
  });
  return extractList<SubGroupRow>(res.data);
}

export async function getControls(turfId: string | undefined, accountsSubGroupId?: string): Promise<ControlRow[]> {
  const res = await httpClient.get<ControlRow[]>(API_ENDPOINTS.setupAccount.controls, {
    params: { ...(turfId ? { turfId } : {}), ...(accountsSubGroupId ? { accountsSubGroupId } : {}) },
  });
  return extractList<ControlRow>(res.data);
}

export async function getSubsidiaries(turfId: string | undefined, accountsControlId?: string): Promise<SubsidiaryRow[]> {
  const res = await httpClient.get<SubsidiaryRow[]>(API_ENDPOINTS.setupAccount.subsidiaries, {
    params: { ...(turfId ? { turfId } : {}), ...(accountsControlId ? { accountsControlId } : {}) },
  });
  return extractList<SubsidiaryRow>(res.data);
}

export type SetupAccountsPage = {
  data: SetupAccountRow[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

export async function getAccounts(
  turfId: string | undefined,
  params?: { search?: string; accountsGroupId?: string; sortBy?: string; sortOrder?: string; page?: number; limit?: number },
): Promise<SetupAccountsPage> {
  const res = await httpClient.get<SetupAccountRow[]>(API_ENDPOINTS.setupAccount.accounts, {
    params: {
      ...(turfId ? { turfId } : {}),
      ...(params?.search?.trim() ? { search: params.search.trim() } : {}),
      ...(params?.accountsGroupId ? { accountsGroupId: params.accountsGroupId } : {}),
      ...(params?.sortBy ? { sortBy: params.sortBy } : {}),
      ...(params?.sortOrder ? { sortOrder: params.sortOrder } : {}),
      ...(params?.page ? { page: String(params.page) } : {}),
      ...(params?.limit ? { limit: String(params.limit) } : {}),
    },
  });
  const body = res.data as unknown as { data?: SetupAccountRow[]; meta?: SetupAccountsPage["meta"] } | SetupAccountRow[];
  if (Array.isArray(body)) {
    return { data: body, meta: { page: 1, limit: body.length || 10, total: body.length, totalPages: 1 } };
  }
  return {
    data: Array.isArray(body?.data) ? body.data : [],
    meta: body?.meta ?? { page: 1, limit: 10, total: 0, totalPages: 1 },
  };
}

export async function createAccount(payload: CreateAccountPayload) {
  const res = await httpClient.post(API_ENDPOINTS.setupAccount.accounts, payload);
  return extractOne(res.data);
}

export async function updateAccount(id: string, payload: Partial<CreateAccountPayload> & { accountsSubsidiaryId?: string }) {
  const res = await httpClient.patch(`${API_ENDPOINTS.setupAccount.accounts}/${id}`, payload);
  return extractOne(res.data);
}

export async function updateSubGroup(id: string, payload: { accountsGroupId?: string; name?: string }) {
  const res = await httpClient.patch(`${API_ENDPOINTS.setupAccount.subGroups}/${id}`, payload);
  return extractOne(res.data);
}

export async function updateControl(id: string, payload: { accountsSubGroupId?: string; name?: string }) {
  const res = await httpClient.patch(`${API_ENDPOINTS.setupAccount.controls}/${id}`, payload);
  return extractOne(res.data);
}

export async function updateSubsidiary(id: string, payload: { accountsControlId?: string; name?: string }) {
  const res = await httpClient.patch(`${API_ENDPOINTS.setupAccount.subsidiaries}/${id}`, payload);
  return extractOne(res.data);
}


