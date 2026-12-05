import "dotenv/config";
import { adminSupabase } from "../api/src/middleware/auth-middleware.js";
import { processPendingBoqDocuments } from "./boq-extraction-worker.js";
import { processSupplierResearchJobs } from "./supplier-research-worker.js";
import { processApprovedEmailQueue } from "./email-queue-worker.js";

const runOnce = process.argv.includes("--once");
const intervalMs = Number(process.env.WORKER_POLL_INTERVAL_MS || 15000);

async function runCycle() {
  const [boq, suppliers, emails] = await Promise.all([
    processPendingBoqDocuments(adminSupabase),
    processSupplierResearchJobs(adminSupabase),
    processApprovedEmailQueue(adminSupabase)
  ]);

  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      boqProcessed: boq.processedCount,
      supplierJobsProcessed: suppliers.processedCount,
      emailsDispatched: emails.dispatchedCount
    })
  );
}

try {
  await runCycle();
  if (!runOnce) {
    setInterval(() => {
      runCycle().catch((err) => {
        console.error("Worker cycle error:", err.message);
      });
    }, intervalMs);
  }
} catch (err) {
  console.error("Worker failed to start:", err.message);
  process.exit(1);
}