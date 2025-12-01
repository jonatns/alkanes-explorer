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

const BASE_HEADERS: Record<string, string> = {
  "Content-Type": "application/json",
};

export interface RpcRequest {
  method: string;
  params: unknown[];
  id?: string | number;
}

// Multicall response wraps each result in { result: T } or { error: ... }
interface MulticallResultItem<T> {
  result?: T;
  error?: { message: string; code?: number };
}

export async function rpcCallBatch<T>(
  requests: RpcRequest[]
): Promise<(T | null)[]> {
  if (requests.length === 0) return [];

  // Always use sandshrew_multicall (works on both local and mainnet Sandshrew)
  try {
    // Format: ["method", [params...]]
    const multicallParams = requests.map((req) => [req.method, req.params]);

    const body = {
      jsonrpc: "2.0",
      id: 0,
      method: "sandshrew_multicall",
      params: multicallParams,
    };

    const response = await fetch(RPC_URL, {
      method: "POST",
      headers: BASE_HEADERS,
      body: JSON.stringify(body),
    });

    const data = (await response.json()) as RpcResponse<MulticallResultItem<T>[]>;

    if (data.error || !Array.isArray(data.result)) {
      throw new Error(data.error?.message || "Invalid multicall response");
    }

    // Unwrap nested results - multicall returns [{ result: T }, { result: T }, ...]
    return data.result.map((item) => {
      if (item && item.result !== undefined) {
        return item.result;
      }
      return null;
    });
  } catch (e) {
    // Fallback to parallel requests if multicall fails
    console.warn("sandshrew_multicall failed, falling back to parallel:", e);
    return rpcCallBatchParallel<T>(requests);
  }
}

async function rpcCallBatchParallel<T>(
  requests: RpcRequest[]
): Promise<(T | null)[]> {
  const promises = requests.map(async (req, index) => {
    try {
      const body = {
        jsonrpc: "2.0",
        id: req.id ?? index,
        method: req.method,
        params: req.params,
      };

      const response = await fetch(RPC_URL, {
        method: "POST",
        headers: BASE_HEADERS,
        body: JSON.stringify(body),
      });

      const data = (await response.json()) as RpcResponse<T>;

      if (data.error || data.result === undefined) {
        return null;
      }

      return data.result;
    } catch {
      return null;
    }
  });

  return Promise.all(promises);
}

export async function rpcCall<T>(
  method: string,
  params: unknown[],
  id: string | number = 1
): Promise<T> {
  const body: any = {
    jsonrpc: "2.0",
    id,
    method,
  };
  
  // Ensure params is always an array, empty if null/undefined
  if (params && params.length > 0) {
      body.params = params;
  } else {
      body.params = [];
  }

  const response = await fetch(RPC_URL, {
    method: "POST",
    headers: BASE_HEADERS,
    body: JSON.stringify(body),
  });

  const data = (await response.json()) as RpcResponse<T>;

  if (data.error) {
    throw new Error(data.error.message);
  }

  return data.result as T;
}
