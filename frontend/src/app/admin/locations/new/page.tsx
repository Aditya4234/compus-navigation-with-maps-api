"use client";
import { useState } from "react";
import { locationsAPI } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Card, Button, Input, PageHeader } from "@/components/ui";
import { MapPin, ArrowLeft, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { MUIT_CENTER } from "@/lib/campus";

const CampusMap = dynamic(() => import("@/components/map/CampusMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[400px] bg-zinc-50 border border-zinc-200 rounded-2xl animate-pulse" />
  ),
});

const CATEGORIES = [
  "BUILDING", "DEPARTMENT", "CLASSROOM", "LABORATORY", "LIBRARY",
  "HOSTEL", "FOOD", "PARKING", "MEDICAL", "SPORTS", "ADMINISTRATION",
  "EXAMINATION", "OTHER",
];

export default function NewLocationPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState<{
    name: string;
    category: string;
    description: string;
    latitude: number;
    longitude: number;
    phone: string;
    opening_hours: string;
    is_featured: boolean;
    is_active: boolean;
  }>({
    name: "",
    category: "BUILDING",
    description: "",
    latitude: MUIT_CENTER.lat,
    longitude: MUIT_CENTER.lng,
    phone: "",
    opening_hours: "",
    is_featured: false,
    is_active: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [serverError, setServerError] = useState("");
  const [mapClick, setMapClick] = useState<{ lat: number; lng: number } | null>(null);

  if (!user)
    return (
      <div className="max-w-5xl mx-auto p-6">
        <Card className="p-10 text-center">Please login as admin.</Card>
      </div>
    );
  if (user.role !== "ADMIN")
    return (
      <div className="max-w-5xl mx-auto p-6">
        <Card className="p-10 text-center text-red-600">Admin access required.</Card>
      </div>
    );

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "Name is required";
    const lat = Number(form.latitude);
    const lng = Number(form.longitude);
    if (!form.latitude || isNaN(lat) || lat < -90 || lat > 90)
      e.latitude = "Valid latitude required (-90 to 90)";
    if (!form.longitude || isNaN(lng) || lng < -180 || lng > 180)
      e.longitude = "Valid longitude required (-180 to 180)";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;
    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        description: form.description.trim() || undefined,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        phone: form.phone.trim() || undefined,
        opening_hours: form.opening_hours.trim() || undefined,
        is_featured: form.is_featured,
        is_active: form.is_active,
      };
      await locationsAPI.create(payload);
      setSuccess(true);
      setTimeout(() => router.push("/admin/locations"), 1200);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create location";
      setServerError(
        (err as any)?.response?.data?.detail || msg
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleMapClick = (lat: number, lng: number) => {
    setMapClick({ lat, lng });
    setForm((f) => ({ ...f, latitude: lat, longitude: lng }));
    if (errors.latitude) setErrors((p) => ({ ...p, latitude: "" }));
    if (errors.longitude) setErrors((p) => ({ ...p, longitude: "" }));
  };

  const updateField = (key: string, value: any) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((p) => ({ ...p, [key]: "" }));
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
      <div className="mb-4">
        <Link
          href="/admin/locations"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back to locations
        </Link>
      </div>

      <PageHeader
        title="Add New Location"
        subtitle="Create a new campus location marker"
      />

      {success ? (
        <Card className="mt-6 p-10 text-center">
          <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto" />
          <div className="mt-4 text-lg font-semibold text-zinc-900">
            Location created successfully!
          </div>
          <div className="text-sm text-zinc-600 mt-1">Redirecting to locations list...</div>
        </Card>
      ) : (
        <div className="mt-6 grid lg:grid-cols-[1fr_1fr] gap-6">
          {/* Form */}
          <Card className="p-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Name */}
              <div>
                <label className="text-sm font-medium text-zinc-700">
                  Name <span className="text-red-500">*</span>
                </label>
                <Input
                  value={form.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  placeholder="e.g. Central Library"
                  className={errors.name ? "border-red-400 focus:ring-red-500" : ""}
                />
                {errors.name && (
                  <p className="text-xs text-red-600 mt-1">{errors.name}</p>
                )}
              </div>

              {/* Category */}
              <div>
                <label className="text-sm font-medium text-zinc-700">
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.category}
                  onChange={(e) => updateField("category", e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="text-sm font-medium text-zinc-700">Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="Brief description of this location..."
                  rows={3}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Coordinates */}
              <div>
                <label className="text-sm font-medium text-zinc-700">
                  Coordinates <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <input
                      type="number"
                      step="any"
                      value={form.latitude}
                      onChange={(e) => updateField("latitude", e.target.value)}
                      placeholder="Latitude"
                      className={`w-full bg-zinc-50 border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        errors.latitude ? "border-red-400" : "border-zinc-200"
                      }`}
                    />
                    {errors.latitude && (
                      <p className="text-xs text-red-600 mt-1">{errors.latitude}</p>
                    )}
                  </div>
                  <div>
                    <input
                      type="number"
                      step="any"
                      value={form.longitude}
                      onChange={(e) => updateField("longitude", e.target.value)}
                      placeholder="Longitude"
                      className={`w-full bg-zinc-50 border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        errors.longitude ? "border-red-400" : "border-zinc-200"
                      }`}
                    />
                    {errors.longitude && (
                      <p className="text-xs text-red-600 mt-1">{errors.longitude}</p>
                    )}
                  </div>
                </div>
                {mapClick && (
                  <div className="mt-2 text-xs text-indigo-600 bg-indigo-50 border border-indigo-100 rounded-xl px-3 py-1.5">
                    Picked from map: {mapClick.lat.toFixed(6)}, {mapClick.lng.toFixed(6)}
                  </div>
                )}
              </div>

              {/* Phone */}
              <div>
                <label className="text-sm font-medium text-zinc-700">Phone</label>
                <Input
                  value={form.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  placeholder="Contact number (optional)"
                />
              </div>

              {/* Opening Hours */}
              <div>
                <label className="text-sm font-medium text-zinc-700">Opening Hours</label>
                <Input
                  value={form.opening_hours}
                  onChange={(e) => updateField("opening_hours", e.target.value)}
                  placeholder="e.g. Mon-Fri 9:00 AM - 5:00 PM"
                />
              </div>

              {/* Toggles */}
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-sm text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => updateField("is_active", e.target.checked)}
                    className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Active
                </label>
                <label className="flex items-center gap-2 text-sm text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(e) => updateField("is_featured", e.target.checked)}
                    className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Featured
                </label>
              </div>

              {/* Server Error */}
              {serverError && (
                <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  {serverError}
                </div>
              )}

              {/* Submit */}
              <Button
                type="submit"
                disabled={submitting}
                className="w-full"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <MapPin className="w-4 h-4 mr-1.5" />
                    Create Location
                  </>
                )}
              </Button>
            </form>
          </Card>

          {/* Map Picker */}
          <div className="space-y-3">
            <Card className="p-2">
              <div className="px-3 py-2 text-xs font-medium text-zinc-600">
                Click on the map to pick coordinates
              </div>
              <CampusMap
                locations={[]}
                center={MUIT_CENTER}
                onMapClick={handleMapClick}
                heightClass="h-[400px]"
                showControls={true}
              />
            </Card>
            <div className="text-xs text-zinc-500 bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3">
              <div className="font-medium text-zinc-700 mb-1">Tips:</div>
              <ul className="space-y-0.5 list-disc list-inside">
                <li>Click anywhere on the map to set latitude & longitude</li>
                <li>You can also type coordinates manually in the form</li>
                <li>Default center is MUIT Lucknow campus</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
