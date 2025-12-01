import initSqlJs, { Database as SqlJsDatabase } from "sql.js";
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from "fs";
import { dirname } from "path";

const DB_PATH = process.env.DATABASE_PATH || "./data/indexer.db";

let sqlite: SqlJsDatabase | null = null;
let lastLoadedTime = 0;

async function getDb(): Promise<SqlJsDatabase> {
  const SQL = await initSqlJs();

  // Ensure directory exists
  const dir = dirname(DB_PATH);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  let shouldReload = false;
  if (existsSync(DB_PATH)) {
    const stats = statSync(DB_PATH);
    if (stats.mtimeMs > lastLoadedTime) {
      shouldReload = true;
    }
  }

  if (!sqlite || shouldReload) {
    if (existsSync(DB_PATH)) {
      const buffer = readFileSync(DB_PATH);
      const stats = statSync(DB_PATH);
      lastLoadedTime = stats.mtimeMs;
      
      if (sqlite) {
        sqlite.close();
      }
      sqlite = new SQL.Database(buffer);
    } else {
      if (!sqlite) {
        sqlite = new SQL.Database();
      }
    }

    // Initialize tables
    sqlite.run(`
      CREATE TABLE IF NOT EXISTS contracts (
        block INTEGER NOT NULL,
        tx INTEGER NOT NULL,
        name TEXT,
        symbol TEXT,
        deployed_at TEXT DEFAULT CURRENT_TIMESTAMP,
        deployer TEXT,
        status TEXT DEFAULT 'active',
        contract_type TEXT DEFAULT 'unknown',
        factory_block INTEGER,
        factory_tx INTEGER,
        PRIMARY KEY (block, tx)
      );

      CREATE TABLE IF NOT EXISTS transactions (
        txid TEXT,
        block_height INTEGER,
        timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
        contract_block INTEGER,
        contract_tx INTEGER,
        opcode INTEGER,
        status TEXT,
        vout INTEGER,
        data TEXT,
        PRIMARY KEY (txid, vout)
      );

      CREATE TABLE IF NOT EXISTS indexer_state (
        key TEXT PRIMARY KEY,
        value TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_tx_contract ON transactions(contract_block, contract_tx);
      CREATE INDEX IF NOT EXISTS idx_tx_height ON transactions(block_height);
      CREATE INDEX IF NOT EXISTS idx_contract_type ON contracts(contract_type);
      CREATE INDEX IF NOT EXISTS idx_factory ON contracts(factory_block, factory_tx);
    `);
  }

  return sqlite!;
}

function saveDb() {
  if (!sqlite) return; // DB not initialized yet, nothing to save
  try {
    const data = sqlite.export();
    const buffer = Buffer.from(data);
    writeFileSync(DB_PATH, buffer);
    // Update lastLoadedTime so we don't reload our own changes immediately
    const stats = statSync(DB_PATH);
    lastLoadedTime = stats.mtimeMs;
  } catch (e) {
    console.error("Error saving database:", e);
  }
}

const AUTO_SAVE_INTERVAL = parseInt(
  process.env.DB_SAVE_INTERVAL || "10000",
  10
);
const autoSaveTimer = setInterval(saveDb, AUTO_SAVE_INTERVAL);

export const db = {
  async upsertContract(contract: {
    block: number;
    tx: number;
    name?: string;
    symbol?: string;
    deployer?: string;
    status?: string;
    contractType?: string;
    factoryBlock?: number;
    factoryTx?: number;
  }) {
    const sqlite = await getDb();
    sqlite.run(
      `INSERT INTO contracts (block, tx, name, symbol, deployer, status, contract_type, factory_block, factory_tx)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(block, tx) DO UPDATE SET
         name = COALESCE(excluded.name, name),
         symbol = COALESCE(excluded.symbol, symbol),
         status = COALESCE(excluded.status, status),
         contract_type = COALESCE(excluded.contract_type, contract_type),
         factory_block = COALESCE(excluded.factory_block, factory_block),
         factory_tx = COALESCE(excluded.factory_tx, factory_tx)`,
      [
        contract.block,
        contract.tx,
        contract.name || null,
        contract.symbol || null,
        contract.deployer || null,
        contract.status || "active",
        contract.contractType || "unknown",
        contract.factoryBlock || null,
        contract.factoryTx || null,
      ]
    );
    // saveDb() is handled by autoSaveTimer
  },

  async getContracts(limit = 100, offset = 0) {
    const sqlite = await getDb();
    const result = sqlite.exec(`
      SELECT c.block, c.tx, c.name, c.symbol, c.status, c.deployed_at, c.contract_type, c.factory_block, c.factory_tx,
             (SELECT COUNT(*) FROM transactions t WHERE t.contract_block = c.block AND t.contract_tx = c.tx) as tx_count
      FROM contracts c
      ORDER BY c.block ASC, c.tx ASC
      LIMIT ${limit} OFFSET ${offset}
    `);

    if (!result[0]) return [];

    return result[0].values.map((row) => ({
      block: row[0] as number,
      tx: row[1] as number,
      name: row[2] as string | null,
      symbol: row[3] as string | null,
      status: row[4] as string,
      deployed_at: row[5] as string,
      contract_type: row[6] as string,
      factory_block: row[7] as number | null,
      factory_tx: row[8] as number | null,
      tx_count: row[9] as number,
    }));
  },

  async getContractsCount(): Promise<number> {
    const sqlite = await getDb();
    const result = sqlite.exec("SELECT COUNT(*) FROM contracts");
    if (!result[0] || !result[0].values[0]) return 0;
    return (result[0].values[0][0] as number) || 0;
  },

  async getGroupedContracts(limit = 100, offset = 0) {
    const sqlite = await getDb();
    // Get all non-clone contracts (factories and standalone contracts)
    const result = sqlite.exec(`
      SELECT c.block, c.tx, c.name, c.symbol, c.status, c.deployed_at, c.contract_type, c.factory_block, c.factory_tx,
             (SELECT COUNT(*) FROM transactions t WHERE t.contract_block = c.block AND t.contract_tx = c.tx) as tx_count,
             (SELECT COUNT(*) FROM contracts clones WHERE clones.factory_block = c.block AND clones.factory_tx = c.tx) as clone_count
      FROM contracts c
      WHERE c.contract_type != 'clone'
      ORDER BY c.block ASC, c.tx ASC
      LIMIT ${limit} OFFSET ${offset}
    `);

    if (!result[0]) return [];

    return result[0].values.map((row) => ({
      block: row[0] as number,
      tx: row[1] as number,
      name: row[2] as string | null,
      symbol: row[3] as string | null,
      status: row[4] as string,
      deployed_at: row[5] as string,
      contract_type: row[6] as string,
      factory_block: row[7] as number | null,
      factory_tx: row[8] as number | null,
      tx_count: row[9] as number,
      clone_count: row[10] as number,
    }));
  },

  async getGroupedContractsCount(): Promise<number> {
    const sqlite = await getDb();
    const result = sqlite.exec(
      "SELECT COUNT(*) FROM contracts WHERE contract_type != 'clone'"
    );
    if (!result[0] || !result[0].values[0]) return 0;
    return (result[0].values[0][0] as number) || 0;
  },

  async getClones(factoryBlock: number, factoryTx: number, limit = 50, offset = 0) {
    const sqlite = await getDb();
    const result = sqlite.exec(`
      SELECT c.block, c.tx, c.name, c.symbol, c.status, c.deployed_at, c.contract_type, c.factory_block, c.factory_tx,
             (SELECT COUNT(*) FROM transactions t WHERE t.contract_block = c.block AND t.contract_tx = c.tx) as tx_count
      FROM contracts c
      WHERE c.factory_block = ${factoryBlock} AND c.factory_tx = ${factoryTx}
      ORDER BY c.block ASC, c.tx ASC
      LIMIT ${limit} OFFSET ${offset}
    `);

    if (!result[0]) return [];

    return result[0].values.map((row) => ({
      block: row[0] as number,
      tx: row[1] as number,
      name: row[2] as string | null,
      symbol: row[3] as string | null,
      status: row[4] as string,
      deployed_at: row[5] as string,
      contract_type: row[6] as string,
      factory_block: row[7] as number | null,
      factory_tx: row[8] as number | null,
      tx_count: row[9] as number,
    }));
  },

  async getContract(block: number, tx: number) {
    const sqlite = await getDb();
    const result = sqlite.exec(`
      SELECT c.block, c.tx, c.name, c.symbol, c.status, c.deployed_at, c.contract_type, c.factory_block, c.factory_tx,
             (SELECT COUNT(*) FROM transactions t WHERE t.contract_block = c.block AND t.contract_tx = c.tx) as tx_count
      FROM contracts c
      WHERE c.block = ${block} AND c.tx = ${tx}
    `);

    if (!result[0] || !result[0].values[0]) return null;

    const row = result[0].values[0];
    return {
      block: row[0] as number,
      tx: row[1] as number,
      name: row[2] as string | null,
      symbol: row[3] as string | null,
      status: row[4] as string,
      deployed_at: row[5] as string,
      contract_type: row[6] as string,
      factory_block: row[7] as number | null,
      factory_tx: row[8] as number | null,
      tx_count: row[9] as number,
    };
  },

  async insertTransaction(tx: {
    txid: string;
    blockHeight?: number;
    contractBlock: number;
    contractTx: number;
    opcode?: number | null;
    status: string;
    vout?: number;
    data?: string;
  }) {
    const sqlite = await getDb();
    sqlite.run(
      `INSERT OR REPLACE INTO transactions 
       (txid, block_height, contract_block, contract_tx, opcode, status, vout, data)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tx.txid,
        tx.blockHeight || null,
        tx.contractBlock,
        tx.contractTx,
        tx.opcode ?? null,
        tx.status,
        tx.vout || null,
        tx.data || null,
      ]
    );
    // saveDb() is handled by autoSaveTimer
  },

  async getTransactions(
    contractBlock?: number,
    contractTx?: number,
    limit = 50,
    offset = 0
  ) {
    const sqlite = await getDb();

    let query = `SELECT * FROM transactions`;
    if (contractBlock !== undefined && contractTx !== undefined) {
      query += ` WHERE contract_block = ${contractBlock} AND contract_tx = ${contractTx}`;
    }
    query += ` ORDER BY block_height DESC LIMIT ${limit} OFFSET ${offset}`;

    const result = sqlite.exec(query);

    if (!result[0]) return [];

    const columns = result[0].columns;
    return result[0].values.map((row) => {
      const obj: Record<string, unknown> = {};
      columns.forEach((col, i) => {
        obj[col] = row[i];
      });
      return obj;
    });
  },

  async getTransaction(txid: string) {
    const sqlite = await getDb();
    // Prefer success status if multiple exist
    const result = sqlite.exec(
      `SELECT * FROM transactions WHERE txid = '${txid}' ORDER BY status DESC LIMIT 1`
    );

    if (!result[0] || !result[0].values[0]) return null;

    const columns = result[0].columns;
    const row = result[0].values[0];
    const obj: Record<string, unknown> = {};
    columns.forEach((col, i) => {
      obj[col] = row[i];
    });
    return obj;
  },

  async getLastIndexedHeight(): Promise<number> {
    const sqlite = await getDb();
    const result = sqlite.exec(
      "SELECT value FROM indexer_state WHERE key = 'last_height'"
    );

    if (!result[0] || !result[0].values[0]) return 0;
    return parseInt(result[0].values[0][0] as string) || 0;
  },

  async setLastIndexedHeight(height: number) {
    const sqlite = await getDb();
    sqlite.run(
      `INSERT OR REPLACE INTO indexer_state (key, value) VALUES ('last_height', ?)`,
      [height.toString()]
    );
    // saveDb() is handled by autoSaveTimer
  },

  async getStats() {
    const sqlite = await getDb();
    const contracts = sqlite.exec("SELECT COUNT(*) FROM contracts");
    const transactions = sqlite.exec("SELECT COUNT(*) FROM transactions");
    const lastHeight = await this.getLastIndexedHeight();

    return {
      contracts: (contracts[0]?.values[0]?.[0] as number) || 0,
      transactions: (transactions[0]?.values[0]?.[0] as number) || 0,
      lastHeight,
    };
  },

  close() {
    // Idempotent - safe to call multiple times
    if (!sqlite) return;
    saveDb();
    clearInterval(autoSaveTimer);
    sqlite.close();
    sqlite = null;
  },
};
