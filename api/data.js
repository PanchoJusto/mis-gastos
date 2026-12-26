// GET /api/data?from=AAAA-MM-DD → gastos y movimientos desde esa fecha, y los datos guardados de la app.
import { notion, auth, flat, readConfig, fail } from "./_notion.js";

const GASTOS = "b984a810c65f4eef9e56a1852f142d43";
const MOVIMIENTOS = "4253339f8cb38140b0d3c9e765fc3428";

async function rows(db, from) {
  const out = [];
  let cursor;
  for (let i = 0; i < 10; i++) {
    const j = await notion(`databases/${db}/query`, "POST", {
      page_size: 100,
      sorts: [{ property: "Fecha", direction: "descending" }],
      filter: { property: "Fecha", date: { on_or_after: from } },
      ...(cursor ? { start_cursor: cursor } : {}),
    });
    out.push(...j.results.map(flat));
    if (!j.has_more) break;
    cursor = j.next_cursor;
  }
  return out;
}

export default async function handler(req, res) {
  if (!auth(req, res)) return;
  const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from || "") ? req.query.from : new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
  try {
    const [g, m, cfg] = await Promise.all([rows(GASTOS, from), rows(MOVIMIENTOS, from), readConfig()]);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ g, m, cfg: cfg.data });
  } catch (e) { fail(res, e); }
}
