"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { locationsAPI, locationPhotosAPI, buildingsAPI } from "@/lib/api";
import type { FieldLocation } from "@/services/locationService";
import { photoBlobUrl } from "@/lib/photoFiles";
import { CAPTURE_CATEGORIES } from "@/lib/fieldConfig";
import { Card, Button, PageHeader, Skeleton, EmptyState } from "@/components/ui";
import { MapPin, Search, CheckCircle2, Eye, ShieldCheck, RotateCcw } from "lucide-react";

type Photo = {
  id: number; content_type: string; size_bytes: number;
  latitude?: number | null; accuracy_meters?: number | null;
  captured_at?: string | null; description?: string | null;
  verification_status: string; uploaded_by?: number | null;
};

const STATUS_STYLE: Record<string, string> = {
  FIELD_CAPTURED: "bg-blue-100 text-blue-700",
  REVIEWED: "bg-amber-100 text-amber-700",
  VERIFIED: "bg-emerald-100 text-emerald-700",
  UNVERIFIED: "bg-zinc-100 text-zinc-500",
};

function PhotoThumb({ photo, onVerified }: { photo: Photo; onVerified: (p: Photo) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const { user } = useAuth();
  useEffect(() => {
    let live = true;
    photoBlobUrl(photo.id).then((u) => { if (live) setUrl(u); }).catch(() => {});
    return () => { live = false; };
  }, [photo.id]);
  const verifyPhoto = async (status: string) => {
    setVerifying(true);
    try {
      const r = await locationPhotosAPI.verify(photo.id, status);
      if (r.status === 200) onVerified(r.data);
    } catch { /* surfaced by parent reload */ } finally { setVerifying(false); }
  };
  return (
    <div className="rounded-xl overflow-hidden border border-zinc-200 bg-zinc-50">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={photo.description || `Photo ${photo.id}`} className="w-full h-28 object-cover" />
      ) : (
        <div className="w-full h-28 flex items-center justify-center text-xs text-zinc-400">loading…</div>
      )}
      <div className="p-2 flex items-center justify-between gap-1">
        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${STATUS_STYLE[photo.verification_status] || STATUS_STYLE.UNVERIFIED}`}>
          {photo.verification_status}
        </span>
        {user?.role === "ADMIN" && photo.verification_status !== "VERIFIED" && (
          <button disabled={verifying} onClick={() => verifyPhoto("VERIFIED")}
            className="text-[10px] font-semibold text-emerald-700 hover:underline disabled:opacity-50">Verify</button>
        )}
      </div>
    </div>
  );
}

export default function ReviewPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState("FIELD_CAPTURED");
  const [rows, setRows] = useState<FieldLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<FieldLocation | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [buildings, setBuildings] = useState<{ id: number; code: string }[]>([]);
  const [edit, setEdit] = useState({ name: "", description: "", category: "", building_id: "", accuracy_meters: "", source: "" });
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await locationsAPI.list({ verification_status: tab, limit: 100 });
      setRows(r.data || []);
    } catch { setRows([]); } finally { setLoading(false); }
  }, [tab]);

  useEffect(() => { if (user?.role === "ADMIN") load(); }, [user, load]);
  useEffect(() => {
    buildingsAPI.list().then((r) => setBuildings(r.data || [])).catch(() => setBuildings([]));
  }, []);

  const openDetail = async (loc: FieldLocation) => {
    setSelected(loc);
    setMsg(null);
    setEdit({
      name: loc.name || "", description: loc.description || "", category: loc.category || "",
      building_id: loc.building_id ? String(loc.building_id) : "",
      accuracy_meters: loc.accuracy_meters != null ? String(loc.accuracy_meters) : "",
      source: loc.source || "",
    });
    try {
      const pr = await locationPhotosAPI.list(loc.id);
      setPhotos(pr.data || []);
    } catch { setPhotos([]); }
  };

  const saveEdits = async () => {
    if (!selected) return;
    setSaving(true);
    setMsg(null);
    try {
      // NOTE: verification_status is deliberately absent — edits never verify.
      const r = await locationsAPI.update(selected.id, {
        name: edit.name,
        description: edit.description || null,
        category: edit.category,
        building_id: edit.building_id ? Number(edit.building_id) : null,
        accuracy_meters: edit.accuracy_meters === "" ? null : Number(edit.accuracy_meters),
        source: edit.source,
      });
      if (r.status !== 200) throw new Error(r.data?.detail || "Save failed");
      setSelected(r.data);
      setRows((prev) => prev.map((x) => (x.id === r.data.id ? r.data : x)));
      setMsg("Metadata saved — status unchanged (still " + r.data.verification_status + ").");
    } catch (e: unknown) {
      setMsg((e as Error)?.message || "Save failed");
    } finally { setSaving(false); }
  };

  const verify = async (status: string) => {
    if (!selected) return;
    setVerifying(true);
    setMsg(null);
    try {
      const r = await locationsAPI.verify(selected.id, status);
      if (r.status !== 200) throw new Error(r.data?.detail || "Verify failed");
      setSelected(r.data);
      setRows((prev) => prev.filter((x) => x.id !== r.data.id || tab === r.data.verification_status));
      setMsg(`Status → ${r.data.verification_status}.`);
      if (tab !== r.data.verification_status) setRows((prev) => prev.filter((x) => x.id !== r.data.id));
    } catch (e: unknown) {
      setMsg((e as Error)?.message || "Verify failed");
    } finally { setVerifying(false); }
  };

  if (!user) return <div className="max-w-5xl mx-auto p-6"><Card className="p-10 text-center">Please login as admin.</Card></div>;
  if (user.role !== "ADMIN") return <div className="max-w-5xl mx-auto p-6"><Card className="p-10 text-center text-red-600">Admin access required.</Card></div>;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader title="Field Review" subtitle="Inspect captures, correct metadata, verify" />

      <div className="mt-4 flex gap-1.5 flex-wrap">
        {(["FIELD_CAPTURED", "REVIEWED", "UNVERIFIED", "VERIFIED"] as const).map((s) => (
          <button key={s} onClick={() => { setTab(s); setSelected(null); }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold ${tab === s ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600"}`}>
            {s} {s === tab && `(${rows.length})`}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div>
          {loading ? (
            <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}</div>
          ) : rows.length === 0 ? (
            <EmptyState icon={MapPin} title={`No ${tab} locations`} desc="New field captures will appear here." />
          ) : (
            <div className="space-y-2">
              {rows.map((l) => (
                <button key={l.id} onClick={() => openDetail(l)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${selected?.id === l.id ? "border-indigo-400 bg-indigo-50" : "bg-white border-zinc-200 hover:bg-zinc-50"}`}>
                  <div className="text-sm font-semibold truncate">{l.name}</div>
                  <div className="text-xs text-zinc-500 font-mono">
                    {Number(l.latitude).toFixed(5)}, {Number(l.longitude).toFixed(5)}
                    {l.accuracy_meters != null ? ` · ±${Number(l.accuracy_meters).toFixed(0)} m` : ""} · {l.category}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          {!selected ? (
            <Card className="p-10 text-center text-sm text-zinc-500">
              <Search className="w-6 h-6 mx-auto text-zinc-300" />
              <div className="mt-2">Select a location to review it.</div>
            </Card>
          ) : (
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-zinc-900 truncate">{selected.name}</h2>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${STATUS_STYLE[selected.verification_status]}`}>
                  {selected.verification_status}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-zinc-50 rounded-lg p-2"><dt className="text-zinc-500">Coordinates</dt><dd className="font-mono">{Number(selected.latitude).toFixed(6)}, {Number(selected.longitude).toFixed(6)}</dd></div>
                <div className="bg-zinc-50 rounded-lg p-2"><dt className="text-zinc-500">Accuracy</dt><dd className="font-mono">{selected.accuracy_meters != null ? `±${Number(selected.accuracy_meters).toFixed(1)} m` : "unknown"}</dd></div>
                <div className="bg-zinc-50 rounded-lg p-2"><dt className="text-zinc-500">Captured</dt><dd className="font-mono">{selected.captured_at ? new Date(selected.captured_at).toLocaleString() : "—"}</dd></div>
                <div className="bg-zinc-50 rounded-lg p-2"><dt className="text-zinc-500">Source</dt><dd className="font-mono">{selected.source}</dd></div>
                <div className="bg-zinc-50 rounded-lg p-2"><dt className="text-zinc-500">Captured by (user id)</dt><dd className="font-mono">{selected.captured_by ?? "—"}</dd></div>
                <div className="bg-zinc-50 rounded-lg p-2"><dt className="text-zinc-500">Building / floor / room</dt><dd className="font-mono">{selected.building_id ?? "—"} / {selected.floor_id ?? "—"} / {selected.room_id ?? "—"}</dd></div>
              </dl>

              <div>
                <div className="text-xs font-bold text-zinc-700 mb-1.5">Photos ({photos.length})</div>
                {photos.length === 0 ? (
                  <p className="text-xs text-zinc-500">No photos attached.</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {photos.map((p) => (
                      <PhotoThumb key={p.id} photo={p}
                        onVerified={(np) => setPhotos((prev) => prev.map((x) => (x.id === np.id ? { ...x, verification_status: np.verification_status } : x)))} />
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t border-zinc-100 pt-3">
                <div className="text-xs font-bold text-zinc-700">Correct metadata (never auto-verifies)</div>
                <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })}
                  className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-sm" placeholder="Name" />
                <textarea value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })}
                  rows={2} className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-sm" placeholder="Description" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}
                    className="px-3 py-2 border border-zinc-200 rounded-xl text-sm bg-white">
                    {CAPTURE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select value={edit.building_id} onChange={(e) => setEdit({ ...edit, building_id: e.target.value })}
                    className="px-3 py-2 border border-zinc-200 rounded-xl text-sm bg-white">
                    <option value="">No building</option>
                    {buildings.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input value={edit.accuracy_meters} onChange={(e) => setEdit({ ...edit, accuracy_meters: e.target.value })}
                    placeholder="Accuracy (m)" inputMode="decimal" className="px-3 py-2 border border-zinc-200 rounded-xl text-sm" />
                  <select value={edit.source} onChange={(e) => setEdit({ ...edit, source: e.target.value })}
                    className="px-3 py-2 border border-zinc-200 rounded-xl text-sm bg-white">
                    {["MANUAL", "GPS", "IMPORTED", "GOOGLE_MAPS_REFERENCE", "OTHER"].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <Button onClick={saveEdits} disabled={saving} variant="outline" className="w-full">Save corrections</Button>
              </div>

              <div className="border-t border-zinc-100 pt-3">
                <div className="text-xs font-bold text-zinc-700 mb-2 flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> Verification (backend-controlled)</div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={verifying} onClick={() => verify("REVIEWED")}>
                    <Eye className="w-3.5 h-3.5 mr-1" />Reviewed
                  </Button>
                  <Button size="sm" disabled={verifying} onClick={() => verify("VERIFIED")}>
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />Verify
                  </Button>
                  <Button size="sm" variant="ghost" disabled={verifying} onClick={() => verify("UNVERIFIED")}>
                    <RotateCcw className="w-3.5 h-3.5 mr-1" />Unverify
                  </Button>
                </div>
              </div>
              {msg && <p className="text-xs text-zinc-600 bg-zinc-50 border border-zinc-200 rounded-xl p-2.5">{msg}</p>}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
