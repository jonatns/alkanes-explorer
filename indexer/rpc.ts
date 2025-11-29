interface RpcResponse<T = unknown> {
  result?: T;
  error?: { message: string; code?: number };
  id: string;
  jsonrpc: string;
}

export async function rpcCall<T>(
  method: string,
  params: unknown[],
  url: string,
  user: string,
  password: string
): Promise<T> {
  const auth = Buffer.from(`${user}:${password}`).toString("base64");

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${auth}`,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "indexer",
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

