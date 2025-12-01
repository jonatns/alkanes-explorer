"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, ChevronDown, Loader2 } from "lucide-react";
import HexagonBadge from "./HexagonBadge";
import type { ContractListItem } from "./ContractSearch";

interface FactoryCardProps {
  contract: ContractListItem;
}

export default function FactoryCard({ contract }: FactoryCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [clones, setClones] = useState<ContractListItem[]>([]);
  const [loading, setLoading] = useState(false);

  const hasClones = contract.cloneCount && contract.cloneCount > 0;

  const loadClones = async () => {
    if (expanded || !hasClones) return;
    
    setLoading(true);
    try {
      const res = await fetch(
        `/api/contracts/${contract.id.block}/${contract.id.tx}/clones`
      );
      const data = await res.json();
      
      if (data.success && data.data.clones) {
        setClones(
          data.data.clones.map((c: any) => ({
            id: { block: c.block, tx: c.tx },
            status: c.status,
            name: c.name,
            symbol: c.symbol,
            txCount: c.tx_count,
            contractType: c.contract_type,
            factoryId: { block: contract.id.block, tx: contract.id.tx },
          }))
        );
      }
    } catch (error) {
      console.error("Failed to load clones:", error);
    } finally {
      setLoading(false);
    }
  };

  const toggleExpanded = async () => {
    if (!expanded && clones.length === 0) {
      await loadClones();
    }
    setExpanded(!expanded);
  };

  return (
    <div className="card group hover:border-alkane-500/50 hover:shadow-alkane-500/5">
      {/* Main factory card */}
      <div className="flex items-center justify-between">
        <Link
          href={`/contracts/${contract.id.block}/${contract.id.tx}`}
          className="flex items-center gap-4 flex-1 min-w-0"
        >
          <HexagonBadge
            text={`${contract.id.block}:${contract.id.tx}`}
            size={56}
          />
          <div className="min-w-0 flex-1">
            <p className="font-semibold truncate text-white group-hover:text-alkane-400 transition-colors">
              {contract.name ||
                `Contract ${contract.id.block}:${contract.id.tx}`}
            </p>
            <p className="text-sm text-text-dim truncate flex items-center gap-2">
              <span>{contract.symbol || "Alkane"}</span>
              {contract.txCount ? (
                <>
                  <span className="text-border">•</span>
                  <span>{contract.txCount} txs</span>
                </>
              ) : null}
              {contract.contractType && contract.contractType !== "unknown" && (
                <>
                  <span className="text-border">•</span>
                  <span className="badge badge-info text-xs">
                    {contract.contractType}
                  </span>
                </>
              )}
              {hasClones && (
                <>
                  <span className="text-border">•</span>
                  <span className="text-alkane-400 text-xs font-medium">
                    {contract.cloneCount} clones
                  </span>
                </>
              )}
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-3 shrink-0">
          <span
            className={`badge ${
              contract.status === "active" ? "badge-success" : "badge-error"
            }`}
          >
            {contract.status}
          </span>
          
          {hasClones ? (
            <button
              onClick={toggleExpanded}
              className="p-2 hover:bg-surface-overlay rounded-lg transition-colors"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="w-5 h-5 text-text-dim animate-spin" />
              ) : expanded ? (
                <ChevronDown className="w-5 h-5 text-alkane-400" />
              ) : (
                <ChevronRight className="w-5 h-5 text-text-dim" />
              )}
            </button>
          ) : (
            <ChevronRight className="w-5 h-5 text-text-dim group-hover:text-alkane-400 transition-colors" />
          )}
        </div>
      </div>

      {/* Expanded clones list */}
      {expanded && clones.length > 0 && (
        <div className="mt-4 pt-4 border-t border-border space-y-2">
          <p className="text-xs text-text-dim uppercase tracking-wider font-medium mb-3">
            Cloned Contracts ({clones.length})
          </p>
          {clones.map((clone) => (
            <Link
              key={`${clone.id.block}-${clone.id.tx}`}
              href={`/contracts/${clone.id.block}/${clone.id.tx}`}
              className="flex items-center gap-3 p-3 rounded-lg hover:bg-surface-overlay transition-colors group/clone"
            >
              <HexagonBadge
                text={`${clone.id.block}:${clone.id.tx}`}
                size={40}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate group-hover/clone:text-alkane-400 transition-colors">
                  {clone.name || `Contract ${clone.id.block}:${clone.id.tx}`}
                </p>
                <p className="text-xs text-text-dim truncate">
                  {clone.symbol || "Alkane"}
                  {clone.txCount ? ` • ${clone.txCount} txs` : ""}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-text-dim group-hover/clone:text-alkane-400 transition-colors shrink-0" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

