import { adminSupabase } from "../middleware/auth-middleware.js";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/csv",
  "image/jpeg",
  "image/png"
]);

export async function createBoqDocument(req, res) {
  const { project_id, file_name, storage_path, mime_type, file_size_bytes, initial_items } = req.body;
  if (!file_name || !storage_path || !mime_type || !file_size_bytes) {
    return res.status(400).json({ error: "file_name, storage_path, mime_type, and file_size_bytes are required" });
  }

  if (!ALLOWED_MIME_TYPES.has(mime_type)) {
    return res.status(400).json({ error: "Unsupported BOQ document MIME type" });
  }

  const sizeNum = Number(file_size_bytes);
  if (!Number.isFinite(sizeNum) || sizeNum <= 0 || sizeNum > 15 * 1024 * 1024) {
    return res.status(400).json({ error: "Invalid BOQ file size" });
  }

  const { data: doc, error: docError } = await adminSupabase
    .from("boq_documents")
    .insert({
      organization_id: req.organizationId,
      project_id: project_id || null,
      file_name: String(file_name).trim(),
      storage_path: String(storage_path).trim(),
      mime_type,
      file_size_bytes: sizeNum,
      extraction_status: Array.isArray(initial_items) && initial_items.length > 0 ? "completed" : "uploaded"
    })
    .select()
    .single();

  if (docError) return res.status(400).json({ error: docError.message });

  let insertedItems = [];
  if (Array.isArray(initial_items) && initial_items.length > 0) {
    const formatted = initial_items
      .filter((it) => it && it.description && Number(it.quantity) > 0 && it.unit)
      .map((it, idx) => ({
        organization_id: req.organizationId,
        boq_document_id: doc.id,
        item_number: String(it.item_number || idx + 1),
        description: String(it.description).trim(),
        technical_specification: it.technical_specification ? String(it.technical_specification).trim() : null,
        quantity: Number(it.quantity),
        unit: String(it.unit).trim(),
        estimated_unit_price: it.estimated_unit_price != null && it.estimated_unit_price !== "" ? Number(it.estimated_unit_price) : null,
        source_type: it.source_type === "ai_derived" ? "ai_derived" : "source_extracted",
        notes: it.notes ? String(it.notes).trim() : null
      }));

    if (formatted.length > 0) {
      const { data: itemsData, error: itemsErr } = await adminSupabase
        .from("boq_items")
        .insert(formatted)
        .select();
      if (itemsErr) return res.status(400).json({ error: itemsErr.message });
      insertedItems = itemsData || [];
    }
  }

  return res.status(201).json({ document: doc, items: insertedItems });
}

export async function getBoqItems(req, res) {
  let query = adminSupabase
    .from("boq_items")
    .select("*")
    .eq("organization_id", req.organizationId)
    .order("created_at", { ascending: true });

  if (req.query.documentId) {
    query = query.eq("boq_document_id", req.query.documentId);
  }

  const { data, error } = await query;
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ items: data || [] });
}

export async function saveBoqItem(req, res) {
  const { id, boq_document_id, item_number, description, technical_specification, quantity, unit, estimated_unit_price, source_type, notes } = req.body;
  if (!description || !unit || Number(quantity) <= 0) {
    return res.status(400).json({ error: "description, unit, and positive quantity are required" });
  }

  const payload = {
    organization_id: req.organizationId,
    boq_document_id: boq_document_id || null,
    item_number: item_number ? String(item_number).trim() : "1",
    description: String(description).trim(),
    technical_specification: technical_specification ? String(technical_specification).trim() : null,
    quantity: Number(quantity),
    unit: String(unit).trim(),
    estimated_unit_price: estimated_unit_price != null && estimated_unit_price !== "" ? Number(estimated_unit_price) : null,
    source_type: ["source_extracted", "ai_derived", "manual_entry"].includes(source_type) ? source_type : "manual_entry",
    notes: notes ? String(notes).trim() : null
  };

  if (id) {
    const { data, error } = await adminSupabase
      .from("boq_items")
      .update(payload)
      .eq("id", id)
      .eq("organization_id", req.organizationId)
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ item: data });
  }

  const { data, error } = await adminSupabase
    .from("boq_items")
    .insert(payload)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  return res.status(201).json({ item: data });
}

export async function removeBoqItem(req, res) {
  const { itemId } = req.params;
  const { error } = await adminSupabase
    .from("boq_items")
    .delete()
    .eq("id", itemId)
    .eq("organization_id", req.organizationId);

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ deleted: true, id: itemId });
}