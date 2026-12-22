// Valida la clave del campus del lado del servidor.
// Las claves se cargan en Vercel (Settings > Environment Variables): CLAVE_ALUMNOS y CLAVE_DOCENTE.
// Así no quedan escritas en el HTML ni en el repositorio.
const crypto = require("crypto");

function igual(a, b) {
  const A = Buffer.from(a), B = Buffer.from(b);
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}

module.exports = (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.status(405).json({ ok: false }); return; }
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const clave = String((body && body.clave) || "").trim().toLowerCase();
  const docente = String(process.env.CLAVE_DOCENTE || "").trim().toLowerCase();
  const alumnos = String(process.env.CLAVE_ALUMNOS || "").trim().toLowerCase();
  if (!docente || !alumnos) { res.status(503).json({ ok: false, error: "sin_configurar" }); return; }
  if (clave && igual(clave, docente)) {
    // Ficha firmada para que el servidor reconozca a la profe (dura 12 horas)
    const datos = Buffer.from(JSON.stringify({ rol: "docente", exp: Date.now() + 12 * 3600 * 1000 })).toString("base64url");
    const secreto = (process.env.SUPABASE_SERVICE_KEY || "") + "|" + docente;
    const token = datos + "." + crypto.createHmac("sha256", secreto).update(datos).digest("base64url");
    res.status(200).json({ ok: true, rol: "docente", token: token }); return;
  }
  if (clave && igual(clave, alumnos)) { res.status(200).json({ ok: true, rol: "alumno" }); return; }
  setTimeout(() => res.status(401).json({ ok: false }), 700); // una pequeña demora frena a quien prueba claves al azar
};
