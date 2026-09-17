"use client";
import { useEffect, useState } from "react";
import { locationsAPI } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import Link from "next/link";
import { Card, Button, PageHeader, Skeleton, EmptyState } from "@/components/ui";
import { MapPin, Plus, Trash2, Search, Eye, ToggleLeft, ToggleRight } from "lucide-react";

export default function AdminLocationsPage() {
  const { user } = useAuth();
  const [locations, setLocations] = useState<any[]>([]);
  const [filtered, setFiltered] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [deleting, setDeleting] = useState<number | null>(null);

  const categories = [
    "All", "BUILDING", "DEPARTMENT", "CLASSROOM", "LABORATORY", "LIBRARY",
    "HOSTEL", "FOOD", "PARKING", "MEDICAL", "SPORTS", "ADMINISTRATION",
    "EXAMINATION", "OTHER"
  ];

  const load = async () => {
    setLoading(true);
    try {
      const r = await locationsAPI.list({ limit: 200 });
      setLocations(r.data || []);
    } catch {
      setLocations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "ADMIN") load();
  }, [user]);

  useEffect(() => {
    let result = locations;
    if (q) {
      const ql = q.toLowerCase();
      result = result.filter(
        (l) =>
          l.name.toLowerCase().includes(ql) ||
          (l.description && l.description.toLowerCase().includes(ql)) ||
          l.category.toLowerCase().includes(ql)
      );
    }
    if (category !== "All") {
      result = result.filter((l) => l.category === category);
    }
    if (statusFilter === "active") {
      result = result.filter((l) => l.is_active);
    } else if (statusFilter === "inactive") {
      result = result.filter((l) => !l.is_active);
    }
    setFiltered(result);
  }, [locations, q, category, statusFilter]);

  if (!user)
    return (
      <div className="max-w-7xl mx-auto p-6">
        <Card className="p-10 text-center">Please login as admin.</Card>
      </div>
    );
  if (user.role !== "ADMIN")
    return (
      <div className="max-w-7xl mx-auto p-6">
        <Card className="p-10 text-center text-red-600">Admin access required.</Card>
      </div>
    );

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this location?")) return;
    setDeleting(id);
    try {
      await locationsAPI.delete(id);
      setLocations((prev) => prev.filter((l) => l.id !== id));
    } catch (err: unknown) {
      alert((err as any)?.response?.data?.detail || "Failed to delete location");
    } finally {
      setDeleting(null);
    }
  };

  const toggleActive = async (loc: any) => {
    try {
      await locationsAPI.update(loc.id, { is_active: !loc.is_active });
      setLocations((prev) =>
        prev.map((l) => (l.id === loc.id ? { ...l, is_active: !l.is_active } : l))
      );
    } catch (err: unknown) {
      alert((err as any)?.response?.data?.detail || "Failed to update");
    }
  };

  const categoryColor = (cat: string) => {
    const colors: Record<string, string> = {
      BUILDING: "bg-blue-100 text-blue-700",
      DEPARTMENT: "bg-purple-100 text-purple-700",
      CLASSROOM: "bg-green-100 text-green-700",
      LABORATORY: "bg-orange-100 text-orange-700",
      LIBRARY: "bg-indigo-100 text-indigo-700",
      HOSTEL: "bg-pink-100 text-pink-700",
      FOOD: "bg-amber-100 text-amber-700",
      PARKING: "bg-gray-100 text-gray-700",
      MEDICAL: "bg-red-100 text-red-700",
      SPORTS: "bg-emerald-100 text-emerald-700",
      ADMINISTRATION: "bg-slate-200 text-slate-700",
      EXAMINATION: "bg-yellow-100 text-yellow-700",
      OTHER: "bg-zinc-100 text-zinc-700",
    };
    return colors[cat] || "bg-zinc-100 text-zinc-700";
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader
        title="Manage Locations"
        subtitle={`${locations.length} total · ${filtered.length} shown`}
        action={
          <Link href="/admin/locations/new">
            <Button>
              <Plus className="w-4 h-4 mr-1.5" />
              Add Location
            </Button>
          </Link>
        }
      />

      {/* Filters */}
      <div className="mt-4 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, description, or category..."
            className="w-full pl-9 pr-3 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="bg-white border border-zinc-200 rounded-xl px-3 py-2.5 text-sm text-zinc-900"
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c === "All" ? "All Categories" : c}
            </option>
          ))}
        </select>
        <div className="flex bg-zinc-100 p-1 rounded-xl">
          {(["all", "active", "inactive"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                statusFilter === s
                  ? "bg-white text-zinc-900 shadow-sm"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="mt-4">
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No locations found"
            desc={
              q || category !== "All"
                ? "Try adjusting your search or filters."
                : "Get started by adding your first campus location."
            }
            action={
              !q && category === "All" ? (
                <Link href="/admin/locations/new">
                  <Button>
                    <Plus className="w-4 h-4 mr-1.5" />
                    Add Location
                  </Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
            <div className="hidden sm:grid grid-cols-[1fr_140px_100px_120px_100px] gap-2 px-4 py-2.5 bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-600">
              <span>Name</span>
              <span>Category</span>
              <span>Coordinates</span>
              <span>Status</span>
              <span className="text-right">Actions</span>
            </div>
            {filtered.map((loc) => (
              <div
                key={loc.id}
                className="grid grid-cols-1 sm:grid-cols-[1fr_140px_100px_120px_100px] gap-2 sm:gap-2 items-center px-4 py-3 border-b border-zinc-100 last:border-0 hover:bg-zinc-50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-zinc-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-900 truncate">
                        {loc.name}
                      </div>
                      {loc.description && (
                        <div className="text-xs text-zinc-500 truncate">
                          {loc.description}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <span
                  className={`inline-flex w-fit text-xs font-medium px-2 py-0.5 rounded-full ${categoryColor(
                    loc.category
                  )}`}
                >
                  {loc.category}
                </span>
                <span className="text-xs font-mono text-zinc-600">
                  {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                </span>
                <button
                  onClick={() => toggleActive(loc)}
                  className={`inline-flex w-fit items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
                    loc.is_active
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-zinc-100 text-zinc-500"
                  }`}
                >
                  {loc.is_active ? (
                    <ToggleRight className="w-3 h-3" />
                  ) : (
                    <ToggleLeft className="w-3 h-3" />
                  )}
                  {loc.is_active ? "Active" : "Inactive"}
                </button>
                <div className="flex items-center justify-end gap-1">
                  <Link
                    href={`/locations/${loc.id}`}
                    className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-500"
                    title="View"
                  >
                    <Eye className="w-4 h-4" />
                  </Link>
                  <button
                    onClick={() => handleDelete(loc.id)}
                    disabled={deleting === loc.id}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 disabled:opacity-50"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Stats footer */}
      {!loading && locations.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-3">
          <div className="text-xs text-zinc-500">
            {locations.filter((l) => l.is_active).length} active ·{" "}
            {locations.filter((l) => !l.is_active).length} inactive
          </div>
        </div>
      )}
    </div>
  );
}
