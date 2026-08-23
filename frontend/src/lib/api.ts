import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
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
