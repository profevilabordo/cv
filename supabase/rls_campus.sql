-- Cuaderno Vivo: activar la seguridad por filas (RLS) en las tablas del campus.
-- Correr en Supabase > SQL Editor SOLO DESPUÉS de cargar SUPABASE_SERVICE_KEY en Vercel y publicar
-- la versión del campus que pasa por /api/sb (si no, el campus deja de poder leer y guardar).
-- No borra ni cambia datos. No crea permisos para la clave pública: solo el servidor
-- (con la clave de servicio, que no está en las páginas) puede leer y escribir.
do $$
declare t text;
begin
  foreach t in array array['alumnos','progreso','sesiones','pizarra','pizarra_reacciones','notas_extra'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      raise notice 'RLS activado en %', t;
    end if;
  end loop;
end $$;

-- Para volver atrás (abre otra vez las tablas a la clave pública), reemplazar "enable" por "disable".
