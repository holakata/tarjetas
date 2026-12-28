/* Conecta el panel de Kiwi Lab con su espacio en Kata (Supabase). Usa sb y rpc de comun.js. */
window.KIWI = {
  async abrir() {
    const { data } = await sb.auth.getSession();
    if (!data.session) { location.replace('../panel/'); return null; }
    const neg = await rpc('panel_negocio');
    if (!neg || !neg.config || neg.config.panel !== 'taller') { location.replace('../panel/'); return null; }
    let avisa = () => {}, turno = 0;
    const leer = async () => { const t = ++turno, x = await rpc('taller_todo'); if (t === turno) avisa(x); };
    const tras = async (p) => { await p; await leer().catch(() => {}); };
    const caja = () => sb.storage.from('taller');
    return {
      admin: neg.admin, yo: neg.yo,
      oye(f) { avisa = f; return leer(); },
      leer,
      guardar: (c, id, d, todo = false) => tras(rpc('taller_guardar', { p_coleccion: c, p_id: id, p_datos: d, p_reemplazar: todo })),
      borrar: (c, id) => tras(rpc('taller_borrar', { p_coleccion: c, p_id: id })),
      usar: (l, motivo, fecha) => tras(rpc('taller_usar', { p_usos: l, p_motivo: motivo, p_fecha: fecha })),
      deshacer: (id) => tras(rpc('taller_deshacer', { p_id: id })),
      async subeFoto(blob) { const r = neg.slug + '/' + crypto.randomUUID() + '.jpg'; const { error } = await caja().upload(r, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }); if (error) throw error; return r; },
      quitaFoto: (r) => caja().remove([r]),
      urlFoto: (r) => caja().getPublicUrl(r).data.publicUrl,
      async salir() { await sb.auth.signOut(); location.replace('../panel/'); },
    };
  },
};
