// GET /api/lemon → el texto de la página de Lemon en Notion, para leer el total de la cartera.
import { notion, auth, text, fail } from "./_notion.js";

const LEMON = "4103339f8cb381869483ce9cf465aca1";

async function walk(id, depth, lines, budget) {
  let cursor;
  do {
    const j = await notion(`blocks/${id}/children?page_size=100${cursor ? "&start_cursor=" + cursor : ""}`);
    for (const b of j.results) {
      const v = b[b.type];
      const t = v && v.rich_text ? text(v.rich_text) : "";
      if (t) lines.push((b.type === "bulleted_list_item" || b.type === "numbered_list_item" ? "- " : "") + t);
      if (b.has_children && depth < 2 && budget.n-- > 0) await walk(b.id, depth + 1, lines, budget);
    }
    cursor = j.has_more ? j.next_cursor : null;
  } while (cursor);
}

export default async function handler(req, res) {
  if (!auth(req, res)) return;
  try {
    const lines = [];
    await walk(LEMON, 0, lines, { n: 30 });
    res.setHeader("Cache-Control", "private, max-age=600");
    res.status(200).json({ text: lines.join("\n") });
  } catch (e) { fail(res, e); }
}
