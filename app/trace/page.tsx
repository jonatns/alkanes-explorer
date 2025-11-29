"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Search, ChevronDown, ChevronRight } from "lucide-react";

interface TraceEvent {
  event: string;
  data: unknown;
}

export default function TracePage() {
  const searchParams = useSearchParams();
  const [txid, setTxid] = useState("");
  const [vout, setVout] = useState("3");
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expandedEvents, setExpandedEvents] = useState<Set<number>>(new Set());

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
  }, [searchParams]);

  const handleTraceWithParams = async (txidValue: string, voutValue: string) => {
    setLoading(true);
    setError("");
    setTrace([]);

    try {
      const res = await fetch(`/api/trace?txid=${txidValue}&vout=${voutValue}`);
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
  };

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
        return "text-blue-400";
      case "return":
        return "text-green-400";
      case "call":
        return "text-purple-400";
      case "staticcall":
        return "text-cyan-400";
      case "log":
        return "text-yellow-400";
      default:
        return "text-gray-400";
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Transaction Trace</h1>
        <p className="text-gray-500 mt-1">
          Inspect execution trace of an Alkanes transaction
        </p>
      </div>

      {/* Search */}
      <div className="card">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
          className="btn mt-4 flex items-center gap-2"
        >
          <Search className="w-4 h-4" />
          {loading ? "Tracing..." : "Trace"}
        </button>
      </div>

      {/* Results */}
      {error ? (
        <div className="card text-red-400">{error}</div>
      ) : trace.length > 0 ? (
        <div className="card">
          <h3 className="font-semibold mb-4">
            Execution Trace ({trace.length} events)
          </h3>
          <div className="space-y-2">
            {trace.map((event, index) => (
              <div
                key={index}
                className="border border-[#2a2a3a] rounded-lg overflow-hidden"
              >
                <button
                  onClick={() => toggleEvent(index)}
                  className="w-full flex items-center gap-3 p-4 hover:bg-[#1a1a24] transition-colors text-left"
                >
                  {expandedEvents.has(index) ? (
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-gray-500" />
                  )}
                  <span className={`font-semibold ${getEventColor(event.event)}`}>
                    {event.event}
                  </span>
                  <span className="text-xs text-gray-500">#{index}</span>
                </button>
                {expandedEvents.has(index) && (
                  <div className="p-4 bg-[#1a1a24] border-t border-[#2a2a3a]">
                    <pre className="text-xs overflow-x-auto">
                      {JSON.stringify(event.data, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : loading ? (
        <div className="card text-center py-8 text-gray-500">Tracing...</div>
      ) : null}
    </div>
  );
}
