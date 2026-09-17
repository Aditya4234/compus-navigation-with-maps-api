"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { locationsAPI, locationPhotosAPI, buildingsAPI, floorsAPI, roomsAPI } from "@/lib/api";
import { getCurrentFix, GpsError, type GpsFix } from "@/lib/gps";
import { CAPTURE_CATEGORIES, PHOTO_LIMITS, gpsQuality } from "@/lib/fieldConfig";
import { fileToDataUrl, useCaptureDraft, writeDraftStorage, type OutboxPhoto } from "@/hooks/useCaptureDraft";
import { Card, Button, PageHeader } from "@/components/ui";
import {
  Crosshair, Camera, X, CheckCircle2, AlertTriangle,
  RefreshCw, MapPin, Loader2, CloudOff,
} from "lucide-react";

const CaptureMap = dynamic(() => import("@/components/map/CaptureMap"), {
  ssr: false,
  loading: () => <div className="w-full h-[320px] bg-zinc-900 rounded-2xl animate-pulse" />,
});

type Building = { id: number; name: string; code: string };
type Floor = { id: number; floor_name?: string | null; floor_number: number };
type Room = { id: number; room_number: string; name?: string | null };
type ExistingLoc = { id: number; name: string; latitude: number; longitude: number; category: string; verification_status?: string };

type PhotoSel = { id: string; file: File; preview: string };

const QUALITY_STYLE: Record<string, string> = {
  good: "bg-emerald-100 text-emerald-700",
  fair: "bg-amber-100 text-amber-700",
  poor: "bg-red-100 text-red-600",
  unknown: "bg-zinc-100 text-zinc-500",
};

export default function CapturePage() {
  const { user, requireLogin } = useAuth();
  const { draft, clearDraft, enqueue } = useCaptureDraft();

  const [fix, setFix] = useState<GpsFix | null>(draft.fix ?? null);
  const [gpsState, setGpsState] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [name, setName] = useState(draft.name);
  const [description, setDescription] = useState(draft.description);
  const [category, setCategory] = useState(draft.category);
  const [buildingId, setBuildingId] = useState<number | null>(draft.buildingId);
  const [floorId, setFloorId] = useState<number | null>(draft.floorId);
  const [roomId, setRoomId] = useState<number | null>(draft.roomId);

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [existing, setExisting] = useState<ExistingLoc[]>([]);

  const [photos, setPhotos] = useState<PhotoSel[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: number; name: string } | null>(null);
  const dirty = useRef(false);

  // ---- reference data -----------------------------------------------------
  useEffect(() => {
    buildingsAPI.list().then((r) => setBuildings(r.data || [])).catch(() => setBuildings([]));
    locationsAPI.list({ limit: 200 }).then((r) => setExisting(r.data || [])).catch(() => setExisting([]));
  }, []);

  useEffect(() => {
    if (!buildingId) { setFloors([]); setRooms([]); return; }
    floorsAPI.list(buildingId).then((r) => setFloors(r.data || [])).catch(() => setFloors([]));
    roomsAPI.list({ building_id: buildingId }).then((r) => setRooms(r.data || [])).catch(() => setRooms([]));
  }, [buildingId]);

  // ---- draft persistence (localStorage write only; never setState here) ----
  useEffect(() => {
    writeDraftStorage({
      name, description, category, buildingId, floorId, roomId, fix,
      updatedAt: new Date().toISOString(),
    });
  }, [name, description, category, buildingId, floorId, roomId, fix]);

  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (dirty.current && !done) e.preventDefault();
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [done]);

  // ---- GPS ---------------------------------------------------------------
  const acquireFix = useCallback(async () => {
    setGpsState("loading");
    setGpsError(null);
    try {
      const f = await getCurrentFix();
      setFix(f);
      setGpsState("ok");
      dirty.current = true;
    } catch (e) {
      setGpsState("error");
      setGpsError(e instanceof GpsError ? e.message : "Could not get a GPS fix.");
    }
  }, []);

  const quality = useMemo(() => gpsQuality(fix?.accuracy), [fix]);

  // ---- photos -------------------------------------------------------------
  const addPhotos = useCallback((files: FileList | File[]) => {
    setPhotoError(null);
    const list = Array.from(files);
    if (photos.length + list.length > PHOTO_LIMITS.maxFilesPerCapture) {
      setPhotoError(`At most ${PHOTO_LIMITS.maxFilesPerCapture} photos per capture.`);
      return;
    }
    const ok: PhotoSel[] = [];
    for (const f of list) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) {
        setPhotoError(`"${f.name}" is not a JPEG/PNG/WebP image.`);
        continue;
      }
      if (f.size > PHOTO_LIMITS.maxFileBytes) {
        setPhotoError(`"${f.name}" exceeds 8 MB.`);
        continue;
      }
      ok.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, file: f, preview: URL.createObjectURL(f) });
    }
    if (ok.length) {
      setPhotos((p) => [...p, ...ok]);
      dirty.current = true;
    }
  }, [photos.length]);

  const removePhoto = useCallback((id: string) => {
    setPhotos((p) => {
      const target = p.find((x) => x.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return p.filter((x) => x.id !== id);
    });
  }, []);

  // ---- submit --------------------------------------------------------------
  const buildPayload = useCallback(() => {
    if (!fix) return null;
    return {
      name: name.trim(),
      description: description.trim() || undefined,
      category,
      building_id: buildingId,
      floor_id: floorId,
      room_id: roomId,
      latitude: fix.latitude,
      longitude: fix.longitude,
      // The measured accuracy is submitted verbatim (or null when unknown).
      accuracy_meters: fix.accuracy,
      altitude: fix.altitude,
      source: "GPS",
      captured_at: fix.capturedAt,
    };
  }, [fix, name, description, category, buildingId, floorId, roomId]);

  const uploadPhotos = useCallback(async (locationId: number, files: File[]) => {
    const ids: number[] = [];
    for (const f of files) {
      const form = new FormData();
      form.append("location_id", String(locationId));
      form.append("file", f, f.name);
      if (fix) {
        form.append("latitude", String(fix.latitude));
        form.append("longitude", String(fix.longitude));
        if (fix.accuracy != null) form.append("accuracy_meters", String(fix.accuracy));
        if (fix.altitude != null) form.append("altitude", String(fix.altitude));
        form.append("captured_at", fix.capturedAt);
      }
      const res = await locationPhotosAPI.upload(form);
      if (res.status !== 201) throw new Error(res.data?.detail || `Photo upload failed (${res.status})`);
      ids.push(res.data.id);
    }
    return ids;
  }, [fix]);

  const submit = useCallback(async () => {
    setSubmitError(null);
    if (!requireLogin()) return;
    const payload = buildPayload();
    if (!payload) { setSubmitError("Capture your GPS location first."); return; }
    if (!payload.name) { setSubmitError("Give the location a name."); return; }
    setSubmitting(true);
    try {
      const res = await locationsAPI.capture(payload);
      if (res.status !== 201) throw new Error(res.data?.detail || `Capture failed (${res.status})`);
      const loc = res.data as { id: number; name: string };
      try {
        await uploadPhotos(loc.id, photos.map((p) => p.file));
      } catch (e) {
        // Location is safely stored as FIELD_CAPTURED; photos can be retried
        // from the review queue. Never lose the location itself.
        setSubmitError(`Location saved (id ${loc.id}) but photo upload failed: ${e instanceof Error ? e.message : e}. Retry photos from Review.`);
        setDone({ id: loc.id, name: loc.name });
        return;
      }
      setDone({ id: loc.id, name: loc.name });
      setExisting((prev) => [...prev, { id: loc.id, name: loc.name, latitude: payload.latitude, longitude: payload.longitude, category: payload.category, verification_status: "FIELD_CAPTURED" }]);
      photos.forEach((p) => URL.revokeObjectURL(p.preview));
      setPhotos([]);
      clearDraft();
      dirty.current = false;
    } catch (e: unknown) {
      const offline = (e as { message?: string })?.message === "Network Error" || (e as { code?: string })?.code === "ERR_NETWORK";
      // Queue for retry so a flaky connection does not lose the observation.
      const outboxPhotos: OutboxPhoto[] = [];
      for (const p of photos.slice(0, 3)) {
        try {
          if (p.file.size < 2 * 1024 * 1024) outboxPhotos.push({ name: p.file.name, type: p.file.type, dataUrl: await fileToDataUrl(p.file) });
        } catch { /* skip unreadable */ }
      }
      enqueue(payload as Record<string, unknown>, outboxPhotos, e instanceof Error ? e.message : String(e));
      setSubmitError(offline
        ? "Network unreachable — your observation was queued and can be retried from My Captures."
        : `Submit failed and was queued for retry: ${e instanceof Error ? e.message : e}`);
    } finally {
      setSubmitting(false);
    }
  }, [requireLogin, buildPayload, photos, uploadPhotos, clearDraft, enqueue]);

  if (done) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10 text-center">
        <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
        <h1 className="mt-4 text-xl font-bold text-zinc-900">Observation recorded</h1>
        <p className="mt-2 text-sm text-zinc-600">
          <span className="font-semibold">{done.name}</span> is stored as{" "}
          <span className="font-mono text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">FIELD_CAPTURED</span>.
          A reviewer will verify it — captures never become verified automatically.
        </p>
        {submitError && <p className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">{submitError}</p>}
        <div className="mt-6 flex gap-2 justify-center">
          <Link href={`/locations/${done.id}`}><Button variant="outline">View location</Button></Link>
          <Button onClick={() => { setDone(null); setName(""); setDescription(""); setSubmitError(null); }}>Capture another</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 pb-24">
      <PageHeader title="Field Capture" subtitle="Survey a campus spot with your phone GPS" />

      {!user && (
        <Card className="mt-4 p-4 text-sm text-zinc-600">
          You are not logged in. You can prepare a capture, but submitting requires login.
        </Card>
      )}

      {/* GPS card */}
      <Card className="mt-4 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-1.5">
            <Crosshair className="w-4 h-4" /> GPS reading
          </h2>
          {fix && <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${QUALITY_STYLE[quality]}`}>{quality}</span>}
        </div>
        {fix ? (
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <div className="bg-zinc-50 rounded-xl p-2.5"><dt className="text-[11px] text-zinc-500">Latitude</dt><dd className="font-mono font-semibold">{fix.latitude.toFixed(6)}</dd></div>
            <div className="bg-zinc-50 rounded-xl p-2.5"><dt className="text-[11px] text-zinc-500">Longitude</dt><dd className="font-mono font-semibold">{fix.longitude.toFixed(6)}</dd></div>
            <div className="bg-zinc-50 rounded-xl p-2.5"><dt className="text-[11px] text-zinc-500">Accuracy</dt><dd className="font-mono font-semibold">{fix.accuracy != null ? `±${fix.accuracy.toFixed(1)} m` : "unknown"}</dd></div>
            <div className="bg-zinc-50 rounded-xl p-2.5"><dt className="text-[11px] text-zinc-500">Captured at</dt><dd className="font-mono text-xs pt-1">{new Date(fix.capturedAt).toLocaleTimeString()}</dd></div>
          </dl>
        ) : (
          <p className="mt-2 text-sm text-zinc-500">No GPS reading yet. Stand near the spot you are surveying.</p>
        )}
        {quality === "poor" && fix && (
          <p className="mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5 flex gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" /> Poor accuracy (±{fix.accuracy?.toFixed(0)} m). The reading is still submittable, but try moving into the open for a better fix.
          </p>
        )}
        {gpsState === "error" && gpsError && (
          <p className="mt-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">{gpsError}</p>
        )}
        <Button onClick={acquireFix} disabled={gpsState === "loading"} className="mt-3 w-full">
          {gpsState === "loading" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Crosshair className="w-4 h-4 mr-1.5" />}
          {fix ? "Re-capture location" : "Use current location"}
        </Button>
      </Card>

      {/* Map */}
      <div className="mt-4">
        <CaptureMap
          locations={existing}
          position={fix ? { lat: fix.latitude, lng: fix.longitude, accuracy: fix.accuracy } : null}
        />
      </div>

      {/* Metadata form — capture fields only, never verification fields */}
      <Card className="mt-4 p-4 space-y-3">
        <h2 className="text-sm font-bold text-zinc-900">Location details</h2>
        <div>
          <label className="text-xs font-semibold text-zinc-600">Name *</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. North Gate"
            className="mt-1 w-full px-3 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm" />
        </div>
        <div>
          <label className="text-xs font-semibold text-zinc-600">Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)}
            className="mt-1 w-full px-3 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm">
            {CAPTURE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-zinc-600">Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2}
            placeholder="What is here? Which entrance? Signage text?"
            className="mt-1 w-full px-3 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-xs font-semibold text-zinc-600">Building</label>
            <select value={buildingId ?? ""} onChange={(e) => { setBuildingId(e.target.value ? Number(e.target.value) : null); setFloorId(null); setRoomId(null); }}
              className="mt-1 w-full px-2 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm">
              <option value="">None</option>
              {buildings.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-zinc-600">Floor</label>
            <select value={floorId ?? ""} onChange={(e) => setFloorId(e.target.value ? Number(e.target.value) : null)}
              className="mt-1 w-full px-2 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm" disabled={!buildingId}>
              <option value="">None</option>
              {floors.map((f) => <option key={f.id} value={f.id}>{f.floor_name ?? `#${f.floor_number}`}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-zinc-600">Room</label>
            <select value={roomId ?? ""} onChange={(e) => setRoomId(e.target.value ? Number(e.target.value) : null)}
              className="mt-1 w-full px-2 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm" disabled={!buildingId}>
              <option value="">None</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.room_number}</option>)}
            </select>
          </div>
        </div>
      </Card>

      {/* Photos */}
      <Card className="mt-4 p-4">
        <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-1.5">
          <Camera className="w-4 h-4" /> Photos ({photos.length}/{PHOTO_LIMITS.maxFilesPerCapture})
        </h2>
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple
          capture="environment" className="hidden"
          onChange={(e) => { if (e.target.files) addPhotos(e.target.files); e.target.value = ""; }} />
        {photoError && <p className="mt-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">{photoError}</p>}
        {photos.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {photos.map((p) => (
              <div key={p.id} className="relative rounded-xl overflow-hidden border border-zinc-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.preview} alt={p.file.name} className="w-full h-24 object-cover" />
                <button onClick={() => removePhoto(p.id)} aria-label="Remove photo"
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-zinc-900/80 text-white flex items-center justify-center">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        <Button variant="outline" onClick={() => fileInput.current?.click()} className="mt-3 w-full">
          <Camera className="w-4 h-4 mr-1.5" /> Take / choose photos
        </Button>
      </Card>

      {/* Summary + submit */}
      <Card className="mt-4 p-4">
        <h2 className="text-sm font-bold text-zinc-900">Summary</h2>
        <p className="mt-1 text-xs text-zinc-600">
          {name || "(unnamed)"} · {category} ·{" "}
          {fix ? `${fix.latitude.toFixed(5)}, ${fix.longitude.toFixed(5)} (±${fix.accuracy != null ? fix.accuracy.toFixed(0) + " m" : "unknown"})` : "no GPS yet"} ·{" "}
          {photos.length} photo(s) · source GPS · will be stored as FIELD_CAPTURED (never auto-verified).
        </p>
        {submitError && <p className="mt-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5 flex gap-1.5"><CloudOff className="w-4 h-4 shrink-0" />{submitError}</p>}
        <Button onClick={submit} disabled={submitting || !fix} className="mt-3 w-full">
          {submitting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <MapPin className="w-4 h-4 mr-1.5" />}
          Submit observation
        </Button>
        <button onClick={acquireFix} className="mt-2 w-full text-xs text-zinc-500 flex items-center justify-center gap-1">
          <RefreshCw className="w-3 h-3" /> Wrong spot? Re-capture GPS before submitting.
        </button>
      </Card>
    </div>
  );
}
