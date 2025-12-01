"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ArrowRight, Hexagon } from "lucide-react";
import FactoryCard from "./FactoryCard";

export interface ContractListItem {
  id: { block: number; tx: number };
  status: "active" | "error";
  name?: string;
  symbol?: string;
  txCount?: number;
  contractType?: string;
  factoryId?: { block: number; tx: number } | null;
  cloneCount?: number;
}

interface Props {
  contracts: ContractListItem[];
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
    return (
      id.includes(query) || name.includes(query) || symbol.includes(query)
    );
  });

  const handleDirectSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!directSearch) return;

    const match = directSearch.match(/^(\d+):(\d+)$/);
    if (match) {
      window.location.href = `/contracts/${match[1]}/${match[2]}`;
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text-dim" />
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
          <button type="submit" className="btn-secondary px-4">
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Results count */}
      {search && (
        <p className="text-sm text-text-dim">
          Showing {filtered.length} of {contracts.length} contracts
        </p>
      )}

      {/* Contract Grid */}
      <div className="grid grid-cols-1 gap-4">
        {filtered.length === 0 ? (
          <div className="card text-center py-16">
            <Hexagon className="w-12 h-12 text-text-dim mx-auto mb-4" />
            <p className="text-text-dim text-lg">
              {contracts.length === 0
                ? "No contracts found"
                : "No contracts match your search"}
            </p>
            {contracts.length === 0 && (
              <p className="text-sm text-text-dim/60 mt-2">
                Make sure the indexer API is running
              </p>
            )}
          </div>
        ) : (
          filtered.map((contract) => (
            <FactoryCard key={`${contract.id.block}-${contract.id.tx}`} contract={contract} />
          ))
        )}
      </div>
    </div>
  );
}
