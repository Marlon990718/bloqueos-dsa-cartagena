/* Reglas de negocio de Bloqueos DSA Cartagena v2.
 * Todo lo que está aquí tiene su equivalente en Power Apps (App.Formulas / fórmulas de botones) o en Power Automate
 * (objeto Flujo): ver powerapps/01_App.fx, 02_Pantallas.fx y 03_Flujos.md. Las vistas NO escriben en las listas:
 * siempre pasan por estas funciones, igual que en Power Apps los botones validan, hacen Patch y llaman a los flujos. */
(function () {
  /** Estados en los que el documento sigue retenido por esa dependencia. */
  const VIGENTES = ["Bloqueado", "Desbloqueo temporal"];

  class ErrorValidacion extends Error {
    constructor(errores) { super(errores.join(" | ")); this.errores = errores; }
  }

  const R = {
    VIGENTES,
    ErrorValidacion,
    sesion: null,

    // ------------------------------------------------------------------ utilidades
    param(clave) {
      const p = Datos.lookup("BQ_Parametros", (x) => x.Title === clave);
      return p ? p.Valor : ESQUEMA.parametros[clave];
    },
    ahora() { return new Date().toISOString(); },
    /** Fecha local AAAA-MM-DD (Power Fx: Today()). */
    hoy(desplazamiento = 0) {
      const d = new Date(); d.setDate(d.getDate() + desplazamiento);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    },
    /** ¿Tiene algo escrito? (los espacios solos no cuentan). Power Fx: !IsBlank(Trim(x)). */
    tiene(s) { return String(s == null ? "" : s).trim() !== ""; },
    /** BL y FMM se guardan EXACTAMENTE como se digitan: no se quitan guiones ni espacios. */
    tal(s) { return R.tiene(s) ? String(s) : ""; },
    /** Igualdad como la de SharePoint en columnas de texto (= no distingue mayúsculas; los espacios sí cuentan). */
    igual(a, b) { return R.tiene(a) && R.tiene(b) && String(a).toLowerCase() === String(b).toLowerCase(); },
    blDe(o) { return o.BL !== undefined ? o.BL : o.Title; },
    /** Mismo documento = mismo BL o mismo FMM. */
    mismoDoc(a, b) { return R.igual(R.blDe(a), R.blDe(b)) || R.igual(a.FMM, b.FMM); },
    /** Texto para mostrar un documento: «BL» · «FMM n» · «BL · FMM n». */
    etiqueta(o) {
      const bl = R.blDe(o);
      return [R.tiene(bl) ? bl : "", R.tiene(o.FMM) ? `FMM ${o.FMM}` : ""].filter(Boolean).join(" · ");
    },
    /** NIT sin dígito de verificación: «900.123.456-7» → «900123456». */
    normNIT(s) { const t = String(s || "").split("-")[0]; return t.replace(/\D/g, ""); },
    correos(texto) { return String(texto || "").split(/[;,\s]+/).map((c) => c.trim()).filter(Boolean); },
    unicos(lista) { return Array.from(new Set(lista.filter(Boolean).map((c) => c.toLowerCase()))); },

    /** Radicado DSA + año + consecutivo (DSA2026000001). Consecutivo = ID − primer ID del año + 1.
     *  Power Fx: fnRadicado(ID, Anio) con First(Sort(Filter(BQ_Casos, Anio = a), ID)).ID — delegable. */
    radicado(caso) {
      const primero = Math.min(...Datos.filtrar("BQ_Casos", (c) => c.Anio === caso.Anio).map((c) => c.ID));
      const n = caso.ID - primero + 1;
      const dig = Number(R.param("DigitosConsecutivo") || 6);
      return { Title: `${R.param("PrefijoRadicado") || "DSA"}${caso.Anio}${String(n).padStart(dig, "0")}`, Consecutivo: n };
    },

    // ------------------------------------------------------------------ sesión y permisos
    iniciarSesion(correo) {
      const u = Datos.lookup("BQ_Usuarios", (x) => x.Correo.toLowerCase() === String(correo).toLowerCase() && x.Activo);
      if (!u) throw new ErrorValidacion([`El usuario ${correo} no está registrado o está inactivo. Pida acceso al administrador.`]);
      R.sesion = u;
      return u;
    },
    cerrarSesion() { R.sesion = null; },
    rol() { return R.sesion ? R.sesion.Rol : null; },
    /** Código de la dependencia del usuario si su vista está limitada a ella; null si ve todo (Admin, Consulta). */
    miDependencia() { return R.sesion && R.sesion.Rol === "Dependencia" ? R.sesion.DependenciaCodigo : null; },
    /** Matriz de permisos (en Power Apps: App.Formulas → nfPuede*). */
    puede(accion, caso) {
      const s = R.sesion;
      if (!s) return false;
      const admin = s.Rol === "Admin";
      const dep = s.Rol === "Dependencia";
      // Director DSA CTG: acceso amplio (registra a nombre de cualquier división, ve y gestiona todo), sin catálogos.
      const director = s.Rol === "Director";
      switch (accion) {
        case "registrar": case "masiva": return admin || dep || director;
        case "gestionar": return admin || director || (dep && !!caso && caso.DependenciaCodigo === s.DependenciaCodigo);
        case "verTodo": return admin || director || s.Rol === "Consulta";
        case "admin": return admin;
        default: return false;
      }
    },
    /** Una dependencia ve sus casos y los de otras dependencias que comparten algún documento con los suyos. */
    puedeVerCaso(caso) {
      if (!caso) return false;
      if (R.puede("verTodo") || caso.DependenciaCodigo === R.miDependencia()) return true;
      return R.docsCaso(caso.ID).some((d) => R.coincidencias(d).some((o) => o.DependenciaCodigo === R.miDependencia()));
    },
    dependenciasPermitidas() {
      const activas = Datos.filtrar("BQ_Dependencias", (d) => d.Activo).sort((a, b) => a.Title.localeCompare(b.Title));
      if (!R.sesion) return [];
      if (R.sesion.Rol === "Admin" || R.sesion.Rol === "Director") return activas;
      return activas.filter((d) => d.Codigo === R.sesion.DependenciaCodigo);
    },
    depositosActivos() { return Datos.filtrar("BQ_Depositos", (d) => d.Activo).sort((a, b) => a.Title.localeCompare(b.Title)); },
    deposito(codigo) { return Datos.lookup("BQ_Depositos", (d) => d.Codigo === codigo); },
    esZonaFranca(codigo) { const d = R.deposito(codigo); return !!d && d.Tipo === "Zona franca"; },
    dependencia(codigo) { return Datos.lookup("BQ_Dependencias", (d) => d.Codigo === codigo); },
    /** GIT internos de una división (texto separado por «;»). Solo informativos: no van en los correos a los lugares. */
    gruposDe(codigo) { const d = R.dependencia(codigo); return String((d && d.Grupos) || "").split(";").map((g) => g.trim()).filter(Boolean); },
    /** «División · GIT» para mostrar dentro de la app. */
    divGit(o) { return o ? `${o.DependenciaNombre}${R.tiene(o.Grupo) ? " · " + o.Grupo : ""}` : ""; },
    /** GIT que se propone al registrar: el del usuario si es de esa división. */
    grupoPorDefecto(depCodigo) { const s = R.sesion; return s && s.DependenciaCodigo === depCodigo && R.gruposDe(depCodigo).includes(s.Grupo) ? s.Grupo : ""; },
    /** Correo de la dependencia (o, si no tiene, de sus usuarios activos): recibe copias y avisos de coordinación. */
    correosDependencia(codigo) {
      const d = R.dependencia(codigo);
      const propio = R.correos(d && d.Correo);
      return propio.length ? propio : Datos.filtrar("BQ_Usuarios", (u) => u.Activo && u.DependenciaCodigo === codigo).map((u) => u.Correo);
    },
    usuario(correo) { return Datos.lookup("BQ_Usuarios", (u) => u.Correo === correo); },
    nombreDe(correo) { const u = R.usuario(correo); return u ? u.Title : correo; },

    // ------------------------------------------------------------------ documentos y trazabilidad
    docsCaso(casoId) { return Datos.filtrar("BQ_Documentos", (d) => d.CasoId === Number(casoId)); },
    /** Filter(BQ_Documentos, Title = bl || FMM = fmm) — delegable. Todas las veces que ese documento se ha bloqueado. */
    coincidencias(doc) {
      if (!R.tiene(R.blDe(doc)) && !R.tiene(doc.FMM)) return [];
      return Datos.filtrar("BQ_Documentos", (d) => R.mismoDoc(doc, d))
        .sort((a, b) => (b.FechaBloqueo || b.Created).localeCompare(a.FechaBloqueo || a.Created));
    },
    /** Otras dependencias que aún retienen el documento en el MISMO lugar (deciden si ya se puede avisar al depósito). */
    retenedores(doc) {
      return R.coincidencias(doc).filter((o) => o.ID !== doc.ID && o.CasoId !== doc.CasoId && VIGENTES.includes(o.Estado) && o.DepositoCodigo === doc.DepositoCodigo);
    },
    /** Estado efectivo: un desbloqueo temporal vencido vuelve a contar como bloqueado (y se avisa). */
    estadoEfectivo(doc) {
      if (doc.Estado === "Desbloqueo temporal" && doc.DesbloqueoTemporalHasta && doc.DesbloqueoTemporalHasta.slice(0, 10) < R.hoy()) return "Temporal vencido";
      if (doc.Estado === "Desbloqueado" && doc.EsperaOtrasDependencias) return "En espera";
      return doc.Estado;
    },
    // ------------------------------------------------------------------ semáforo (plazo de resolución en días hábiles)
    /** Fecha local AAAA-MM-DD de una fecha ISO (Power Fx: DateValue / Text(f, "yyyy-mm-dd")). */
    fechaLocal(iso) {
      const d = new Date(iso);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    },
    /** Festivos del parámetro «Festivos» (AAAA-MM-DD separados por «;»). Power Fx: nfFestivos. */
    festivos() { return new Set(String(R.param("Festivos") || "").split(";").map((x) => x.trim()).filter(Boolean)); },
    /** Días hábiles (lunes a viernes, sin festivos) DESPUÉS de «desde» y hasta «hasta» inclusive. El día del registro no cuenta.
     *  Power Fx: fnDiasHabiles(desde, hasta). */
    diasHabiles(desde, hasta = R.hoy()) {
      const fest = R.festivos();
      const d = new Date(desde.slice(0, 10) + "T12:00:00"), fin = new Date(hasta.slice(0, 10) + "T12:00:00");
      let n = 0;
      for (d.setDate(d.getDate() + 1); d <= fin; d.setDate(d.getDate() + 1)) {
        const f = R.fechaLocal(d.toISOString());
        if (d.getDay() !== 0 && d.getDay() !== 6 && !fest.has(f)) n++;
      }
      return n;
    },
    /** Fecha de corte (para filtros DELEGABLES en Power Apps): el m-ésimo día hábil hacia atrás contando hoy si es hábil.
     *  Un caso registrado ANTES de esa fecha lleva m o más días hábiles. Power Fx: fnCorteHabil(m). */
    corteHabil(m) {
      const fest = R.festivos();
      const d = new Date(R.hoy() + "T12:00:00");
      for (let k = 0; k < 60; k++, d.setDate(d.getDate() - 1)) {
        if (d.getDay() !== 0 && d.getDay() !== 6 && !fest.has(R.fechaLocal(d.toISOString())) && --m === 0) return R.fechaLocal(d.toISOString());
      }
      return null;
    },
    /** Semáforo de un caso VIGENTE según los días hábiles desde su registro (plazo: parámetro PlazoDiasHabiles = 5).
     *  verde: faltan 2 días o más · amarillo: penúltimo día y último día del plazo · rojo: plazo vencido. Cerrado → null. */
    semaforo(caso) {
      if (!caso || caso.Estado !== "Vigente") return null;
      const plazo = Number(R.param("PlazoDiasHabiles") || 5);
      const n = R.diasHabiles(R.fechaLocal(caso.FechaRegistro));
      const color = n > plazo ? "rojo" : n >= plazo - 1 ? "amarillo" : "verde";
      const texto = color === "rojo" ? `Vencido · día ${n}` : n === plazo ? "Vence hoy" : `Día ${n} de ${plazo}`;
      return { n, plazo, color, texto, nombre: { verde: "En tiempo", amarillo: "Por vencer", rojo: "Vencido" }[color] };
    },

    /** Cruce al digitar un documento: error si su dependencia ya lo tiene en ese lugar; aviso si lo tiene otra. */
    conflictos(doc, depCodigo, depoCodigo) {
      const errores = [], avisos = [], otras = [];
      for (const d of R.coincidencias(doc)) {
        if (!VIGENTES.includes(d.Estado)) continue;
        const txt = `${d.Radicado} · ${d.DepositoNombre}`;
        if (d.DependenciaCodigo === depCodigo && (!depoCodigo || d.DepositoCodigo === depoCodigo)) errores.push(`Ya está bloqueado por su dependencia en este lugar (${txt}).`);
        else if (d.DependenciaCodigo === depCodigo) avisos.push(`Su dependencia también lo tiene bloqueado en otro lugar (${txt}).`);
        else { avisos.push(`Ya bloqueado por ${d.DependenciaNombre} (${txt}). Se notificará a ambas dependencias.`); otras.push(d); }
      }
      return { errores, avisos, otras };
    },
    /** Búsqueda: exacta por BL o FMM; si no hay, por el inicio del BL, FMM, NIT o razón social (StartsWith, delegable). */
    buscarDocumentos(texto) {
      const t = String(texto || "");
      if (!R.tiene(t)) return { modo: "vacio", docs: [] };
      let docs = R.coincidencias({ BL: t, FMM: t });
      if (docs.length) return { modo: "exacto", docs };
      const q = t.trim().toLowerCase(), nit = R.normNIT(t);
      docs = Datos.filtrar("BQ_Documentos", (d) => q.length >= 3 && (
        String(d.Title || "").toLowerCase().startsWith(q) || String(d.FMM || "").toLowerCase().startsWith(q) ||
        String(d.Importador || "").toLowerCase().startsWith(q) || (nit.length >= 3 && String(d.NIT || "").startsWith(nit))));
      return { modo: "parcial", docs };
    },
    /** Agrupa por documento. Una dependencia solo ve los grupos en los que ella también tiene (o tuvo) el documento. */
    agruparVisibles(docs) {
      const grupos = [];
      docs.forEach((d) => {
        const g = grupos.find((x) => x.some((o) => R.mismoDoc(o, d)));
        if (g) g.push(d); else grupos.push([d]);
      });
      const mia = R.miDependencia();
      return mia ? grupos.filter((g) => g.some((d) => d.DependenciaCodigo === mia)) : grupos;
    },

    // ------------------------------------------------------------------ registrar
    /** Validación completa ANTES de guardar (no se crea nada ni se gasta radicado si hay errores). */
    validarCaso(d) {
      const e = [];
      const deps = R.dependenciasPermitidas().map((x) => x.Codigo);
      if (!d.DependenciaCodigo) e.push("Seleccione la división que ordena el bloqueo.");
      else if (!deps.includes(d.DependenciaCodigo)) e.push("No puede registrar bloqueos para esa división.");
      else if (R.tiene(d.Grupo) && !R.gruposDe(d.DependenciaCodigo).includes(d.Grupo)) e.push(`El GIT «${d.Grupo}» no pertenece a esa división.`);
      const depo = d.DepositoCodigo ? R.deposito(d.DepositoCodigo) : null;
      if (!d.DepositoCodigo) e.push("Seleccione el puerto, depósito o zona franca.");
      else if (!depo || !depo.Activo) e.push(`El lugar «${d.DepositoCodigo}» no existe o está inactivo.`);
      const zf = !!depo && depo.Tipo === "Zona franca";
      if (d.Notificar && depo && !R.correos(depo.Correos).length) e.push(`${depo.Title} no tiene correo configurado: avise al administrador o use «Solo registro».`);
      if (!d.Notificar && !R.tiene(d.OficioRemision) && !(d.Adjuntos || []).length)
        e.push("En «Solo registro» indique el oficio de remisión o adjunte el correo ya enviado.");
      const docs = (d.Documentos || []).filter((x) => R.tiene(x.BL) || R.tiene(x.FMM) || R.tiene(x.Importador) || R.tiene(x.NIT));
      if (!docs.length) e.push(zf ? "Agregue al menos un documento con su FMM." : "Agregue al menos un documento de transporte (BL).");
      docs.forEach((x, i) => {
        const f = `Fila ${i + 1}`;
        if (zf && !R.tiene(x.FMM)) e.push(`${f}: en zona franca el FMM es obligatorio.`);
        if (!zf && !R.tiene(x.BL)) e.push(`${f}: falta el BL / documento de transporte.`);
        if (R.tiene(x.BL) && x.BL.trim().length < 4) e.push(`${f}: el BL «${x.BL}» es demasiado corto.`);
        if (docs.slice(0, i).some((y) => R.mismoDoc(x, y))) e.push(`${f}: el documento «${R.etiqueta(x)}» está repetido en este registro.`);
        if (R.tiene(x.NIT) && !/^\d{5,10}$/.test(R.normNIT(x.NIT))) e.push(`${f}: el NIT «${x.NIT}» no es válido (5 a 10 dígitos, sin dígito de verificación).`);
        if (d.DependenciaCodigo && depo) R.conflictos(x, d.DependenciaCodigo, depo.Codigo).errores.forEach((m) => e.push(`${f} (${R.etiqueta(x)}): ${m}`));
      });
      return e;
    },

    /** Crea encabezado + radicado + documentos (sin validar: lo usan registrar, carga masiva, traslado y movilización). */
    crearCaso({ dep, grupo = "", depo, correoDestino = "", oficio = "", observaciones = "", origen, casoOrigen = null, loteId = "", adjuntos = [], docs }) {
      const s = R.sesion;
      let caso = Datos.crear("BQ_Casos", {
        Title: "(asignando)", Anio: new Date().getFullYear(), Consecutivo: null,
        DependenciaCodigo: dep.Codigo, DependenciaNombre: dep.Title, Grupo: grupo || "",
        DepositoCodigo: depo.Codigo, DepositoNombre: depo.Title, DepositoTipo: depo.Tipo || "",
        CorreoDestino: correoDestino, OficioRemision: String(oficio || "").trim(),
        Estado: "Vigente", Origen: origen,
        CasoOrigenId: casoOrigen ? casoOrigen.ID : null, CasoOrigenRadicado: casoOrigen ? casoOrigen.Title : "",
        FechaRegistro: R.ahora(), RegistradoPorCorreo: s.Correo, RegistradoPorNombre: s.Title, RegistradoPorRol: s.Rol,
        Observaciones: String(observaciones || "").trim(),
        CantidadDocumentos: docs.length, ResumenDocumentos: docs.map(R.etiqueta).join("; "),
        LoteId: loteId, Adjuntos: adjuntos.map((a) => ({ nombre: a.nombre, tamano: a.tamano })),
      });
      // el radicado sale del ID que asignó SharePoint (segundo Patch)
      caso = Datos.actualizar("BQ_Casos", caso.ID, R.radicado(caso));
      docs.forEach((x) => Datos.crear("BQ_Documentos", {
        Title: R.tal(R.blDe(x)), FMM: R.tal(x.FMM), CasoId: caso.ID, Radicado: caso.Title,
        Importador: String(x.Importador || "").trim(), NIT: R.normNIT(x.NIT),
        DependenciaCodigo: caso.DependenciaCodigo, DependenciaNombre: caso.DependenciaNombre, Grupo: caso.Grupo,
        DepositoCodigo: caso.DepositoCodigo, DepositoNombre: caso.DepositoNombre,
        Estado: x.Estado || "Bloqueado", FechaBloqueo: x.FechaBloqueo || caso.FechaRegistro, FechaDesbloqueo: "",
        DesbloqueoTemporalHasta: x.DesbloqueoTemporalHasta || "", MotivoDesbloqueo: "", DesbloqueadoPorCorreo: "",
        EsperaOtrasDependencias: false, CasoDestinoId: null, CasoDestinoRadicado: "",
        Observacion: String(x.Observacion || "").trim(),
      }));
      return caso;
    },

    registrarCaso(d, opciones = {}) {
      if (!R.puede("registrar")) throw new ErrorValidacion(["Su rol no permite registrar bloqueos."]);
      const errores = R.validarCaso(d);
      if (errores.length) throw new ErrorValidacion(errores);
      const depo = R.deposito(d.DepositoCodigo);
      const docs = d.Documentos.filter((x) => R.tiene(x.BL) || R.tiene(x.FMM));
      const caso = R.crearCaso({
        dep: R.dependencia(d.DependenciaCodigo), grupo: R.tiene(d.Grupo) ? d.Grupo : R.grupoPorDefecto(d.DependenciaCodigo), depo,
        correoDestino: d.Notificar ? R.correos(depo.Correos).join("; ") : "",
        oficio: d.OficioRemision, observaciones: d.Observaciones, adjuntos: d.Adjuntos || [],
        origen: opciones.loteId ? "Carga masiva" : "Registro", loteId: opciones.loteId || "", docs,
      });
      R.log("Registro", caso, `${docs.length} documento(s) · ${caso.DepositoNombre} · ` +
        (d.Notificar ? "se notifica por correo" : `solo registro${caso.OficioRemision ? " · oficio " + caso.OficioRemision : ""}`) +
        (caso.LoteId ? ` · lote ${caso.LoteId}` : ""));
      Flujo.notificarBloqueo(caso.ID);
      return Datos.porId("BQ_Casos", caso.ID);
    },

    // ------------------------------------------------------------------ desbloqueo
    /** Documentos de un caso que el usuario puede gestionar (misma validación en todas las acciones). */
    docsGestionables(docIds, verbo) {
      const docs = docIds.map((id) => Datos.porId("BQ_Documentos", id)).filter(Boolean);
      if (!docs.length) throw new ErrorValidacion(["Seleccione al menos un documento."]);
      const caso = Datos.porId("BQ_Casos", docs[0].CasoId);
      if (docs.some((d) => d.CasoId !== caso.ID)) throw new ErrorValidacion(["Los documentos deben ser del mismo caso."]);
      if (!R.puede("gestionar", caso)) throw new ErrorValidacion([`Solo la división que bloqueó (o el Director DSA CTG o el administrador) puede ${verbo}.`]);
      return { docs, caso };
    },
    desbloquear(docIds, { tipo, hasta, motivo }) {
      const { docs, caso } = R.docsGestionables(docIds, "desbloquear");
      const e = [];
      if (!["total", "temporal"].includes(tipo)) e.push("Indique el tipo de desbloqueo.");
      if (String(motivo || "").trim().length < 5) e.push("Escriba el motivo o soporte del desbloqueo.");
      if (tipo === "temporal" && (!hasta || hasta < R.hoy())) e.push("Indique hasta qué fecha va el desbloqueo temporal (hoy o posterior).");
      docs.forEach((d) => {
        if (!VIGENTES.includes(d.Estado)) e.push(`${R.etiqueta(d)} está «${d.Estado}»: no se puede desbloquear.`);
        const ret = R.retenedores(d);
        if (tipo === "temporal" && ret.length)
          e.push(`${R.etiqueta(d)}: también lo bloquea ${ret.map((o) => o.DependenciaNombre).join(", ")} en este lugar. El desbloqueo temporal solo se autoriza cuando ninguna otra dependencia lo retiene.`);
      });
      if (e.length) throw new ErrorValidacion(e);
      const ahora = R.ahora();
      docs.forEach((d) => Datos.actualizar("BQ_Documentos", d.ID, tipo === "total"
        ? { Estado: "Desbloqueado", FechaDesbloqueo: ahora, DesbloqueoTemporalHasta: "", MotivoDesbloqueo: motivo.trim(), DesbloqueadoPorCorreo: R.sesion.Correo, EsperaOtrasDependencias: R.retenedores(d).length > 0 }
        : { Estado: "Desbloqueo temporal", DesbloqueoTemporalHasta: hasta, MotivoDesbloqueo: motivo.trim(), DesbloqueadoPorCorreo: R.sesion.Correo }));
      R.log(tipo === "total" ? "Desbloqueo" : "Desbloqueo temporal", caso,
        `${docs.map(R.etiqueta).join(", ")}${tipo === "temporal" ? " hasta " + hasta : ""} · ${motivo.trim()}`);
      R.actualizarEstadoCaso(caso.ID);
      return Flujo.notificarDesbloqueo(caso.ID, docs.map((d) => d.ID), tipo, hasta, motivo.trim());
    },
    restablecerBloqueo(docId) {
      const { docs: [d], caso } = R.docsGestionables([docId], "restablecer el bloqueo");
      if (d.Estado !== "Desbloqueo temporal") throw new ErrorValidacion(["Solo aplica a documentos con desbloqueo temporal."]);
      Datos.actualizar("BQ_Documentos", d.ID, { Estado: "Bloqueado", DesbloqueoTemporalHasta: "" });
      R.log("Bloqueo restablecido", caso, R.etiqueta(d));
      R.actualizarEstadoCaso(caso.ID);
      Flujo.notificarRestablecimiento(caso.ID, d.ID);
    },
    actualizarEstadoCaso(casoId) {
      const vigente = R.docsCaso(casoId).some((d) => VIGENTES.includes(d.Estado));
      Datos.actualizar("BQ_Casos", casoId, { Estado: vigente ? "Vigente" : "Cerrado" });
    },

    // ------------------------------------------------------------------ traslado de competencia
    /** Pasa documentos vigentes a otra dependencia: se crea un caso nuevo para ella (el bloqueo sigue, no se avisa al depósito). */
    trasladarCompetencia(casoId, docIds, { DependenciaDestino, motivo }) {
      const { docs, caso } = R.docsGestionables(docIds, "trasladar la competencia");
      if (caso.ID !== Number(casoId)) throw new ErrorValidacion(["Los documentos no son de este caso."]);
      const dest = R.dependencia(DependenciaDestino);
      const e = [];
      if (!dest || !dest.Activo) e.push("Seleccione la dependencia que asume la competencia.");
      else if (dest.Codigo === caso.DependenciaCodigo) e.push("La dependencia destino debe ser distinta de la actual.");
      if (String(motivo || "").trim().length < 5) e.push("Escriba el motivo del traslado (p. ej. «se surtió la nacionalización»).");
      docs.forEach((d) => {
        if (!VIGENTES.includes(d.Estado)) e.push(`${R.etiqueta(d)} está «${d.Estado}»: solo se trasladan documentos vigentes.`);
        if (dest) R.coincidencias(d).filter((o) => VIGENTES.includes(o.Estado) && o.DependenciaCodigo === dest.Codigo && o.DepositoCodigo === caso.DepositoCodigo)
          .forEach((o) => e.push(`${R.etiqueta(d)}: ${dest.Title} ya lo tiene bloqueado en este lugar (${o.Radicado}).`));
      });
      if (e.length) throw new ErrorValidacion(e);
      const nuevo = R.crearCaso({
        dep: dest, depo: { Codigo: caso.DepositoCodigo, Title: caso.DepositoNombre, Tipo: caso.DepositoTipo },
        oficio: caso.OficioRemision, origen: "Traslado de competencia", casoOrigen: caso,
        observaciones: `Competencia trasladada por ${caso.DependenciaNombre} (${caso.Title}): ${motivo.trim()}`,
        docs: docs.map((d) => ({ BL: d.Title, FMM: d.FMM, Importador: d.Importador, NIT: d.NIT, Observacion: d.Observacion,
          Estado: d.Estado, FechaBloqueo: d.FechaBloqueo, DesbloqueoTemporalHasta: d.DesbloqueoTemporalHasta })),
      });
      R.cerrarDocs(docs, "Trasladado", motivo.trim(), nuevo);
      R.log("Traslado de competencia", caso, `${docs.map(R.etiqueta).join(", ")} → ${dest.Title} (${nuevo.Title}) · ${motivo.trim()}`);
      R.log("Recibido por traslado", nuevo, `Desde ${caso.DependenciaNombre} (${caso.Title}) · ${motivo.trim()}`);
      R.actualizarEstadoCaso(caso.ID);
      Flujo.notificarTraslado(caso.ID, nuevo.ID, motivo.trim());
      return Datos.porId("BQ_Casos", nuevo.ID);
    },
    cerrarDocs(docs, estado, motivo, nuevo) {
      const ahora = R.ahora();
      docs.forEach((d) => Datos.actualizar("BQ_Documentos", d.ID, {
        Estado: estado, FechaDesbloqueo: ahora, MotivoDesbloqueo: motivo, DesbloqueadoPorCorreo: R.sesion.Correo,
        CasoDestinoId: nuevo.ID, CasoDestinoRadicado: nuevo.Title,
      }));
    },

    // ------------------------------------------------------------------ movilización autorizada
    /** Autoriza que la mercancía salga del lugar bloqueado SOLO hacia un destino (p. ej. una zona franca), donde se vuelve a bloquear:
     *  correo al origen («permita la salida con destino a…») y al destino («bloquee al arribo»). */
    autorizarMovilizacion(casoId, docIds, { DepositoDestino, DependenciaDestino, FMM = {}, motivo }) {
      const { docs, caso } = R.docsGestionables(docIds, "autorizar la movilización");
      if (caso.ID !== Number(casoId)) throw new ErrorValidacion(["Los documentos no son de este caso."]);
      const origen = R.deposito(caso.DepositoCodigo);
      const dest = R.deposito(DepositoDestino);
      const dep = R.dependencia(DependenciaDestino || caso.DependenciaCodigo);
      const e = [];
      if (!dest || !dest.Activo) e.push("Seleccione el lugar de destino.");
      else if (dest.Codigo === caso.DepositoCodigo) e.push("El destino debe ser distinto del lugar actual.");
      else if (!R.correos(dest.Correos).length) e.push(`${dest.Title} no tiene correo configurado: no se le puede pedir el bloqueo al arribo.`);
      if (!origen || !R.correos(origen.Correos).length) e.push(`${caso.DepositoNombre} no tiene correo configurado: no se le puede autorizar la salida.`);
      if (!dep || !dep.Activo) e.push("Seleccione la dependencia responsable del bloqueo en destino.");
      if (String(motivo || "").trim().length < 5) e.push("Escriba el motivo o soporte de la movilización.");
      const zf = !!dest && dest.Tipo === "Zona franca";
      docs.forEach((d) => {
        const et = R.etiqueta(d);
        if (d.Estado !== "Bloqueado") e.push(`${et} está «${d.Estado}»: solo se movilizan documentos bloqueados.`);
        if (zf && !R.tiene(FMM[d.ID] || d.FMM)) e.push(`${et}: indique el FMM (el destino es zona franca).`);
        const ret = R.retenedores(d);
        if (ret.length) e.push(`${et}: también lo bloquea ${ret.map((o) => o.DependenciaNombre).join(", ")} en ${caso.DepositoNombre}. Coordine con esa dependencia antes de autorizar la salida.`);
        if (dest && dep) R.coincidencias(d).filter((o) => VIGENTES.includes(o.Estado) && o.DependenciaCodigo === dep.Codigo && o.DepositoCodigo === dest.Codigo)
          .forEach((o) => e.push(`${et}: ${dep.Title} ya lo tiene bloqueado en ${dest.Title} (${o.Radicado}).`));
      });
      if (e.length) throw new ErrorValidacion(e);
      const nuevo = R.crearCaso({
        dep, grupo: dep.Codigo === caso.DependenciaCodigo ? caso.Grupo : "", depo: dest, correoDestino: R.correos(dest.Correos).join("; "), origen: "Movilización", casoOrigen: caso,
        observaciones: `Movilización autorizada desde ${caso.DepositoNombre} (${caso.Title}). Bloquear al arribo. ${motivo.trim()}`,
        docs: docs.map((d) => ({ BL: d.Title, FMM: R.tal(FMM[d.ID]) || d.FMM, Importador: d.Importador, NIT: d.NIT, Observacion: d.Observacion })),
      });
      docs.forEach((d) => { if (R.tiene(FMM[d.ID])) Datos.actualizar("BQ_Documentos", d.ID, { FMM: R.tal(FMM[d.ID]) }); });
      R.cerrarDocs(docs, "Movilización autorizada", motivo.trim(), nuevo);
      R.log("Movilización autorizada", caso, `${docs.map(R.etiqueta).join(", ")} → ${dest.Title} (${nuevo.Title}) · ${motivo.trim()}`);
      R.log("Bloqueo al arribo", nuevo, `Viene de ${caso.DepositoNombre} (${caso.Title})`);
      R.actualizarEstadoCaso(caso.ID);
      Flujo.notificarMovilizacion(caso.ID, nuevo.ID, motivo.trim());
      return Datos.porId("BQ_Casos", nuevo.ID);
    },

    // ------------------------------------------------------------------ carga masiva (dependencias y admin)
    COLUMNAS_LOTE: ["CodigoDeposito", "BL", "FMM", "Importador", "NIT", "Observacion"],
    /** Interpreta lo pegado desde Excel (tabulaciones) o un CSV (; o ,). Acepta con o sin fila de títulos. BL y FMM no se recortan. */
    parsearTabla(texto) {
      const lineas = String(texto || "").replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
      if (!lineas.length) return [];
      const sep = lineas[0].includes("\t") ? "\t" : (lineas[0].split(";").length >= lineas[0].split(",").length ? ";" : ",");
      let filas = lineas.map((l) => l.split(sep).map((c) => c.replace(/^"|"$/g, "")));
      const orden = R.COLUMNAS_LOTE;
      let idx = orden.map((_, i) => i);
      const clave = (c) => c.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z]/g, "");
      const cab = filas[0].map(clave);
      if (cab.includes("BL") || cab.includes("FMM")) {
        const alias = { CODIGODEPOSITO: 0, DEPOSITO: 0, CODDEPOSITO: 0, LUGAR: 0, BL: 1, DOCUMENTOTRANSPORTE: 1, FMM: 2, IMPORTADOR: 3, RAZONSOCIAL: 3, NIT: 4, OBSERVACION: 5, OBSERVACIONES: 5 };
        idx = orden.map((_, i) => cab.findIndex((c) => alias[c] === i));
        filas = filas.slice(1);
      }
      return filas.map((f, n) => {
        const o = { fila: n + 1 };
        orden.forEach((k, i) => { o[k] = idx[i] >= 0 ? (f[idx[i]] || "") : ""; });
        ["CodigoDeposito", "Importador", "NIT", "Observacion"].forEach((k) => { o[k] = o[k].trim(); });
        o.CodigoDeposito = o.CodigoDeposito.toUpperCase();
        return o;
      });
    },
    validarLote(filas, depCodigo) {
      const max = Number(R.param("MaxFilasCargaMasiva") || 200);
      const res = filas.map((f, i) => {
        const errores = [], avisos = [];
        const depo = R.deposito(f.CodigoDeposito);
        const zf = !!depo && depo.Tipo === "Zona franca";
        if (!f.CodigoDeposito) errores.push("Falta el código del lugar.");
        else if (!depo || !depo.Activo) errores.push(`Lugar «${f.CodigoDeposito}» no existe o está inactivo.`);
        if (zf && !R.tiene(f.FMM)) errores.push("Zona franca: falta el FMM.");
        if (!zf && !R.tiene(f.BL)) errores.push("Falta el BL.");
        if (R.tiene(f.BL) && f.BL.trim().length < 4) errores.push("BL demasiado corto.");
        const rep = filas.slice(0, i).find((g) => g.CodigoDeposito === f.CodigoDeposito && R.mismoDoc(g, f));
        if (rep) errores.push(`Documento repetido (fila ${rep.fila}).`);
        if (R.tiene(f.NIT) && !/^\d{5,10}$/.test(R.normNIT(f.NIT))) errores.push("NIT no válido.");
        if (depCodigo && depo) { const c = R.conflictos(f, depCodigo, depo.Codigo); errores.push(...c.errores); avisos.push(...c.avisos); }
        if (i >= max) errores.push(`Supera el máximo de ${max} filas por lote.`);
        return Object.assign({}, f, { DepositoNombre: depo ? depo.Title : "", errores, avisos, ok: !errores.length });
      });
      return res;
    },
    /** Agrupa por lugar: UN caso y UN correo por depósito (no 10 correos para 10 BL). */
    registrarLote(filas, { DependenciaCodigo, Grupo, Notificar, OficioRemision, Observaciones, Adjuntos }) {
      if (!R.puede("masiva")) throw new ErrorValidacion(["La carga masiva es solo para las divisiones, el Director y el administrador."]);
      const validas = R.validarLote(filas, DependenciaCodigo).filter((f) => f.ok);
      if (!validas.length) throw new ErrorValidacion(["No hay filas válidas para registrar."]);
      const d = new Date();
      const p2 = (n) => String(n).padStart(2, "0");
      const loteId = `LOTE-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
      const grupos = {};
      validas.forEach((f) => (grupos[f.CodigoDeposito] = grupos[f.CodigoDeposito] || []).push(f));
      // validar todos los casos antes de crear el primero (todo o nada)
      const casosDatos = Object.entries(grupos).map(([cod, fs]) => ({
        DependenciaCodigo, Grupo, DepositoCodigo: cod, Notificar, OficioRemision, Adjuntos, Observaciones,
        Documentos: fs.map((f) => ({ BL: f.BL, FMM: f.FMM, Importador: f.Importador, NIT: f.NIT, Observacion: f.Observacion })),
      }));
      const errores = casosDatos.flatMap((c) => R.validarCaso(c).map((m) => `${c.DepositoCodigo}: ${m}`));
      if (errores.length) throw new ErrorValidacion(errores);
      const casos = casosDatos.map((c) => R.registrarCaso(c, { loteId }));
      return { loteId, casos, filas: validas.length };
    },

    // ------------------------------------------------------------------ historial
    log(accion, caso, detalle) {
      Datos.crear("BQ_Historial", {
        Title: accion, CasoId: caso ? caso.ID : null, Radicado: caso ? caso.Title : "",
        UsuarioCorreo: R.sesion ? R.sesion.Correo : "sistema (flujo)", Fecha: R.ahora(), Detalle: detalle || "",
      });
    },

    // ------------------------------------------------------------------ administración
    guardarCatalogo(lista, id, valores) {
      if (!R.puede("admin")) throw new ErrorValidacion(["Solo el administrador puede modificar catálogos."]);
      const e = [];
      const correoOk = (c) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c || "");
      const clave = lista === "BQ_Usuarios" ? "Correo" : (lista === "BQ_Parametros" ? "Title" : "Codigo");
      if (!String(valores.Title || "").trim()) e.push("El nombre es obligatorio.");
      if (lista !== "BQ_Parametros" && !String(valores[clave] || "").trim()) e.push(`El campo ${clave} es obligatorio.`);
      if (lista === "BQ_Usuarios") {
        if (!correoOk(valores.Correo)) e.push("Correo no válido.");
        if (valores.Rol === "Dependencia" && !valores.DependenciaCodigo) e.push("Los usuarios con rol División deben tener división.");
        if (valores.Rol !== "Dependencia") { valores.DependenciaCodigo = ""; valores.Grupo = ""; }
        if (R.tiene(valores.Grupo) && !R.gruposDe(valores.DependenciaCodigo).includes(valores.Grupo)) e.push(`El GIT «${valores.Grupo}» no pertenece a la división elegida.`);
      }
      if (lista === "BQ_Depositos" && R.correos(valores.Correos).some((c) => !correoOk(c))) e.push("Hay correos no válidos.");
      if (lista === "BQ_Dependencias" && !correoOk(valores.Correo)) e.push("Indique un correo válido para la división (recibe copias, solicitudes del Director y avisos de coordinación).");
      const dup = Datos.lookup(lista, (x) => String(x[clave]).toLowerCase() === String(valores[clave]).toLowerCase() && x.ID !== Number(id));
      if (dup) e.push(`Ya existe un registro con ${clave} «${valores[clave]}».`);
      if (e.length) throw new ErrorValidacion(e);
      const fila = id ? Datos.actualizar(lista, id, valores) : Datos.crear(lista, valores);
      R.log(`Catálogo ${lista}`, null, `${id ? "Modificó" : "Creó"} ${valores[clave] || valores.Title}`);
      return fila;
    },
  };

  // ==================================================================== FLUJOS (simulación de Power Automate)
  // En producción cada función es un flujo de nube con desencadenador «Power Apps (V2)» que recibe IDs, consulta las listas
  // y envía desde el buzón compartido con «Enviar un correo electrónico desde un buzón compartido (V2)» (Office 365 Outlook,
  // conector estándar). Aquí el «envío» se guarda en BQ_Correos (bandeja simulada). Ver powerapps/03_Flujos.md.
  const Flujo = {
    enviar({ para, cc = [], asunto, html, tipo, caso }) {
      const buzon = R.param("BuzonBloqueos");
      const p = R.unicos(para);
      const correo = Datos.crear("BQ_Correos", {
        Title: asunto, De: buzon, Para: p.join("; "),
        CC: R.unicos(cc.concat([buzon])).filter((c) => !p.includes(c)).join("; "),
        Html: html, Tipo: tipo, CasoId: caso ? caso.ID : null, Radicado: caso ? caso.Title : "", Fecha: R.ahora(),
      });
      if (caso) R.log(`Correo · ${tipo}`, caso, `Para: ${correo.Para}${correo.CC ? " · CC: " + correo.CC : ""}`);
      return correo;
    },
    /** Tabla de documentos. Los BL/FMM van con white-space:pre-wrap para que se vean los espacios tal como se digitaron. */
    tablaDocs(docs, extra = []) {
      const conFMM = docs.some((d) => R.tiene(d.FMM)), conImp = docs.some((d) => R.tiene(d.Importador) || R.tiene(d.NIT));
      const doc = (t) => `<b style="white-space:pre-wrap">${esc(t)}</b>`;
      const cab = ["#", "Documento de transporte", conFMM ? "FMM" : "", conImp ? "Importador" : "", conImp ? "NIT" : ""].filter(Boolean).concat(extra.map((x) => x[0]));
      const filas = docs.map((d, i) => `<tr><td>${i + 1}</td><td>${R.tiene(d.Title) ? doc(d.Title) : "—"}</td>${conFMM ? `<td>${R.tiene(d.FMM) ? doc(d.FMM) : "—"}</td>` : ""}` +
        (conImp ? `<td>${esc(d.Importador || "—")}</td><td>${esc(d.NIT || "—")}</td>` : "") + extra.map((x) => `<td>${x[1](d)}</td>`).join("") + "</tr>").join("");
      return `<table class="tabla-correo"><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${filas}</tbody></table>`;
    },
    pie(caso) {
      return `<p class="pie-correo">Radicado <b>${esc(caso.Title)}</b> · ${esc(caso.DependenciaNombre)} · ${esc(R.nombreDe(R.sesion ? R.sesion.Correo : caso.RegistradoPorCorreo))}` +
        `<br>Este mensaje se envía desde el buzón de bloqueos de la DSA Cartagena. Responda a este mismo buzón.</p>`;
    },
    copiaDep(caso) { return [R.sesion && R.sesion.Correo, ...R.correosDependencia(caso.DependenciaCodigo)]; },
    correosLugar(caso) { const d = R.deposito(caso.DepositoCodigo); return R.correos(d && d.Correos); },

    /** BQ_NotificarBloqueo: correo al lugar (si no es «Solo registro») + coordinación con otras dependencias. */
    notificarBloqueo(casoId) {
      const caso = Datos.porId("BQ_Casos", casoId);
      const docs = R.docsCaso(caso.ID);
      const enviados = [];
      if (R.tiene(caso.CorreoDestino)) {
        enviados.push(Flujo.enviar({
          para: R.correos(caso.CorreoDestino), cc: Flujo.copiaDep(caso),
          asunto: `[BLOQUEO] ${caso.Title} · ${caso.DependenciaNombre} · ${docs.length} documento(s)`, tipo: "Bloqueo", caso,
          html: `<p>Señores <b>${esc(caso.DepositoNombre)}</b>:</p>
<p>Por instrucción de <b>${esc(caso.DependenciaNombre)}</b> de la Dirección Seccional de Aduanas de Cartagena, se solicita <b>BLOQUEAR</b>
los siguientes documentos y la mercancía amparada en ellos, hasta nueva comunicación:</p>
${Flujo.tablaDocs(docs)}
${caso.Observaciones ? `<p><b>Observaciones:</b> ${esc(caso.Observaciones).replace(/\n/g, "<br>")}</p>` : ""}
<p>Agradecemos confirmar el recibo y la aplicación del bloqueo respondiendo a este correo.</p>
${Flujo.pie(caso)}`,
        }));
      }
      enviados.push(...Flujo.avisarSolicitud(caso, docs));
      enviados.push(...Flujo.coordinarBloqueo(caso, docs));
      return enviados;
    },
    /** Si quien registra NO es de la división (Director DSA CTG o administrador), se le notifica a la división para que lo gestione. */
    avisarSolicitud(caso, docs) {
      const quien = R.usuario(caso.RegistradoPorCorreo);
      if (!quien || quien.DependenciaCodigo === caso.DependenciaCodigo) return [];
      const rol = quien.Rol === "Director" ? "el Director DSA CTG" : "la administración de la app";
      return [Flujo.enviar({
        para: R.correosDependencia(caso.DependenciaCodigo), cc: [caso.RegistradoPorCorreo],
        asunto: `[BLOQUEO SOLICITADO] ${caso.Title} · ${rol === "el Director DSA CTG" ? "Director DSA CTG" : "Administración"} → ${caso.DependenciaNombre}`, tipo: "Solicitud", caso,
        html: `<p>Equipo de <b>${esc(caso.DependenciaNombre)}</b>${R.tiene(caso.Grupo) ? ` (${esc(caso.Grupo)})` : ""}:</p>
<p><b>${esc(caso.RegistradoPorNombre)}</b> (${rol}) registró el bloqueo <b>${esc(caso.Title)}</b> en <b>${esc(caso.DepositoNombre)}</b> a nombre de su división.
<b>Ustedes lo gestionan</b> desde la app (desbloqueo, traslado de competencia o movilización).
${R.tiene(caso.CorreoDestino) ? "El lugar ya fue notificado desde el buzón de bloqueos." : `No se envió correo al lugar (solo registro${caso.OficioRemision ? ", oficio " + esc(caso.OficioRemision) : ""}).`}</p>
${Flujo.tablaDocs(docs)}
${caso.Observaciones ? `<p><b>Observaciones:</b> ${esc(caso.Observaciones).replace(/\n/g, "<br>")}</p>` : ""}
${Flujo.pie(caso)}`,
      })];
    },
    /** Si otra dependencia ya tenía bloqueado alguno de los documentos: aviso a ella y a la nueva. */
    coordinarBloqueo(caso, docs) {
      const pares = docs.flatMap((d) => R.coincidencias(d)
        .filter((o) => o.CasoId !== caso.ID && VIGENTES.includes(o.Estado) && o.DependenciaCodigo !== caso.DependenciaCodigo).map((o) => ({ d, o })));
      if (!pares.length) return [];
      const enviados = [];
      const porDep = {};
      pares.forEach((p) => (porDep[p.o.DependenciaCodigo] = porDep[p.o.DependenciaCodigo] || []).push(p));
      Object.entries(porDep).forEach(([cod, ps]) => {
        const nombre = ps[0].o.DependenciaNombre;
        enviados.push(Flujo.enviar({
          para: R.correosDependencia(cod), cc: [],
          asunto: `[COORDINACIÓN] ${caso.DependenciaNombre} también bloqueó documentos de ${nombre}`, tipo: "Coordinación", caso,
          html: `<p>Equipo de <b>${esc(nombre)}</b>:</p>
<p><b>${esc(caso.DependenciaNombre)}</b> registró el bloqueo <b>${esc(caso.Title)}</b> (${esc(caso.DepositoNombre)}) sobre documentos que ustedes ya tienen bloqueados.
Tengan en cuenta su actuación: el depósito solo recibirá el desbloqueo cuando <b>todas</b> las dependencias lo hayan desbloqueado en ese lugar.</p>
${Flujo.tablaDocs(ps.map((p) => p.o), [["Su radicado", (o) => esc(o.Radicado)], ["Lugar", (o) => esc(o.DepositoNombre)]])}
${Flujo.pie(caso)}`,
        }));
        new Set(ps.map((p) => p.o.CasoId)).forEach((id) => R.log("Coordinación", Datos.porId("BQ_Casos", id), `${caso.DependenciaNombre} también bloqueó ${ps.filter((p) => p.o.CasoId === id).map((p) => R.etiqueta(p.o)).join(", ")} (${caso.Title})`));
      });
      enviados.push(Flujo.enviar({
        para: R.correosDependencia(caso.DependenciaCodigo), cc: [R.sesion && R.sesion.Correo],
        asunto: `[COORDINACIÓN] ${caso.Title}: documentos ya bloqueados por otras dependencias`, tipo: "Coordinación", caso,
        html: `<p>Equipo de <b>${esc(caso.DependenciaNombre)}</b>:</p>
<p>Al registrar <b>${esc(caso.Title)}</b>, estos documentos ya estaban bloqueados por otras dependencias. Se les informó de su bloqueo.</p>
${Flujo.tablaDocs(pares.map((p) => p.o), [["Dependencia", (o) => esc(o.DependenciaNombre)], ["Radicado", (o) => esc(o.Radicado)], ["Lugar", (o) => esc(o.DepositoNombre)], ["Estado", (o) => esc(o.Estado)]])}
${Flujo.pie(caso)}`,
      }));
      return enviados;
    },

    /** BQ_NotificarDesbloqueo. Total: solo se avisa al depósito cuando NINGUNA otra dependencia lo retiene en ese lugar;
     *  si alguna lo retiene, se le avisa a ella («falta su desbloqueo») y el documento queda «en espera». */
    notificarDesbloqueo(casoId, docIds, tipo, hasta, motivo) {
      const caso = Datos.porId("BQ_Casos", casoId);
      const docs = docIds.map((id) => Datos.porId("BQ_Documentos", id));
      const lugar = Flujo.correosLugar(caso);
      if (tipo === "temporal") {
        if (lugar.length) Flujo.enviar({
          para: lugar, cc: Flujo.copiaDep(caso), asunto: `[DESBLOQUEO TEMPORAL] ${caso.Title} · ${caso.DependenciaNombre}`, tipo: "Desbloqueo", caso,
          html: `<p>Señores <b>${esc(caso.DepositoNombre)}</b>:</p><p>Se autoriza el <b>DESBLOQUEO TEMPORAL hasta el ${esc(hasta)}</b> de:</p>
${Flujo.tablaDocs(docs)}<p><b>Motivo / soporte:</b> ${esc(motivo)}</p><p>Vencido el plazo, el bloqueo continúa salvo nueva comunicación.</p>${Flujo.pie(caso)}`,
        });
        else R.log("Sin correo del lugar", caso, "Comunique el desbloqueo temporal por oficio.");
        return { liberados: docs, espera: [] };
      }
      const liberados = [], espera = [];
      docs.forEach((d) => { const ret = R.retenedores(d); (ret.length ? espera : liberados).push({ d, ret }); });
      // 1) documentos que otra dependencia sigue reteniendo → aviso «falta su desbloqueo»
      const porDep = {};
      espera.forEach(({ d, ret }) => ret.forEach((o) => (porDep[o.DependenciaCodigo] = porDep[o.DependenciaCodigo] || []).push({ d, o })));
      Object.entries(porDep).forEach(([cod, ps]) => {
        Flujo.enviar({
          para: R.correosDependencia(cod), cc: Flujo.copiaDep(caso),
          asunto: `[COORDINACIÓN] ${caso.DependenciaNombre} desbloqueó · falta el desbloqueo de ${ps[0].o.DependenciaNombre}`, tipo: "Coordinación", caso,
          html: `<p>Equipo de <b>${esc(ps[0].o.DependenciaNombre)}</b>:</p>
<p><b>${esc(caso.DependenciaNombre)}</b> desbloqueó los siguientes documentos (${esc(caso.Title)}), que ustedes también tienen bloqueados en <b>${esc(caso.DepositoNombre)}</b>.
<b>Aún no se ha notificado al depósito</b>: falta su desbloqueo. Cuando lo hagan, la app avisará al depósito y a ambas dependencias.</p>
${Flujo.tablaDocs(ps.map((p) => p.o), [["Su radicado", (o) => esc(o.Radicado)]])}
<p><b>Motivo de ${esc(caso.DependenciaNombre)}:</b> ${esc(motivo)}</p>${Flujo.pie(caso)}`,
        });
        new Set(ps.map((p) => p.o.CasoId)).forEach((id) => R.log("Coordinación", Datos.porId("BQ_Casos", id), `${caso.DependenciaNombre} desbloqueó ${ps.filter((p) => p.o.CasoId === id).map((p) => R.etiqueta(p.o)).join(", ")}: falta el desbloqueo de esta dependencia.`));
      });
      if (espera.length) R.log("Desbloqueo en espera", caso, `${espera.map(({ d }) => R.etiqueta(d)).join(", ")}: no se avisa al depósito hasta que ${R.unicos(espera.flatMap(({ ret }) => ret.map((o) => o.DependenciaNombre))).length > 1 ? "las otras dependencias" : espera[0].ret[0].DependenciaNombre} lo desbloquee(n).`);
      // 2) documentos que ya nadie retiene → correo al depósito con copia a TODAS las dependencias que lo tenían
      if (liberados.length) {
        const previas = liberados.flatMap(({ d }) => R.coincidencias(d).filter((o) => o.ID !== d.ID && o.EsperaOtrasDependencias && o.DepositoCodigo === d.DepositoCodigo));
        const deps = Array.from(new Set([caso.DependenciaCodigo, ...previas.map((o) => o.DependenciaCodigo)]));
        const nombres = previas.map((o) => `${o.DependenciaNombre} (${o.Radicado})`);
        const cc = [R.sesion && R.sesion.Correo, ...deps.flatMap(R.correosDependencia)];
        const docsL = liberados.map(({ d }) => d);
        if (lugar.length) {
          Flujo.enviar({
            para: lugar, cc, asunto: `[DESBLOQUEO] ${caso.Title} · ${caso.DependenciaNombre}`, tipo: "Desbloqueo", caso,
            html: `<p>Señores <b>${esc(caso.DepositoNombre)}</b>:</p><p>Se autoriza el <b>DESBLOQUEO</b> de:</p>${Flujo.tablaDocs(docsL)}
<p><b>Motivo / soporte:</b> ${esc(motivo)}</p>
${nombres.length ? `<p>Estos documentos también estaban bloqueados por ${nombres.map(esc).join(", ")}; <b>todas las dependencias ya los desbloquearon</b>.</p>` : ""}
${Flujo.pie(caso)}`,
          });
        } else {
          Flujo.enviar({
            para: deps.flatMap(R.correosDependencia), cc: [R.sesion && R.sesion.Correo],
            asunto: `[COORDINACIÓN] Desbloqueo completo · ${caso.Title} (sin correo del lugar)`, tipo: "Coordinación", caso,
            html: `<p>Todas las dependencias desbloquearon:</p>${Flujo.tablaDocs(docsL)}<p>${esc(caso.DepositoNombre)} no tiene correo configurado: comunique el desbloqueo por oficio.</p>${Flujo.pie(caso)}`,
          });
        }
        previas.forEach((o) => {
          Datos.actualizar("BQ_Documentos", o.ID, { EsperaOtrasDependencias: false });
          R.log("Desbloqueo comunicado", Datos.porId("BQ_Casos", o.CasoId), `${R.etiqueta(o)}: ${caso.DependenciaNombre} desbloqueó por último (${caso.Title}) y se notificó al depósito.`);
        });
      }
      return { liberados: liberados.map(({ d }) => d), espera };
    },
    notificarRestablecimiento(casoId, docId) {
      const caso = Datos.porId("BQ_Casos", casoId);
      const d = Datos.porId("BQ_Documentos", docId);
      const lugar = Flujo.correosLugar(caso);
      if (!lugar.length) return R.log("Sin correo del lugar", caso, "Comunique el restablecimiento por oficio.");
      Flujo.enviar({
        para: lugar, cc: Flujo.copiaDep(caso), asunto: `[BLOQUEO RESTABLECIDO] ${caso.Title} · ${R.etiqueta(d)}`, tipo: "Bloqueo", caso,
        html: `<p>Señores <b>${esc(caso.DepositoNombre)}</b>:</p><p>Terminó el desbloqueo temporal. Se <b>RESTABLECE EL BLOQUEO</b> de:</p>${Flujo.tablaDocs([d])}${Flujo.pie(caso)}`,
      });
    },
    /** BQ_TrasladoCompetencia: aviso a la dependencia que asume (copia a la que entrega). El depósito no cambia nada. */
    notificarTraslado(casoId, nuevoId, motivo) {
      const caso = Datos.porId("BQ_Casos", casoId), nuevo = Datos.porId("BQ_Casos", nuevoId);
      Flujo.enviar({
        para: R.correosDependencia(nuevo.DependenciaCodigo), cc: Flujo.copiaDep(caso),
        asunto: `[TRASLADO DE COMPETENCIA] ${nuevo.Title} · de ${caso.DependenciaNombre} a ${nuevo.DependenciaNombre}`, tipo: "Traslado", caso: nuevo,
        html: `<p>Equipo de <b>${esc(nuevo.DependenciaNombre)}</b>:</p>
<p><b>${esc(caso.DependenciaNombre)}</b> les traslada la competencia de los siguientes bloqueos en <b>${esc(nuevo.DepositoNombre)}</b>.
Desde ahora ustedes los gestionan (desbloqueo, movilización) con el radicado <b>${esc(nuevo.Title)}</b>. El bloqueo continúa vigente.</p>
${Flujo.tablaDocs(R.docsCaso(nuevo.ID))}<p><b>Motivo:</b> ${esc(motivo)}</p>
<p class="pie-correo">Radicado de origen ${esc(caso.Title)}. Este mensaje se envía desde el buzón de bloqueos de la DSA Cartagena.</p>`,
      });
    },
    /** BQ_Movilizacion: al origen «permita la salida solo con destino a…»; al destino «bloquee al arribo». */
    notificarMovilizacion(casoId, nuevoId, motivo) {
      const caso = Datos.porId("BQ_Casos", casoId), nuevo = Datos.porId("BQ_Casos", nuevoId);
      const docs = R.docsCaso(nuevo.ID);
      const cc = [...Flujo.copiaDep(caso), ...R.correosDependencia(nuevo.DependenciaCodigo)];
      Flujo.enviar({
        para: Flujo.correosLugar(caso), cc, asunto: `[MOVILIZACIÓN AUTORIZADA] ${caso.Title} · salida con destino a ${nuevo.DepositoNombre}`, tipo: "Movilización", caso,
        html: `<p>Señores <b>${esc(caso.DepositoNombre)}</b>:</p>
<p>Se autoriza la salida de la mercancía amparada en los siguientes documentos <b>EXCLUSIVAMENTE con destino a ${esc(nuevo.DepositoNombre)}</b>.
Para cualquier otro destino el bloqueo se mantiene.</p>${Flujo.tablaDocs(docs)}<p><b>Motivo / soporte:</b> ${esc(motivo)}</p>${Flujo.pie(caso)}`,
      });
      Flujo.enviar({
        para: R.correos(nuevo.CorreoDestino), cc, asunto: `[BLOQUEO AL ARRIBO] ${nuevo.Title} · mercancía que llega desde ${caso.DepositoNombre}`, tipo: "Bloqueo", caso: nuevo,
        html: `<p>Señores <b>${esc(nuevo.DepositoNombre)}</b>:</p>
<p>Se autorizó el traslado de la siguiente mercancía desde <b>${esc(caso.DepositoNombre)}</b> hacia sus instalaciones.
<b>Apenas arribe, BLOQUÉELA</b> hasta nueva comunicación de <b>${esc(nuevo.DependenciaNombre)}</b>, y confirme el arribo y el bloqueo respondiendo a este correo.</p>
${Flujo.tablaDocs(docs)}${Flujo.pie(nuevo)}`,
      });
    },
  };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  window.Reglas = R;
  window.Flujo = Flujo;
})();
