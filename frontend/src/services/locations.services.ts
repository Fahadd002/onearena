import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";

export type LocationOption = {
  id: string;
  name: string;
  code?: string | null;
  bnName?: string | null;
  slug?: string | null;
};

export async function getDivisions(): Promise<LocationOption[]> {
  const result = await httpClient.get<LocationOption[]>(
    API_ENDPOINTS.locations.divisions,
  );
  return result.data;
}

export async function getDistricts(divisionId?: string): Promise<LocationOption[]> {
  const result = await httpClient.get<LocationOption[]>(
    API_ENDPOINTS.locations.districts,
    { params: { divisionId } },
  );
  return result.data;
}

export async function getThanas(districtId?: string): Promise<LocationOption[]> {
  const result = await httpClient.get<LocationOption[]>(
    API_ENDPOINTS.locations.thanas,
    { params: { districtId } },
  );
  return result.data;
}

export async function getAreas(thanaId?: string): Promise<LocationOption[]> {
  const result = await httpClient.get<LocationOption[]>(
    API_ENDPOINTS.locations.areas,
    { params: { thanaId } },
  );
  return result.data;
}
