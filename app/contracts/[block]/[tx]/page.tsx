import Link from "next/link";
import { ArrowLeft, ExternalLink, Play } from "lucide-react";
import { getMeta, type ContractMeta } from "@/lib/rpc";
import { getContract } from "@/lib/db";

export const dynamic = "force-dynamic";

interface Props {
  params: { block: string; tx: string };
}

export default async function ContractPage({ params }: Props) {
  const block = parseInt(params.block);
  const tx = parseInt(params.tx);

  const data = await getContract(block, tx);
  const contract = data?.contract;
  const transactions = data?.transactions || [];

  // Fetch contract metadata (ABI)
  const meta: ContractMeta | null = await getMeta(params.block, params.tx);

  return (
    <div className="space-y-6">
      {/* Back */}
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-gray-400 hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to contracts
      </Link>

      {/* Header */}
      <div className="card">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 bg-bitcoin/20 rounded-xl flex items-center justify-center">
            <span className="text-bitcoin font-bold text-lg">
              {block}:{tx}
            </span>
          </div>
          <div>
            <h1 className="text-2xl font-bold">
              {meta?.name || contract?.name || `Contract ${block}:${tx}`}
            </h1>
            <p className="text-gray-500">
              {meta?.symbol || contract?.symbol || "Alkane Contract"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#1a1a24] rounded-lg p-4">
            <p className="text-sm text-gray-500">Block</p>
            <p className="text-xl font-bold">{block}</p>
          </div>
          <div className="bg-[#1a1a24] rounded-lg p-4">
            <p className="text-sm text-gray-500">TX Index</p>
            <p className="text-xl font-bold">{tx}</p>
          </div>
          <div className="bg-[#1a1a24] rounded-lg p-4">
            <p className="text-sm text-gray-500">Status</p>
            <span
              className={`badge ${
                contract?.status === "active" ? "badge-success" : "badge-error"
              }`}
            >
              {contract?.status || "active"}
            </span>
          </div>
          <div className="bg-[#1a1a24] rounded-lg p-4">
            <p className="text-sm text-gray-500">Transactions</p>
            <p className="text-xl font-bold">
              {contract?.tx_count || transactions.length || "-"}
            </p>
          </div>
        </div>
      </div>

      {/* Methods / ABI */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Methods (ABI)</h2>
        {meta?.methods && meta.methods.length > 0 ? (
          <div className="space-y-3">
            {meta.methods.map((method) => (
              <div
                key={method.opcode}
                className="bg-[#1a1a24] rounded-lg p-4 hover:bg-[#2a2a34] transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="px-2 py-1 bg-bitcoin/20 text-bitcoin rounded text-xs font-mono">
                      {method.opcode}
                    </span>
                    <span className="font-semibold">{method.name}</span>
                  </div>
                  <Link
                    href={`/simulate?target=${block}:${tx}&inputs=${method.opcode}`}
                    className="btn-secondary text-sm px-3 py-1 flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" />
                    Simulate
                  </Link>
                </div>
                {(method.inputs?.length || method.returns) && (
                  <div className="mt-3 flex gap-6 text-sm">
                    {method.inputs && method.inputs.length > 0 && (
                      <div>
                        <span className="text-gray-500">Params: </span>
                        {method.inputs.map((input, i) => (
                          <span key={i} className="text-gray-400">
                            {i > 0 && ", "}
                            <span className="text-cyan-400">{input.type}</span>{" "}
                            {input.name}
                          </span>
                        ))}
                      </div>
                    )}
                    {method.returns && method.returns !== "void" && (
                      <div>
                        <span className="text-gray-500">Returns: </span>
                        <span className="text-green-400">{method.returns}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-500">
              No ABI available. Contract may not export <code className="text-bitcoin">__meta</code>.
            </p>
            <p className="text-xs text-gray-600 mt-2">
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
        <h2 className="text-lg font-semibold mb-4">Recent Transactions</h2>
        {transactions.length === 0 ? (
          <p className="text-gray-500 text-center py-8">
            No indexed transactions yet. Make sure the indexer is running.
          </p>
        ) : (
          <div className="space-y-2">
            {transactions.map((t) => (
              <Link
                key={t.txid}
                href={`/trace?txid=${t.txid}`}
                className="block bg-[#1a1a24] rounded-lg p-4 hover:bg-[#2a2a34] transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <code className="text-sm text-bitcoin">
                      {t.txid.slice(0, 16)}...{t.txid.slice(-8)}
                    </code>
                    <p className="text-xs text-gray-500 mt-1">
                      Block {t.block_height} • Opcode {t.opcode ?? "-"}
                    </p>
                  </div>
                  <span
                    className={`badge ${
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
