// Ayudas comunes: llamar a la API de Notion, revisar la clave y leer/guardar los datos de la app.
const VERSION = "2022-06-28";
export const CONFIG_PAGE = "4423339f8cb381ecbb4df2c4d9e35371"; // página "Datos de la app Mis gastos"

export async function notion(path, method = "GET", body) {
  const r = await fetch("https://api.notion.com/v1/" + path, {
    method,
    headers: {
      Authorization: "Bearer " + process.env.NOTION_TOKEN,
      "Notion-Version": VERSION,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(j.message || "Notion respondió " + r.status);
    e.status = r.status;
    e.code = j.code;
    throw e;
  }
  return j;
}

export function auth(req, res) {
  if (!process.env.APP_PASSWORD || !process.env.NOTION_TOKEN) {
    res.status(500).json({ error: "Faltan las variables APP_PASSWORD o NOTION_TOKEN en Vercel." });
    return false;
  }
  if (String(req.headers["x-clave"] || "").trim() !== process.env.APP_PASSWORD.trim()) {
    res.status(401).json({ error: "Clave incorrecta." });
    return false;
  }
  return true;
}

export const text = a => (a || []).map(t => t.plain_text).join("");

// Convierte una fila de Notion al formato plano que usa la web.
export function flat(page) {
  const o = { url: page.url };
  for (const [k, p] of Object.entries(page.properties || {})) {
    switch (p.type) {
      case "title": o[k] = text(p.title); break;
      case "rich_text": o[k] = text(p.rich_text); break;
      case "number": o[k] = p.number; break;
      case "select": o[k] = p.select ? p.select.name : null; break;
      case "status": o[k] = p.status ? p.status.name : null; break;
      case "multi_select": o[k] = p.multi_select[0] ? p.multi_select[0].name : null; break;
      case "date": o["date:" + k + ":start"] = p.date ? p.date.start : null; break;
      case "checkbox": o[k] = p.checkbox; break;
      case "formula": o[k] = p.formula ? p.formula[p.formula.type] ?? null : null; break;
    }
  }
  return o;
}

export async function readConfig() {
  const j = await notion(`blocks/${CONFIG_PAGE}/children?page_size=50`);
  const b = j.results.find(x => x.type === "code");
  if (!b) throw new Error("No encuentro el bloque de datos en la página 'Datos de la app Mis gastos'.");
  let data = {};
  try { data = JSON.parse(text(b.code.rich_text) || "{}"); } catch { throw new Error("El bloque de datos en Notion no es JSON válido."); }
  return { id: b.id, data };
}

export async function writeConfig(id, data) {
  const s = JSON.stringify(data);
  const chunks = [];
  for (let i = 0; i < s.length; i += 1900) chunks.push({ type: "text", text: { content: s.slice(i, i + 1900) } });
  await notion(`blocks/${id}`, "PATCH", { code: { rich_text: chunks, language: "json" } });
}

export function fail(res, e) {
  res.status(e.status === 401 || e.status === 403 || e.status === 404 ? 502 : 500).json({
    error: e.code === "object_not_found" || e.status === 404
      ? "Notion no deja leer una base o página. Conecta tu integración a la página Finanzas (y a Lemon)."
      : e.code === "unauthorized" ? "El NOTION_TOKEN no es válido." : e.message,
  });
}
