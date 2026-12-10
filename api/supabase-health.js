"use strict";
async function health(req,res,env,request){
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({ok:false});}
  if(!env.CRON_SECRET||req.headers.authorization!=="Bearer "+env.CRON_SECRET)return res.status(401).json({ok:false});
  if(!env.SUPABASE_ANON_KEY)return res.status(503).json({ok:false});
  try{
    const r=await request("https://ygafevogfxwupmgwksto.supabase.co/rest/v1/pizarra?id=eq.1&select=id&limit=1",{headers:{apikey:env.SUPABASE_ANON_KEY,Authorization:"Bearer "+env.SUPABASE_ANON_KEY,"Cache-Control":"no-cache, no-store"},cache:"no-store",signal:AbortSignal.timeout(12000)});
    const rows=r.ok?await r.json():null;
    if(!Array.isArray(rows)||rows.length!==1||rows[0]?.id!==1)return res.status(503).json({ok:false});
    return res.status(200).json({ok:true});
  }catch{return res.status(503).json({ok:false});}
}
module.exports = (req,res) => health(req,res,process.env,fetch);
