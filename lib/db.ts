// Fetch data from indexer API
const INDEXER_API_URL = process.env.INDEXER_API_URL || "http://localhost:4001";

export interface ContractRecord {
  block: number;
  tx: number;
  name?: string;
  symbol?: string;
  deployed_at?: string;
  deployer?: string;
  status: string;
  contract_type?: string;
  factory_block?: number | null;
  factory_tx?: number | null;
  tx_count?: number;
  clone_count?: number;
}

export interface TransactionRecord {
  txid: string;
  block_height?: number;
  timestamp?: string;
  contract_block?: number;
  contract_tx?: number;
  opcode?: number;
  status: string;
  vout?: number;
  data?: string;
}

async function fetchIndexer<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${INDEXER_API_URL}${path}`, {
      cache: "no-store",
    });
    const data = await res.json();
    return data.success ? data.data : null;
  } catch (error) {
    console.error(`Indexer fetch error (${path}):`, error);
    return null;
  }
}

export interface ContractsPage {
  contracts: ContractRecord[];
  count: number;
  total: number;
}

export async function getContracts(
  limit = 100,
  offset = 0
): Promise<ContractRecord[]> {
  const data = await fetchIndexer<ContractsPage>(
    `/api/contracts?limit=${limit}&offset=${offset}`
  );
  return data?.contracts || [];
}

export async function getContractsPage(
  limit = 100,
  offset = 0,
  grouped = true
): Promise<ContractsPage> {
  const data = await fetchIndexer<ContractsPage>(
    `/api/contracts?limit=${limit}&offset=${offset}&grouped=${grouped}`
  );
  return data ?? { contracts: [], count: 0, total: 0 };
}

export async function getClones(
  factoryBlock: number,
  factoryTx: number,
  limit = 50,
  offset = 0
): Promise<ContractRecord[]> {
  const data = await fetchIndexer<{ clones: ContractRecord[] }>(
    `/api/contracts/${factoryBlock}/${factoryTx}/clones?limit=${limit}&offset=${offset}`
  );
  return data?.clones || [];
}

export async function getContract(
  block: number,
  tx: number
): Promise<{
  contract: ContractRecord;
  transactions: TransactionRecord[];
} | null> {
  return fetchIndexer(`/api/contracts/${block}/${tx}`);
}

export async function getTransactions(
  contractBlock?: number,
  contractTx?: number,
  limit = 50,
  offset = 0
): Promise<TransactionRecord[]> {
  let path = `/api/transactions?limit=${limit}&offset=${offset}`;
  if (contractBlock !== undefined && contractTx !== undefined) {
    path += `&contractBlock=${contractBlock}&contractTx=${contractTx}`;
  }
  const data = await fetchIndexer<{ transactions: TransactionRecord[] }>(path);
  return data?.transactions || [];
}

export async function getTransaction(
  txid: string
): Promise<TransactionRecord | null> {
  const data = await fetchIndexer<{ transaction: TransactionRecord }>(
    `/api/transactions/${txid}`
  );
  return data?.transaction || null;
}

export async function getStats(): Promise<{
  contracts: number;
  transactions: number;
  lastHeight: number;
}> {
  try {
    const res = await fetch(`${INDEXER_API_URL}/health`, { cache: "no-store" });
    const data = await res.json();
    return data.stats || { contracts: 0, transactions: 0, lastHeight: 0 };
  } catch {
    return { contracts: 0, transactions: 0, lastHeight: 0 };
  }
}

// Legacy sync functions (fallback when indexer is unavailable)
export function upsertContract(_contract: Partial<ContractRecord>) {
  // No-op - indexer handles this
}

export function insertTransaction(_tx: Partial<TransactionRecord>) {
  // No-op - indexer handles this
}
