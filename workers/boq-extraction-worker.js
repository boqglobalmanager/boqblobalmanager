import { parseCsvBoqRows } from "../assets/js/modules/boq.js";
import { sanitizeUntrustedText } from "../api/src/middleware/security-middleware.js";

/**
 * Processes pending BOQ documents.
 * For CSV uploads, parses explicit rows without inventing quantities or units.
 * For non-CSV files (PDF, XLSX, DOCX, images), marks for structured review or
 * external document parser wiring rather than fabricating line items.
 */
export async function processPendingBoqDocuments(adminSupabase, limit = 10) {
  const { data: docs, error } = await adminSupabase
    .from("boq_documents")
    .select("*")
    .eq("extraction_status", "uploaded")
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) {
    throw new Error(`BOQ worker query failed: ${error.message}`);
  }

  let processedCount = 0;

  for (const doc of docs || []) {
    const isCsv =
      doc.mime_type === "text/csv" || String(doc.file_name || "").toLowerCase().endsWith(".csv");

    if (isCsv && doc.raw_csv_text) {
      const sanitizedCsv = sanitizeUntrustedText(doc.raw_csv_text);
      const rows = parseCsvBoqRows(sanitizedCsv);

      if (rows.length > 0) {
        const payload = rows.map((row, idx) => ({
          organization_id: doc.organization_id,
          boq_document_id: doc.id,
          item_number: String(row.item_number || idx + 1),
          description: sanitizeUntrustedText(row.description),
          technical_specification: row.technical_specification
            ? sanitizeUntrustedText(row.technical_specification)
            : null,
          quantity: row.quantity,
          unit: row.unit,
          estimated_unit_price: row.estimated_unit_price,
          source_type: "source_extracted",
          notes: row.notes ? sanitizeUntrustedText(row.notes) : null
        }));

        await adminSupabase.from("boq_items").insert(payload);
      }

      await adminSupabase
        .from("boq_documents")
        .update({ extraction_status: "completed" })
        .eq("id", doc.id)
        .eq("organization_id", doc.organization_id);
    } else {
      // Binary/office/image BOQ files require dedicated parser integration;
      // mark as ready for manual or parser-backed extraction without inventing items.
      await adminSupabase
        .from("boq_documents")
        .update({ extraction_status: "awaiting_parser" })
        .eq("id", doc.id)
        .eq("organization_id", doc.organization_id);
    }

    processedCount += 1;
  }

  return { processedCount };
}