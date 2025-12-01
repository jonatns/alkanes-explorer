"use client";

import { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Play, Copy, Check, Hexagon } from "lucide-react";

interface SimulateResult {
  status: string;
  gasUsed: number;
  execution: {
    error: string | null;
    data: string;
  };
  decoded: {
    asU128?: string;
    asU64?: string;
    asU32?: string;
    asString?: string;
    byteLength?: number;
  };
}

function SimulateContent() {
  const searchParams = useSearchParams();
  const [target, setTarget] = useState("");
  const [inputs, setInputs] = useState("");
  const [result, setResult] = useState<SimulateResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // Prefill from URL params
  useEffect(() => {
    const targetParam = searchParams.get("target");
    const inputsParam = searchParams.get("inputs");

    if (targetParam) setTarget(targetParam);
    if (inputsParam) setInputs(inputsParam);
  }, [searchParams]);

  const handleSimulate = async () => {
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const inputArray = inputs
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, inputs: inputArray }),
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error);
      }

      setResult(data.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-8">
      <div className="card-glow">
        <h1 className="text-3xl font-bold tracking-tight">
          Simulate Contract Call
        </h1>
        <p className="text-text-dim mt-2">
          Execute a dry-run without broadcasting to the network
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Form */}
        <div className="card space-y-5">
          <div>
            <label className="block text-sm font-medium mb-2">
              Target Contract
            </label>
            <input
              type="text"
              placeholder="e.g., 2:1"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="input font-mono"
            />
            <p className="text-xs text-text-dim mt-2">Format: block:tx</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Inputs</label>
            <input
              type="text"
              placeholder="e.g., 0 or 1,Alice,100"
              value={inputs}
              onChange={(e) => setInputs(e.target.value)}
              className="input font-mono"
            />
            <p className="text-xs text-text-dim mt-2">
              Comma-separated. Numbers and strings supported.
            </p>
          </div>

          <button
            onClick={handleSimulate}
            disabled={!target || loading}
            className="btn w-full flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4" />
            {loading ? "Simulating..." : "Simulate"}
          </button>
        </div>

        {/* Results */}
        <div className="card">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-semibold text-lg">Result</h3>
            {result && (
              <button
                onClick={() => copyToClipboard(JSON.stringify(result, null, 2))}
                className="text-text-dim hover:text-white transition-colors"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="w-8 h-8 border-2 border-alkane-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-text-dim">Simulating...</p>
            </div>
          ) : error ? (
            <div className="text-rose-400 p-4 bg-rose-500/10 rounded-xl border border-rose-500/20">
              {error}
            </div>
          ) : result ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <span
                  className={`badge ${
                    result.status === "success" ? "badge-success" : "badge-error"
                  }`}
                >
                  {result.status}
                </span>
                <span className="text-sm text-text-dim">
                  Gas: {result.gasUsed?.toLocaleString()}
                </span>
              </div>

              {result.execution?.error && (
                <div className="p-4 bg-rose-500/10 rounded-xl border border-rose-500/20 text-rose-400 text-sm">
                  {result.execution.error}
                </div>
              )}

              {result.decoded && Object.keys(result.decoded).length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-text-dim">
                    Decoded Return
                  </p>
                  <div className="bg-surface rounded-xl p-4 border border-border space-y-3">
                    {result.decoded.asU128 && (
                      <div className="flex justify-between items-center">
                        <span className="text-text-dim text-sm">u128</span>
                        <span className="font-mono text-alkane-400">
                          {result.decoded.asU128}
                        </span>
                      </div>
                    )}
                    {result.decoded.asU64 && (
                      <div className="flex justify-between items-center">
                        <span className="text-text-dim text-sm">u64</span>
                        <span className="font-mono text-alkane-400">
                          {result.decoded.asU64}
                        </span>
                      </div>
                    )}
                    {result.decoded.asString && (
                      <div className="flex justify-between items-center">
                        <span className="text-text-dim text-sm">string</span>
                        <span className="font-mono text-emerald-400">
                          "{result.decoded.asString}"
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <details className="text-sm group">
                <summary className="cursor-pointer text-text-dim hover:text-white transition-colors">
                  Raw Response
                </summary>
                <pre className="mt-3 p-4 bg-surface rounded-xl border border-border overflow-x-auto text-xs font-mono">
                  {JSON.stringify(result, null, 2)}
                </pre>
              </details>
            </div>
          ) : (
            <div className="text-center py-12">
              <Hexagon className="w-12 h-12 text-text-dim mx-auto mb-4" />
              <p className="text-text-dim">
                Enter contract details and click Simulate
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SimulatePage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-12">
          <div className="w-8 h-8 border-2 border-alkane-500 border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      }
    >
      <SimulateContent />
    </Suspense>
  );
}
