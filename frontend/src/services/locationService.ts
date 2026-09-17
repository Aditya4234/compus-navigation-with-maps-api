import { locationsAPI } from "@/lib/api";

/** Location row as returned by the backend (subset used by field tooling). */
export type FieldLocation = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  category: string;
  description?: string | null;
  building_id?: number | null;
  floor_id?: number | null;
  room_id?: number | null;
  accuracy_meters?: number | null;
  altitude?: number | null;
  source?: string;
  captured_at?: string | null;
  verification_status: string;
  verified_at?: string | null;
  verified_by?: number | null;
  captured_by?: number | null;
  is_active?: boolean;
};
export const locationService = {
  list: (params?: { category?: string; building_id?: number; floor_id?: number; verification_status?: string; source?: string; skip?: number; limit?: number }) => locationsAPI.list(params).then(r=>r.data),
  get: (id:number) => locationsAPI.get(id).then(r=>r.data),
  search: (q:string, params?: { category?: string; building_id?: number; floor_id?: number; verification_status?: string }) => locationsAPI.search(q, params).then(r=>r.data),
  nearby: (lat:number,lng:number,radius?:number) => locationsAPI.nearby(lat,lng,radius).then(r=>r.data),
  nearest: (lat:number,lng:number,params?: { radius?: number; limit?: number; category?: string; verification_status?: string }) => locationsAPI.nearest(lat,lng,params).then(r=>r.data),
  capture: (data: { name: string; latitude: number; longitude: number; accuracy_meters?: number | null; altitude?: number | null; source?: string; category?: string; building_id?: number; floor_id?: number; room_id?: number; description?: string }) => locationsAPI.capture(data).then(r=>r.data),
  verify: (id:number, verification_status: "UNVERIFIED" | "FIELD_CAPTURED" | "REVIEWED" | "VERIFIED") => locationsAPI.verify(id, verification_status).then(r=>r.data),
};
