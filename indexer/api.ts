import express from "express";
import cors from "cors";
import { db } from "./db.js";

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

// List contracts
app.get("/api/contracts", async (req, res) => {
  const limit = parseInt(req.query.limit as string) || 100;
  const offset = parseInt(req.query.offset as string) || 0;

  const contracts = await db.getContracts(limit, offset);

  res.json({
    success: true,
    data: { contracts, count: contracts.length },
  });
});

// Get contract
app.get("/api/contracts/:block/:tx", async (req, res) => {
  const block = parseInt(req.params.block);
  const tx = parseInt(req.params.tx);

  const contract = await db.getContract(block, tx);
  const transactions = await db.getTransactions(block, tx, 20, 0);

  if (!contract) {
    return res.status(404).json({ success: false, error: "Contract not found" });
  }

  res.json({
    success: true,
    data: { contract, transactions },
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

  const transactions = await db.getTransactions(contractBlock, contractTx, limit, offset);

  res.json({
    success: true,
    data: { transactions, count: transactions.length },
  });
});

// Get transaction
app.get("/api/transactions/:txid", async (req, res) => {
  const transaction = await db.getTransaction(req.params.txid);

  if (!transaction) {
    return res.status(404).json({ success: false, error: "Transaction not found" });
  }

  res.json({
    success: true,
    data: { transaction },
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`📡 Indexer API running on port ${PORT}`);
});

export { app };
