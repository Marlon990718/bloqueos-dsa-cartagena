/* Simulación de las listas de SharePoint en el navegador (localStorage).
 * Cada lista se comporta como en SharePoint: ID autonumérico que nunca se reutiliza, Created/Modified automáticos.
 * En Power Apps esto es el conector SharePoint: Patch(), LookUp(), Filter(). */
(function () {
  const CLAVE = "bqdsa_v2_";
  const cache = {};

  function cargar(lista) {
    if (!cache[lista]) {
      try { cache[lista] = JSON.parse(localStorage.getItem(CLAVE + lista)) || { sig: 1, filas: [] }; }
      catch (e) { cache[lista] = { sig: 1, filas: [] }; }
    }
    return cache[lista];
  }
  function guardar(lista) { localStorage.setItem(CLAVE + lista, JSON.stringify(cache[lista])); }
  const copia = (o) => JSON.parse(JSON.stringify(o));

  window.Datos = {
    /** Todas las filas (copia). En Power Apps equivale a la lista completa: ¡solo para listas pequeñas! */
    todos(lista) { return copia(cargar(lista).filas); },
    /** Filter(lista, cond) — en Power Apps usar solo condiciones delegables (=, StartsWith, <, >) sobre columnas indexadas. */
    filtrar(lista, cond) { return copia(cargar(lista).filas.filter(cond)); },
    /** LookUp(lista, cond) */
    lookup(lista, cond) { const f = cargar(lista).filas.find(cond); return f ? copia(f) : null; },
    porId(lista, id) { return this.lookup(lista, (f) => f.ID === Number(id)); },
    /** Patch(lista, Defaults(lista), valores) */
    crear(lista, valores) {
      const t = cargar(lista);
      const ahora = new Date().toISOString();
      const fila = Object.assign({}, valores, { ID: t.sig++, Created: ahora, Modified: ahora });
      t.filas.push(fila);
      guardar(lista);
      return copia(fila);
    },
    /** Patch(lista, LookUp(lista, ID = id), cambios) */
    actualizar(lista, id, cambios) {
      const t = cargar(lista);
      const f = t.filas.find((x) => x.ID === Number(id));
      if (!f) throw new Error(`No existe ${lista} ID ${id}`);
      Object.assign(f, cambios, { Modified: new Date().toISOString() });
      guardar(lista);
      return copia(f);
    },
    eliminar(lista, id) {
      const t = cargar(lista);
      t.filas = t.filas.filter((x) => x.ID !== Number(id));
      guardar(lista);
    },
    vacia() { return !localStorage.getItem(CLAVE + "BQ_Usuarios"); },
    reiniciar() {
      Object.keys(localStorage).filter((k) => k.startsWith(CLAVE)).forEach((k) => localStorage.removeItem(k));
      Object.keys(cache).forEach((k) => delete cache[k]);
    },
  };
})();
