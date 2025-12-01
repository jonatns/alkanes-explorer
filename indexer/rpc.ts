interface RpcResponse<T = unknown> {
  result?: T;
  error?: { message: string; code?: number };
  id: string;
  jsonrpc: string;
}

const RPC_URL =
  process.env.SANDSHREW_API_URL ||
  process.env.ALKANES_RPC_URL ||
  "http://localhost:18888";

const RPC_USER = process.env.ALKANES_RPC_USER || "user";
const RPC_PASSWORD = process.env.ALKANES_RPC_PASSWORD || "password";
const USE_SANSHREW = Boolean(process.env.SANDSHREW_API_URL);

const BASE_HEADERS: Record<string, string> = {
  "Content-Type": "application/json",
};

if (!USE_SANSHREW && RPC_USER) {
  BASE_HEADERS.Authorization = `Basic ${Buffer.from(
    `${RPC_USER}:${RPC_PASSWORD}`
  ).toString("base64")}`;
}

export interface RpcRequest {
  method: string;
  params: unknown[];
  id?: string | number;
}

export async function rpcCallBatch<T>(
  requests: RpcRequest[]
): Promise<(T | null)[]> {
  if (requests.length === 0) return [];

  const batch = requests.map((req, index) => ({
    jsonrpc: "2.0",
    id: req.id ?? index,
    method: req.method,
    params: req.params,
  }));

  const response = await fetch(RPC_URL, {
    method: "POST",
    headers: BASE_HEADERS,
    body: JSON.stringify(batch),
  });

  const data = (await response.json()) as (RpcResponse<T> | RpcResponse<T>)[];

  // Map results back to original order based on ID
  const resultMap = new Map<string | number, T | null>();
  
  if (Array.isArray(data)) {
    for (const res of data) {
      if (!res.error && res.result !== undefined) {
        resultMap.set(res.id, res.result);
      } else {
        resultMap.set(res.id, null);
      }
    }
  }

  return requests.map((req, index) => resultMap.get(req.id ?? index) ?? null);
}

export async function rpcCall<T>(
  method: string,
  params: unknown[],
  id = "indexer"
): Promise<T> {
  const response = await fetch(RPC_URL, {
    method: "POST",
    headers: BASE_HEADERS,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method,
      params,
    }),
  });

  const data = (await response.json()) as RpcResponse<T>;

  if (data.error) {
    throw new Error(data.error.message);
  }

  return data.result as T;
}
