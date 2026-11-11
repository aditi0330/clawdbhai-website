import { pool } from "../db";
import { compressTurn, compressSession } from "./groq";

// ── Bootstrap the memory table (runs once on server start) ──────────────────
export async function ensureMemoryTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_memory (
      session_id   TEXT PRIMARY KEY,
      compressed   TEXT NOT NULL DEFAULT '',
      turn_facts   TEXT[] NOT NULL DEFAULT '{}',
      turn_count   INTEGER NOT NULL DEFAULT 0,
      updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

// ── Read compressed memory for a session ────────────────────────────────────
export async function getMemory(sessionId: string): Promise<string | null> {
  try {
    const { rows } = await pool.query(
      "SELECT compressed FROM user_memory WHERE session_id = $1",
      [sessionId]
    );
    return rows[0]?.compressed ?? null;
  } catch {
    return null;
  }
}

// ── Stage 1: compress a turn and queue it ───────────────────────────────────
export async function recordTurn(
  sessionId: string,
  userMessage: string,
  resultSummary: string
) {
  const turnFact = await compressTurn(userMessage, resultSummary);
  if (!turnFact) return;

  try {
    await pool.query(`
      INSERT INTO user_memory (session_id, turn_facts, turn_count)
      VALUES ($1, ARRAY[$2::TEXT], 1)
      ON CONFLICT (session_id) DO UPDATE SET
        turn_facts  = array_append(user_memory.turn_facts, $2::TEXT),
        turn_count  = user_memory.turn_count + 1,
        updated_at  = now()
    `, [sessionId, turnFact]);
  } catch {
    return; // DB unavailable — skip silently
  }

  // ── Stage 2: every 5 turns, run session compression ─────────────────────
  const { rows } = await pool.query(
    "SELECT turn_count, turn_facts, compressed FROM user_memory WHERE session_id = $1",
    [sessionId]
  );
  const row = rows[0];
  if (row && row.turn_count % 5 === 0) {
    const newCompressed = await compressSession(row.compressed, row.turn_facts);
    await pool.query(`
      UPDATE user_memory
      SET compressed = $2, turn_facts = '{}', updated_at = now()
      WHERE session_id = $1
    `, [sessionId, newCompressed]);
  }
}
