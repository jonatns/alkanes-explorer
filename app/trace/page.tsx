"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Search, ChevronDown, ChevronRight, Hexagon } from "lucide-react";

interface TraceEvent {
  event: string;
  data: unknown;
}

function TraceContent() {
  const searchParams = useSearchParams();
  const [txid, setTxid] = useState("");
  const [vout, setVout] = useState("3");
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expandedEvents, setExpandedEvents] = useState<Set<number>>(new Set());

  const handleTraceWithParams = useCallback(
    async (txidValue: string, voutValue: string) => {
      setLoading(true);
      setError("");
      setTrace([]);

      try {
        const res = await fetch(
          `/api/trace?txid=${txidValue}&vout=${voutValue}`
        );
        const data = await res.json();

        if (!data.success) {
          throw new Error(data.error);
        }

        setTrace(data.data.trace || []);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Unknown error");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Prefill from URL params
  useEffect(() => {
    const txidParam = searchParams.get("txid");
    const voutParam = searchParams.get("vout");

    if (txidParam) setTxid(txidParam);
    if (voutParam) setVout(voutParam);

    // Auto-trace if txid is provided
    if (txidParam) {
      handleTraceWithParams(txidParam, voutParam || "3");
    }
  }, [searchParams, handleTraceWithParams]);

  const handleTrace = () => handleTraceWithParams(txid, vout);

  const toggleEvent = (index: number) => {
    const newExpanded = new Set(expandedEvents);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedEvents(newExpanded);
  };

  const getEventColor = (event: string) => {
    switch (event) {
      case "invoke":
        return "text-sky-400";
      case "return":
        return "text-emerald-400";
      case "call":
        return "text-violet-400";
      case "staticcall":
        return "text-alkane-400";
      case "log":
        return "text-amber-400";
      case "revert":
        return "text-rose-400";
      default:
        return "text-text-dim";
    }
  };

  const getEventBg = (event: string) => {
    switch (event) {
      case "invoke":
        return "bg-sky-500/10";
      case "return":
        return "bg-emerald-500/10";
      case "call":
        return "bg-violet-500/10";
      case "staticcall":
        return "bg-alkane-500/10";
      case "log":
        return "bg-amber-500/10";
      case "revert":
        return "bg-rose-500/10";
      default:
        return "bg-surface-overlay";
    }
  };

  return (
    <div className="space-y-8">
      <div className="card-glow">
        <h1 className="text-3xl font-bold tracking-tight">Transaction Trace</h1>
        <p className="text-text-dim mt-2">
          Inspect execution trace of an Alkanes transaction
        </p>
      </div>

      {/* Search */}
      <div className="card">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
          <div className="md:col-span-3">
            <label className="block text-sm font-medium mb-2">
              Transaction ID
            </label>
            <input
              type="text"
              placeholder="Enter txid..."
              value={txid}
              onChange={(e) => setTxid(e.target.value)}
              className="input font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">
              Output Index
            </label>
            <input
              type="number"
              value={vout}
              onChange={(e) => setVout(e.target.value)}
              className="input"
            />
          </div>
        </div>
        <button
          onClick={handleTrace}
          disabled={!txid || loading}
          className="btn mt-5 flex items-center gap-2"
        >
          <Search className="w-4 h-4" />
          {loading ? "Tracing..." : "Trace"}
        </button>
      </div>

      {/* Results */}
      {error ? (
        <div className="card text-rose-400 bg-rose-500/10 border-rose-500/20">
          {error}
        </div>
      ) : trace.length > 0 ? (
        <div className="card">
          <h3 className="font-semibold text-lg mb-5">
            Execution Trace
            <span className="ml-2 text-text-dim font-normal">
              ({trace.length} events)
            </span>
          </h3>
          <div className="space-y-3">
            {trace.map((event, index) => (
              <div
                key={index}
                className={`border rounded-xl overflow-hidden transition-colors ${
                  event.event === "revert" ||
                  (event.event === "return" && (event.data as any)?.status === "revert")
                    ? "border-rose-500/50 bg-rose-500/5"
                    : "border-border hover:border-border-hover"
                }`}
              >
                <button
                  onClick={() => toggleEvent(index)}
                  className="w-full flex items-center gap-3 p-4 hover:bg-surface-overlay/50 transition-colors text-left"
                >
                  {expandedEvents.has(index) ? (
                    <ChevronDown className="w-4 h-4 text-text-dim" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-text-dim" />
                  )}
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${getEventColor(
                      event.event
                    )} ${getEventBg(event.event)}`}
                  >
                    {event.event}
                  </span>
                  <span className="text-xs text-text-dim">#{index}</span>
                </button>
                {expandedEvents.has(index) && (
                  <div className="p-4 bg-surface border-t border-border">
                    <pre className="text-xs overflow-x-auto font-mono text-text-dim">
                      {JSON.stringify(event.data, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : loading ? (
        <div className="card text-center py-12">
          <div className="w-8 h-8 border-2 border-alkane-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-text-dim">Tracing...</p>
        </div>
      ) : (
        <div className="card text-center py-12">
          <Hexagon className="w-12 h-12 text-text-dim mx-auto mb-4" />
          <p className="text-text-dim">
            Enter a transaction ID and click Trace
          </p>
        </div>
      )}
    </div>
  );
}

export default function TracePage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-12">
          <div className="w-8 h-8 border-2 border-alkane-500 border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      }
    >
      <TraceContent />
    </Suspense>
  );
}
