"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Play, Copy, Check } from "lucide-react";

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

export default function SimulatePage() {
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Simulate Contract Call</h1>
        <p className="text-gray-500 mt-1">
          Execute a dry-run without broadcasting
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Form */}
        <div className="card space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">
              Target Contract
            </label>
            <input
              type="text"
              placeholder="e.g., 2:1"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="input"
            />
            <p className="text-xs text-gray-500 mt-1">Format: block:tx</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Inputs</label>
            <input
              type="text"
              placeholder="e.g., 0 or 1,Alice,100"
              value={inputs}
              onChange={(e) => setInputs(e.target.value)}
              className="input"
            />
            <p className="text-xs text-gray-500 mt-1">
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
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Result</h3>
            {result && (
              <button
                onClick={() => copyToClipboard(JSON.stringify(result, null, 2))}
                className="text-gray-500 hover:text-white"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-green-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          {loading ? (
            <div className="text-center py-8 text-gray-500">Simulating...</div>
          ) : error ? (
            <div className="text-red-400 p-4 bg-red-500/10 rounded-lg">
              {error}
            </div>
          ) : result ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span
                  className={`badge ${
                    result.status === "success"
                      ? "badge-success"
                      : "badge-error"
                  }`}
                >
                  {result.status}
                </span>
                <span className="text-sm text-gray-500">
                  Gas: {result.gasUsed?.toLocaleString()}
                </span>
              </div>

              {result.execution?.error && (
                <div className="p-3 bg-red-500/10 rounded-lg text-red-400 text-sm">
                  {result.execution.error}
                </div>
              )}

              {result.decoded && Object.keys(result.decoded).length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-500">
                    Decoded Return
                  </p>
                  <div className="bg-[#1a1a24] rounded-lg p-4 space-y-2">
                    {result.decoded.asU128 && (
                      <div className="flex justify-between">
                        <span className="text-gray-500">u128</span>
                        <span className="font-mono">
                          {result.decoded.asU128}
                        </span>
                      </div>
                    )}
                    {result.decoded.asU64 && (
                      <div className="flex justify-between">
                        <span className="text-gray-500">u64</span>
                        <span className="font-mono">
                          {result.decoded.asU64}
                        </span>
                      </div>
                    )}
                    {result.decoded.asString && (
                      <div className="flex justify-between">
                        <span className="text-gray-500">string</span>
                        <span className="font-mono">
                          "{result.decoded.asString}"
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <details className="text-sm">
                <summary className="cursor-pointer text-gray-500 hover:text-white">
                  Raw Response
                </summary>
                <pre className="mt-2 p-4 bg-[#1a1a24] rounded-lg overflow-x-auto text-xs">
                  {JSON.stringify(result, null, 2)}
                </pre>
              </details>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              Enter contract details and click Simulate
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
