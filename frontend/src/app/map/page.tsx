"use client";
import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { locationsAPI, nodesAPI, edgesAPI } from "@/lib/api";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Search, MapPin, X, ChevronRight, Navigation, Filter,
  Building2, BookOpen, Utensils, Car, Trophy, Shield,
  Home as HomeIcon, FlaskConical, Cross, GraduationCap,
  Route, ArrowRight, Clock, MapPinned, Locate, CircleDot
} from "lucide-react";

type Location = {
  id: number; name: string; latitude: number; longitude: number;
  category: string; description?: string; marker_color?: string;
  building_id?: number | null; floor?: string | null;
  room_id?: number | null; floor_id?: number | null;
  verification_status?: string; source?: string;
  opening_hours?: string; phone?: string;
  slug?: string;
};

type NavNode = { id: number; latitude: number | null; longitude: number | null; };
type NavEdge = { id: number; from_node_id: number; to_node_id: number; };

type GraphRouteResponse = {
  success: boolean;
  origin_location_id?: number;
  destination_location_id?: number;
  origin_location_name?: string;
  destination_location_name?: string;
  distance_meters?: number;
  duration_seconds?: number;
  distance_text?: string;
  duration_text?: string;
  path_coordinates?: { latitude: number; longitude: number }[];
  steps?: { instruction: string; distance_text: string; duration_text: string }[];
  error?: string;
  detail?: string;
};

type RouteResult = {
  origin: Location;
  destination: Location;
  distance: string;
  duration: string;
  distanceMeters: number;
  pathCoords: { lat: number; lng: number }[];
  steps: { instruction: string; distance_text: string; duration_text: string }[];
};

const IMPORTANT_CATEGORIES = new Set(["ADMINISTRATION", "LIBRARY"]);
const IMPORTANT_NAMES = ["main gate", "central library", "fee portal", "engineering"];

function isImportant(loc: Location): boolean {
  if (loc.marker_color === "red") return true;
  if (loc.marker_color === "yellow") return false;
  if (IMPORTANT_CATEGORIES.has(loc.category)) return true;
  const n = loc.name.toLowerCase();
  return IMPORTANT_NAMES.some(k => n.includes(k));
}

const CATEGORIES = [
  { id: "All", label: "All", icon: Filter },
  { id: "BUILDING", label: "Buildings", icon: Building2 },
  { id: "DEPARTMENT", label: "Departments", icon: GraduationCap },
  { id: "LABORATORY", label: "Labs", icon: FlaskConical },
  { id: "LIBRARY", label: "Library", icon: BookOpen },
  { id: "HOSTEL", label: "Hostels", icon: HomeIcon },
  { id: "FOOD", label: "Food", icon: Utensils },
  { id: "PARKING", label: "Parking", icon: Car },
  { id: "SPORTS", label: "Sports", icon: Trophy },
  { id: "ADMINISTRATION", label: "Admin", icon: Shield },
  { id: "MEDICAL", label: "Medical", icon: Cross },
  { id: "OTHER", label: "Other", icon: MapPin },
];

const CampusMapPublic = dynamic(() => import("@/components/map/CampusMapPublic"), { ssr: false, loading: () => <div className="w-full h-[600px] lg:h-[calc(100vh-120px)] bg-zinc-900 rounded-2xl animate-pulse" /> });

export default function MapPage() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [selected, setSelected] = useState<Location | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [navEdges, setNavEdges] = useState<NavEdge[]>([]);
  const [navNodes, setNavNodes] = useState<NavNode[]>([]);
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);
  const [searchResults, setSearchResults] = useState<Location[]>([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Phase 6: Route state
  const [originId, setOriginId] = useState<number | null>(null);
  const [destId, setDestId] = useState<number | null>(null);
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [showRoutePanel, setShowRoutePanel] = useState(false);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [locRes, nodeRes, edgeRes] = await Promise.all([
        locationsAPI.listPublic({ limit: 200 }),
        nodesAPI.list().catch(() => ({ data: [] })),
        edgesAPI.list().catch(() => ({ data: [] })),
      ]);
      setLocations(locRes.data || []);
      setNavNodes(nodeRes.data || []);
      setNavEdges(edgeRes.data || []);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Backend is offline. Start the FastAPI server.";
      setError(msg);
    }
  }, []);

  // Fallback: also load all locations for route planning (admin may need full list)
  useEffect(() => {
    (async () => {
      try {
        const res = await locationsAPI.list({ limit: 200 });
        // Merge: keep public locations, add any non-public ones for route planning only
        setLocations(prev => {
          const prevIds = new Set(prev.map(l => l.id));
          const extras = (res.data || []).filter((l: Location) => !prevIds.has(l.id));
          return [...prev, ...extras];
        });
      } catch { /* ok */ }
    })();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setError(null);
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
      } catch (e: unknown) {
        if (!cancelled) {
          const msg = e instanceof Error ? e.message : "Backend is offline. Start the FastAPI server.";
          setError(msg);
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Debounced server-side search
  const debouncedSearch = useCallback((term: string) => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    if (!term || term.trim().length < 2) {
      setSearchResults([]);
      setShowSearchDropdown(false);
      return;
    }
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await locationsAPI.search(term.trim(), { limit: 8 });
        setSearchResults(res.data || []);
        setShowSearchDropdown(true);
      } catch {
        setSearchResults([]);
      }
    }, 250);
  }, []);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSearchSelect = (loc: Location) => {
    setSelected(loc);
    setShowSearchDropdown(false);
    setQuery(loc.name);
  };

  const filteredLocations = useMemo(() => {
    let res = [...locations];
    if (query) {
      const q = query.toLowerCase();
      res = res.filter(l =>
        l.name.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        (l.description && l.description.toLowerCase().includes(q))
      );
    }
    if (category !== "All") res = res.filter(l => l.category === category);
    return res;
  }, [query, category, locations]);

  const handleSelect = (loc: Location) => {
    setSelected(loc);
    setMobileInfoOpen(true);
  };

  const routeLines = (() => {
    // First priority: computed route polyline
    if (routeResult && routeResult.pathCoords.length >= 2) {
      return [{ path: routeResult.pathCoords.map(c => ({ lat: c.lat, lng: c.lng })) }];
    }
    // Fallback: all navigation edges
    const nodeMap = new Map<number, NavNode>();
    navNodes.forEach(n => { if (n.latitude != null && n.longitude != null) nodeMap.set(n.id, n); });
    return navEdges
      .map(e => {
        const from = nodeMap.get(e.from_node_id);
        const to = nodeMap.get(e.to_node_id);
        if (!from || !to) return null;
        return { path: [{ lat: from.latitude, lng: from.longitude }, { lat: to.latitude, lng: to.longitude }] };
      })
      .filter(Boolean) as { path: { lat: number; lng: number }[] }[];
  })();

  const calculateRoute = useCallback(async () => {
    if (!originId || !destId) return;
    setRouteLoading(true);
    setRouteError(null);
    setRouteResult(null);
    try {
      const res = await fetch(`/api/v1/navigation/graph-route`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin_location_id: originId, destination_location_id: destId, algorithm: "astar" }),
      });
      const data: GraphRouteResponse = await res.json();
      if (!data.success || !data.path_coordinates) {
        setRouteError(data.error || data.detail || "No route found");
        return;
      }
      const originLoc = locations.find(l => l.id === originId);
      const destLoc = locations.find(l => l.id === destId);
      setRouteResult({
        origin: originLoc!,
        destination: destLoc!,
        distance: data.distance_text || "",
        duration: data.duration_text || "",
        distanceMeters: data.distance_meters || 0,
        pathCoords: data.path_coordinates.map(c => ({ lat: c.latitude, lng: c.longitude })),
        steps: data.steps || [],
      });
    } catch (e: unknown) {
      setRouteError("Failed to calculate route. Is the backend running?");
    } finally {
      setRouteLoading(false);
    }
  }, [originId, destId, locations]);

  // Set destination when a location is selected
  useEffect(() => {
    if (selected && !showRoutePanel) {
      // Don't auto-set, let user open route panel
    }
  }, [selected, showRoutePanel]);

  return (
    <div className="min-h-[calc(100vh-68px)] bg-zinc-950">
      {/* Top bar */}
      <div className="sticky top-[68px] z-30 bg-zinc-900/95 backdrop-blur-xl border-b border-zinc-800">
        <div className="max-w-[1800px] mx-auto px-4 py-3 flex items-center gap-3">
          <div className="flex-1 relative" ref={searchRef}>
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              value={query}
              onChange={e => { setQuery(e.target.value); debouncedSearch(e.target.value); }}
              onFocus={() => { if (searchResults.length > 0) setShowSearchDropdown(true); }}
              placeholder="Search locations on campus..."
              className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500/50"
              aria-label="Search campus locations"
              aria-autocomplete="list"
              aria-expanded={showSearchDropdown}
              role="combobox"
            />
            {query && (
              <button onClick={() => { setQuery(""); setSearchResults([]); setShowSearchDropdown(false); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                aria-label="Clear search">
                <X className="w-4 h-4" />
              </button>
            )}
            {/* Search dropdown */}
            {showSearchDropdown && searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-800 border border-zinc-700 rounded-xl shadow-2xl z-50 max-h-80 overflow-y-auto" role="listbox">
                {searchResults.map(loc => (
                  <button key={loc.id}
                    onClick={() => handleSearchSelect(loc)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-zinc-700 transition-colors text-left"
                    role="option"
                    aria-selected={selected?.id === loc.id}>
                    <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-white truncate">{loc.name}</div>
                      <div className="text-xs text-zinc-500 truncate">{loc.category}{loc.floor ? ` · Floor ${loc.floor}` : ""}</div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                  </button>
                ))}
              </div>
            )}
            {showSearchDropdown && searchResults.length === 0 && query.trim().length >= 2 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-800 border border-zinc-700 rounded-xl shadow-2xl z-50 p-4 text-center">
                <div className="text-sm text-zinc-500">No results for &ldquo;{query}&rdquo;</div>
              </div>
            )}
          </div>
          <div className="hidden sm:flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {CATEGORIES.map(c => {
              const active = category === c.id;
              return (
                <button key={c.id} onClick={() => setCategory(c.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                    active ? "bg-amber-500 text-zinc-900 border-amber-500 shadow-lg shadow-amber-500/20" : "bg-zinc-800 text-zinc-400 border-zinc-700 hover:bg-zinc-700 hover:text-white"
                  }`}>
                  <c.icon className="w-3.5 h-3.5" />{c.label}
                </button>
              );
            })}
          </div>
        </div>
        {/* Mobile category scroll */}
        <div className="sm:hidden px-4 pb-3 flex gap-1.5 overflow-x-auto scrollbar-none">
          {CATEGORIES.map(c => {
            const active = category === c.id;
            return (
              <button key={c.id} onClick={() => setCategory(c.id)}
                className={`shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                  active ? "bg-amber-500 text-zinc-900 border-amber-500" : "bg-zinc-800 text-zinc-400 border-zinc-700"
                }`}>
                <c.icon className="w-3 h-3" />{c.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-w-[1800px] mx-auto px-4 py-4">
        <div className="grid lg:grid-cols-[1fr_340px] gap-4">
          {/* Map */}
          <div className="relative">
            {error ? (
              <div className="w-full h-[500px] lg:h-[calc(100vh-180px)] bg-zinc-900 border border-zinc-800 rounded-2xl flex items-center justify-center p-6">
                <div className="text-center">
                  <MapPin className="w-10 h-10 text-zinc-600 mx-auto" />
                  <div className="mt-3 text-sm font-semibold text-zinc-400">Map unavailable</div>
                  <div className="text-xs text-zinc-600 mt-1">{error}</div>
                  <button onClick={loadData} className="mt-3 text-xs font-medium bg-amber-500 text-zinc-900 px-4 py-1.5 rounded-full hover:bg-amber-400">Retry</button>
                </div>
              </div>
            ) : (
              <CampusMapPublic
                locations={filteredLocations}
                selectedId={selected?.id}
                onSelect={handleSelect}
                routeLines={routeLines}
                heightClass="h-[500px] lg:h-[calc(100vh-180px)]"
              />
            )}
            {/* Legend */}
            <div className="absolute bottom-4 left-4 bg-zinc-900/90 backdrop-blur border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-400 flex items-center gap-4">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-amber-400 border border-amber-300" /> Normal</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-red-500 border border-red-400" /> Important</span>
              <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 bg-red-500 rounded" /> Route</span>
            </div>
          </div>

          {/* Sidebar */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col max-h-[calc(100vh-180px)] lg:sticky lg:top-[120px]">
            {!selected ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                {showRoutePanel ? (
                  /* Route Panel */
                  <div className="w-full space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Route className="w-5 h-5 text-amber-500" />
                        <span className="font-semibold text-white">Campus Route</span>
                      </div>
                      <button onClick={() => { setShowRoutePanel(false); setRouteResult(null); setRouteError(null); }}
                        className="w-7 h-7 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {/* Origin */}
                    <div>
                      <label className="text-xs font-medium text-zinc-500 mb-1 block">From</label>
                      <select value={originId ?? ""} onChange={e => setOriginId(Number(e.target.value) || null)}
                        className="w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30">
                        <option value="">Select origin...</option>
                        {locations.map(l => (
                          <option key={l.id} value={l.id}>{l.name}</option>
                        ))}
                      </select>
                    </div>
                    {/* Destination */}
                    <div>
                      <label className="text-xs font-medium text-zinc-500 mb-1 block">To</label>
                      <select value={destId ?? ""} onChange={e => setDestId(Number(e.target.value) || null)}
                        className="w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30">
                        <option value="">Select destination...</option>
                        {locations.map(l => (
                          <option key={l.id} value={l.id}>{l.name}</option>
                        ))}
                      </select>
                    </div>
                    {/* Calculate button */}
                    <button onClick={calculateRoute} disabled={!originId || !destId || routeLoading}
                      className="w-full flex items-center justify-center gap-2 bg-amber-500 text-zinc-900 py-2.5 rounded-xl text-sm font-semibold hover:bg-amber-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                      {routeLoading ? (
                        <span className="animate-spin w-4 h-4 border-2 border-zinc-900 border-t-transparent rounded-full" />
                      ) : (
                        <><Route className="w-4 h-4" /> Calculate Route</>
                      )}
                    </button>
                    {/* Route error */}
                    {routeError && (
                      <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-xs text-red-400">{routeError}</div>
                    )}
                    {/* Route result */}
                    {routeResult && (
                      <div className="space-y-3">
                        <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-3 space-y-2">
                          <div className="flex items-center gap-2 text-sm">
                            <MapPinned className="w-4 h-4 text-green-400 shrink-0" />
                            <span className="text-zinc-300 truncate">{routeResult.origin.name}</span>
                          </div>
                          <div className="flex items-center gap-2 text-sm">
                            <MapPin className="w-4 h-4 text-red-400 shrink-0" />
                            <span className="text-zinc-300 truncate">{routeResult.destination.name}</span>
                          </div>
                          <div className="flex items-center gap-4 pt-1 text-xs text-zinc-500">
                            <span className="flex items-center gap-1"><Navigation className="w-3 h-3" /> {routeResult.distance}</span>
                            <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {routeResult.duration}</span>
                          </div>
                        </div>
                        {/* Steps */}
                        <div className="space-y-1.5 max-h-48 overflow-y-auto">
                          {routeResult.steps.map((step, i) => (
                            <div key={i} className="flex items-start gap-2 text-xs text-zinc-400 bg-zinc-800/50 rounded-lg p-2">
                              <span className="w-5 h-5 rounded-full bg-zinc-700 flex items-center justify-center shrink-0 text-[10px] font-bold text-zinc-300">{i + 1}</span>
                              <div>
                                <div className="text-zinc-300">{step.instruction}</div>
                                <div className="text-zinc-600 mt-0.5">{step.distance_text} · {step.duration_text}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                        <button onClick={() => { setRouteResult(null); setOriginId(null); setDestId(null); }}
                          className="w-full text-xs text-zinc-500 hover:text-white transition-colors py-1">Clear route</button>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Default empty state */
                  <>
                    <div className="w-14 h-14 rounded-2xl bg-zinc-800 border border-zinc-700 flex items-center justify-center">
                      <MapPin className="w-7 h-7 text-zinc-600" />
                    </div>
                    <div className="mt-4 font-semibold text-zinc-300">Select a location</div>
                    <div className="text-sm text-zinc-500 mt-1 max-w-xs">Click any marker on the satellite map to see details and get directions.</div>
                    <button onClick={() => setShowRoutePanel(true)}
                      className="mt-4 inline-flex items-center gap-2 bg-amber-500 text-zinc-900 px-4 py-2 rounded-xl text-sm font-semibold hover:bg-amber-400 transition-colors">
                      <Route className="w-4 h-4" /> Campus Route
                    </button>
                    <div className="mt-4 flex items-center gap-3 text-xs text-zinc-600">
                      <span className="flex items-center gap-1"><span className="w-2 h-2 bg-amber-400 rounded-full" /> {filteredLocations.filter(l => !isImportant(l)).length} normal</span>
                      <span className="flex items-center gap-1"><span className="w-2 h-2 bg-red-500 rounded-full" /> {filteredLocations.filter(l => isImportant(l)).length} important</span>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex flex-col h-full">
                {/* Header */}
                <div className="relative h-32 bg-gradient-to-br from-amber-600 via-orange-600 to-red-600 flex items-end p-4">
                  <button onClick={() => { setSelected(null); setMobileInfoOpen(false); }}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/20 backdrop-blur flex items-center justify-center text-white hover:bg-white/30">
                    <X className="w-4 h-4" />
                  </button>
                  <div className="text-white">
                    <div className="flex items-center gap-2">
                      <span className={`w-3 h-3 rounded-full border-2 border-white ${isImportant(selected) ? "bg-red-500" : "bg-amber-400"}`} />
                      <span className="text-xs font-medium opacity-80">{selected.category}</span>
                    </div>
                    <div className="text-lg font-bold leading-tight mt-1">{selected.name}</div>
                  </div>
                </div>
                {/* Body */}
                <div className="p-4 flex-1 overflow-y-auto space-y-4">
                  {selected.description && (
                    <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-3">
                      <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">About</div>
                      <div className="text-sm text-zinc-300 leading-5 mt-1.5">{selected.description}</div>
                    </div>
                  )}
                  {/* Location metadata */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {selected.floor && (
                      <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-2.5">
                        <span className="text-zinc-500">Floor</span>
                        <div className="font-medium text-zinc-300 mt-0.5">{selected.floor}</div>
                      </div>
                    )}
                    {selected.building_id && (
                      <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-2.5">
                        <span className="text-zinc-500">Building ID</span>
                        <div className="font-medium text-zinc-300 mt-0.5">{selected.building_id}</div>
                      </div>
                    )}
                    <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-2.5">
                      <span className="text-zinc-500">Latitude</span>
                      <div className="font-mono text-zinc-300 mt-0.5">{selected.latitude.toFixed(5)}</div>
                    </div>
                    <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-2.5">
                      <span className="text-zinc-500">Longitude</span>
                      <div className="font-mono text-zinc-300 mt-0.5">{selected.longitude.toFixed(5)}</div>
                    </div>
                    {selected.verification_status && (
                      <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-2.5">
                        <span className="text-zinc-500">Status</span>
                        <div className={`font-medium mt-0.5 ${selected.verification_status === "VERIFIED" ? "text-green-400" : selected.verification_status === "REVIEWED" ? "text-blue-400" : "text-zinc-400"}`}>
                          {selected.verification_status}
                        </div>
                      </div>
                    )}
                    {selected.source && (
                      <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-2.5">
                        <span className="text-zinc-500">Source</span>
                        <div className="font-medium text-zinc-300 mt-0.5">{selected.source}</div>
                      </div>
                    )}
                  </div>
                  {selected.opening_hours && (
                    <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-2.5 text-xs">
                      <span className="text-zinc-500">Hours</span>
                      <div className="text-zinc-300 mt-0.5">{selected.opening_hours}</div>
                    </div>
                  )}
                  {selected.phone && (
                    <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-2.5 text-xs">
                      <span className="text-zinc-500">Phone</span>
                      <div className="text-zinc-300 mt-0.5">{selected.phone}</div>
                    </div>
                  )}
                  {/* Action buttons */}
                  <div className="flex gap-2">
                    <Link href={`/locations/${selected.id}`}
                      className="flex-1 inline-flex items-center justify-center gap-2 bg-amber-500 text-zinc-900 py-2.5 rounded-xl text-sm font-semibold hover:bg-amber-400 transition-colors">
                      View Details <ChevronRight className="w-4 h-4" />
                    </Link>
                    <button onClick={() => { setDestId(selected.id); setShowRoutePanel(true); }}
                      className="flex-1 inline-flex items-center justify-center gap-2 bg-zinc-800 border border-zinc-700 text-zinc-300 py-2.5 rounded-xl text-sm font-medium hover:bg-zinc-700 transition-colors">
                      <Route className="w-4 h-4" /> Route Here
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => { setOriginId(selected.id); setShowRoutePanel(true); }}
                      className="flex-1 inline-flex items-center justify-center gap-2 bg-zinc-800 border border-zinc-700 text-zinc-300 py-2.5 rounded-xl text-sm font-medium hover:bg-zinc-700 transition-colors">
                      <Locate className="w-4 h-4" /> Route From Here
                    </button>
                    <button onClick={() => {
                        if (navigator.geolocation) {
                          navigator.geolocation.getCurrentPosition(
                            (pos) => {
                              // Use device location as origin, selected as destination
                              // Find closest location to device position as origin
                              let closest = locations[0];
                              let minDist = Infinity;
                              for (const l of locations) {
                                const d = Math.hypot(l.latitude - pos.coords.latitude, l.longitude - pos.coords.longitude);
                                if (d < minDist) { minDist = d; closest = l; }
                              }
                              setOriginId(closest.id);
                              setDestId(selected.id);
                              setShowRoutePanel(true);
                            },
                            () => { /* GPS unavailable, just open panel */ }
                          );
                        }
                        setShowRoutePanel(true);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-2 bg-zinc-800 border border-zinc-700 text-zinc-300 py-2.5 rounded-xl text-sm font-medium hover:bg-zinc-700 transition-colors">
                      <CircleDot className="w-4 h-4" /> My Location → Here
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile bottom sheet */}
        {selected && mobileInfoOpen && (
          <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-zinc-900 border-t border-zinc-700 rounded-t-3xl shadow-2xl p-4 pb-6 z-40">
            <div className="w-10 h-1 bg-zinc-700 rounded-full mx-auto mb-3" />
            <div className="flex gap-3 items-start">
              <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isImportant(selected) ? "bg-red-500" : "bg-amber-500"} text-white`}>
                <MapPin className="w-5 h-5" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-white truncate">{selected.name}</div>
                <div className="text-xs text-zinc-400 truncate">{selected.category}</div>
              </div>
              <button onClick={() => { setSelected(null); setMobileInfoOpen(false); }} className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Link href={`/locations/${selected.id}`} className="bg-amber-500 text-zinc-900 py-2.5 rounded-xl text-sm font-semibold text-center">Details</Link>
              <button onClick={() => { setDestId(selected.id); setShowRoutePanel(true); setMobileInfoOpen(false); }}
                className="bg-zinc-800 border border-zinc-700 text-zinc-300 py-2.5 rounded-xl text-sm font-medium text-center">Route To</button>
              <button onClick={() => { setOriginId(selected.id); setShowRoutePanel(true); setMobileInfoOpen(false); }}
                className="bg-zinc-800 border border-zinc-700 text-zinc-300 py-2.5 rounded-xl text-sm font-medium text-center">Route From</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
