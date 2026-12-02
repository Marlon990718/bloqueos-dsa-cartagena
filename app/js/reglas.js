/* Reglas de negocio de Bloqueos DSA Cartagena v2.
 * Todo lo que está aquí tiene su equivalente en Power Apps (App.Formulas / fórmulas de botones) o en Power Automate
 * (objeto Flujo): ver powerapps/01_App.fx, 02_Pantallas.fx y 03_Flujos.md. Las vistas NO escriben en las listas:
 * siempre pasan por estas funciones, igual que en Power Apps los botones llaman a los flujos o a Patch con validación previa. */
(function () {
  const ACTIVOS = ["Pendiente aprobación", "Bloqueado", "Desbloqueo temporal"];

  class ErrorValidacion extends Error {
    constructor(errores) { super(errores.join(" | ")); this.errores = errores; }
  }

  const R = {
    ACTIVOS,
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
    /** BL normalizado: mayúsculas, solo letras y números. Power Fx: Upper(Substitute(Substitute(Substitute(Trim(x)," ",""),"-",""),".","")) (ver nfNormBL). */
    normBL(s) { return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); },
    normTexto(s) {
      return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
    },
    /** NIT sin dígito de verificación: «900.123.456-7» → «900123456». */
    normNIT(s) { const t = String(s || "").split("-")[0]; return t.replace(/\D/g, ""); },
    radicado(id) {
      const n = Number(id) + Number(R.param("DesfaseRadicado") || 0);
      return `${R.param("PrefijoRadicado") || "BQ"}-${new Date().getFullYear()}-${String(n).padStart(5, "0")}`;
    },
    correos(texto) { return String(texto || "").split(/[;,\s]+/).map((c) => c.trim()).filter(Boolean); },

    // ------------------------------------------------------------------ sesión y permisos
    iniciarSesion(correo) {
      const u = Datos.lookup("BQ_Usuarios", (x) => x.Correo.toLowerCase() === String(correo).toLowerCase() && x.Activo);
      if (!u) throw new ErrorValidacion([`El usuario ${correo} no está registrado o está inactivo. Pida acceso al administrador.`]);
      R.sesion = u;
      return u;
    },
    cerrarSesion() { R.sesion = null; },
    rol() { return R.sesion ? R.sesion.Rol : null; },
    /** Matriz de permisos (en Power Apps: App.Formulas → nfPuede*). */
    puede(accion, caso) {
      const s = R.sesion;
      if (!s) return false;
      const admin = s.Rol === "Admin";
      const jefe = s.Rol === "Jefe";
      const mismaDep = caso ? caso.DependenciaCodigo === s.DependenciaCodigo : true;
      switch (accion) {
        case "registrar": return admin || jefe || s.Rol === "Designado";
        case "masiva": return admin || jefe;
        case "aprobar": return admin || (jefe && mismaDep);
        case "desbloquear": return admin || (jefe && mismaDep);
        case "reintentar": return admin || (jefe && mismaDep) || (caso && caso.RegistradoPorCorreo === s.Correo);
        case "admin": return admin;
        case "verCorreos": return true;
        default: return false;
      }
    },
    dependenciasPermitidas() {
      const activas = Datos.filtrar("BQ_Dependencias", (d) => d.Activo).sort((a, b) => a.Title.localeCompare(b.Title));
      if (!R.sesion) return [];
      if (R.sesion.Rol === "Admin") return activas;
      return activas.filter((d) => d.Codigo === R.sesion.DependenciaCodigo);
    },
    depositosActivos() { return Datos.filtrar("BQ_Depositos", (d) => d.Activo).sort((a, b) => a.Title.localeCompare(b.Title)); },
    deposito(codigo) { return Datos.lookup("BQ_Depositos", (d) => d.Codigo === codigo); },
    dependencia(codigo) { return Datos.lookup("BQ_Dependencias", (d) => d.Codigo === codigo); },
    usuario(correo) { return Datos.lookup("BQ_Usuarios", (u) => u.Correo === correo); },
    nombreDe(correo) { const u = R.usuario(correo); return u ? u.Title : correo; },

    // ------------------------------------------------------------------ trazabilidad
    /** Filter(BQ_Documentos, BLNorm = x) — delegable. Devuelve todas las veces que ese BL ha sido bloqueado, por cualquier dependencia. */
    trazabilidad(bl) {
      const n = R.normBL(bl);
      if (!n) return [];
      return Datos.filtrar("BQ_Documentos", (d) => d.BLNorm === n).sort((a, b) => (b.FechaBloqueo || b.Created).localeCompare(a.FechaBloqueo || a.Created));
    },
    /** Estado efectivo: un desbloqueo temporal vencido vuelve a contar como bloqueado (y se avisa). */
    estadoEfectivo(doc) {
      if (doc.Estado === "Desbloqueo temporal" && doc.DesbloqueoTemporalHasta && doc.DesbloqueoTemporalHasta.slice(0, 10) < R.hoy()) return "Temporal vencido";
      return doc.Estado;
    },
    /** Cruce al digitar un BL: error si su propia dependencia ya lo tiene activo; aviso si lo tiene otra. */
    conflictos(bl, depCodigo) {
      const errores = [], avisos = [];
      for (const d of R.trazabilidad(bl)) {
        if (!ACTIVOS.includes(d.Estado)) continue;
        const txt = `${d.DependenciaNombre} · ${d.Radicado} (${d.Estado.toLowerCase()}, ${d.DepositoNombre})`;
        if (d.DependenciaCodigo === depCodigo) errores.push(`Ya está bloqueado por su dependencia: ${txt}`);
        else avisos.push(`También bloqueado por ${txt}`);
      }
      return { errores, avisos };
    },

    // ------------------------------------------------------------------ registrar
    /** Validación completa ANTES de guardar (no se crea nada si hay errores). */
    validarCaso(d) {
      const e = [];
      const deps = R.dependenciasPermitidas().map((x) => x.Codigo);
      if (!d.DependenciaCodigo) e.push("Seleccione la dependencia que ordena el bloqueo.");
      else if (!deps.includes(d.DependenciaCodigo)) e.push("No puede registrar bloqueos para esa dependencia.");
      const dep = d.DepositoCodigo ? R.deposito(d.DepositoCodigo) : null;
      if (!d.DepositoCodigo) e.push("Seleccione el puerto o depósito.");
      else if (!dep || !dep.Activo) e.push(`El puerto/depósito «${d.DepositoCodigo}» no existe o está inactivo.`);
      if (!["Notificar", "Solo registro"].includes(d.Modo)) e.push("Indique si se envía el correo o es solo registro.");
      if (d.Modo === "Notificar" && dep && !R.correos(dep.Correos).length) e.push(`El depósito ${dep.Title} no tiene correo configurado: avise al administrador o use «Solo registro».`);
      if (d.Modo === "Solo registro" && !String(d.OficioRemision || "").trim() && !(d.Adjuntos || []).length)
        e.push("En «Solo registro» indique el oficio de remisión o adjunte el correo ya enviado.");
      const docs = (d.Documentos || []).filter((x) => String(x.BL || "").trim() || String(x.Importador || "").trim() || String(x.NIT || "").trim());
      if (!docs.length) e.push("Agregue al menos un documento de transporte (BL).");
      const vistos = new Set();
      docs.forEach((x, i) => {
        const n = R.normBL(x.BL);
        const f = `Fila ${i + 1}`;
        if (!n) { e.push(`${f}: falta el documento de transporte.`); return; }
        if (n.length < 4) e.push(`${f}: el BL «${x.BL}» es demasiado corto.`);
        if (vistos.has(n)) e.push(`${f}: el BL «${x.BL}» está repetido en este registro.`);
        vistos.add(n);
        if (x.NIT && !/^\d{5,10}$/.test(R.normNIT(x.NIT))) e.push(`${f}: el NIT «${x.NIT}» no es válido (5 a 10 dígitos, sin dígito de verificación).`);
        if (d.DependenciaCodigo) R.conflictos(n, d.DependenciaCodigo).errores.forEach((m) => e.push(`${f} (${x.BL}): ${m}`));
      });
      return e;
    },

    registrarCaso(d, opciones = {}) {
      if (!R.puede("registrar")) throw new ErrorValidacion(["Su rol no permite registrar bloqueos."]);
      const errores = R.validarCaso(d);
      if (errores.length) throw new ErrorValidacion(errores);
      const s = R.sesion;
      const dep = R.dependencia(d.DependenciaCodigo);
      const depo = R.deposito(d.DepositoCodigo);
      const pendiente = s.Rol === "Designado";
      const docs = d.Documentos.filter((x) => R.normBL(x.BL));
      const ahora = R.ahora();
      // 1) encabezado (Title temporal) → 2) radicado con el ID asignado por SharePoint
      let caso = Datos.crear("BQ_Casos", {
        Title: "(asignando)",
        DependenciaCodigo: dep.Codigo, DependenciaNombre: dep.Title,
        DepositoCodigo: depo.Codigo, DepositoNombre: depo.Title, CorreoDestino: R.correos(depo.Correos).join("; "),
        Modo: d.Modo, OficioRemision: String(d.OficioRemision || "").trim(),
        Estado: pendiente ? "Pendiente aprobación" : "Activo",
        EstadoNotificacion: d.Modo === "Notificar" ? "Pendiente" : "No aplica",
        FechaRegistro: ahora, RegistradoPorCorreo: s.Correo, RegistradoPorNombre: s.Title,
        Observaciones: String(d.Observaciones || "").trim(),
        CantidadDocumentos: docs.length,
        ResumenDocumentos: docs.map((x) => String(x.BL).trim()).join("; "),
        LoteId: opciones.loteId || "",
        Adjuntos: (d.Adjuntos || []).map((a) => ({ nombre: a.nombre, tamano: a.tamano })),
        Migrado: false,
      });
      caso = Datos.actualizar("BQ_Casos", caso.ID, { Title: R.radicado(caso.ID) });
      // 3) documentos (ForAll + Patch en Power Apps)
      docs.forEach((x) => Datos.crear("BQ_Documentos", {
        Title: String(x.BL).trim(), BLNorm: R.normBL(x.BL), CasoId: caso.ID, Radicado: caso.Title,
        Importador: String(x.Importador || "").trim(), ImportadorNorm: R.normTexto(x.Importador), NIT: R.normNIT(x.NIT),
        DependenciaCodigo: caso.DependenciaCodigo, DependenciaNombre: caso.DependenciaNombre,
        DepositoCodigo: caso.DepositoCodigo, DepositoNombre: caso.DepositoNombre,
        Estado: pendiente ? "Pendiente aprobación" : "Bloqueado",
        FechaBloqueo: pendiente ? "" : ahora, FechaDesbloqueo: "", DesbloqueoTemporalHasta: "", MotivoDesbloqueo: "",
        FMM: String(x.FMM || "").trim(), Observacion: String(x.Observacion || "").trim(),
      }));
      R.log("Registro", caso, `${docs.length} documento(s) · ${caso.DepositoNombre} · modo ${caso.Modo}` +
        (caso.OficioRemision ? ` · oficio ${caso.OficioRemision}` : "") + (caso.LoteId ? ` · lote ${caso.LoteId}` : ""));
      // 4) flujos
      if (pendiente) Flujo.solicitarAprobacion(caso.ID);
      else if (caso.Modo === "Notificar") Flujo.notificarBloqueo(caso.ID);
      return Datos.porId("BQ_Casos", caso.ID);
    },

    // ------------------------------------------------------------------ aprobación (jefe sobre designado)
    pendientesDeAprobar() {
      return Datos.filtrar("BQ_Casos", (c) => c.Estado === "Pendiente aprobación" && R.puede("aprobar", c))
        .sort((a, b) => a.FechaRegistro.localeCompare(b.FechaRegistro));
    },
    aprobar(casoId) {
      const caso = Datos.porId("BQ_Casos", casoId);
      if (!caso || caso.Estado !== "Pendiente aprobación") throw new ErrorValidacion(["El caso ya no está pendiente de aprobación."]);
      if (!R.puede("aprobar", caso)) throw new ErrorValidacion(["Solo el jefe de la dependencia o el administrador puede aprobar."]);
      // Puede haber pasado tiempo: si otro funcionario de la misma dependencia bloqueó el mismo BL, se avisa y no se duplica.
      const docs = Datos.filtrar("BQ_Documentos", (d) => d.CasoId === caso.ID);
      const dup = docs.flatMap((d) => R.trazabilidad(d.BLNorm).filter((o) => o.CasoId !== caso.ID && o.DependenciaCodigo === caso.DependenciaCodigo && ["Bloqueado", "Desbloqueo temporal"].includes(o.Estado)).map((o) => `${d.Title} ya está bloqueado en ${o.Radicado}`));
      if (dup.length) throw new ErrorValidacion(dup.concat(["Rechace el caso o pida al funcionario corregirlo."]));
      const ahora = R.ahora();
      docs.forEach((d) => Datos.actualizar("BQ_Documentos", d.ID, { Estado: "Bloqueado", FechaBloqueo: ahora }));
      Datos.actualizar("BQ_Casos", caso.ID, { Estado: "Activo", AprobadorCorreo: R.sesion.Correo, FechaAprobacion: ahora });
      R.log("Aprobación", caso, `Aprobado por ${R.sesion.Title}`);
      Flujo.resultadoAprobacion(caso.ID, true);
      if (caso.Modo === "Notificar") Flujo.notificarBloqueo(caso.ID);
      return Datos.porId("BQ_Casos", caso.ID);
    },
    rechazar(casoId, motivo) {
      const caso = Datos.porId("BQ_Casos", casoId);
      if (!caso || caso.Estado !== "Pendiente aprobación") throw new ErrorValidacion(["El caso ya no está pendiente de aprobación."]);
      if (!R.puede("aprobar", caso)) throw new ErrorValidacion(["Solo el jefe de la dependencia o el administrador puede rechazar."]);
      if (String(motivo || "").trim().length < 5) throw new ErrorValidacion(["Escriba el motivo del rechazo (mínimo 5 caracteres)."]);
      Datos.filtrar("BQ_Documentos", (d) => d.CasoId === caso.ID).forEach((d) => Datos.actualizar("BQ_Documentos", d.ID, { Estado: "Rechazado" }));
      Datos.actualizar("BQ_Casos", caso.ID, { Estado: "Rechazado", EstadoNotificacion: "No aplica", AprobadorCorreo: R.sesion.Correo, FechaAprobacion: R.ahora(), MotivoRechazo: motivo.trim() });
      R.log("Rechazo", caso, motivo.trim());
      Flujo.resultadoAprobacion(caso.ID, false);
      return Datos.porId("BQ_Casos", caso.ID);
    },

    // ------------------------------------------------------------------ desbloqueo
    desbloquear(docIds, { tipo, hasta, motivo }) {
      const docs = docIds.map((id) => Datos.porId("BQ_Documentos", id)).filter(Boolean);
      if (!docs.length) throw new ErrorValidacion(["Seleccione al menos un documento."]);
      const caso = Datos.porId("BQ_Casos", docs[0].CasoId);
      if (docs.some((d) => d.CasoId !== caso.ID)) throw new ErrorValidacion(["Los documentos deben ser del mismo caso."]);
      if (!R.puede("desbloquear", caso)) throw new ErrorValidacion(["Solo el jefe de la dependencia que bloqueó o el administrador puede desbloquear."]);
      const e = [];
      if (!["total", "temporal"].includes(tipo)) e.push("Indique el tipo de desbloqueo.");
      if (String(motivo || "").trim().length < 5) e.push("Escriba el motivo o soporte del desbloqueo.");
      if (tipo === "temporal" && (!hasta || hasta < R.hoy())) e.push("Indique hasta qué fecha va el desbloqueo temporal (hoy o posterior).");
      docs.forEach((d) => { if (!["Bloqueado", "Desbloqueo temporal"].includes(d.Estado)) e.push(`${d.Title} está «${d.Estado}»: no se puede desbloquear.`); });
      if (e.length) throw new ErrorValidacion(e);
      const ahora = R.ahora();
      docs.forEach((d) => Datos.actualizar("BQ_Documentos", d.ID, tipo === "total"
        ? { Estado: "Desbloqueado", FechaDesbloqueo: ahora, DesbloqueoTemporalHasta: "", MotivoDesbloqueo: motivo.trim(), DesbloqueadoPorCorreo: R.sesion.Correo }
        : { Estado: "Desbloqueo temporal", DesbloqueoTemporalHasta: hasta, MotivoDesbloqueo: motivo.trim(), DesbloqueadoPorCorreo: R.sesion.Correo }));
      R.log(tipo === "total" ? "Desbloqueo" : "Desbloqueo temporal", caso,
        `${docs.map((d) => d.Title).join(", ")}${tipo === "temporal" ? " hasta " + hasta : ""} · ${motivo.trim()}`);
      R.actualizarEstadoCaso(caso.ID);
      if (caso.Modo === "Notificar") Flujo.notificarDesbloqueo(caso.ID, docs.map((d) => d.ID), tipo, hasta, motivo.trim());
      return Datos.porId("BQ_Casos", caso.ID);
    },
    restablecerBloqueo(docId) {
      const d = Datos.porId("BQ_Documentos", docId);
      const caso = Datos.porId("BQ_Casos", d.CasoId);
      if (!R.puede("desbloquear", caso)) throw new ErrorValidacion(["Sin permiso para esta acción."]);
      if (d.Estado !== "Desbloqueo temporal") throw new ErrorValidacion(["Solo aplica a documentos con desbloqueo temporal."]);
      Datos.actualizar("BQ_Documentos", d.ID, { Estado: "Bloqueado", DesbloqueoTemporalHasta: "" });
      R.log("Bloqueo restablecido", caso, d.Title);
      R.actualizarEstadoCaso(caso.ID);
      if (caso.Modo === "Notificar") Flujo.notificarRestablecimiento(caso.ID, d.ID);
    },
    actualizarEstadoCaso(casoId) {
      const docs = Datos.filtrar("BQ_Documentos", (d) => d.CasoId === Number(casoId));
      const cerrado = docs.length && docs.every((d) => d.Estado === "Desbloqueado");
      Datos.actualizar("BQ_Casos", casoId, { Estado: cerrado ? "Cerrado" : "Activo" });
    },
    reintentarNotificacion(casoId) {
      const caso = Datos.porId("BQ_Casos", casoId);
      if (!R.puede("reintentar", caso)) throw new ErrorValidacion(["Sin permiso para reintentar."]);
      if (caso.Modo !== "Notificar" || caso.Estado !== "Activo") throw new ErrorValidacion(["Este caso no tiene notificación pendiente."]);
      const depo = R.deposito(caso.DepositoCodigo);
      Datos.actualizar("BQ_Casos", caso.ID, { CorreoDestino: R.correos(depo && depo.Correos).join("; ") });
      Flujo.notificarBloqueo(caso.ID);
      return Datos.porId("BQ_Casos", caso.ID);
    },

    // ------------------------------------------------------------------ carga masiva (jefes y admin)
    /** Interpreta lo pegado desde Excel (tabulaciones) o un CSV (; o ,). Acepta con o sin fila de títulos. */
    parsearTabla(texto) {
      const lineas = String(texto || "").replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
      if (!lineas.length) return [];
      const sep = lineas[0].includes("\t") ? "\t" : (lineas[0].split(";").length >= lineas[0].split(",").length ? ";" : ",");
      let filas = lineas.map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, "")));
      const orden = ["CodigoDeposito", "BL", "Importador", "NIT", "Observacion"];
      let idx = orden.map((_, i) => i);
      const cab = filas[0].map((c) => R.normTexto(c).replace(/[^A-Z]/g, ""));
      if (cab.includes("BL")) {
        const alias = { CODIGODEPOSITO: 0, DEPOSITO: 0, CODDEPOSITO: 0, BL: 1, DOCUMENTOTRANSPORTE: 1, IMPORTADOR: 2, NIT: 3, OBSERVACION: 4, OBSERVACIONES: 4 };
        idx = orden.map((_, i) => cab.findIndex((c) => alias[c] === i));
        filas = filas.slice(1);
      }
      return filas.map((f, n) => {
        const o = { fila: n + 1 };
        orden.forEach((k, i) => { o[k] = idx[i] >= 0 ? (f[idx[i]] || "") : ""; });
        o.CodigoDeposito = o.CodigoDeposito.toUpperCase();
        return o;
      });
    },
    validarLote(filas, depCodigo) {
      const max = Number(R.param("MaxFilasCargaMasiva") || 200);
      const vistos = new Map();
      const res = filas.map((f) => {
        const errores = [], avisos = [];
        const n = R.normBL(f.BL);
        const depo = R.deposito(f.CodigoDeposito);
        if (!f.CodigoDeposito) errores.push("Falta el código del depósito.");
        else if (!depo || !depo.Activo) errores.push(`Depósito «${f.CodigoDeposito}» no existe o está inactivo.`);
        if (!n) errores.push("Falta el BL.");
        else if (n.length < 4) errores.push("BL demasiado corto.");
        if (n && vistos.has(n)) errores.push(`BL repetido (fila ${vistos.get(n)}).`);
        if (n && !vistos.has(n)) vistos.set(n, f.fila);
        if (f.NIT && !/^\d{5,10}$/.test(R.normNIT(f.NIT))) errores.push("NIT no válido.");
        if (n && depCodigo) { const c = R.conflictos(n, depCodigo); errores.push(...c.errores); avisos.push(...c.avisos); }
        return Object.assign({}, f, { DepositoNombre: depo ? depo.Title : "", errores, avisos, ok: !errores.length });
      });
      if (filas.length > max) res.forEach((r, i) => { if (i >= max) { r.errores.push(`Supera el máximo de ${max} filas por lote.`); r.ok = false; } });
      return res;
    },
    /** Agrupa por depósito: UN caso y UN correo por depósito (no 10 correos para 10 BL). */
    registrarLote(filas, { DependenciaCodigo, Modo, OficioRemision, Observaciones, Adjuntos }) {
      if (!R.puede("masiva")) throw new ErrorValidacion(["La carga masiva es solo para jefes y administrador."]);
      const validas = R.validarLote(filas, DependenciaCodigo).filter((f) => f.ok);
      if (!validas.length) throw new ErrorValidacion(["No hay filas válidas para registrar."]);
      const d = new Date();
      const loteId = `LOTE-${d.toISOString().slice(0, 10).replace(/-/g, "")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}${String(d.getSeconds()).padStart(2, "0")}`;
      const grupos = {};
      validas.forEach((f) => (grupos[f.CodigoDeposito] = grupos[f.CodigoDeposito] || []).push(f));
      // validar todos los casos antes de crear el primero (todo o nada)
      const casosDatos = Object.entries(grupos).map(([cod, fs]) => ({
        DependenciaCodigo, DepositoCodigo: cod, Modo, OficioRemision, Adjuntos,
        Observaciones: [Observaciones, ...fs.filter((f) => f.Observacion).map((f) => `${f.BL}: ${f.Observacion}`)].filter(Boolean).join("\n"),
        Documentos: fs.map((f) => ({ BL: f.BL, Importador: f.Importador, NIT: f.NIT, Observacion: f.Observacion })),
      }));
      const errores = casosDatos.flatMap((c) => R.validarCaso(c).map((m) => `${c.DepositoCodigo}: ${m}`));
      if (errores.length) throw new ErrorValidacion(errores);
      const casos = casosDatos.map((c) => R.registrarCaso(c, { loteId }));
      return { loteId, casos, filas: validas.length };
    },

    // ------------------------------------------------------------------ historial
    log(accion, caso, detalle, bl) {
      Datos.crear("BQ_Historial", {
        Title: accion, CasoId: caso ? caso.ID : null, Radicado: caso ? caso.Title : "", BLNorm: bl || "",
        UsuarioCorreo: R.sesion ? R.sesion.Correo : "sistema (flujo)", Fecha: R.ahora(), Detalle: detalle || "",
      });
    },

    // ------------------------------------------------------------------ administración
    guardarCatalogo(lista, id, valores) {
      if (!R.puede("admin")) throw new ErrorValidacion(["Solo el administrador puede modificar catálogos."]);
      const e = [];
      const clave = lista === "BQ_Usuarios" ? "Correo" : (lista === "BQ_Parametros" ? "Title" : "Codigo");
      if (!String(valores.Title || "").trim()) e.push("El nombre es obligatorio.");
      if (lista !== "BQ_Parametros" && !String(valores[clave] || "").trim()) e.push(`El campo ${clave} es obligatorio.`);
      if (lista === "BQ_Usuarios") {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(valores.Correo || "")) e.push("Correo no válido.");
        if (["Jefe", "Designado"].includes(valores.Rol) && !valores.DependenciaCodigo) e.push("Jefes y designados deben tener dependencia.");
      }
      if (lista === "BQ_Depositos" && !R.correos(valores.Correos).length) e.push("Indique al menos un correo de notificación.");
      if (lista === "BQ_Depositos" && R.correos(valores.Correos).some((c) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c))) e.push("Hay correos no válidos.");
      const dup = Datos.lookup(lista, (x) => String(x[clave]).toLowerCase() === String(valores[clave]).toLowerCase() && x.ID !== Number(id));
      if (dup) e.push(`Ya existe un registro con ${clave} «${valores[clave]}».`);
      if (e.length) throw new ErrorValidacion(e);
      const fila = id ? Datos.actualizar(lista, id, valores) : Datos.crear(lista, valores);
      R.log(`Catálogo ${lista}`, null, `${id ? "Modificó" : "Creó"} ${valores[clave] || valores.Title}`);
      return fila;
    },
  };

  // ==================================================================== FLUJOS (simulación de Power Automate)
  // En producción cada función es un flujo de nube con desencadenador «Power Apps (V2)» que recibe el ID del caso,
  // envía desde el buzón compartido con «Enviar un correo electrónico desde un buzón compartido (V2)» (Office 365 Outlook,
  // conector estándar) y actualiza BQ_Casos / BQ_Historial. Aquí el «envío» se guarda en BQ_Correos (bandeja simulada).
  const Flujo = {
    enviar({ para, cc, asunto, html, tipo, caso }) {
      const buzon = R.param("BuzonBloqueos");
      return Datos.crear("BQ_Correos", {
        Title: asunto, De: buzon, Para: para.join("; "),
        CC: Array.from(new Set(cc.filter(Boolean).filter((c) => !para.includes(c)))).join("; "),
        Html: html, Tipo: tipo, CasoId: caso ? caso.ID : null, Radicado: caso ? caso.Title : "", Fecha: R.ahora(),
      });
    },
    tablaDocs(docs) {
      const filas = docs.map((d, i) => `<tr><td>${i + 1}</td><td><b>${esc(d.Title)}</b></td><td>${esc(d.Importador || "—")}</td><td>${esc(d.NIT || "—")}</td></tr>`).join("");
      return `<table class="tabla-correo"><thead><tr><th>#</th><th>Documento de transporte</th><th>Importador</th><th>NIT</th></tr></thead><tbody>${filas}</tbody></table>`;
    },
    pie(caso) {
      return `<p class="pie-correo">Radicado <b>${esc(caso.Title)}</b> · Registrado por ${esc(caso.RegistradoPorNombre)} (${esc(caso.RegistradoPorCorreo)})` +
        (caso.AprobadorCorreo ? ` · Aprobado por ${esc(R.nombreDe(caso.AprobadorCorreo))}` : "") +
        `<br>Este mensaje se envía desde el buzón de bloqueos de la DSA Cartagena. Responda a este mismo buzón.</p>`;
    },
    notificarBloqueo(casoId) {
      const caso = Datos.porId("BQ_Casos", casoId);
      const docs = Datos.filtrar("BQ_Documentos", (d) => d.CasoId === caso.ID);
      const para = R.correos(caso.CorreoDestino);
      if (!para.length) {
        Datos.actualizar("BQ_Casos", caso.ID, { EstadoNotificacion: "Error" });
        R.log("Error de notificación", caso, "El depósito no tiene correo configurado.");
        return null;
      }
      const html = `<p>Señores <b>${esc(caso.DepositoNombre)}</b>:</p>
<p>Por instrucción de <b>${esc(caso.DependenciaNombre)}</b> de la Dirección Seccional de Aduanas de Cartagena, se solicita <b>BLOQUEAR</b>
los siguientes documentos de transporte y la mercancía amparada en ellos, hasta nueva comunicación:</p>
${Flujo.tablaDocs(docs)}
${caso.Observaciones ? `<p><b>Observaciones:</b> ${esc(caso.Observaciones).replace(/\n/g, "<br>")}</p>` : ""}
<p>Agradecemos confirmar el recibo y la aplicación del bloqueo respondiendo a este correo.</p>
${Flujo.pie(caso)}`;
      const correo = Flujo.enviar({
        para, cc: [caso.RegistradoPorCorreo, caso.AprobadorCorreo, R.param("BuzonBloqueos")],
        asunto: `[BLOQUEO] ${caso.Title} · ${caso.DependenciaNombre} · ${docs.length} documento(s)`, html, tipo: "Bloqueo", caso,
      });
      Datos.actualizar("BQ_Casos", caso.ID, { EstadoNotificacion: "Enviada", FechaNotificacion: R.ahora() });
      R.log("Notificación enviada", caso, `Para: ${para.join("; ")} · CC: ${correo.CC}`);
      return correo;
    },
    solicitarAprobacion(casoId) {
      const caso = Datos.porId("BQ_Casos", casoId);
      const jefes = Datos.filtrar("BQ_Usuarios", (u) => u.Activo && u.Rol === "Jefe" && u.DependenciaCodigo === caso.DependenciaCodigo).map((u) => u.Correo);
      const para = jefes.length ? jefes : Datos.filtrar("BQ_Usuarios", (u) => u.Activo && u.Rol === "Admin").map((u) => u.Correo);
      const docs = Datos.filtrar("BQ_Documentos", (d) => d.CasoId === caso.ID);
      Flujo.enviar({
        para, cc: [caso.RegistradoPorCorreo],
        asunto: `[APROBAR] ${caso.Title} · bloqueo registrado por ${caso.RegistradoPorNombre}`,
        html: `<p>${esc(caso.RegistradoPorNombre)} registró un bloqueo que requiere su aprobación antes de notificarse a <b>${esc(caso.DepositoNombre)}</b>.</p>
${Flujo.tablaDocs(docs)}<p>Ingrese a la app → <b>Aprobaciones</b> para aprobarlo o rechazarlo.</p>${Flujo.pie(caso)}`,
        tipo: "Aprobación", caso,
      });
    },
    resultadoAprobacion(casoId, aprobado) {
      const caso = Datos.porId("BQ_Casos", casoId);
      Flujo.enviar({
        para: [caso.RegistradoPorCorreo], cc: [],
        asunto: `[${aprobado ? "APROBADO" : "RECHAZADO"}] ${caso.Title}`,
        html: aprobado
          ? `<p>Su bloqueo <b>${esc(caso.Title)}</b> fue aprobado por ${esc(R.nombreDe(caso.AprobadorCorreo))}.${caso.Modo === "Notificar" ? " Se notificó al depósito." : ""}</p>`
          : `<p>Su bloqueo <b>${esc(caso.Title)}</b> fue rechazado por ${esc(R.nombreDe(caso.AprobadorCorreo))}.</p><p><b>Motivo:</b> ${esc(caso.MotivoRechazo)}</p>`,
        tipo: aprobado ? "Aprobado" : "Rechazado", caso,
      });
    },
    notificarDesbloqueo(casoId, docIds, tipo, hasta, motivo) {
      const caso = Datos.porId("BQ_Casos", casoId);
      const docs = docIds.map((id) => Datos.porId("BQ_Documentos", id));
      Flujo.enviar({
        para: R.correos(caso.CorreoDestino), cc: [caso.RegistradoPorCorreo, R.sesion && R.sesion.Correo, R.param("BuzonBloqueos")],
        asunto: `[${tipo === "total" ? "DESBLOQUEO" : "DESBLOQUEO TEMPORAL"}] ${caso.Title} · ${caso.DependenciaNombre}`,
        html: `<p>Señores <b>${esc(caso.DepositoNombre)}</b>:</p><p>Se autoriza el <b>${tipo === "total" ? "DESBLOQUEO" : "DESBLOQUEO TEMPORAL hasta el " + esc(hasta)}</b> de:</p>
${Flujo.tablaDocs(docs)}<p><b>Motivo / soporte:</b> ${esc(motivo)}</p>${Flujo.pie(caso)}`,
        tipo: "Desbloqueo", caso,
      });
    },
    notificarRestablecimiento(casoId, docId) {
      const caso = Datos.porId("BQ_Casos", casoId);
      const d = Datos.porId("BQ_Documentos", docId);
      Flujo.enviar({
        para: R.correos(caso.CorreoDestino), cc: [caso.RegistradoPorCorreo, R.param("BuzonBloqueos")],
        asunto: `[BLOQUEO RESTABLECIDO] ${caso.Title} · ${d.Title}`,
        html: `<p>Señores <b>${esc(caso.DepositoNombre)}</b>:</p><p>Terminó el desbloqueo temporal. Se <b>RESTABLECE EL BLOQUEO</b> de:</p>${Flujo.tablaDocs([d])}${Flujo.pie(caso)}`,
        tipo: "Bloqueo", caso,
      });
    },
  };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  window.Reglas = R;
  window.Flujo = Flujo;
})();
