"use client";
import { useRef, useState, useEffect, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Sparkles,
  Pencil,
  Code2,
  Search,
  Lightbulb,
  AtSign,
  Settings2,
  MapPin,
  Navigation,
  Send,
  Mic,
  X,
  Loader2,
  Lock,
  Clock3,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { locationsAPI, aiAPI } from "@/lib/api";
import CampusMap from "@/components/map/CampusMap";

// --- Styles matching template intent ---
const pageStyle: CSSProperties = { minHeight: "100%" };
const composerInputStyle: CSSProperties = { minHeight: 84 };
const categoriesStyle: CSSProperties = { paddingInline: "var(--spacing-3, 12px)" };

// Suggestion cards per category (template exact copy, adapted)
const CATEGORY_SUGGESTIONS: Record<string, Array<{ heading: string; body: string; prompt: string }>> = {
  writing: [
    { heading: "Draft a professional email", body: "Compose a clear, polished email for any audience", prompt: "Help me draft a professional email" },
    { heading: "Improve my writing", body: "Enhance the clarity, tone, and flow of my text", prompt: "Review and improve the following text:" },
    { heading: "Create a project proposal", body: "Write a proposal with goals, timeline, and deliverables", prompt: "Help me write a project proposal for" },
    { heading: "Summarize a document", body: "Condense a long document into key takeaways", prompt: "Summarize the following document into key points:" },
  ],
  coding: [
    { heading: "Debug my code", body: "Find and fix issues in a code snippet", prompt: "Help me debug the following code:" },
    { heading: "Write a function", body: "Generate a well-typed function with error handling", prompt: "Write a function that" },
    { heading: "Explain this code", body: "Break down complex code into understandable pieces", prompt: "Explain what the following code does:" },
    { heading: "Review my pull request", body: "Check for bugs, performance, and best practices", prompt: "Review this code for bugs and improvements:" },
  ],
  research: [
    { heading: "Compare options", body: "Analyze pros and cons of different approaches", prompt: "Compare the pros and cons of" },
    { heading: "Explain a concept", body: "Break down a complex topic in simple terms", prompt: "Explain the concept of" },
    { heading: "Find best practices", body: "Research standards and recommended approaches", prompt: "What are the best practices for" },
    { heading: "Summarize findings", body: "Compile research into a structured overview", prompt: "Summarize the key findings on" },
  ],
  creative: [
    { heading: "Brainstorm ideas", body: "Generate creative concepts for a project", prompt: "Brainstorm ideas for" },
    { heading: "Write a story", body: "Create an engaging narrative with characters", prompt: "Write a short story about" },
    { heading: "Design a concept", body: "Explore product or visual design ideas", prompt: "Help me design a concept for" },
    { heading: "Create a tagline", body: "Craft a memorable phrase for a brand or product", prompt: "Create a catchy tagline for" },
  ],
};

const CATEGORIES = [
  { key: "writing", label: "Writing", icon: Pencil },
  { key: "coding", label: "Coding", icon: Code2 },
  { key: "research", label: "Research", icon: Search },
  { key: "creative", label: "Creative", icon: Lightbulb },
] as const;

const MODE_OPTIONS = [
  { key: "auto", label: "Auto", icon: Sparkles },
  ...CATEGORIES,
  { key: "sensitive", label: "Sensitive", icon: Lock },
  { key: "deep", label: "Deep Mode", icon: Clock3 },
] as const;

const TOKEN_MODES: Record<string, string> = {
  sensitive: "/sensitive",
  deep: "/deep-mode",
};

// Triggers data for @ and /
const MENTION_ITEMS = [
  { id: "cindy", label: "Cindy Zhang", role: "Design Systems" },
  { id: "alex", label: "Alex Johnson", role: "Frontend" },
  { id: "sam", label: "Sam Rivera", role: "Backend" },
  { id: "jordan", label: "Jordan Lee", role: "Product" },
  { id: "taylor", label: "Taylor Kim", role: "Design" },
  { id: "morgan", label: "Morgan Chen", role: "Infrastructure" },
];

const COMMAND_ITEMS = [
  { id: "summarize", label: "summarize", desc: "Summarize the conversation" },
  { id: "translate", label: "translate", desc: "Translate text to another language" },
  { id: "search", label: "search", desc: "Search the web or documents" },
  { id: "code", label: "code", desc: "Generate or explain code" },
  { id: "help", label: "help", desc: "Show available commands" },
];

type Msg = { role: "user" | "assistant"; text: string; card?: any };

export default function AIChatTemplate() {
  const router = useRouter();
  const { user } = useAuth();
  const [mode, setMode] = useState<string>("auto");
  const [category, setCategory] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const [attachments, setAttachments] = useState<string[]>([
    "project_brief.pdf",
    "wireframes_v2.fig",
    "api_spec.yaml",
    "user_research.csv",
    "brand_guidelines.pdf",
  ]);
  const [isModeMenuOpen, setIsModeMenuOpen] = useState(false);
  const [isRefMenuOpen, setIsRefMenuOpen] = useState(false);
  const [allLocations, setAllLocations] = useState<any[]>([]);
  const [foundLocation, setFoundLocation] = useState<any | null>(null);
  const [showMap, setShowMap] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const shouldFocusRef = useRef(false);

  const activeMode = MODE_OPTIONS.find((m) => m.key === mode) ?? MODE_OPTIONS[0];
  const suggestions = category ? CATEGORY_SUGGESTIONS[category] : null;

  const firstName = user?.name?.split(" ")[0] || "Andrew";

  useEffect(() => {
    locationsAPI
      .list()
      .then((r) => setAllLocations(r.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, foundLocation]);

  useEffect(() => {
    if (!isModeMenuOpen && shouldFocusRef.current) {
      shouldFocusRef.current = false;
      setTimeout(() => composerRef.current?.focus(), 50);
    }
  }, [isModeMenuOpen]);

  const insertToken = (label: string) => {
    // Orange token style — insert as plain token text for visual parity
    setInput((prev) => (prev ? `${prev} ${label} ` : `${label} `));
    composerRef.current?.focus();
  };

  const applySuggestion = (prompt: string) => {
    setInput(prompt + " ");
    composerRef.current?.focus();
  };

  const insertMention = (item: (typeof MENTION_ITEMS)[number]) => {
    const token = `@${item.label}`;
    setInput((prev) => (prev ? `${prev} ${token} ` : `${token} `));
    setIsRefMenuOpen(false);
    composerRef.current?.focus();
  };

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const names = Array.from(files).map((f) => f.name);
    setAttachments((prev) => [...prev, ...names]);
  };

  // Core: typing any location → open that location (chat + map + navigate)
  const handleSubmit = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text }]);
    setLoading(true);
    setShowMap(false);
    setFoundLocation(null);

    try {
      // Prefer AI agent (intelligent flow) if backend available
      const aiRes = await aiAPI.chat({ query: text }).then((r) => r.data).catch(() => null);

      if (aiRes && aiRes.response) {
        let card: any = aiRes.location || aiRes.room || aiRes.person || aiRes.building || null;
        // Handle route response
        if (aiRes.route) {
          const r = aiRes.route;
          const routeText = `\nRoute: ${r.distance_text || ""} ${r.duration_text || ""} · ${r.steps?.length || 0} steps${r.floor_changes ? ` · ${r.floor_changes} floor changes` : ""}`;
          const stepsPreview = r.steps
            ? "\n" + r.steps.slice(0, 4).map((s: any) => `• ${s.instruction}`).join("\n") + (r.steps.length > 4 ? `\n... +${r.steps.length - 4} more` : "")
            : "";
          card = { ...card, _route: r, name: card?.name || aiRes.destination_text || aiRes.query, category: card?.category || "Route" };
          setMessages((m) => [...m, { role: "assistant", text: aiRes.response + routeText + stepsPreview, card }]);
          // If location/building present, prepare map
          const locForMap = card?.latitude ? card : aiRes.location || aiRes.building || aiRes.room || null;
          if (locForMap?.latitude) {
            setFoundLocation(locForMap);
            setShowMap(true);
          }
        } else {
          // Normalize card shapes
          if (aiRes.person) {
            card = {
              name: aiRes.person.name,
              category: "PERSON",
              description: aiRes.person.building ? `${aiRes.person.building} · ${aiRes.person.room || ""} ${aiRes.person.seat || ""}`.trim() : "Campus person",
              id: aiRes.person.id || 0,
              latitude: aiRes.person.latitude,
              longitude: aiRes.person.longitude,
            };
          } else if (aiRes.building) {
            card = {
              name: aiRes.building.name,
              category: "BUILDING",
              description: aiRes.building.description || "",
              id: aiRes.building.id,
              latitude: aiRes.building.latitude,
              longitude: aiRes.building.longitude,
            };
          } else if (aiRes.room) {
            card = {
              name: aiRes.room.room_number + (aiRes.room.name ? ` — ${aiRes.room.name}` : ""),
              category: aiRes.room.room_type || "ROOM",
              description: `${aiRes.room.building || ""} Floor ${aiRes.room.floor || ""}`,
              id: aiRes.room.id,
              latitude: aiRes.room.latitude,
              longitude: aiRes.room.longitude,
            };
          } else if (aiRes.location) {
            card = aiRes.location;
          }
          setMessages((m) => [...m, { role: "assistant", text: aiRes.response, card }]);
          if (card?.latitude && card?.longitude) {
            setFoundLocation(card);
            setShowMap(true);
          } else if (card?.name) {
            // Try to resolve card name to campus location for map
            const resolved = await locationsAPI.search(card.name).then((r) => r.data?.[0]).catch(() => null);
            if (resolved?.latitude) {
              setFoundLocation(resolved);
              setShowMap(true);
              // enrich card with coordinates for buttons
              setMessages((m) => {
                const copy = [...m];
                const last = copy[copy.length - 1];
                if (last?.card) last.card = { ...last.card, latitude: resolved.latitude, longitude: resolved.longitude, id: resolved.id };
                return copy;
              });
            }
          }
        }
      } else {
        // Fallback: direct campus search on typed location
        // Extract meaningful query (remove common filler phrases)
        const clean = text.replace(/where is|how do i reach|take me to|find|show me/gi, "").trim() || text;
        const searchRes = await locationsAPI.search(clean).then((r) => r.data).catch(() => []);
        let loc = searchRes?.[0] || null;
        // If no direct hit, try last two words (useful for "Where is the library?")
        if (!loc && text.split(" ").length > 2) {
          const alt = text.split(" ").slice(-2).join(" ");
          const altRes = await locationsAPI.search(alt).then((r) => r.data).catch(() => []);
          if (altRes?.length) loc = altRes[0];
        }
        if (loc) {
          setFoundLocation(loc);
          setShowMap(true);
          setMessages((m) => [
            ...m,
            {
              role: "assistant",
              text: `${loc.name} is in ${loc.floor || loc.building || "campus"} — ${loc.description || "MUIT Lucknow."}\nTap View on Map or Get Directions to open it.`,
              card: loc,
            },
          ]);
        } else {
          setMessages((m) => [
            ...m,
            {
              role: "assistant",
              text: `I couldn't find "${text}" on campus. Try: Central Library, DBMS Laboratory, Computer Science Dept., Cafeteria, or Administration Block. You can also try "Where is the library?"`,
            },
          ]);
        }
      }
    } catch {
      setMessages((m) => [...m, { role: "assistant", text: "Something went wrong. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
    // Trigger mention / command dropdown UX: user types @ or / — we keep simple typeahead hint
  };

  return (
    <div className="min-h-[calc(100vh-68px)] bg-[#fcfcfc] flex flex-col">
      {/* Centered layout like template: max 720px content width */}
      <div className="flex-1 flex justify-center px-4 sm:px-6 py-6">
        <div className="w-full max-w-[720px] flex flex-col gap-8" style={pageStyle}>
          {/* Greeting */}
          <div className="flex flex-col gap-1 pt-6">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-indigo-600" />
              </span>
              <p className="text-[15px] font-medium text-zinc-700">Hi, {firstName}</p>
            </div>
            <h1 className="text-[30px] sm:text-[36px] font-extrabold tracking-tight text-zinc-900 leading-none">Where should we start?</h1>
            <p className="text-sm text-zinc-500">Type any campus location — e.g. “Central Library”, “DBMS Lab”, “Cafeteria” — and it will open right here.</p>
          </div>

          {/* Composer — recreates ChatComposer without @astryxdesign */}
          <div className="bg-white border border-zinc-200 rounded-[24px] shadow-sm overflow-hidden">
            {/* Header actions */}
            <div className="flex items-center justify-between px-4 pt-3">
              <div className="flex items-center gap-1">
                <div className="relative">
                  <button
                    onClick={() => setIsRefMenuOpen((v) => !v)}
                    className="w-8 h-8 rounded-full hover:bg-zinc-100 flex items-center justify-center text-zinc-600"
                    title="Reference"
                    aria-label="Reference"
                  >
                    <AtSign className="w-4 h-4" />
                  </button>
                  {isRefMenuOpen && (
                    <div className="absolute left-0 top-9 z-20 w-[240px] bg-white border border-zinc-200 rounded-xl shadow-lg overflow-hidden">
                      <div className="px-3 py-2 text-xs font-semibold text-zinc-500">Mentions</div>
                      {MENTION_ITEMS.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => insertMention(item)}
                          className="w-full text-left px-3 py-2.5 hover:bg-zinc-50 flex flex-col"
                        >
                          <span className="text-sm font-medium text-zinc-900">{item.label}</span>
                          <span className="text-xs text-zinc-500">{item.role}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <input ref={fileInputRef} type="file" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
              </div>
              <span className="text-xs text-zinc-400 hidden sm:block">Press Enter to send • Shift+Enter for new line</span>
            </div>

            {/* Input */}
            <div className="px-4 pt-2">
              <textarea
                ref={composerRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Ask anything — try 'Where is the Central Library?'"
                style={composerInputStyle}
                rows={3}
                className="w-full resize-none bg-transparent border-0 focus:outline-none focus:ring-0 text-[15px] placeholder:text-zinc-400 leading-6 py-2"
              />
            </div>

            {/* Attachments drawer */}
            {attachments.length > 0 && (
              <div className="mx-4 mb-3 flex items-center gap-2 flex-wrap bg-zinc-50 border border-zinc-200 rounded-xl p-2">
                <span className="text-xs font-medium text-zinc-600 px-1">{attachments.length} files</span>
                {attachments.map((name) => (
                  <span key={name} className="inline-flex items-center gap-1.5 bg-white border border-zinc-200 rounded-full px-2.5 py-1 text-xs font-medium text-zinc-700">
                    {name}
                    <button onClick={() => setAttachments((prev) => prev.filter((n) => n !== name))} className="w-4 h-4 rounded-full hover:bg-zinc-100 flex items-center justify-center">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="ml-auto text-xs font-medium text-indigo-600 hover:text-indigo-700 px-2 py-1"
                >
                  + Add
                </button>
              </div>
            )}

            {/* Footer actions */}
            <div className="flex items-center justify-between px-3 py-3 border-t border-zinc-100 bg-zinc-50/50">
              <div className="flex items-center gap-1">
                <div className="relative">
                  <button
                    onClick={() => setIsModeMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 bg-white border border-zinc-200 rounded-full px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    {(() => {
                      const Icon = activeMode.icon;
                      return <Icon className="w-4 h-4 text-zinc-500" />;
                    })()}
                    {activeMode.label}
                  </button>
                  {isModeMenuOpen && (
                    <div className="absolute left-0 bottom-10 z-20 w-[200px] bg-white border border-zinc-200 rounded-xl shadow-lg overflow-hidden py-1">
                      {MODE_OPTIONS.map((opt) => {
                        const isDivider = opt.key === "sensitive";
                        const Icon = opt.icon;
                        return (
                          <div key={opt.key}>
                            {isDivider && <div className="h-px bg-zinc-100 my-1" />}
                            <button
                              onClick={() => {
                                const tokenLabel = TOKEN_MODES[opt.key];
                                if (tokenLabel) {
                                  insertToken(tokenLabel);
                                  shouldFocusRef.current = true;
                                  setIsModeMenuOpen(false);
                                } else {
                                  setMode(opt.key);
                                  setIsModeMenuOpen(false);
                                }
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-zinc-50 flex items-center gap-2 text-sm"
                            >
                              <Icon className="w-4 h-4 text-zinc-500" />
                              {opt.label}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="relative">
                  <button
                    onClick={() => {}}
                    className="inline-flex items-center gap-1.5 bg-white border border-zinc-200 rounded-full px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    <Settings2 className="w-4 h-4 text-zinc-500" />
                    Settings
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleSubmit()}
                  disabled={!input.trim() || loading}
                  className="w-9 h-9 rounded-full bg-zinc-900 text-white flex items-center justify-center hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Send"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* Category filters + suggestion cards */}
          <div className="flex flex-col gap-6" style={categoriesStyle}>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const active = category === cat.key;
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.key}
                    onClick={() => setCategory(active ? null : cat.key)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-sm font-medium transition-colors ${
                      active ? "bg-zinc-900 text-white border-zinc-900 shadow" : "bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {suggestions && (
              <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
                {suggestions.map((s) => (
                  <button
                    key={s.heading}
                    onClick={() => {
                      applySuggestion(s.prompt);
                      if (category) setMode(category);
                    }}
                    className="text-left bg-white border border-zinc-200 rounded-2xl p-4 hover:shadow-sm hover:border-zinc-300 transition-all"
                  >
                    <div className="font-semibold text-sm text-zinc-900">{s.heading}</div>
                    <div className="text-xs text-zinc-500 mt-1 leading-5">{s.body}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Messages + inline map (location opens here) */}
          {(messages.length > 0 || loading) && (
            <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="px-4 py-3 border-b border-zinc-200 flex items-center gap-2 bg-zinc-50/50">
                <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <div className="font-semibold text-sm">AI Campus Assistant</div>
                  <div className="text-xs text-zinc-500">MUIT Lucknow • Smart search — type a location to open it</div>
                </div>
              </div>
              <div className="max-h-[380px] overflow-auto p-4 space-y-4 bg-zinc-50/30">
                {messages.length === 0 && <div className="text-sm text-zinc-500">No messages yet. Try “Where is the DBMS Lab?”</div>}
                {messages.map((m, i) => (
                  <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${m.role === "user" ? "bg-zinc-900 text-white" : "bg-white border border-zinc-200"}`}>
                      <div className="whitespace-pre-wrap">{m.text}</div>
                      {m.card && (
                        <div className="mt-3 bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                          <div className="font-semibold text-sm flex gap-2 items-center">
                            <MapPin className="w-4 h-4 text-zinc-500" />
                            {m.card.name}
                          </div>
                          <div className="text-xs text-zinc-500">
                            {m.card.category}
                            {m.card.floor ? ` • ${m.card.floor}` : ""}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <Link
                              href={m.card.id ? `/locations/${m.card.id}` : "/map"}
                              className="text-xs font-medium border bg-white px-3 py-1.5 rounded-full hover:bg-zinc-50"
                            >
                              View Details
                            </Link>
                            <Link
                              href={m.card.id ? `/navigation?to=${m.card.id}` : `/navigation?to=${encodeURIComponent(m.card.name || "")}`}
                              className="text-xs font-semibold bg-indigo-600 text-white px-3 py-1.5 rounded-full flex gap-1 items-center hover:bg-indigo-700"
                            >
                              <Navigation className="w-3 h-3" /> Get Directions
                            </Link>
                            {m.card.latitude && (
                              <button
                                onClick={() => {
                                  setFoundLocation(m.card);
                                  setShowMap(true);
                                }}
                                className="text-xs font-medium border bg-white px-3 py-1.5 rounded-full hover:bg-zinc-50"
                              >
                                Show on Map
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="text-xs text-zinc-500 flex gap-2 items-center">
                    <span className="w-2 h-2 bg-indigo-600 rounded-full animate-pulse" /> AI is searching campus...
                  </div>
                )}
                <div ref={endRef} />
              </div>
            </div>
          )}

          {/* Inline Campus Map — opens when location typed */}
          {showMap && foundLocation && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-2 shadow-sm">
              <div className="px-3 py-2 flex items-center justify-between">
                <div className="text-sm font-semibold flex gap-2 items-center">
                  <MapPin className="w-4 h-4 text-indigo-600" />
                  {foundLocation.name} — Opened from chat
                </div>
                <div className="flex gap-2">
                  <Link href={`/navigation?to=${foundLocation.id || ""}`} className="text-xs font-semibold bg-indigo-600 text-white px-3 py-1.5 rounded-full hover:bg-indigo-700">
                    Get Directions
                  </Link>
                  <button onClick={() => setShowMap(false)} className="text-xs border bg-white px-3 py-1.5 rounded-full hover:bg-zinc-50">
                    Close
                  </button>
                </div>
              </div>
              <CampusMap
                locations={allLocations.length ? allLocations : [foundLocation]}
                selectedId={foundLocation.id}
                onSelect={(loc) => router.push(`/locations/${loc.id}`)}
                center={{ lat: foundLocation.latitude, lng: foundLocation.longitude }}
                heightClass="h-[420px]"
              />
              <div className="px-3 py-2 flex flex-wrap gap-2 text-xs">
                <Link href={`/locations/${foundLocation.id}`} className="font-medium text-indigo-600 hover:text-indigo-700">
                  View details →
                </Link>
                <Link href="/map" className="text-zinc-600 hover:text-zinc-900">
                  Open full campus map →
                </Link>
              </div>
            </div>
          )}

          {/* Hint when no map yet */}
          {!showMap && messages.length === 0 && (
            <div className="text-center text-xs text-zinc-400 pb-4">Tip: Type a location name like “Library”, “DBMS Lab”, or “Cafeteria” and press Enter — the location will open on the map right below the chat.</div>
          )}
        </div>
      </div>
    </div>
  );
}
