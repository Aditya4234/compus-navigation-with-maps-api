"use client";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { buildingsAPI, floorsAPI, calibrationAPI } from "@/lib/api";
import { useRouter } from "next/navigation";
import {
  Building2, Layers, MapPin, Plus, Trash2, CheckCircle2,
  AlertTriangle, Navigation, Crosshair, Save, X
} from "lucide-react";

type Building = { id: number; name: string; code: string; latitude: number; longitude: number };
type Floor = { id: number; building_id: number; floor_number: number; floor_name?: string; width: number; height: number; verification_status?: string };
type CP = { id: number; floor_id: number; identifier: string; gps_latitude: number; gps_longitude: number; canvas_x: number; canvas_y: number; description?: string; source?: string; provenance: string; verification_status: string; is_active: boolean };

export default function CalibrationPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [selectedBuilding, setSelectedBuilding] = useState<number | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);
  const [points, setPoints] = useState<CP[]>([]);
  const [status, setStatus] = useState<{ status: string; point_count: number; transform_fitted: boolean; residual?: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // New point form
  const [newPoint, setNewPoint] = useState({ identifier: "", gps_latitude: 0, gps_longitude: 0, canvas_x: 0, canvas_y: 0, description: "", source: "", provenance: "MUIT_FIELD_SURVEY" });
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    if (user?.role !== "ADMIN") { router.push("/"); return; }
    buildingsAPI.list().then(r => setBuildings(r.data || [])).catch(() => {});
  }, [user, router]);

  useEffect(() => {
    if (!selectedBuilding) { setFloors([]); return; }
    floorsAPI.list(selectedBuilding).then(r => setFloors(r.data || [])).catch(() => {});
  }, [selectedBuilding]);

  const loadCalibration = useCallback(async (floorId: number) => {
    setLoading(true);
    setError(null);
    try {
      const [ptsRes, statusRes] = await Promise.all([
        calibrationAPI.listPoints(floorId),
        calibrationAPI.status(floorId),
      ]);
      setPoints(ptsRes.data || []);
      setStatus(statusRes.data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load calibration data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedFloor) loadCalibration(selectedFloor);
  }, [selectedFloor, loadCalibration]);

  const handleAddPoint = async () => {
    if (!selectedFloor) return;
    setError(null);
    setSuccess(null);
    try {
      await calibrationAPI.createPoint(selectedFloor, { ...newPoint, floor_id: selectedFloor });
      setSuccess(`Calibration point '${newPoint.identifier}' created`);
      setShowAddForm(false);
      setNewPoint({ identifier: "", gps_latitude: 0, gps_longitude: 0, canvas_x: 0, canvas_y: 0, description: "", source: "", provenance: "MUIT_FIELD_SURVEY" });
      loadCalibration(selectedFloor);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to create calibration point");
    }
  };

  const handleDelete = async (pointId: number) => {
    if (!selectedFloor || !confirm("Delete this calibration point?")) return;
    try {
      await calibrationAPI.deletePoint(selectedFloor, pointId);
      setSuccess("Calibration point deleted");
      loadCalibration(selectedFloor);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to delete");
    }
  };

  const handleVerify = async (pointId: number) => {
    if (!selectedFloor) return;
    try {
      await calibrationAPI.verifyPoint(selectedFloor, pointId);
      setSuccess("Calibration point verified");
      loadCalibration(selectedFloor);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to verify");
    }
  };

  const statusColor = (s: string) => {
    if (s === "VERIFIED") return "text-green-400";
    if (s === "READY") return "text-amber-400";
    return "text-red-400";
  };

  return (
    <div className="min-h-screen bg-zinc-950 p-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold text-white mb-2">Indoor Calibration</h1>
        <p className="text-sm text-zinc-400 mb-6">Manage GPS↔canvas calibration points for indoor floor plans</p>

        {/* Building / Floor selector */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div>
            <label className="text-xs font-medium text-zinc-500 mb-1 block">Building</label>
            <select value={selectedBuilding ?? ""} onChange={e => { setSelectedBuilding(Number(e.target.value) || null); setSelectedFloor(null); }}
              className="w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl text-sm text-white">
              <option value="">Select building...</option>
              {buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-zinc-500 mb-1 block">Floor</label>
            <select value={selectedFloor ?? ""} onChange={e => setSelectedFloor(Number(e.target.value) || null)}
              className="w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl text-sm text-white" disabled={!selectedBuilding}>
              <option value="">Select floor...</option>
              {floors.map(f => <option key={f.id} value={f.id}>Floor {f.floor_number} — {f.floor_name || `Level ${f.floor_number}`}</option>)}
            </select>
          </div>
        </div>

        {/* Status panel */}
        {selectedFloor && status && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-white">Calibration Status</h2>
              <span className={`text-sm font-bold ${statusColor(status.status)}`}>{status.status}</span>
            </div>
            <div className="grid grid-cols-3 gap-4 text-xs text-zinc-400">
              <div><span className="text-zinc-600">Points:</span> {status.point_count} / 2 min</div>
              <div><span className="text-zinc-600">Transform:</span> {status.transform_fitted ? "Fitted" : "Not fitted"}</div>
              <div><span className="text-zinc-600">Residual:</span> {status.residual != null ? `${status.residual.toFixed(2)}px` : "N/A"}</div>
            </div>
            {status.status === "INCOMPLETE" && (
              <div className="mt-3 flex items-center gap-2 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                <AlertTriangle className="w-3.5 h-3.5" /> Add at least 2 calibration points with valid GPS and canvas coordinates.
              </div>
            )}
          </div>
        )}

        {/* Error / Success */}
        {error && <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-xs text-red-400 mb-4">{error}</div>}
        {success && <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-3 text-xs text-green-400 mb-4">{success}</div>}

        {/* Calibration Points Table */}
        {selectedFloor && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden mb-6">
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
              <h3 className="text-sm font-semibold text-white">Calibration Points ({points.length})</h3>
              <button onClick={() => setShowAddForm(!showAddForm)}
                className="inline-flex items-center gap-1.5 bg-amber-500 text-zinc-900 px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-amber-400">
                <Plus className="w-3.5 h-3.5" /> Add Point
              </button>
            </div>

            {/* Add form */}
            {showAddForm && (
              <div className="px-4 py-4 bg-zinc-800/50 border-b border-zinc-800">
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <input placeholder="Identifier (e.g. CP1)" value={newPoint.identifier} onChange={e => setNewPoint(p => ({ ...p, identifier: e.target.value }))}
                    className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white" />
                  <select value={newPoint.provenance} onChange={e => setNewPoint(p => ({ ...p, provenance: e.target.value }))}
                    className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white">
                    <option value="MUIT_FIELD_SURVEY">MUIT Field Survey</option>
                    <option value="MUIT_ADMIN_PROVIDED">MUIT Admin Provided</option>
                    <option value="IMPORTED">Imported</option>
                    <option value="UNKNOWN">Unknown</option>
                  </select>
                </div>
                <div className="grid grid-cols-4 gap-3 mb-3">
                  <input type="number" step="any" placeholder="GPS Lat" value={newPoint.gps_latitude || ""} onChange={e => setNewPoint(p => ({ ...p, gps_latitude: parseFloat(e.target.value) || 0 }))}
                    className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white" />
                  <input type="number" step="any" placeholder="GPS Lng" value={newPoint.gps_longitude || ""} onChange={e => setNewPoint(p => ({ ...p, gps_longitude: parseFloat(e.target.value) || 0 }))}
                    className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white" />
                  <input type="number" step="any" placeholder="Canvas X" value={newPoint.canvas_x || ""} onChange={e => setNewPoint(p => ({ ...p, canvas_x: parseFloat(e.target.value) || 0 }))}
                    className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white" />
                  <input type="number" step="any" placeholder="Canvas Y" value={newPoint.canvas_y || ""} onChange={e => setNewPoint(p => ({ ...p, canvas_y: parseFloat(e.target.value) || 0 }))}
                    className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white" />
                </div>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <input placeholder="Source (e.g. GPS_RECEIVER)" value={newPoint.source} onChange={e => setNewPoint(p => ({ ...p, source: e.target.value }))}
                    className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white" />
                  <input placeholder="Description" value={newPoint.description} onChange={e => setNewPoint(p => ({ ...p, description: e.target.value }))}
                    className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white" />
                </div>
                <div className="flex gap-2">
                  <button onClick={handleAddPoint} className="bg-amber-500 text-zinc-900 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-amber-400">Save Point</button>
                  <button onClick={() => setShowAddForm(false)} className="bg-zinc-800 border border-zinc-700 text-zinc-300 px-4 py-2 rounded-lg text-sm hover:bg-zinc-700">Cancel</button>
                </div>
              </div>
            )}

            {/* Points table */}
            {loading ? (
              <div className="p-6 text-center text-zinc-500 text-sm">Loading...</div>
            ) : points.length === 0 ? (
              <div className="p-6 text-center text-zinc-500 text-sm">No calibration points. Add at least 2 points to enable GPS↔canvas transformation.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-zinc-500 border-b border-zinc-800">
                      <th className="px-4 py-2 font-medium">ID</th>
                      <th className="px-4 py-2 font-medium">GPS Lat</th>
                      <th className="px-4 py-2 font-medium">GPS Lng</th>
                      <th className="px-4 py-2 font-medium">Canvas X</th>
                      <th className="px-4 py-2 font-medium">Canvas Y</th>
                      <th className="px-4 py-2 font-medium">Provenance</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                      <th className="px-4 py-2 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {points.map(p => (
                      <tr key={p.id} className="border-b border-zinc-800/50 hover:bg-zinc-800/30">
                        <td className="px-4 py-2 text-white font-medium">{p.identifier}</td>
                        <td className="px-4 py-2 text-zinc-300 font-mono">{p.gps_latitude.toFixed(6)}</td>
                        <td className="px-4 py-2 text-zinc-300 font-mono">{p.gps_longitude.toFixed(6)}</td>
                        <td className="px-4 py-2 text-zinc-300 font-mono">{p.canvas_x.toFixed(1)}</td>
                        <td className="px-4 py-2 text-zinc-300 font-mono">{p.canvas_y.toFixed(1)}</td>
                        <td className="px-4 py-2 text-zinc-400">{p.provenance}</td>
                        <td className="px-4 py-2">
                          <span className={`font-medium ${p.verification_status === "VERIFIED" ? "text-green-400" : p.verification_status === "REJECTED" ? "text-red-400" : "text-zinc-400"}`}>
                            {p.verification_status}
                          </span>
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex gap-1">
                            {p.verification_status !== "VERIFIED" && (
                              <button onClick={() => handleVerify(p.id)} className="text-green-400 hover:text-green-300" title="Verify">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button onClick={() => handleDelete(p.id)} className="text-red-400 hover:text-red-300" title="Delete">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Help text */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-xs text-zinc-500 space-y-2">
          <h3 className="font-semibold text-zinc-400">How Calibration Works</h3>
          <p>Calibration points link GPS coordinates (WGS84) to canvas pixel positions on the floor plan. This enables converting between outdoor GPS and indoor canvas positions.</p>
          <ul className="list-disc list-inside space-y-1 text-zinc-600">
            <li>Minimum 2 points required for a similarity transform (preserves angles)</li>
            <li>3+ points enable a full affine transform (least-squares fit)</li>
            <li>Each point needs: a unique identifier, GPS lat/lng, and canvas x/y</li>
            <li>Points should be spread across the floor plan for best accuracy</li>
            <li>Only VERIFIED points are used for production routing</li>
            <li>Imported data remains IMPORT ≠ VERIFIED</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
