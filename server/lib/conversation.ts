// In-memory conversation history per sessionId.
// Lost on server restart — acceptable for now (DB persistence is a future phase).

export type HistoryMsg = { role: "user" | "assistant"; content: string };

const store = new Map<string, HistoryMsg[]>();
const MAX_TURNS = 12; // keep last 6 user+assistant pairs

export function getHistory(sessionId: string): HistoryMsg[] {
  return store.get(sessionId) ?? [];
}

export function appendTurn(sessionId: string, user: string, assistant: string) {
  const history = store.get(sessionId) ?? [];
  history.push({ role: "user", content: user });
  history.push({ role: "assistant", content: assistant });
  if (history.length > MAX_TURNS * 2) {
    history.splice(0, history.length - MAX_TURNS * 2);
  }
  store.set(sessionId, history);
}
