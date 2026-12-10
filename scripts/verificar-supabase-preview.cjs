"use strict";
const fs = require("node:fs");
const crypto = require("node:crypto");
const health = require("../api/supabase-health.js");
async function check() {
  if (process.env.VERCEL_ENV === "production" || (process.env.VERCEL_GIT_COMMIT_REF && process.env.VERCEL_GIT_COMMIT_REF !== "prueba-chequeo-supabase")) throw Error("preview branch guard");
  const app = fs.readFileSync("index.html", "utf8");
  const key = app.match(/var SUPABASE_KEY\s*=\s*["']([^"']+)["']/)?.[1];
  let claims;
  try { claims = JSON.parse(Buffer.from(key.split(".")[1], "base64url")); }
  catch { throw Error("Could not read existing public anon configuration"); }
  if (claims.role !== "anon" || claims.ref !== "ygafevogfxwupmgwksto") throw Error("Wrong API key type or project");
  const temporary = crypto.randomBytes(32).toString("base64url");
  process.env.CRON_SECRET = temporary;
  process.env.SUPABASE_ANON_KEY = key;
  let status, result;
  const res = {setHeader(){},status(code){status=code;return this;},json(body){result=body;}};
  await health({method:"GET",headers:{}},res);
  if (status !== 401) throw Error("Unauthorized request was not rejected");
  await health({method:"GET",headers:{authorization:"Bearer "+temporary}},res);
  if (status !== 200 || result?.ok !== true) throw Error("Read-only Supabase check did not return 200");
  console.log("Preview build check passed: unauthorized rejected, authorized read returned 200.");
}
check().catch(e => { console.error("Preview check failed:", e.message); process.exitCode=1; });
