// Puente entre las páginas del campus y Supabase.
// Las páginas ya no usan la clave pública de Supabase: piden todo acá, y este servidor
// usa la clave de servicio (SUPABASE_SERVICE_KEY, cargada en Vercel) y aplica estas reglas:
//   - la profe (con la clave docente) puede todo en las tablas del campus;
//   - un alumno solo puede leer y guardar SU avance, buscarse por su clave personal,
//     leer la pizarra y poner o sacar SUS reacciones.
// Con la seguridad por filas (RLS) activada en Supabase, nadie más puede leer ni cambiar los datos.
const crypto = require("crypto");
const SB_URL = (process.env.SUPABASE_URL || "https://ygafevogfxwupmgwksto.supabase.co").replace(/\/$/, "");
const TABLAS = ["alumnos", "progreso", "sesiones", "pizarra", "pizarra_reacciones", "notas_extra"];

function secreto() { return (process.env.SUPABASE_SERVICE_KEY || "") + "|" + (process.env.CLAVE_DOCENTE || "").trim().toLowerCase(); }
function tokenDocenteValido(t) {
  if (!t || typeof t !== "string" || t.indexOf(".") < 0) return false;
  const [datos, firma] = t.split(".");
  const esperada = crypto.createHmac("sha256", secreto()).update(datos).digest("base64url");
  if (firma.length !== esperada.length || !crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) return false;
  try { const j = JSON.parse(Buffer.from(datos, "base64url").toString()); return j.rol === "docente" && j.exp > Date.now(); } catch (e) { return false; }
}
function eq(qs, campo) { const v = qs.getAll(campo); if (v.length !== 1 || !/^eq\./.test(v[0])) return null; return decodeURIComponent(v[0].slice(3)); }

async function sb(path, opt) {
  const key = process.env.SUPABASE_SERVICE_KEY;
  return fetch(SB_URL + "/" + path, Object.assign({}, opt, { headers: Object.assign({ apikey: key, Authorization: "Bearer " + key }, (opt && opt.headers) || {}) }));
}
const cache = new Map();
async function codigoValido(c) {
  if (!c || c.length > 80) return false;
  const hit = cache.get(c); if (hit && hit.t > Date.now() - 600000) return hit.ok;
  const r = await sb("rest/v1/alumnos?codigo=eq." + encodeURIComponent(c) + "&select=codigo&limit=1");
  const ok = r.ok && (await r.json()).length > 0; cache.set(c, { ok, t: Date.now() }); return ok;
}

// Devuelve null si está permitido, o el motivo si no.
async function reglaAlumno(metodo, tabla, qs, body, codigoHeader) {
  const filas = Array.isArray(body) ? body : body ? [body] : [];
  const codigosBody = [...new Set(filas.map(f => f && f.alumno_codigo))];
  if (tabla === "alumnos") return metodo === "GET" && eq(qs, "codigo") ? null : "solo buscarse por la clave personal";
  if (tabla === "pizarra") return metodo === "GET" ? null : "solo la profe escribe la pizarra";
  if (tabla === "progreso") {
    if (metodo === "GET") { const c = eq(qs, "alumno_codigo"); return c && await codigoValido(c) ? null : "solo el avance propio"; }
    if (metodo === "POST") return codigosBody.length === 1 && filas.length && await codigoValido(codigosBody[0]) ? null : "solo el avance propio";
    return "no permitido";
  }
  if (tabla === "sesiones") return metodo === "POST" && codigosBody.length === 1 && filas.length && await codigoValido(codigosBody[0]) ? null : "no permitido";
  if (tabla === "pizarra_reacciones") {
    if (metodo === "GET") return null;
    if (metodo === "POST") return codigosBody.length === 1 && filas.length && codigosBody[0] === codigoHeader && await codigoValido(codigoHeader) ? null : "solo reacciones propias";
    if (metodo === "DELETE") {
      const id = eq(qs, "id"); if (!id || !codigoHeader || !(await codigoValido(codigoHeader))) return "solo reacciones propias";
      const r = await sb("rest/v1/pizarra_reacciones?id=eq." + encodeURIComponent(id) + "&select=alumno_codigo");
      const d = r.ok ? await r.json() : []; return d.length === 1 && d[0].alumno_codigo === codigoHeader ? null : "solo reacciones propias";
    }
    return "no permitido";
  }
  return "solo la profe";
}

module.exports = async (req, res) => {
  res.setHeader("x-campus-proxy", "1"); res.setHeader("Cache-Control", "no-store");
  if (!process.env.SUPABASE_SERVICE_KEY) { res.status(503).json({ error: "sin_configurar" }); return; }
  const p = String((req.query && req.query.p) || "");
  const m = p.match(/^rest\/v1\/([a-z_]+)(?:\?(.*))?$/);
  if (!m || TABLAS.indexOf(m[1]) < 0) { res.status(404).json({ error: "tabla_no_permitida" }); return; }
  const tabla = m[1], qs = new URLSearchParams(m[2] || ""), metodo = req.method;
  let body = req.body; if (typeof body === "string" && body) { try { body = JSON.parse(body); } catch (e) { body = undefined; } }
  if (!tokenDocenteValido(req.headers["x-campus-token"])) {
    const motivo = await reglaAlumno(metodo, tabla, qs, body, String(req.headers["x-campus-codigo"] || "").trim().toLowerCase() || null);
    if (motivo) { res.status(403).json({ error: motivo }); return; }
  }
  const h = {}; ["content-type", "prefer", "range"].forEach(k => { if (req.headers[k]) h[k] = req.headers[k]; });
  const r = await sb(p, { method: metodo, headers: h, body: ["GET", "HEAD"].indexOf(metodo) < 0 && body !== undefined ? JSON.stringify(body) : undefined });
  ["content-type", "content-range"].forEach(k => { const v = r.headers.get(k); if (v) res.setHeader(k, v); });
  res.status(r.status).send(await r.text());
};
module.exports.tokenDocenteValido = tokenDocenteValido;
