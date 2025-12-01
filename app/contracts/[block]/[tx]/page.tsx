import Link from "next/link";
import { ArrowLeft, ExternalLink, Play, Hexagon } from "lucide-react";
import { getMeta, type ContractMeta } from "@/lib/rpc";
import { getContract } from "@/lib/db";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ block: string; tx: string }>;
}

export default async function ContractPage({ params }: Props) {
  const { block: blockStr, tx: txStr } = await params;
  const block = parseInt(blockStr);
  const tx = parseInt(txStr);

  const data = await getContract(block, tx);
  const contract = data?.contract;
  const transactions = data?.transactions || [];

  // Fetch contract metadata (ABI)
  const meta: ContractMeta | null = await getMeta(blockStr, txStr);

  return (
    <div className="space-y-8">
      {/* Back */}
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-text-dim hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to contracts
      </Link>

      {/* Header */}
      <div className="card-glow">
        <div className="flex items-center gap-5 mb-8">
          {/* Hexagon badge */}
          <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
            <div className="absolute inset-0 bg-alkane-500/15 hexagon" />
            <span className="text-alkane-400 font-bold text-lg z-10">
              {block}:{tx}
            </span>
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {meta?.name || contract?.name || `Contract ${block}:${tx}`}
            </h1>
            <p className="text-text-dim mt-1">
              {meta?.symbol || contract?.symbol || "Alkane Contract"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-surface rounded-xl p-4 border border-border">
            <p className="text-sm text-text-dim mb-1">Block</p>
            <p className="text-2xl font-bold">{block}</p>
          </div>
          <div className="bg-surface rounded-xl p-4 border border-border">
            <p className="text-sm text-text-dim mb-1">TX Index</p>
            <p className="text-2xl font-bold">{tx}</p>
          </div>
          <div className="bg-surface rounded-xl p-4 border border-border">
            <p className="text-sm text-text-dim mb-1">Status</p>
            <span
              className={`badge mt-1 ${
                contract?.status === "active" ? "badge-success" : "badge-error"
              }`}
            >
              {contract?.status || "active"}
            </span>
          </div>
          <div className="bg-surface rounded-xl p-4 border border-border">
            <p className="text-sm text-text-dim mb-1">Transactions</p>
            <p className="text-2xl font-bold">
              {contract?.tx_count || transactions.length || "-"}
            </p>
          </div>
        </div>
      </div>

      {/* Methods / ABI */}
      <div className="card">
        <h2 className="text-xl font-semibold mb-5">Methods (ABI)</h2>
        {meta?.methods && meta.methods.length > 0 ? (
          <div className="space-y-3">
            {meta.methods.map((method) => (
              <div
                key={method.opcode}
                className="bg-surface rounded-xl p-5 border border-border hover:border-border-hover transition-colors"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="px-2.5 py-1 bg-alkane-500/15 text-alkane-400 rounded-lg text-xs font-mono shrink-0">
                      {method.opcode}
                    </span>
                    <span className="font-semibold truncate">{method.name}</span>
                  </div>
                  <Link
                    href={`/simulate?target=${block}:${tx}&inputs=${method.opcode}`}
                    className="btn-secondary text-sm px-4 py-2 flex items-center gap-2 shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Simulate
                  </Link>
                </div>
                {(method.inputs?.length || method.returns) && (
                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                    {method.inputs && method.inputs.length > 0 && (
                      <div>
                        <span className="text-text-dim">Params: </span>
                        {method.inputs.map((input, i) => (
                          <span key={i} className="text-text-dim">
                            {i > 0 && ", "}
                            <span className="text-alkane-300">{input.type}</span>{" "}
                            <span className="text-white">{input.name}</span>
                          </span>
                        ))}
                      </div>
                    )}
                    {method.returns && method.returns !== "void" && (
                      <div>
                        <span className="text-text-dim">Returns: </span>
                        <span className="text-emerald-400">{method.returns}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <Hexagon className="w-12 h-12 text-text-dim mx-auto mb-4" />
            <p className="text-text-dim">
              No ABI available. Contract may not export{" "}
              <code className="text-alkane-400 bg-surface px-1.5 py-0.5 rounded">
                __meta
              </code>
              .
            </p>
            <p className="text-xs text-text-dim/60 mt-2">
              Use the Simulate page to call the contract directly with opcodes.
            </p>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="flex gap-4 flex-wrap">
        <Link
          href={`/simulate?target=${block}:${tx}`}
          className="btn flex items-center gap-2"
        >
          <ExternalLink className="w-4 h-4" />
          Simulate Call
        </Link>
      </div>

      {/* Recent Transactions */}
      <div className="card">
        <h2 className="text-xl font-semibold mb-5">Recent Transactions</h2>
        {transactions.length === 0 ? (
          <div className="text-center py-12">
            <Hexagon className="w-12 h-12 text-text-dim mx-auto mb-4" />
            <p className="text-text-dim">
              No indexed transactions yet. Make sure the indexer is running.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {transactions.map((t) => (
              <Link
                key={t.txid}
                href={`/trace?txid=${t.txid}`}
                className="block bg-surface rounded-xl p-5 border border-border hover:border-border-hover transition-colors"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <code className="text-sm text-alkane-400 font-mono">
                      {t.txid.slice(0, 16)}...{t.txid.slice(-8)}
                    </code>
                    <p className="text-xs text-text-dim mt-1.5">
                      Block {t.block_height} • Opcode {t.opcode ?? "-"}
                    </p>
                  </div>
                  <span
                    className={`badge shrink-0 ${
                      t.status === "success" ? "badge-success" : "badge-error"
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
