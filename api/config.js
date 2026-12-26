// POST /api/config {path: "limits" | "goals/<id>" | "investments" | "accounts", value} → guarda en Notion.
import { auth, readConfig, writeConfig, fail } from "./_notion.js";

const ALLOWED = ["limits", "goals", "investments", "accounts"];

export default async function handler(req, res) {
  if (!auth(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Usa POST." });
  const { path, value } = req.body || {};
  const parts = String(path || "").split("/").filter(Boolean);
  if (!parts.length || parts.length > 2 || !ALLOWED.includes(parts[0]) || (parts[1] && !/^[\w-]{1,40}$/.test(parts[1])))
    return res.status(400).json({ error: "Ruta no válida." });
  try {
    const { id, data } = await readConfig();
    if (parts.length === 1) {
      if (value === null) delete data[parts[0]]; else data[parts[0]] = value;
    } else {
      data[parts[0]] = data[parts[0]] || {};
      if (value === null) delete data[parts[0]][parts[1]]; else data[parts[0]][parts[1]] = value;
    }
    await writeConfig(id, data);
    res.status(200).json({ ok: true, cfg: data });
  } catch (e) { fail(res, e); }
}
