import "dotenv/config";
import express from "express";
import cors from "cors";
import { db } from "./db.js";
import { rpcCall } from "./rpc.js";

const app = express();
const PORT = process.env.API_PORT || 4001;

app.use(cors());
app.use(express.json());

// Health & stats
app.get("/health", async (_req, res) => {
  const stats = await db.getStats();
  res.json({
    status: "ok",
    stats,
    timestamp: new Date().toISOString(),
  });
});

// List contracts (grouped by default, hiding clones)
app.get("/api/contracts", async (req, res) => {
  const limit = parseInt(req.query.limit as string) || 100;
  const offset = parseInt(req.query.offset as string) || 0;
  const grouped = req.query.grouped !== "false"; // Default to grouped

  const [contracts, total] = await Promise.all([
    grouped
      ? db.getGroupedContracts(limit, offset)
      : db.getContracts(limit, offset),
    grouped ? db.getGroupedContractsCount() : db.getContractsCount(),
  ]);

  res.json({
    success: true,
    data: { contracts, count: contracts.length, total },
  });
});

// Get contract
app.get("/api/contracts/:block/:tx", async (req, res) => {
  const block = parseInt(req.params.block);
  const tx = parseInt(req.params.tx);

  const contract = await db.getContract(block, tx);
  const transactions = await db.getTransactions(block, tx, 20, 0);

  if (!contract) {
    return res
      .status(404)
      .json({ success: false, error: "Contract not found" });
  }

  res.json({
    success: true,
    data: { contract, transactions },
  });
});

// Get clones for a factory
app.get("/api/contracts/:block/:tx/clones", async (req, res) => {
  const block = parseInt(req.params.block);
  const tx = parseInt(req.params.tx);
  const limit = parseInt(req.query.limit as string) || 50;
  const offset = parseInt(req.query.offset as string) || 0;

  const clones = await db.getClones(block, tx, limit, offset);

  res.json({
    success: true,
    data: { clones, count: clones.length },
  });
});

// List transactions
app.get("/api/transactions", async (req, res) => {
  const limit = parseInt(req.query.limit as string) || 50;
  const offset = parseInt(req.query.offset as string) || 0;
  const contractBlock = req.query.contractBlock
    ? parseInt(req.query.contractBlock as string)
    : undefined;
  const contractTx = req.query.contractTx
    ? parseInt(req.query.contractTx as string)
    : undefined;

  const transactions = await db.getTransactions(
    contractBlock,
    contractTx,
    limit,
    offset
  );

  res.json({
    success: true,
    data: { transactions, count: transactions.length },
  });
});

// Get transaction
app.get("/api/transactions/:txid", async (req, res) => {
  const transaction = await db.getTransaction(req.params.txid);

  if (!transaction) {
    return res
      .status(404)
      .json({ success: false, error: "Transaction not found" });
  }

  res.json({
    success: true,
    data: { transaction },
  });
});

// Simulate contract call
app.post("/api/simulate", async (req, res) => {
  try {
    const { target, inputs = [] } = req.body ?? {};
    const normalizedTarget = normalizeTarget(target);

    if (!normalizedTarget) {
      return res.status(400).json({ success: false, error: "Invalid target" });
    }

    const payload = {
      alkanes: [],
      transaction: "0x",
      block: "0x",
      height: "20000",
      txindex: 0,
      target: normalizedTarget,
      inputs: Array.isArray(inputs)
        ? inputs.map((value: unknown) => `${value}`)
        : [],
      pointer: 0,
      refundPointer: 0,
      vout: 0,
    };

    const result = await rpcCall<SimulateResult>(
      "alkanes_simulate",
      [payload],
      "indexer-simulate"
    );

    res.json({ success: true, data: result });
  } catch (error) {
    respondWithError(res, error);
  }
});

// Trace transaction
app.get("/api/trace", async (req, res) => {
  try {
    const txid = req.query.txid as string | undefined;
    let vout = req.query.vout ? parseInt(req.query.vout as string, 10) : undefined;

    if (!txid) {
      return res.status(400).json({ success: false, error: "Missing txid" });
    }

    // If vout is not provided, try to find it in the DB
    if (vout === undefined) {
      const tx = await db.getTransaction(txid);
      if (tx && typeof tx.vout === "number") {
        vout = tx.vout;
      } else {
        vout = 3; // Default fallback
      }
    }

    const reversed = Buffer.from(txid, "hex").reverse().toString("hex");
    const trace = await rpcCall<TraceEvent[]>(
      "alkanes_trace",
      [{ txid: reversed, vout }],
      "indexer-trace"
    );

    res.json({ success: true, data: { trace } });
  } catch (error) {
    respondWithError(res, error);
  }
});

// Contract metadata
app.get("/api/meta", async (req, res) => {
  try {
    const block = (req.query.block as string) || "0";
    const tx = (req.query.tx as string) || "0";

    if (!block || !tx) {
      return res
        .status(400)
        .json({ success: false, error: "Missing block or tx" });
    }

    const payload = {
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
    };

    const result = await rpcCall<AbiResponse>(
      "alkanes_meta",
      [payload],
      "indexer-meta"
    );

    res.json({
      success: true,
      data: formatMeta(result),
    });
  } catch (error) {
    respondWithError(res, error);
  }
});

let serverInstance: any = null;

export function startApi() {
  if (serverInstance) return;

  serverInstance = app.listen(PORT, () => {
    console.log(`📡 Indexer API running on port ${PORT}`);
  });

  serverInstance.on("error", (err: any) => {
    if (err.code === "EADDRINUSE") {
      console.log(
        `⚠️  Indexer API port ${PORT} is busy. Continuing without restarting API server.`
      );
    } else {
      throw err;
    }
  });
}

export function stopApi() {
  if (serverInstance) {
    serverInstance.close(() => {
      console.log("🛑 Indexer API stopped");
    });
    serverInstance = null;
  }
}

if (require.main === module) {
  startApi();
}

export { app };

function normalizeTarget(
  target?: string | { block: string; tx: string }
): { block: string; tx: string } | null {
  if (!target) return null;
  if (typeof target === "string") {
    const [block, tx] = target.split(":");
    if (!block || !tx) return null;
    return { block, tx };
  }
  if (target.block && target.tx) {
    return target;
  }
  return null;
}

function respondWithError(res: express.Response, error: unknown) {
  const message = error instanceof Error ? error.message : "Unknown error";
  res.status(500).json({ success: false, error: message });
}

function formatMeta(result?: AbiResponse | null): ContractMeta | null {
  if (!result || !result.contract) return null;
  return {
    name: result.contract,
    methods: result.methods?.map((method) => ({
      name: method.name,
      opcode: method.opcode,
      inputs: method.params?.map((param) => ({
        name: param.name,
        type: param.type,
      })),
      returns: method.returns,
    })),
  };
}

interface TraceEvent {
  event: string;
  data: unknown;
}

interface SimulateResult {
  status: number;
  gasUsed: number;
  execution: {
    alkanes: unknown[];
    storage: { key: string; value: string }[];
    error: string | null;
    data: string;
  };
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

interface ContractMeta {
  name?: string;
  methods?: {
    name: string;
    opcode: number;
    inputs?: { name: string; type: string }[];
    returns?: string;
  }[];
}
