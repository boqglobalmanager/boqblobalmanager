import { sanitizeUntrustedText } from "../api/src/middleware/security-middleware.js";

/**
 * Processes queued supplier research jobs and records evidence sources
 * with last-checked timestamps without marking unverified suppliers as 'verified'.
 */
export async function processSupplierResearchJobs(adminSupabase, limit = 10) {
  const { data: jobs, error } = await adminSupabase
    .from("ai_jobs")
    .select("*")
    .eq("job_type", "supplier_research")
    .eq("status", "queued")
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) {
    throw new Error(`Supplier research worker query failed: ${error.message}`);
  }

  let processedCount = 0;

  for (const job of jobs || []) {
    await adminSupabase
      .from("ai_jobs")
      .update({ status: "running", progress_pct: 50 })
      .eq("id", job.id)
      .eq("organization_id", job.organization_id);

    const { data: unverifiedSuppliers } = await adminSupabase
      .from("suppliers")
      .select("id, website, verification_status")
      .eq("organization_id", job.organization_id)
      .eq("verification_status", "unverified")
      .limit(10);

    for (const sup of unverifiedSuppliers || []) {
      const checkedAt = new Date().toISOString();
      await adminSupabase
        .from("suppliers")
        .update({
          verification_status: "research_completed",
          last_checked_at: checkedAt
        })
        .eq("id", sup.id)
        .eq("organization_id", job.organization_id);

      if (sup.website) {
        await adminSupabase.from("supplier_sources").insert({
          organization_id: job.organization_id,
          supplier_id: sup.id,
          source_url: sanitizeUntrustedText(sup.website),
          evidence_summary: "Automated research pass logged website source; human verification still required.",
          confidence_level: "public_source",
          checked_at: checkedAt
        });
      }
    }

    await adminSupabase
      .from("ai_jobs")
      .update({ status: "completed", progress_pct: 100 })
      .eq("id", job.id)
      .eq("organization_id", job.organization_id);

    processedCount += 1;
  }

  return { processedCount };
}