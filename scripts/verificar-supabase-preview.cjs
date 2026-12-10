"use strict";
const health = require("../api/supabase-health.js");
async function check() {
  if (process.env.VERCEL_ENV === "production" || (process.env.VERCEL_GIT_COMMIT_REF && process.env.VERCEL_GIT_COMMIT_REF !== "prueba-chequeo-supabase")) throw Error("preview branch guard");
  if (!process.env.CRON_SECRET) throw Error("CRON_SECRET missing in Preview");
  if (!process.env.SUPABASE_ANON_KEY) throw Error("SUPABASE_ANON_KEY missing in Preview");
  let claims;
  try { claims = JSON.parse(Buffer.from(process.env.SUPABASE_ANON_KEY.split(".")[1], "base64url")); }
  catch { throw Error("Expected a legacy anon key"); }
  if (claims.role !== "anon" || claims.ref !== "ygafevogfxwupmgwksto") throw Error("Wrong API key type or project");
  let status, result;
  const res = {setHeader(){},status(code){status=code;return this;},json(body){result=body;}};
  await health({method:"GET",headers:{authorization:"Bearer "+process.env.CRON_SECRET}},res);
  if (status !== 200 || result?.ok !== true) throw Error("Read-only Supabase check did not return 200");
  console.log("Preview check passed: authenticated read-only request returned 200.");
}
check().catch(e => { console.error("Preview check failed:", e.message); process.exitCode=1; });
