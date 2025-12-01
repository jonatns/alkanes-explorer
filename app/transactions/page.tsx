import Link from "next/link";
import { ArrowUpRight, ArrowDownLeft, Hexagon } from "lucide-react";
import { getTransactions } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const transactions = await getTransactions(undefined, undefined, 50, 0);

  return (
    <div className="space-y-8">
      <div className="card-glow">
        <h1 className="text-3xl font-bold tracking-tight">Transactions</h1>
        <p className="text-text-dim mt-2">
          {transactions.length} indexed transactions
        </p>
      </div>

      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-border bg-surface">
              <tr className="table-header">
                <th className="px-6 py-4 text-left">Transaction</th>
                <th className="px-6 py-4 text-left">Block</th>
                <th className="px-6 py-4 text-left">Contract</th>
                <th className="px-6 py-4 text-left">Opcode</th>
                <th className="px-6 py-4 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center">
                    <Hexagon className="w-12 h-12 text-text-dim mx-auto mb-4" />
                    <p className="text-text-dim">
                      No transactions indexed yet. Make sure the indexer is
                      running.
                    </p>
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.txid} className="table-row">
                    <td className="px-6 py-4">
                      <Link
                        href={`/trace?txid=${tx.txid}&vout=${tx.vout ?? 3}`}
                        className="flex items-center gap-2 text-alkane-400 hover:text-alkane-300 transition-colors"
                      >
                        <span className="font-mono text-sm">
                          {tx.txid.slice(0, 8)}...{tx.txid.slice(-8)}
                        </span>
                        {tx.status === "success" ? (
                          <ArrowUpRight className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <ArrowDownLeft className="w-4 h-4 text-rose-400" />
                        )}
                      </Link>
                    </td>
                    <td className="px-6 py-4 font-mono text-sm text-text-dim">
                      {tx.block_height || "-"}
                    </td>
                    <td className="px-6 py-4">
                      <Link
                        href={`/contracts/${tx.contract_block}/${tx.contract_tx}`}
                        className="font-mono text-sm text-text-dim hover:text-alkane-400 transition-colors"
                      >
                        {tx.contract_block}:{tx.contract_tx}
                      </Link>
                    </td>
                    <td className="px-6 py-4 font-mono text-sm text-text-dim">
                      {tx.opcode ?? "-"}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`badge ${
                          tx.status === "success"
                            ? "badge-success"
                            : "badge-error"
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
