interface IndexerResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

const INDEXER_API_URL =
  process.env.INDEXER_API_URL || "http://localhost:4001";

async function indexerRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers as HeadersInit | undefined);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${INDEXER_API_URL}${path}`, {
    cache: "no-store",
    ...init,
    headers,
  });

  if (!response.ok) {
    throw new Error(`Indexer request failed (${response.status})`);
  }

  const payload = (await response.json()) as IndexerResponse<T>;
  if (!payload.success) {
    throw new Error(payload.error || "Indexer API error");
  }
  return payload.data as T;
}

export async function simulate(
  target: { block: string; tx: string },
  inputs: string[]
): Promise<SimulateResult> {
  return indexerRequest<SimulateResult>("/api/simulate", {
    method: "POST",
    body: JSON.stringify({ target, inputs }),
  });
}

export async function trace(txid: string, vout: number): Promise<TraceEvent[]> {
  const params = new URLSearchParams({
    txid,
    vout: vout.toString(),
  });

  const data = await indexerRequest<{ trace: TraceEvent[] }>(
    `/api/trace?${params.toString()}`
  );
  return data.trace;
}

export async function getMeta(
  block: string,
  tx: string
): Promise<ContractMeta | null> {
  return indexerRequest<ContractMeta | null>(
    `/api/meta?block=${block}&tx=${tx}`
  );
}

export async function listContracts(limit = 100): Promise<ContractInfo[]> {
  const data = await indexerRequest<IndexerContractsResponse>(
    `/api/contracts?limit=${limit}`
  );

  return (
    data.contracts?.map((contract) => ({
      id: { block: contract.block, tx: contract.tx },
      status:
        contract.status === "error" || contract.status === "active"
          ? contract.status
          : "active",
      name: contract.name,
      symbol: contract.symbol,
      txCount: contract.tx_count,
    })) ?? []
  );
}

// Types
export interface SimulateResult {
  status: number;
  gasUsed: number;
  execution: {
    alkanes: unknown[];
    storage: { key: string; value: string }[];
    error: string | null;
    data: string;
  };
}

export interface TraceEvent {
  event: string;
  data: unknown;
}

export interface ContractMeta {
  name?: string;
  symbol?: string;
  methods?: MethodInfo[];
}

export interface MethodInfo {
  name: string;
  opcode: number;
  inputs?: { name: string; type: string }[];
  returns?: string;
}

export interface ContractInfo {
  id: { block: number; tx: number };
  status: "active" | "error";
  name?: string;
  symbol?: string;
  txCount?: number;
}

interface IndexerContractsResponse {
  contracts: Array<{
    block: number;
    tx: number;
    status: string;
    name?: string;
    symbol?: string;
    tx_count?: number;
  }>;
  count: number;
}
