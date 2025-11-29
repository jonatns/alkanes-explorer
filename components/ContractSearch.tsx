"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ChevronRight, ArrowRight } from "lucide-react";
import type { ContractInfo } from "@/lib/rpc";

interface Props {
  contracts: ContractInfo[];
}

export default function ContractSearch({ contracts }: Props) {
  const [search, setSearch] = useState("");
  const [directSearch, setDirectSearch] = useState("");

  const filtered = contracts.filter((contract) => {
    if (!search) return true;
    const id = `${contract.id.block}:${contract.id.tx}`;
    const name = contract.name?.toLowerCase() || "";
    const symbol = contract.symbol?.toLowerCase() || "";
    const query = search.toLowerCase();
    return id.includes(query) || name.includes(query) || symbol.includes(query);
  });

  const handleDirectSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!directSearch) return;
    
    // Parse block:tx format
    const match = directSearch.match(/^(\d+):(\d+)$/);
    if (match) {
      window.location.href = `/contracts/${match[1]}/${match[2]}`;
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
          <input
            type="text"
            placeholder="Filter contracts by ID or name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-12"
          />
        </div>
        
        {/* Direct lookup */}
        <form onSubmit={handleDirectSearch} className="flex gap-2">
          <input
            type="text"
            placeholder="Go to 2:1"
            value={directSearch}
            onChange={(e) => setDirectSearch(e.target.value)}
            className="input w-32"
          />
          <button type="submit" className="btn-secondary px-3">
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Results count */}
      {search && (
        <p className="text-sm text-gray-500">
          Showing {filtered.length} of {contracts.length} contracts
        </p>
      )}

      {/* Contract Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full card text-center py-12">
            <p className="text-gray-500">
              {contracts.length === 0
                ? "No contracts found"
                : "No contracts match your search"}
            </p>
            {contracts.length === 0 && (
              <p className="text-sm text-gray-600 mt-2">
                Make sure the Alkanes RPC is running
              </p>
            )}
          </div>
        ) : (
          filtered.map((contract) => (
            <Link
              key={`${contract.id.block}-${contract.id.tx}`}
              href={`/contracts/${contract.id.block}/${contract.id.tx}`}
              className="card hover:border-bitcoin transition-colors group"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-bitcoin/20 rounded-lg flex items-center justify-center">
                    <span className="text-bitcoin font-bold text-sm">
                      {contract.id.block}:{contract.id.tx}
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold">
                      {contract.name ||
                        `Contract ${contract.id.block}:${contract.id.tx}`}
                    </p>
                    <p className="text-sm text-gray-500">
                      {contract.symbol || "Alkane"}
                      {contract.txCount ? ` • ${contract.txCount} txs` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`badge ${
                      contract.status === "active"
                        ? "badge-success"
                        : "badge-error"
                    }`}
                  >
                    {contract.status}
                  </span>
                  <ChevronRight className="w-5 h-5 text-gray-500 group-hover:text-bitcoin transition-colors" />
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}

