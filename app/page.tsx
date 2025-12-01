import Link from "next/link";
import { RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";
import { getContractsPage, getStats } from "@/lib/db";
import ContractSearch, { ContractListItem } from "@/components/ContractSearch";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

interface Props {
  searchParams: Promise<{ page?: string }>;
}

export default async function ContractsPage({ searchParams }: Props) {
  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page || "1", 10));
  const offset = (page - 1) * PAGE_SIZE;

  const [pageData, stats] = await Promise.all([
    getContractsPage(PAGE_SIZE, offset),
    getStats(),
  ]);

  const contracts: ContractListItem[] = pageData.contracts.map((c) => ({
    id: { block: c.block, tx: c.tx },
    status: (c.status as "active" | "error") ?? "active",
    name: c.name,
    symbol: c.symbol,
    txCount: c.tx_count,
    contractType: c.contract_type,
    factoryId:
      c.factory_block && c.factory_tx
        ? { block: c.factory_block, tx: c.factory_tx }
        : null,
    cloneCount: c.clone_count,
  }));

  const totalPages = Math.ceil(pageData.total / PAGE_SIZE);

  return (
    <div className="space-y-8">
      {/* Hero Header */}
      <div className="card-glow">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-white to-text-dim bg-clip-text text-transparent">
              Deployed Contracts
            </h1>
            <p className="text-text-dim mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-alkane-500 animate-pulse-slow" />
                {pageData.total.toLocaleString()} contracts
              </span>
              <span className="text-border">•</span>
              <span>{stats.transactions.toLocaleString()} transactions</span>
              {stats.lastHeight > 0 && (
                <>
                  <span className="text-border">•</span>
                  <span>Block {stats.lastHeight.toLocaleString()}</span>
                </>
              )}
            </p>
          </div>
          <Link
            href="/"
            className="btn-secondary flex items-center gap-2 shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Link>
        </div>
      </div>

      {/* Search & List */}
      <ContractSearch contracts={contracts} />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-6">
          <Link
            href={page > 1 ? `/?page=${page - 1}` : "#"}
            className={`btn-secondary flex items-center gap-1 ${
              page <= 1 ? "opacity-40 pointer-events-none" : ""
            }`}
            aria-disabled={page <= 1}
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Link>

          <div className="flex items-center gap-1 text-sm">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum: number;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (page <= 3) {
                pageNum = i + 1;
              } else if (page >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = page - 2 + i;
              }

              return (
                <Link
                  key={pageNum}
                  href={`/?page=${pageNum}`}
                  className={`w-10 h-10 flex items-center justify-center rounded-lg font-medium transition-colors ${
                    pageNum === page
                      ? "bg-alkane-500 text-surface"
                      : "hover:bg-surface-overlay text-text-dim hover:text-white"
                  }`}
                >
                  {pageNum}
                </Link>
              );
            })}
          </div>

          <Link
            href={page < totalPages ? `/?page=${page + 1}` : "#"}
            className={`btn-secondary flex items-center gap-1 ${
              page >= totalPages ? "opacity-40 pointer-events-none" : ""
            }`}
            aria-disabled={page >= totalPages}
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
