interface RpcResponse<T = unknown> {
  result?: T;
  error?: { message: string; code?: number };
  id: string;
  jsonrpc: string;
}

const RPC_URL = process.env.ALKANES_RPC_URL || "http://localhost:18888";
const RPC_USER = process.env.ALKANES_RPC_USER || "user";
const RPC_PASSWORD = process.env.ALKANES_RPC_PASSWORD || "password";

async function rpcCall<T>(method: string, params: unknown[] = []): Promise<T> {
  const auth = Buffer.from(`${RPC_USER}:${RPC_PASSWORD}`).toString("base64");

  const response = await fetch(RPC_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${auth}`,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "explorer",
      method,
      params,
    }),
    cache: "no-store",
  });

  const data = (await response.json()) as RpcResponse<T>;

  if (data.error) {
    throw new Error(data.error.message);
  }

  return data.result as T;
}

export async function simulate(
  target: { block: string; tx: string },
  inputs: string[]
): Promise<SimulateResult> {
  return rpcCall("alkanes_simulate", [
    {
      alkanes: [],
      transaction: "0x",
      block: "0x",
      height: "20000",
      txindex: 0,
      target,
      inputs,
      pointer: 0,
      refundPointer: 0,
      vout: 0,
    },
  ]);
}

export async function trace(txid: string, vout: number): Promise<TraceEvent[]> {
  const bytes = Buffer.from(txid, "hex");
  const reversed = Buffer.from(bytes).reverse().toString("hex");
  return rpcCall("alkanes_trace", [{ txid: reversed, vout }]);
}

export async function getBalances(address: string): Promise<BalancesResult> {
  return rpcCall("alkanes_protorunesbyaddress", [
    {
      address,
      protocolTag: "1",
    },
  ]);
}

export async function getBlockCount(): Promise<number> {
  return rpcCall("btc_getblockcount", []);
}

export async function getMeta(
  block: string,
  tx: string
): Promise<ContractMeta | null> {
  try {
    const result = await rpcCall<AbiResponse>("alkanes_meta", [
      {
        alkanes: [],
        transaction: "0x",
        block: "0x",
        height: "0x",
        txindex: 0,
        target: { block, tx },
        inputs: [],
        pointer: 0,
        refundPointer: 0,
        vout: 0,
      },
    ]);

    if (!result || !result.methods) return null;

    // Transform to our format
    return {
      name: result.contract,
      methods: result.methods.map((m) => ({
        name: m.name,
        opcode: m.opcode,
        inputs: m.params?.map((p) => ({ name: p.name, type: p.type })),
        returns: m.returns,
      })),
    };
  } catch (e) {
    console.error("getMeta error:", e);
    return null;
  }
}

interface AbiResponse {
  contract: string;
  methods: {
    name: string;
    opcode: number;
    params?: { name: string; type: string }[];
    returns?: string;
  }[];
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

export async function listContracts(maxToCheck = 100): Promise<ContractInfo[]> {
  const contracts: ContractInfo[] = [];
  let consecutiveEmpty = 0;
  const MAX_EMPTY = 5; // Stop after 5 consecutive empty slots

  for (let tx = 1; tx <= maxToCheck; tx++) {
    try {
      const result = await simulate({ block: "2", tx: tx.toString() }, ["0"]);

      const status = result?.status ?? 1;
      const error = result?.execution?.error ?? "";

      const isBytecodeError =
        error.includes("end-of-file") ||
        error.includes("no binary") ||
        error.includes("bytecode");

      if (!isBytecodeError) {
        consecutiveEmpty = 0;
        contracts.push({
          id: { block: 2, tx },
          status: status === 0 ? "active" : "error",
        });
      } else {
        consecutiveEmpty++;
        if (consecutiveEmpty >= MAX_EMPTY) {
          break;
        }
      }
    } catch {
      consecutiveEmpty++;
      if (consecutiveEmpty >= MAX_EMPTY) {
        break;
      }
    }
  }

  return contracts;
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

export interface BalancesResult {
  outpoints: unknown[];
  balanceSheet: unknown[];
}

export interface ContractInfo {
  id: { block: number; tx: number };
  status: "active" | "error";
  name?: string;
  symbol?: string;
  txCount?: number;
}
