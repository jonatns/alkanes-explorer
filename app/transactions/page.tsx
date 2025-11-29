import Link from "next/link";
import { ArrowUpRight, ArrowDownLeft } from "lucide-react";
import { getTransactions } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const transactions = await getTransactions(undefined, undefined, 50, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Transactions</h1>
        <p className="text-gray-500 mt-1">
          {transactions.length} indexed transactions
        </p>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full">
          <thead className="border-b border-[#2a2a3a]">
            <tr className="text-left text-sm text-gray-500">
              <th className="pb-4 font-medium">Transaction</th>
              <th className="pb-4 font-medium">Block</th>
              <th className="pb-4 font-medium">Contract</th>
              <th className="pb-4 font-medium">Opcode</th>
              <th className="pb-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2a2a3a]">
            {transactions.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-gray-500">
                  No transactions indexed yet. Make sure the indexer is running.
                </td>
              </tr>
            ) : (
              transactions.map((tx) => (
                <tr key={tx.txid} className="hover:bg-[#1a1a24]">
                  <td className="py-4">
                    <Link
                      href={`/trace?txid=${tx.txid}`}
                      className="flex items-center gap-2 text-bitcoin hover:underline"
                    >
                      <span className="font-mono text-sm">
                        {tx.txid.slice(0, 8)}...{tx.txid.slice(-8)}
                      </span>
                      {tx.status === "success" ? (
                        <ArrowUpRight className="w-4 h-4 text-green-400" />
                      ) : (
                        <ArrowDownLeft className="w-4 h-4 text-red-400" />
                      )}
                    </Link>
                  </td>
                  <td className="py-4 font-mono text-sm text-gray-400">
                    {tx.block_height || "-"}
                  </td>
                  <td className="py-4">
                    <Link
                      href={`/contracts/${tx.contract_block}/${tx.contract_tx}`}
                      className="font-mono text-sm hover:text-bitcoin"
                    >
                      {tx.contract_block}:{tx.contract_tx}
                    </Link>
                  </td>
                  <td className="py-4 font-mono text-sm">{tx.opcode ?? "-"}</td>
                  <td className="py-4">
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
  );
}
