const normalizeBoqHeader = (header) => String(header || "")
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "_")
  .replace(/^_|_$/g, "");

const HEADER_ALIASES = {
  item_number: ["item_number", "item_no", "line_number", "line_no", "no", "number", "ref"],
  description: ["description", "item_description", "item", "item_name", "name_of_item", "material", "material_description", "product", "product_name", "product_description", "work_description", "description_of_work", "particulars", "details"],
  technical_specification: ["technical_specification", "technical_specifications", "specification", "specifications", "spec", "technical_details", "technical_description", "grade_size_standard", "material_specification", "description_and_specification"],
  quantity: ["quantity", "qty", "required_quantity", "quantity_required", "order_quantity", "total_quantity", "measured_quantity", "amount"],
  unit: ["unit", "uom", "u_o_m", "unit_of_measure", "unit_of_measurement", "measure", "measurement_unit", "measure_unit"],
  estimated_unit_price: ["estimated_unit_price", "unit_price", "price_per_unit", "unit_rate", "rate_per_unit", "estimated_rate", "rate"],
  notes: ["notes", "remarks", "comments"]
};

function findHeaderIndex(headers, field) {
  const aliases = HEADER_ALIASES[field];
  return headers.findIndex((header) => aliases.includes(header) || aliases.some((alias) => header.startsWith(`${alias}_`)));
}

function parseBoqNumber(value) {
  if (typeof value === "number") return value;
  const text = String(value ?? "").trim().replace(/\s/g, "");
  if (!text) return NaN;
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) return Number(text.replace(/,/g, ""));
  if (/^-?\d+(,\d+)$/.test(text)) return Number(text.replace(",", "."));
  return Number(text);
}

/** Parses common BOQ spreadsheets and CSVs without inventing quantities or units. */
export function parseCsvBoqRows(csvText) {
  if (typeof csvText !== "string" || !csvText.trim()) return [];

  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const firstDataLine = lines.find((line) => !/^sep\s*=/.test(line.toLowerCase())) || lines[0];
  const separator = [",", ";", "\t", "|"]
    .map((candidate) => ({ candidate, count: splitCsvLineWithSeparator(firstDataLine, candidate).length }))
    .sort((a, b) => b.count - a.count)[0]?.candidate || ",";
  function splitCsvLineWithSeparator(line, delimiter) {
    const cells = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { current += '"'; i += 1; }
        else inQuotes = !inQuotes;
      } else if (ch === delimiter && !inQuotes) { cells.push(current); current = ""; }
      else current += ch;
    }
    cells.push(current);
    return cells;
  }
  const headerRowIndex = lines.findIndex((line, index) => index < 30 && !/^sep\s*=/.test(line.toLowerCase()) && (() => {
    const headers = splitCsvLineWithSeparator(line, separator).map(normalizeBoqHeader);
    return findHeaderIndex(headers, "description") >= 0
      && findHeaderIndex(headers, "quantity") >= 0
      && findHeaderIndex(headers, "unit") >= 0;
  })());
  if (headerRowIndex < 0) return [];
  const headers = splitCsvLineWithSeparator(lines[headerRowIndex], separator).map(normalizeBoqHeader);
  const idxOf = (name) => findHeaderIndex(headers, name);
  const knownColumns = new Set(Object.keys(HEADER_ALIASES).map(idxOf).filter((index) => index >= 0));

  const items = [];
  for (let i = headerRowIndex + 1; i < lines.length; i += 1) {
    if (/^sep\s*=/.test(lines[i].toLowerCase())) continue;
    const cols = splitCsvLineWithSeparator(lines[i], separator);
    const description = cols[idxOf("description")] ?? cols[1] ?? "";
    const qtyRaw = cols[idxOf("quantity")] ?? cols[3] ?? "";
    const unit = cols[idxOf("unit")] ?? cols[4] ?? "";
    const qty = parseBoqNumber(qtyRaw);

    if (!description || !unit || !Number.isFinite(qty) || qty <= 0) {
      continue;
    }

    const priceRaw = cols[idxOf("estimated_unit_price")] ?? cols[5] ?? "";
    const parsedPrice = priceRaw !== "" && Number.isFinite(parseBoqNumber(priceRaw)) ? parseBoqNumber(priceRaw) : null;
    const additionalDetails = headers
      .map((header, columnIndex) => !knownColumns.has(columnIndex) && cols[columnIndex]
        ? `${header.replace(/_/g, " ")}: ${cols[columnIndex]}`
        : "")
      .filter(Boolean);

    items.push({
      item_number: cols[idxOf("item_number")] || String(i - headerRowIndex),
      description,
      technical_specification: cols[idxOf("technical_specification")] || null,
      quantity: qty,
      unit,
      estimated_unit_price: parsedPrice,
      notes: [cols[idxOf("notes")], ...additionalDetails].filter(Boolean).join("; ") || null
    });
  }

  return items;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-boq-loader="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "true") return resolve();
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", reject, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.boqLoader = src;
    script.addEventListener("load", () => {
      script.dataset.loaded = "true";
      resolve();
    }, { once: true });
    script.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
    document.head.appendChild(script);
  });
}

export async function parseXlsxBoqRows(arrayBuffer) {
  await loadScript("https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js");
  const workbook = globalThis.XLSX.read(arrayBuffer, { type: "array" });
  const rows = [];
  workbook.SheetNames.forEach((sheetName) => {
    const matrix = globalThis.XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: "", raw: false });
    const headerRowIndex = matrix.slice(0, 30).findIndex((cells) => {
      const headers = cells.map(normalizeBoqHeader);
      return findHeaderIndex(headers, "description") >= 0
        && findHeaderIndex(headers, "quantity") >= 0
        && findHeaderIndex(headers, "unit") >= 0;
    });
    if (headerRowIndex < 0) return;

    const headers = matrix[headerRowIndex].map(normalizeBoqHeader);
    const columns = Object.fromEntries(Object.keys(HEADER_ALIASES).map((field) => [field, findHeaderIndex(headers, field)]));
    const knownColumns = new Set(Object.values(columns).filter((index) => index >= 0));
    matrix.slice(headerRowIndex + 1).forEach((cells, rowIndex) => {
      const get = (field) => columns[field] >= 0 ? cells[columns[field]] : "";
      const description = String(get("description") || "").trim();
      const quantity = parseBoqNumber(get("quantity"));
      const unit = String(get("unit") || "").trim();
      if (!description || !unit || !Number.isFinite(quantity) || quantity <= 0) return;

      const additionalDetails = headers
        .map((header, columnIndex) => !knownColumns.has(columnIndex) && String(cells[columnIndex] ?? "").trim()
          ? `${header.replace(/_/g, " ")}: ${String(cells[columnIndex]).trim()}`
          : "")
        .filter(Boolean);
      const price = parseBoqNumber(get("estimated_unit_price"));
      rows.push({
        item_number: String(get("item_number") || rowIndex + 1).trim(),
        description,
        technical_specification: String(get("technical_specification") || "").trim() || null,
        quantity,
        unit,
        estimated_unit_price: Number.isFinite(price) ? price : null,
        notes: [get("notes"), ...additionalDetails].map((value) => String(value || "").trim()).filter(Boolean).join("; ") || null,
        source_type: "source_extracted"
      });
    });
  });
  return rows;
}

export async function extractXlsxBoqText(arrayBuffer) {
  await loadScript("https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js");
  const workbook = globalThis.XLSX.read(arrayBuffer, { type: "array" });
  return workbook.SheetNames.map((sheetName) => {
    const rows = globalThis.XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: "" });
    return `Sheet: ${sheetName}\n${JSON.stringify(rows)}`;
  }).join("\n\n");
}

export async function extractPdfBoqText(arrayBuffer) {
  await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
  if (!globalThis.pdfjsLib) throw new Error("PDF reader could not be loaded.");
  globalThis.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const pdf = await globalThis.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const lines = new Map();
    content.items.forEach((item) => {
      const text = String(item.str || "").trim();
      if (!text) return;
      const y = Math.round(Number(item.transform?.[5] || 0));
      const x = Number(item.transform?.[4] || 0);
      if (!lines.has(y)) lines.set(y, []);
      lines.get(y).push({ x, text });
    });
    pages.push([...lines.entries()]
      .sort(([a], [b]) => b - a)
      .map(([, lineItems]) => lineItems.sort((a, b) => a.x - b.x).map(({ text }) => text).join(" "))
      .join("\n"));
  }
  return pages.join("\n");
}

export function parsePdfBoqRowsFromText(text) {
  const rows = [];
  String(text || "").split(/\n/).forEach((line) => {
      const match = line.match(/^(\d+(?:\.\d+)*)\s+(.+?)\s+([0-9][0-9,]*(?:\.[0-9]+)?)\s+(pcs?|pieces?|nos?|tons?|tonnes?|kg|kgs?|m(?:2|3|²|³)?|lm|mtr|meters?|metres?|boxes?|sets?|liters?|litres?|units?|lot|item|bags?|rolls?|lengths?|days?|hours?)(?=\s|$|[,;.)])/i);
      if (!match) return;
      rows.push({
        item_number: match[1],
        description: match[2].trim(),
        technical_specification: null,
        quantity: Number(match[3].replace(",", ".")),
        unit: match[4],
        estimated_unit_price: null,
        notes: null,
        source_type: "source_extracted"
      });
  });
  return rows;
}

export async function parsePdfBoqRows(arrayBuffer) {
  return parsePdfBoqRowsFromText(await extractPdfBoqText(arrayBuffer));
}

export function exportBoqItemsToCsv(items) {
  const headers = ["item_number", "description", "technical_specification", "quantity", "unit", "estimated_unit_price", "notes"];
  const escape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.join(","), ...(items || []).map((item) => headers.map((header) => escape(item[header])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `boq-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export {
  validateBoqFile,
  registerBoqDocument,
  listBoqItems,
  upsertBoqItem,
  deleteBoqItem
} from "../services/document-service.js";
