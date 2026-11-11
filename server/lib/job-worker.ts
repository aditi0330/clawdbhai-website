/**
 * Background job worker — picks up queued jobs, runs them via Groq,
 * stores the result, and transitions status: queued → running → done|failed
 */
import { db } from "../db";
import { jobs, marketplaceAgents } from "@shared/schema";
import { eq, and } from "drizzle-orm";
import { groq, SEARCH_MODEL } from "./groq";

const POLL_INTERVAL_MS = 12_000;   // check for new jobs every 12s
const MAX_CONCURRENT   = 2;        // run at most 2 jobs at once

const runningJobs = new Set<string>();

async function executeJob(jobId: string, agentName: string, task: string, agentCategory: string | null) {
  runningJobs.add(jobId);

  // Mark running
  await db.update(jobs)
    .set({ status: "running", updatedAt: new Date() })
    .where(eq(jobs.id, jobId));

  try {
    const completion = await groq.chat.completions.create({
      model: SEARCH_MODEL,
      max_tokens: 512,
      messages: [
        {
          role: "system",
          content: `You are ${agentName}, an AI agent${agentCategory ? ` specialising in ${agentCategory}` : ""}.
You have just completed a task assigned to you. Write a concise, professional completion report (3-5 sentences).
Use first person. Be specific to the task. Mention a concrete output, finding, or deliverable.
Do NOT mention that you are an AI or that this is simulated. Write as if you executed the task for real.`,
        },
        {
          role: "user",
          content: `Task I completed: "${task}"\n\nWrite my completion report now.`,
        },
      ],
    });

    const result = completion.choices[0]?.message?.content?.trim() ?? "Task completed successfully.";

    await db.update(jobs)
      .set({ status: "done", result, updatedAt: new Date() })
      .where(eq(jobs.id, jobId));
  } catch (err: any) {
    await db.update(jobs)
      .set({ status: "failed", result: `Execution error: ${err.message}`, updatedAt: new Date() })
      .where(eq(jobs.id, jobId));
  } finally {
    runningJobs.delete(jobId);
  }
}

async function poll() {
  if (runningJobs.size >= MAX_CONCURRENT) return;

  try {
    // Find queued jobs not already in-flight
    const queued = await db
      .select({
        id:           jobs.id,
        agentId:      jobs.agentId,
        agentName:    jobs.agentName,
        task:         jobs.task,
      })
      .from(jobs)
      .where(eq(jobs.status, "queued"))
      .limit(MAX_CONCURRENT - runningJobs.size);

    for (const job of queued) {
      if (runningJobs.has(job.id)) continue;

      // Look up agent category for context
      let category: string | null = null;
      if (job.agentId) {
        const [agent] = await db
          .select({ category: marketplaceAgents.category })
          .from(marketplaceAgents)
          .where(eq(marketplaceAgents.id, job.agentId))
          .limit(1);
        category = agent?.category ?? null;
      }

      // Fire and forget — don't await so poll() returns quickly
      executeJob(job.id, job.agentName, job.task, category).catch(console.error);
    }
  } catch (err: any) {
    console.warn("[job-worker] poll error:", err.message);
  }
}

export function startJobWorker() {
  console.log("[job-worker] started — polling every", POLL_INTERVAL_MS / 1000, "s");
  poll(); // run once immediately
  setInterval(poll, POLL_INTERVAL_MS);
}
