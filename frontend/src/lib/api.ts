import axios from "axios";

// TASK 5: Use NEXT_PUBLIC_API_URL (e.g. http://localhost:8000) and append /api/v1
// If env already contains /api/v1, keep as-is; if env is relative /api/v1 use directly.
const rawEnv = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").trim();
const API_URL = rawEnv.replace(/\/+$/, "");
const baseURL = API_URL.endsWith("/api/v1") ? API_URL : `${API_URL}/api/v1`;

export const api = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    if (status === 401 && typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
      // optional: clear token, redirect handled by auth hook
    }
    // centralize friendly message
    if (!err.response && err.message === "Network Error") {
      err.friendly = "Unable to connect to CampusNav. Please check your connection.";
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  register: (data: any) => api.post("/auth/register", data),
  login: (data: any) => api.post("/auth/login", data),
  me: () => api.get("/auth/me"),
  forgot: (email: string) => api.post("/auth/forgot-password", { email }),
  reset: (token: string, new_password: string) => api.post("/auth/reset-password", { token, new_password }),
  changePassword: (old_password: string, new_password: string) => api.post("/auth/change-password", { old_password, new_password }),
  logoutSecure: () => api.post("/auth/logout-secure"),
};

export const locationsAPI = {
  list: (params?: any) => api.get("/locations", { params }),
  get: (id: number) => api.get(`/locations/${id}`),
  search: (q: string, params?: any) => api.get("/locations/search", { params: { q, ...params } }),
  nearby: (lat: number, lng: number, radius?: number, category?: string) => api.get("/locations/nearby", { params: { latitude: lat, longitude: lng, radius, category } }),
  create: (data: any) => api.post("/locations", data),
  update: (id: number, data: any) => api.put(`/locations/${id}`, data),
  delete: (id: number) => api.delete(`/locations/${id}`),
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
