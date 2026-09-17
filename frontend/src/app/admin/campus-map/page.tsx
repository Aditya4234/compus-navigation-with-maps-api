"use client";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { locationsAPI, nodesAPI, edgesAPI } from "@/lib/api";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  MapPin, Plus, Trash2, Link2, ArrowLeft, Save, AlertTriangle,
  CheckCircle2, Loader2
} from "lucide-react";

const CampusMapAdmin = dynamic(() => import("@/components/map/CampusMapAdmin"), {
  ssr: false,
  loading: () => <div className="w-full h-[600px] bg-zinc-50 border border-zinc-200 rounded-2xl animate-pulse" />
});

type Location = {
  id: number; name: string; latitude: number; longitude: number;
  category: string; description?: string; marker_color?: string;
  building_id?: number | null;
};
type NavNode = { id: number; latitude: number | null; longitude: number | null; building_id: number | null; name: string | null; };
type NavEdge = { id: number; from_node_id: number; to_node_id: number; distance?: number; estimated_time?: number; };

type Mode = "view" | "add-pin" | "connect" | "delete-route";

export default function AdminCampusMapPage() {
  const { user } = useAuth();
  const [locations, setLocations] = useState<Location[]>([]);
  const [navNodes, setNavNodes] = useState<NavNode[]>([]);
  const [navEdges, setNavEdges] = useState<NavEdge[]>([]);
  const [mode, setMode] = useState<Mode>("view");
  const [toast, setToast] = useState<{ type: "success" | "error"; msg: string } | null>(null);

  // Add pin state
  const [pinForm, setPinForm] = useState({ name: "", category: "BUILDING", description: "", latitude: 0, longitude: 0, marker_color: "yellow" });
  const [pinPreview, setPinPreview] = useState<{ lat: number; lng: number } | null>(null);
  const [saving, setSaving] = useState(false);

  // Connect state
  const [connectFrom, setConnectFrom] = useState<Location | null>(null);
  const [connectTo, setConnectTo] = useState<Location | null>(null);
  const [connectDistance, setConnectDistance] = useState("");
  const [connectTime, setConnectTime] = useState("");
  const [connectPreview, setConnectPreview] = useState<{ from: Location; to: Location } | null>(null);

  // Delete route state
  const [deleteTarget, setDeleteTarget] = useState<NavEdge | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Graph validation state
  const [graphStats, setGraphStats] = useState<{ nodes: number; edges: number; components: number; orphan_nodes: number; duplicate_edges: number; locations_mapped: number; locations_total: number } | null>(null);
  const [validating, setValidating] = useState(false);

  const showToast = (type: "success" | "error", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = useCallback(async () => {
    try {
      const [locRes, nodeRes, edgeRes] = await Promise.all([
        locationsAPI.list({ limit: 200 }),
        nodesAPI.list().catch(() => ({ data: [] })),
        edgesAPI.list().catch(() => ({ data: [] })),
      ]);
      setLocations(locRes.data || []);
      setNavNodes(nodeRes.data || []);
      setNavEdges(edgeRes.data || []);
    } catch { /* ok */ }
  }, []);

  const validateGraph = useCallback(async () => {
    setValidating(true);
    try {
      const token = localStorage.getItem("access_token");
      const res = await fetch(`/api/v1/graph/validate`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.stats) setGraphStats(data.stats);
    } catch { /* ok */ } finally {
      setValidating(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role !== "ADMIN") return;
    let cancelled = false;
    (async () => {
      try {
        const [locRes, nodeRes, edgeRes] = await Promise.all([
          locationsAPI.list({ limit: 200 }),
          nodesAPI.list().catch(() => ({ data: [] })),
          edgesAPI.list().catch(() => ({ data: [] })),
        ]);
        if (!cancelled) {
          setLocations(locRes.data || []);
          setNavNodes(nodeRes.data || []);
          setNavEdges(edgeRes.data || []);
        }
      } catch { /* silent */ }
    })();
    return () => { cancelled = true; };
  }, [user]);

  if (!user) return <div className="max-w-7xl mx-auto p-6"><div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center text-sm">Please login as admin.</div></div>;
  if (user.role !== "ADMIN") return <div className="max-w-7xl mx-auto p-6"><div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center text-sm text-red-600">Admin access required.</div></div>;

  // --- Add Pin ---
  const handleMapClickForPin = (lat: number, lng: number) => {
    setPinPreview({ lat, lng });
    setPinForm(f => ({ ...f, latitude: lat, longitude: lng }));
  };

  const savePin = async () => {
    if (!pinForm.name.trim()) { showToast("error", "Name is required"); return; }
    setSaving(true);
    try {
      await locationsAPI.create({
        name: pinForm.name.trim(),
        category: pinForm.category,
        description: pinForm.description || null,
        latitude: pinForm.latitude,
        longitude: pinForm.longitude,
        marker_color: pinForm.marker_color,
        is_active: true,
      });
      showToast("success", "Location created successfully");
      setPinForm({ name: "", category: "BUILDING", description: "", latitude: 0, longitude: 0, marker_color: "yellow" });
      setPinPreview(null);
      setMode("view");
      loadData();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to create location";
      showToast("error", msg);
    } finally { setSaving(false); }
  };

  // --- Connect Locations ---
  const handleMarkerClickForConnect = (loc: Location) => {
    if (!connectFrom) {
      setConnectFrom(loc);
      setConnectPreview(null);
    } else if (!connectTo && loc.id !== connectFrom.id) {
      setConnectTo(loc);
      setConnectPreview({ from: connectFrom, to: loc });
    }
  };

  const saveConnection = async () => {
    if (!connectFrom || !connectTo) return;
    setSaving(true);
    try {
      // Find or create nodes for both locations
      let fromNode: NavNode | undefined = navNodes.find(n => n.latitude === connectFrom.latitude && n.longitude === connectFrom.longitude);
      let toNode: NavNode | undefined = navNodes.find(n => n.latitude === connectTo.latitude && n.longitude === connectTo.longitude);

      if (!fromNode) {
        const res = await nodesAPI.create({
          latitude: connectFrom.latitude, longitude: connectFrom.longitude,
          x: 0, y: 0, node_type: "OTHER", name: connectFrom.name, building_id: connectFrom.building_id || null,
        });
        fromNode = res.data as NavNode;
        setNavNodes(prev => [...prev, fromNode!]);
      }
      if (!toNode) {
        const res = await nodesAPI.create({
          latitude: connectTo.latitude, longitude: connectTo.longitude,
          x: 0, y: 0, node_type: "OTHER", name: connectTo.name, building_id: connectTo.building_id || null,
        });
        toNode = res.data as NavNode;
        setNavNodes(prev => [...prev, toNode!]);
      }

      // Calculate distance if not provided
      const R = 6371000;
      const toRad = (d: number) => d * Math.PI / 180;
      const dLat = toRad(connectTo.latitude - connectFrom.latitude);
      const dLon = toRad(connectTo.longitude - connectFrom.longitude);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(connectFrom.latitude)) * Math.cos(toRad(connectTo.latitude)) * Math.sin(dLon / 2) ** 2;
      const haversineDist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

      const distance = connectDistance ? parseFloat(connectDistance) : Math.round(haversineDist);
      const estimatedTime = connectTime ? parseFloat(connectTime) * 60 : distance / 1.4;

      await edgesAPI.create({
        from_node_id: fromNode!.id,
        to_node_id: toNode!.id,
        distance,
        estimated_time: estimatedTime,
        edge_type: "OUTDOOR",
        accessible: true,
        floor_change: false,
      });

      showToast("success", `Route connected: ${connectFrom.name} → ${connectTo.name}`);
      setConnectFrom(null);
      setConnectTo(null);
      setConnectPreview(null);
      setConnectDistance("");
      setConnectTime("");
      loadData();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to create route";
      showToast("error", msg);
    } finally { setSaving(false); }
  };

  // --- Delete Route ---
  const confirmDeleteRoute = (edge: NavEdge) => {
    setDeleteTarget(edge);
    setShowDeleteConfirm(true);
  };

  const executeDeleteRoute = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await edgesAPI.delete(deleteTarget.id);
      showToast("success", "Route deleted");
      setDeleteTarget(null);
      setShowDeleteConfirm(false);
      loadData();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to delete route";
      showToast("error", msg);
    } finally { setSaving(false); }
  };

  const routeLines = (() => {
    const nodeMap = new Map<number, NavNode>();
    navNodes.forEach(n => { if (n.latitude != null && n.longitude != null) nodeMap.set(n.id, n); });
    return navEdges
      .map(e => {
        const from = nodeMap.get(e.from_node_id);
        const to = nodeMap.get(e.to_node_id);
        if (!from || !to) return null;
        return { id: e.id, path: [{ lat: from.latitude, lng: from.longitude }, { lat: to.latitude, lng: to.longitude }] };
      })
      .filter(Boolean) as { id: number; path: { lat: number; lng: number }[] }[];
  })();

  const resetMode = () => {
    setMode("view");
    setPinPreview(null);
    setConnectFrom(null);
    setConnectTo(null);
    setConnectPreview(null);
    setConnectDistance("");
    setConnectTime("");
  };

  return (
    <div className="max-w-[1800px] mx-auto px-4 sm:px-6 py-6">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium ${toast.type === "success" ? "bg-emerald-500 text-white" : "bg-red-500 text-white"}`}>
          {toast.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap gap-3 items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/admin" className="text-zinc-500 hover:text-zinc-700"><ArrowLeft className="w-5 h-5" /></Link>
            <h1 className="text-2xl font-bold tracking-tight">Campus Map Editor</h1>
          </div>
          <p className="text-sm text-zinc-600 mt-0.5 ml-7">Add location pins, connect routes, manage the campus map</p>
        </div>
        <div className="flex gap-1.5 bg-zinc-100 p-1 rounded-full">
          {([
            { id: "view" as Mode, label: "View", icon: MapPin },
            { id: "add-pin" as Mode, label: "Add Pin", icon: Plus },
            { id: "connect" as Mode, label: "Connect", icon: Link2 },
            { id: "delete-route" as Mode, label: "Delete Route", icon: Trash2 },
          ]).map(m => (
            <button key={m.id} onClick={() => mode === m.id ? resetMode() : setMode(m.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium flex items-center gap-1.5 transition-all ${
                mode === m.id ? "bg-zinc-900 text-white shadow" : "text-zinc-600 hover:text-zinc-900"
              }`}>
              <m.icon className="w-3.5 h-3.5" />{m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mode indicator */}
      {mode !== "view" && (
        <div className={`mb-4 px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 ${
          mode === "add-pin" ? "bg-amber-50 text-amber-800 border border-amber-200" :
          mode === "connect" ? "bg-blue-50 text-blue-800 border border-blue-200" :
          "bg-red-50 text-red-800 border border-red-200"
        }`}>
          {mode === "add-pin" && <><Plus className="w-4 h-4" /> Click on the map to place a pin, then fill the form to save.</>}
          {mode === "connect" && <><Link2 className="w-4 h-4" /> {connectFrom ? (connectTo ? "Review connection below." : `Now click a second location to connect to "${connectFrom.name}".`) : "Click the first location to connect."}</>}
          {mode === "delete-route" && <><Trash2 className="w-4 h-4" /> Click a route line to delete it.</>}
          <button onClick={resetMode} className="ml-auto text-xs underline hover:no-underline">Cancel</button>
        </div>
      )}

      <div className="grid lg:grid-cols-[1fr_380px] gap-4">
        {/* Map */}
        <div className="bg-white border border-zinc-200 rounded-2xl shadow-sm overflow-hidden">
          <CampusMapAdmin
            locations={locations}
            mode={mode}
            routeLines={routeLines}
            pinPreview={pinPreview}
            connectPreview={connectPreview}
            connectFromId={connectFrom?.id}
            onMapClickForPin={mode === "add-pin" ? handleMapClickForPin : undefined}
            onMarkerClickForConnect={mode === "connect" ? handleMarkerClickForConnect : undefined}
            onRouteClickForDelete={mode === "delete-route" ? confirmDeleteRoute : undefined}
            heightClass="h-[560px] lg:h-[calc(100vh-220px)]"
          />
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Add Pin form */}
          {mode === "add-pin" && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-sm">
              <h3 className="font-semibold text-sm flex items-center gap-2"><Plus className="w-4 h-4 text-amber-600" /> Add Location Pin</h3>
              <div className="mt-4 space-y-3">
                <input placeholder="Location name *" value={pinForm.name} onChange={e => setPinForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-300" />
                <select value={pinForm.category} onChange={e => setPinForm(f => ({ ...f, category: e.target.value }))}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm">
                  {["BUILDING", "DEPARTMENT", "CLASSROOM", "LABORATORY", "LIBRARY", "HOSTEL", "FOOD", "PARKING", "MEDICAL", "SPORTS", "ADMINISTRATION", "EXAMINATION", "OTHER"].map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <textarea placeholder="Description (optional)" value={pinForm.description} onChange={e => setPinForm(f => ({ ...f, description: e.target.value }))}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm min-h-16 resize-none" />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-zinc-500 mb-1 block">Latitude</label>
                    <input type="number" step="any" value={pinForm.latitude || ""} onChange={e => setPinForm(f => ({ ...f, latitude: parseFloat(e.target.value) || 0 }))}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm font-mono" />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500 mb-1 block">Longitude</label>
                    <input type="number" step="any" value={pinForm.longitude || ""} onChange={e => setPinForm(f => ({ ...f, longitude: parseFloat(e.target.value) || 0 }))}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm font-mono" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-zinc-500 mb-1 block">Marker Color</label>
                  <div className="flex gap-2">
                    {["yellow", "red"].map(c => (
                      <button key={c} onClick={() => setPinForm(f => ({ ...f, marker_color: c }))}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium transition-all ${
                          pinForm.marker_color === c ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                        }`}>
                        <span className={`w-3 h-3 rounded-full ${c === "red" ? "bg-red-500" : "bg-amber-400"}`} />
                        {c === "red" ? "Important" : "Normal"}
                      </button>
                    ))}
                  </div>
                </div>
                {pinPreview && (
                  <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                    Pin at: {pinPreview.lat.toFixed(5)}, {pinPreview.lng.toFixed(5)}
                  </div>
                )}
                <button onClick={savePin} disabled={saving || !pinForm.name.trim()}
                  className="w-full bg-amber-500 text-zinc-900 py-2.5 rounded-xl text-sm font-semibold hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saving ? "Saving..." : "Save Location"}
                </button>
              </div>
            </div>
          )}

          {/* Connect form */}
          {mode === "connect" && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-sm">
              <h3 className="font-semibold text-sm flex items-center gap-2"><Link2 className="w-4 h-4 text-blue-600" /> Connect Locations</h3>
              <div className="mt-4 space-y-3">
                <div className={`p-3 rounded-xl border ${connectFrom ? "border-blue-200 bg-blue-50" : "border-dashed border-zinc-300 bg-zinc-50"}`}>
                  <div className="text-xs text-zinc-500">From</div>
                  {connectFrom ? (
                    <div className="text-sm font-semibold text-blue-800 mt-0.5">{connectFrom.name}</div>
                  ) : (
                    <div className="text-xs text-zinc-400 mt-0.5">Click a marker on the map</div>
                  )}
                </div>
                <div className={`p-3 rounded-xl border ${connectTo ? "border-blue-200 bg-blue-50" : "border-dashed border-zinc-300 bg-zinc-50"}`}>
                  <div className="text-xs text-zinc-500">To</div>
                  {connectTo ? (
                    <div className="text-sm font-semibold text-blue-800 mt-0.5">{connectTo.name}</div>
                  ) : (
                    <div className="text-xs text-zinc-400 mt-0.5">{connectFrom ? "Click a second marker" : "Select 'From' first"}</div>
                  )}
                </div>
                {connectFrom && connectTo && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs text-zinc-500 mb-1 block">Distance (m)</label>
                        <input type="number" placeholder="Auto-calculated" value={connectDistance} onChange={e => setConnectDistance(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm" />
                      </div>
                      <div>
                        <label className="text-xs text-zinc-500 mb-1 block">Walk time (min)</label>
                        <input type="number" placeholder="Auto-calculated" value={connectTime} onChange={e => setConnectTime(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm" />
                      </div>
                    </div>
                    <button onClick={saveConnection} disabled={saving}
                      className="w-full bg-blue-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors">
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                      {saving ? "Saving..." : "Create Route"}
                    </button>
                  </>
                )}
                {connectFrom && !connectTo && (
                  <button onClick={() => { setConnectFrom(null); setConnectPreview(null); }} className="text-xs text-zinc-500 hover:text-zinc-700 underline">Reset selection</button>
                )}
              </div>
            </div>
          )}

          {/* Delete route confirm */}
          {mode === "delete-route" && showDeleteConfirm && deleteTarget && (
            <div className="bg-white border border-red-200 rounded-2xl p-5 shadow-sm">
              <h3 className="font-semibold text-sm flex items-center gap-2 text-red-700"><Trash2 className="w-4 h-4" /> Delete Route</h3>
              <div className="mt-3 text-sm text-zinc-700">
                Are you sure you want to delete this route connection?
                <div className="mt-2 p-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono">
                  Node {deleteTarget.from_node_id} → Node {deleteTarget.to_node_id}
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <button onClick={() => { setShowDeleteConfirm(false); setDeleteTarget(null); }}
                  className="flex-1 bg-white border border-zinc-200 py-2 rounded-xl text-sm font-medium hover:bg-zinc-50">Cancel</button>
                <button onClick={executeDeleteRoute} disabled={saving}
                  className="flex-1 bg-red-600 text-white py-2 rounded-xl text-sm font-semibold hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  Delete
                </button>
              </div>
            </div>
          )}

          {/* Stats */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">Map Statistics</h3>
              <button onClick={validateGraph} disabled={validating}
                className="text-xs text-amber-600 hover:text-amber-700 font-medium disabled:opacity-50">
                {validating ? "Validating..." : "Validate Graph"}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold text-zinc-900">{locations.length}</div>
                <div className="text-xs text-zinc-600">Locations</div>
              </div>
              <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold text-zinc-900">{navEdges.length}</div>
                <div className="text-xs text-zinc-600">Routes</div>
              </div>
              <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold text-zinc-900">{navNodes.length}</div>
                <div className="text-xs text-zinc-600">Nav Nodes</div>
              </div>
              <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold text-amber-600">{locations.filter(l => l.marker_color !== "red").length}</div>
                <div className="text-xs text-zinc-600">Yellow Pins</div>
              </div>
            </div>
            {graphStats && (
              <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-xl text-xs space-y-1">
                <div className="font-semibold text-green-800">Graph Validation</div>
                <div className="text-green-700">Components: {graphStats.components} · Orphans: {graphStats.orphan_nodes} · Duplicates: {graphStats.duplicate_edges}</div>
                <div className="text-green-700">Locations mapped: {graphStats.locations_mapped}/{graphStats.locations_total}</div>
              </div>
            )}
          </div>

          {/* Existing routes list */}
          {mode === "delete-route" && navEdges.length > 0 && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-sm">
              <h3 className="font-semibold text-sm">Route Edges ({navEdges.length})</h3>
              <div className="mt-3 max-h-[300px] overflow-y-auto space-y-2">
                {navEdges.map(e => {
                  const fromNode = navNodes.find(n => n.id === e.from_node_id);
                  const toNode = navNodes.find(n => n.id === e.to_node_id);
                  return (
                    <div key={e.id} className="flex items-center justify-between p-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{fromNode?.name || `Node ${e.from_node_id}`} → {toNode?.name || `Node ${e.to_node_id}`}</div>
                        <div className="text-xs text-zinc-500">{e.distance ? `${Math.round(e.distance)}m` : "—"}</div>
                      </div>
                      <button onClick={() => confirmDeleteRoute(e)} className="p-1.5 hover:bg-white rounded-lg text-red-600 shrink-0">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick link */}
          <Link href="/map" className="block text-center text-sm text-zinc-500 hover:text-zinc-700 py-2">
            View public map →
          </Link>
        </div>
      </div>
    </div>
  );
}
