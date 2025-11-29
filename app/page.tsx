import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { listContracts, type ContractInfo } from "@/lib/rpc";
import { getContracts, getStats } from "@/lib/db";
import ContractSearch from "@/components/ContractSearch";

export const dynamic = "force-dynamic";

async function loadContracts(): Promise<ContractInfo[]> {
  // Try indexer first
  const indexed = await getContracts(100, 0);
  
  if (indexed.length > 0) {
    return indexed.map((c) => ({
      id: { block: c.block, tx: c.tx },
      status: c.status as "active" | "error",
      name: c.name,
      symbol: c.symbol,
      txCount: c.tx_count,
    }));
  }

  // Fallback to RPC probe
  try {
    return await listContracts(100);
  } catch (error) {
    console.error("Failed to load contracts:", error);
    return [];
  }
}

export default async function ContractsPage() {
  const contracts = await loadContracts();
  const stats = await getStats();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Deployed Contracts</h1>
          <p className="text-gray-500 mt-1">
            {contracts.length} contracts • {stats.transactions} transactions indexed
            {stats.lastHeight > 0 && ` • Block ${stats.lastHeight}`}
          </p>
        </div>
        <Link href="/" className="btn flex items-center gap-2">
          <RefreshCw className="w-4 h-4" />
          Refresh
        </Link>
      </div>

      {/* Search & List */}
      <ContractSearch contracts={contracts} />
    </div>
  );
}
