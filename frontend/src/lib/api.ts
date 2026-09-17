import axios from "axios";

// TASK 5: Use NEXT_PUBLIC_API_URL (e.g. http://localhost:8000) and append /api/v1
// If env already contains /api/v1, keep as-is; if env is relative /api/v1 use directly.
const rawEnv = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").trim();
const API_URL = rawEnv.replace(/\/+$/, "");
const baseURL = API_URL.endsWith("/api/v1") ? API_URL : `${API_URL}/api/v1`;

export const api = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
  timeout: 8000,
  // prevent CORS preflight issues when backend down
  validateStatus: (s) => s < 500,
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
// Global suppress for unhandled Network Error (backend down) -> prevents Next.js overlay
if (typeof window !== "undefined") {
  window.addEventListener("unhandledrejection", (e: PromiseRejectionEvent) => {
    const r: any = e.reason;
    if (r?.message === "Network Error" || r?.code === "ERR_NETWORK" || r?.code === "ECONNABORTED") {
      e.preventDefault();
      console.warn("[api] suppressed unhandled Network Error - backend offline");
    }
  });
}

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    if (!err.response && (err.message === "Network Error" || err.code === "ERR_NETWORK" || err.code === "ECONNABORTED")) {
      err.friendly = "Backend offline";
      if (typeof window !== "undefined") {
        console.warn("[api] Backend unreachable at", baseURL, "- app will work offline");
        // For background checks (auth/me, health) resolve instead of reject to avoid overlay
        if (err.config?.url?.includes("/auth/me") || err.config?.url?.includes("/health")) {
          return Promise.resolve({ data: null, status: 200, statusText: "offline", headers: {}, config: err.config } as any);
        }
        // For all other Network Errors, still reject but mark as handled so global listener suppresses if uncaught
        err._handled = true;
      }
    }
    return Promise.reject(err);
  }
);

// Calibration Types (Phase 11)
type CalibrationPoint = {
  id: number; floor_id: number; identifier: string;
  gps_latitude: number; gps_longitude: number;
  canvas_x: number; canvas_y: number;
  description?: string; source?: string;
  provenance: string; verification_status: string;
  verified_by?: number; verified_at?: string;
  is_active: boolean; created_at?: string;
};

type CalibrationPointCreate = {
  floor_id: number; identifier: string;
  gps_latitude: number; gps_longitude: number;
  canvas_x: number; canvas_y: number;
  description?: string; source?: string;
  provenance?: string; verification_status?: string;
};

type CalibrationStatus = {
  floor_id: number; point_count: number; min_required: number;
  status: string; points: CalibrationPoint[];
  transform_fitted: boolean; residual?: number;
};

export const authAPI = {
  register: (data: any) => api.post("/auth/register", data),
  login: (data: any) => api.post("/auth/login", data),
  me: () => api.get("/auth/me"),
  forgot: (email: string) => api.post("/auth/forgot-password", { email }),
  reset: (token: string, new_password: string) => api.post("/auth/reset-password", { token, new_password }),
  changePassword: (old_password: string, new_password: string) => api.post("/auth/change-password", { old_password, new_password }),
  logoutSecure: () => api.post("/auth/logout-secure"),
  clerkSession: (token: string) => api.post("/auth/clerk/session", { token }),
};

export const locationsAPI = {
  list: (params?: any) => api.get("/locations", { params }),
  listPublic: (params?: any) => api.get("/locations/public", { params }),
  get: (id: number) => api.get(`/locations/${id}`),
  search: (q: string, params?: any) => api.get("/locations/search", { params: { q, ...params } }),
  nearby: (lat: number, lng: number, radius?: number, category?: string) => api.get("/locations/nearby", { params: { latitude: lat, longitude: lng, radius, category } }),
  nearest: (lat: number, lng: number, params?: any) => api.get("/locations/nearest", { params: { latitude: lat, longitude: lng, ...params } }),
  create: (data: any) => api.post("/locations", data),
  capture: (data: any) => api.post("/locations/capture", data),
  verify: (id: number, verification_status: string) => api.post(`/locations/${id}/verify`, { verification_status }),
  update: (id: number, data: any) => api.put(`/locations/${id}`, data),
  delete: (id: number) => api.delete(`/locations/${id}`),
};

export const locationPhotosAPI = {
  list: (locationId?: number) =>
    api.get("/location-photos", { params: locationId ? { location_id: locationId } : {} }),
  upload: (form: FormData) =>
    api.post("/location-photos/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 30000,
    }),
  verify: (id: number, verification_status: string) =>
    api.post(`/location-photos/${id}/verify`, { verification_status }),
  remove: (id: number) => api.delete(`/location-photos/${id}`),
};

export const buildingsAPI = {
  list: () => api.get("/buildings"),
  get: (id: number) => api.get(`/buildings/${id}`),
  create: (data: any) => api.post("/buildings", data),
  update: (id: number, data: any) => api.put(`/buildings/${id}`, data),
  delete: (id: number) => api.delete(`/buildings/${id}`),
};

export const roomsAPI = {
  list: (params?: any) => api.get("/rooms", { params }),
  create: (data: any) => api.post("/rooms", data),
  update: (id: number, data: any) => api.put(`/rooms/${id}`, data),
  delete: (id: number) => api.delete(`/rooms/${id}`),
};

export const departmentsAPI = {
  list: () => api.get("/departments"),
  create: (data: any) => api.post("/departments", data),
  update: (id: number, data: any) => api.put(`/departments/${id}`, data),
  delete: (id: number) => api.delete(`/departments/${id}`),
};

export const navigationAPI = {
  route: (data: any) => api.post("/navigation/route", data),
  history: () => api.get("/navigation/history"),
  deleteHistory: (id: number) => api.delete(`/navigation/history/${id}`),
};

export const adminAPI = {
  stats: () => api.get("/admin/stats"),
  users: () => api.get("/admin/users"),
  analytics: () => api.get("/admin/analytics"),
};

export const campusesAPI = {
  list: () => api.get("/campuses"),
  get: (id:number) => api.get(`/campuses/${id}`),
  create: (data:any) => api.post("/campuses", data),
};

export const floorsAPI = {
  list: (buildingId?: number) => api.get("/floors", { params: buildingId ? { building_id: buildingId } : {} }),
  get: (id:number) => api.get(`/floors/${id}`),
  create: (data:any) => api.post("/floors", data),
  update: (id:number,data:any) => api.put(`/floors/${id}`, data),
  delete: (id:number) => api.delete(`/floors/${id}`),
  importFloorPlan: (id:number, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("content_type", file.type);
    return api.post(`/floors/${id}/import-floor-plan`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  updateCalibration: (id:number, calibrationData:Record<string, unknown>) => api.post(`/floors/${id}/calibration`, calibrationData),
  verify: (id:number, status:string) => api.post(`/floors/${id}/verify`, { verification_status: status }),
};

// Calibration Points (Phase 11)
export const calibrationAPI = {
  listPoints: (floorId: number) => api.get<CalibrationPoint[]>(`/calibration/floors/${floorId}/points`),
  createPoint: (floorId: number, data: CalibrationPointCreate) => api.post<CalibrationPoint>(`/calibration/floors/${floorId}/points`, data),
  updatePoint: (floorId: number, pointId: number, data: Partial<CalibrationPointCreate>) => api.put<CalibrationPoint>(`/calibration/floors/${floorId}/points/${pointId}`, data),
  deletePoint: (floorId: number, pointId: number) => api.delete(`/calibration/floors/${floorId}/points/${pointId}`),
  verifyPoint: (floorId: number, pointId: number) => api.post(`/calibration/floors/${floorId}/verify/${pointId}`),
  status: (floorId: number) => api.get<CalibrationStatus>(`/calibration/floors/${floorId}/status`),
  batchCreate: (floorId: number, points: CalibrationPointCreate[]) => api.post<CalibrationPoint[]>(`/calibration/floors/${floorId}/batch`, points),
  gpsToCanvas: (floorId: number, data: {gps_latitude: number; gps_longitude: number}) => api.post<{canvas_x: number; canvas_y: number; residual?: number}>(`/calibration/floors/${floorId}/transform`, data),
  canvasToGps: (floorId: number, data: {canvas_x: number; canvas_y: number}) => api.post<{gps_latitude: number; gps_longitude: number}>(`/calibration/floors/${floorId}/inverse-transform`, data),
};

export const zonesAPI = {
  list: (floorId?: number) => api.get("/zones", { params: floorId ? { floor_id: floorId } : {} }),
  create: (data:any) => api.post("/zones", data),
};

export const nodesAPI = {
  list: (params?:any) => api.get("/navigation-nodes", { params }),
  get: (id:number) => api.get(`/navigation-nodes/${id}`),
  create: (data:any) => api.post("/navigation-nodes", data),
  bulk: (data:any) => api.post("/navigation-nodes/bulk", data),
  update: (id:number,data:any) => api.put(`/navigation-nodes/${id}`, data),
  delete: (id:number) => api.delete(`/navigation-nodes/${id}`),
};

export const edgesAPI = {
  list: (params?:any) => api.get("/navigation-edges", { params }),
  create: (data:any) => api.post("/navigation-edges", data),
  bulk: (data:any) => api.post("/navigation-edges/bulk", data),
  delete: (id:number) => api.delete(`/navigation-edges/${id}`),
};

export const peopleAPI = {
  list: (params?:any) => api.get("/people", { params }),
  search: (q:string) => api.get("/people/search/by-name", { params: { q } }),
  get: (id:number) => api.get(`/people/${id}`),
  create: (data:any) => api.post("/people", data),
};

export const indoorAPI = {
  route: (data:any) => api.post("/indoor/route", data),
  multifloor: (data:any) => api.post("/indoor/multifloor-route", data),
  graph: (params?:any) => api.get("/indoor/graph", { params }),
};

export const aiAPI = {
  chat: (data:any) => api.post("/ai/chat", data),
  tools: () => api.get("/ai/tools"),
  timetable: () => api.get("/ai/timetable"),
  exams: () => api.get("/ai/exams"),
};
