// Hace que las páginas del campus hablen con Supabase a través del servidor (/api/sb),
// sin la clave pública. Si el servidor todavía no está configurado, usa la conexión directa de antes.
(function(){
  var REAL = "https://ygafevogfxwupmgwksto.supabase.co/";
  var f0 = window.fetch.bind(window), modo = null; // null = sin saber, "proxy" o "directo"
  window.fetch = function(input, init){
    var url = typeof input === "string" ? input : (input && input.url) || "";
    if(url.indexOf(REAL) !== 0 || modo === "directo") return f0(input, init);
    var opt = Object.assign({}, init || {}), h = new Headers(opt.headers || {});
    h.delete("apikey"); h.delete("Authorization");
    var tok = null; try{ var t = JSON.parse(sessionStorage.getItem("campus_token_docente") || "null"); if(t && t.exp > Date.now()) tok = t.token; }catch(e){}
    if(tok) h.set("x-campus-token", tok);
    var cod = sessionStorage.getItem("alumno_codigo") || localStorage.getItem("campus_alumno_codigo");
    if(cod && cod !== "docente_hash") h.set("x-campus-codigo", cod);
    opt.headers = h;
    return f0("/api/sb?p=" + encodeURIComponent(url.slice(REAL.length)), opt).then(function(r){
      if(!r.headers.get("x-campus-proxy") || r.status === 503){ modo = "directo"; return f0(input, init); }
      modo = "proxy"; return r;
    }, function(){ return f0(input, init); });
  };
})();
