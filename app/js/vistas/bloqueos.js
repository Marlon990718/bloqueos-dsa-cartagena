/* Pantallas Bloqueos (lista, scrBloqueos) y Detalle del caso (scrCaso). */
(function () {
  const { esc, ico, chip, fFecha, fFechaHora, hace } = UI;
  const filtros = { texto: "", estado: "", dep: null, depo: "", mios: false };

  // ------------------------------------------------------------------ lista
  App.vista("bloqueos", (cont) => {
    const s = Reglas.sesion;
    if (filtros.dep === null) filtros.dep = ["Jefe", "Designado"].includes(s.Rol) ? s.DependenciaCodigo : "";
    const deps = Datos.todos("BQ_Dependencias").sort((a, b) => a.Title.localeCompare(b.Title));
    const depos = Datos.todos("BQ_Depositos").sort((a, b) => a.Title.localeCompare(b.Title));

    cont.innerHTML = `
      ${App.cabecera("Bloqueos", "Casos registrados. Busque por radicado, BL, importador o NIT (por el inicio del texto, como en Power Apps).",
        `<button class="btn" id="exportar">${ico("descargar")} Exportar CSV</button>` + (Reglas.puede("registrar") ? `<a class="btn btn-primario" href="#/nuevo">${ico("nuevo")} Nuevo bloqueo</a>` : ""))}
      <div class="filtros tarjeta">
        <label class="campo crece"><span>Buscar</span><input id="f-texto" type="search" value="${esc(filtros.texto)}" placeholder="BQ-2026-…, MSCU…, nombre del importador o NIT"></label>
        <label class="campo"><span>Estado</span><select id="f-estado"><option value="">Todos</option>${ESQUEMA.catalogos.EstadoCaso.map((e) => `<option ${filtros.estado === e ? "selected" : ""}>${e}</option>`).join("")}</select></label>
        <label class="campo"><span>Dependencia</span><select id="f-dep"><option value="">Todas</option>${deps.map((d) => `<option value="${d.Codigo}" ${filtros.dep === d.Codigo ? "selected" : ""}>${esc(d.Title)}</option>`).join("")}</select></label>
        <label class="campo"><span>Puerto / depósito</span><select id="f-depo"><option value="">Todos</option>${depos.map((d) => `<option value="${d.Codigo}" ${filtros.depo === d.Codigo ? "selected" : ""}>${esc(d.Title)}</option>`).join("")}</select></label>
        <label class="check"><input type="checkbox" id="f-mios" ${filtros.mios ? "checked" : ""}> Solo los que yo registré</label>
      </div>
      <section class="tarjeta"><div id="res"></div></section>`;

    const $ = (q) => cont.querySelector(q);
    function resultados() {
      const t = filtros.texto.trim();
      const tBL = Reglas.normBL(t), tTxt = Reglas.normTexto(t), tNit = Reglas.normNIT(t);
      // Delegable en Power Apps: StartsWith sobre columnas indexadas de BQ_Documentos y BQ_Casos (ver 02_Pantallas.fx).
      const idsPorDoc = t ? new Set(Datos.filtrar("BQ_Documentos", (d) => (tBL && d.BLNorm.startsWith(tBL)) || (tTxt && d.ImportadorNorm.startsWith(tTxt)) || (tNit && d.NIT.startsWith(tNit))).map((d) => d.CasoId)) : null;
      return Datos.filtrar("BQ_Casos", (c) =>
        (!t || c.Title.toUpperCase().startsWith(t.toUpperCase()) || idsPorDoc.has(c.ID)) &&
        (!filtros.estado || c.Estado === filtros.estado) &&
        (!filtros.dep || c.DependenciaCodigo === filtros.dep) &&
        (!filtros.depo || c.DepositoCodigo === filtros.depo) &&
        (!filtros.mios || c.RegistradoPorCorreo === s.Correo)).sort((a, b) => b.FechaRegistro.localeCompare(a.FechaRegistro));
    }
    /** Búsqueda por BL / NIT / importador: se muestra por DOCUMENTO (galería sobre BQ_Documentos), porque en SharePoint
     *  «ID in colIds» no es delegable. Igual que en Power Apps (galGalDocs en scrBloqueos). */
    function porDocumento() {
      const t = filtros.texto.trim();
      const tBL = Reglas.normBL(t), tTxt = Reglas.normTexto(t), tNit = Reglas.normNIT(t);
      const mapa = { "Activo": ["Bloqueado", "Desbloqueo temporal"], "Cerrado": ["Desbloqueado"], "Pendiente aprobación": ["Pendiente aprobación"], "Rechazado": ["Rechazado"] };
      return Datos.filtrar("BQ_Documentos", (d) =>
        ((tBL && d.BLNorm.startsWith(tBL)) || (tTxt && d.ImportadorNorm.startsWith(tTxt)) || (tNit && d.NIT.startsWith(tNit))) &&
        (!filtros.estado || mapa[filtros.estado].includes(d.Estado)) &&
        (!filtros.dep || d.DependenciaCodigo === filtros.dep) && (!filtros.depo || d.DepositoCodigo === filtros.depo))
        .filter((d) => !filtros.mios || (Datos.porId("BQ_Casos", d.CasoId) || {}).RegistradoPorCorreo === s.Correo)
        .sort((a, b) => (b.FechaBloqueo || b.Created).localeCompare(a.FechaBloqueo || a.Created));
    }
    function pintar() {
      const t = filtros.texto.trim();
      if (t && !/^BQ-/i.test(t)) {
        const docs = porDocumento();
        $("#res").innerHTML = docs.length ? `<div class="tabla-meta">${docs.length} documento(s) que empiezan por «${esc(t)}» (BL, NIT o importador)</div><div class="tabla-cont"><table class="tabla clicable">
          <thead><tr><th>BL</th><th>Importador</th><th>NIT</th><th>Radicado</th><th>Dependencia</th><th>Puerto / depósito</th><th>Estado</th></tr></thead>
          <tbody>${docs.map((d) => `<tr data-href="#/caso/${d.CasoId}"><td><b>${esc(d.Title)}</b></td><td>${esc(d.Importador || "—")}</td><td>${esc(d.NIT || "—")}</td>
            <td><a href="#/caso/${d.CasoId}">${esc(d.Radicado)}</a></td><td>${esc(d.DependenciaNombre)}</td><td>${esc(d.DepositoNombre)}</td><td>${chip(Reglas.estadoEfectivo(d))}</td></tr>`).join("")}</tbody></table></div>`
          : UI.vacio("buscar", "No hay documentos con esos filtros", "La búsqueda es por el inicio del BL, del NIT o del nombre del importador.");
        $("#res").querySelectorAll("tr[data-href]").forEach((tr) => tr.onclick = (e) => { if (!e.target.closest("a")) location.hash = tr.dataset.href; });
        return;
      }
      const lista = resultados();
      $("#res").innerHTML = lista.length ? `<div class="tabla-meta">${lista.length} caso(s)</div><div class="tabla-cont"><table class="tabla clicable">
        <thead><tr><th>Radicado</th><th>Fecha</th><th>Dependencia</th><th>Puerto / depósito</th><th>Documentos</th><th>Modo</th><th>Estado</th><th>Notificación</th></tr></thead>
        <tbody>${lista.map((c) => `<tr data-href="#/caso/${c.ID}">
          <td><a href="#/caso/${c.ID}"><b>${esc(c.Title)}</b></a>${c.LoteId ? ` <span class="etq">lote</span>` : ""}${c.Migrado ? ` <span class="etq">migrado</span>` : ""}</td>
          <td>${fFecha(c.FechaRegistro)}<small class="bloque">${esc(c.RegistradoPorNombre)}</small></td>
          <td>${esc(c.DependenciaNombre)}</td><td>${esc(c.DepositoNombre)}</td>
          <td><span class="trunc" title="${esc(c.ResumenDocumentos)}">${c.CantidadDocumentos > 1 ? `<b>${c.CantidadDocumentos}</b> · ` : ""}${esc(c.ResumenDocumentos)}</span></td>
          <td>${chip(c.Modo)}</td><td>${chip(c.Estado)}</td><td>${chip(c.EstadoNotificacion)}</td></tr>`).join("")}</tbody></table></div>`
        : UI.vacio("buscar", "No hay casos con esos filtros", "Pruebe con menos filtros o busque el BL en Trazabilidad.");
      $("#res").querySelectorAll("tr[data-href]").forEach((tr) => tr.onclick = (e) => { if (!e.target.closest("a")) location.hash = tr.dataset.href; });
    }
    let tm;
    $("#f-texto").oninput = (e) => { filtros.texto = e.target.value; clearTimeout(tm); tm = setTimeout(pintar, 200); };
    $("#f-estado").onchange = (e) => { filtros.estado = e.target.value; pintar(); };
    $("#f-dep").onchange = (e) => { filtros.dep = e.target.value; pintar(); };
    $("#f-depo").onchange = (e) => { filtros.depo = e.target.value; pintar(); };
    $("#f-mios").onchange = (e) => { filtros.mios = e.target.checked; pintar(); };
    $("#exportar").onclick = () => {
      const ids = new Set(resultados().map((c) => c.ID));
      const docs = Datos.filtrar("BQ_Documentos", (d) => ids.has(d.CasoId));
      const cab = ["Radicado", "BL", "Importador", "NIT", "Dependencia", "Deposito", "Estado", "FechaBloqueo", "FechaDesbloqueo", "DesbloqueoTemporalHasta"];
      const q = (v) => `"${String(v || "").replace(/"/g, '""')}"`;
      const csv = [cab.join(";")].concat(docs.map((d) => [d.Radicado, d.Title, d.Importador, d.NIT, d.DependenciaNombre, d.DepositoNombre, d.Estado, (d.FechaBloqueo || "").slice(0, 10), (d.FechaDesbloqueo || "").slice(0, 10), d.DesbloqueoTemporalHasta].map(q).join(";")));
      UI.descargar(`bloqueos_${Reglas.hoy()}.csv`, "﻿" + csv.join("\n"));
    };
    pintar();
  });

  // ------------------------------------------------------------------ detalle del caso
  App.vista("caso", (cont, id) => {
    const caso = Datos.porId("BQ_Casos", id);
    if (!caso) { cont.innerHTML = UI.vacio("buscar", "Caso no encontrado", `<a href="#/bloqueos">Volver a Bloqueos</a>`); return; }
    const docs = Datos.filtrar("BQ_Documentos", (d) => d.CasoId === caso.ID);
    const hist = Datos.filtrar("BQ_Historial", (h) => h.CasoId === caso.ID).sort((a, b) => b.Fecha.localeCompare(a.Fecha) || b.ID - a.ID);
    const correos = Datos.filtrar("BQ_Correos", (c) => c.CasoId === caso.ID).sort((a, b) => b.Fecha.localeCompare(a.Fecha));
    const puedeDesb = Reglas.puede("desbloquear", caso) && caso.Estado === "Activo";
    const puedeAprob = Reglas.puede("aprobar", caso) && caso.Estado === "Pendiente aprobación";
    const puedeReint = caso.EstadoNotificacion === "Error" && Reglas.puede("reintentar", caso) && caso.Estado === "Activo";

    const otras = (d) => Reglas.trazabilidad(d.BLNorm).filter((o) => o.CasoId !== caso.ID && Reglas.ACTIVOS.includes(o.Estado));

    cont.innerHTML = `
      <a class="volver" href="#/bloqueos">${ico("atras", 16)} Bloqueos</a>
      ${App.cabecera(`${esc(caso.Title)} ${chip(caso.Estado)}`, `${esc(caso.DependenciaNombre)} → ${esc(caso.DepositoNombre)} · registrado ${fFechaHora(caso.FechaRegistro)} por ${esc(caso.RegistradoPorNombre)}`,
        (puedeReint ? `<button class="btn" id="reintentar">${ico("reintentar")} Reintentar notificación</button>` : "") +
        (puedeAprob ? `<button class="btn btn-peligro-sec" id="rechazar">${ico("cerrar")} Rechazar</button><button class="btn btn-primario" id="aprobar">${ico("aprobar")} Aprobar y notificar</button>` : ""))}
      ${caso.Estado === "Pendiente aprobación" ? `<div class="aviso aviso-alerta">${ico("aprobar")}<div>Pendiente de aprobación del jefe de ${esc(caso.DependenciaNombre)}. Aún no se ha notificado al depósito.</div></div>` : ""}
      ${caso.Estado === "Rechazado" ? `<div class="aviso aviso-error">${ico("cerrar")}<div><b>Rechazado</b> por ${esc(Reglas.nombreDe(caso.AprobadorCorreo))} el ${fFecha(caso.FechaAprobacion)}: ${esc(caso.MotivoRechazo)}</div></div>` : ""}
      ${caso.EstadoNotificacion === "Error" ? `<div class="aviso aviso-error">${ico("correo")}<div>La notificación falló: el depósito no tenía correo configurado. Corrija el catálogo (Administración → Depósitos) y reintente.</div></div>` : ""}
      <div class="detalle">
        <div class="pila">
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Documentos (${docs.length})</h2>
              ${puedeDesb ? `<div class="paso-acc"><button class="btn btn-sm" id="d-temp" disabled>${ico("reloj", 16)} Desbloqueo temporal</button><button class="btn btn-sm btn-primario" id="d-total" disabled>${ico("abierto", 16)} Desbloquear</button></div>` : ""}</div>
            <div class="tabla-cont"><table class="tabla">
              <thead><tr>${puedeDesb ? `<th style="width:36px"><input type="checkbox" id="todos" aria-label="Seleccionar todos"></th>` : ""}<th>BL</th><th>Importador</th><th>NIT</th><th>Estado</th><th>Otras dependencias</th></tr></thead>
              <tbody>${docs.map((d) => {
                const ef = Reglas.estadoEfectivo(d);
                const o = otras(d);
                const sel = ["Bloqueado", "Desbloqueo temporal"].includes(d.Estado);
                return `<tr>${puedeDesb ? `<td>${sel ? `<input type="checkbox" class="sel" value="${d.ID}" aria-label="Seleccionar ${esc(d.Title)}">` : ""}</td>` : ""}
                  <td><a href="#/trazabilidad/${encodeURIComponent(d.BLNorm)}"><b>${esc(d.Title)}</b></a>${d.FMM ? `<small class="bloque">FMM ${esc(d.FMM)}</small>` : ""}${d.Observacion ? `<small class="bloque">${esc(d.Observacion)}</small>` : ""}</td>
                  <td>${esc(d.Importador || "—")}</td><td>${esc(d.NIT || "—")}</td>
                  <td>${chip(ef)}
                    ${d.Estado === "Desbloqueo temporal" ? `<small class="bloque">hasta ${fFecha(d.DesbloqueoTemporalHasta)}</small>` : ""}
                    ${d.Estado === "Desbloqueado" ? `<small class="bloque">${fFecha(d.FechaDesbloqueo)}</small>` : ""}
                    ${d.Estado === "Desbloqueo temporal" && puedeDesb ? `<button class="btn-texto btn-sm" data-restablecer="${d.ID}">Restablecer bloqueo</button>` : ""}</td>
                  <td>${o.length ? o.map((x) => `<span class="etq etq-aviso" title="${esc(x.Radicado)} · ${esc(x.Estado)}">${esc(x.DependenciaNombre)}</span>`).join(" ") : "<small>—</small>"}</td></tr>`;
              }).join("")}</tbody></table></div>
          </section>
          <section class="tarjeta">
            <h2>Historial</h2>
            <ol class="linea">${hist.map((h) => `<li><span class="punto"></span><div><b>${esc(h.Title)}</b> <small>${fFechaHora(h.Fecha)} · ${esc(Reglas.nombreDe(h.UsuarioCorreo))}</small><p>${esc(h.Detalle)}</p></div></li>`).join("")}</ol>
          </section>
        </div>
        <div class="pila">
          <section class="tarjeta">
            <h2>Datos del caso</h2>
            <dl class="dl">
              <dt>Modo</dt><dd>${chip(caso.Modo)}</dd>
              <dt>Notificación</dt><dd>${chip(caso.EstadoNotificacion)} ${caso.FechaNotificacion ? `<small>${fFechaHora(caso.FechaNotificacion)}</small>` : ""}</dd>
              <dt>Correo del depósito</dt><dd>${esc(caso.CorreoDestino || "—")}</dd>
              ${caso.OficioRemision ? `<dt>Oficio de remisión</dt><dd>${esc(caso.OficioRemision)}</dd>` : ""}
              ${(caso.Adjuntos || []).length ? `<dt>Adjuntos</dt><dd>${caso.Adjuntos.map((a) => `<span class="adj">${ico("archivo", 14)} ${esc(a.nombre)}</span>`).join("")}</dd>` : ""}
              ${caso.AprobadorCorreo && caso.Estado !== "Rechazado" ? `<dt>Aprobado por</dt><dd>${esc(Reglas.nombreDe(caso.AprobadorCorreo))} <small>${fFechaHora(caso.FechaAprobacion)}</small></dd>` : ""}
              ${caso.LoteId ? `<dt>Lote</dt><dd>${esc(caso.LoteId)}</dd>` : ""}
              <dt>Observaciones</dt><dd class="pre">${esc(caso.Observaciones || "—")}</dd>
            </dl>
          </section>
          <section class="tarjeta">
            <h2>Correos (${correos.length})</h2>
            ${correos.length ? `<ul class="lista-correos">${correos.map((c) => `<li><a href="#/correos/${c.ID}">${ico("correo", 16)}<span><b>${esc(c.Title)}</b><small>${esc(c.Para)} · ${hace(c.Fecha)}</small></span></a></li>`).join("")}</ul>` : `<p class="ayuda">No se han enviado correos para este caso.</p>`}
          </section>
        </div>
      </div>`;

    const $ = (q) => cont.querySelector(q);
    const recargar = () => App.render();
    const ejecutar = (fn, ok) => { try { fn(); UI.toast(ok); recargar(); } catch (e) { if (!e.errores) throw e; UI.toast(e.errores.join(" "), "error"); } };

    if (puedeAprob) {
      $("#aprobar").onclick = () => ejecutar(() => Reglas.aprobar(caso.ID), "Caso aprobado" + (caso.Modo === "Notificar" ? " y notificado al depósito." : "."));
      $("#rechazar").onclick = () => dialogoRechazo(caso).then((ok) => ok && recargar());
    }
    if (puedeReint) $("#reintentar").onclick = () => ejecutar(() => Reglas.reintentarNotificacion(caso.ID), "Notificación reenviada.");
    cont.querySelectorAll("[data-restablecer]").forEach((b) => b.onclick = () => ejecutar(() => Reglas.restablecerBloqueo(Number(b.dataset.restablecer)), "Bloqueo restablecido."));
    if (puedeDesb) {
      const sel = () => Array.from(cont.querySelectorAll(".sel:checked")).map((x) => Number(x.value));
      const act = () => { const n = sel().length; $("#d-total").disabled = $("#d-temp").disabled = !n; };
      cont.querySelectorAll(".sel").forEach((c) => c.onchange = act);
      $("#todos").onchange = (e) => { cont.querySelectorAll(".sel").forEach((c) => (c.checked = e.target.checked)); act(); };
      const dlg = (tipo) => UI.modal({
        titulo: tipo === "total" ? "Desbloquear documentos" : "Desbloqueo temporal",
        cuerpo: `<p>${sel().length} documento(s) seleccionados.${caso.Modo === "Notificar" ? " Se enviará el correo al depósito con copia al buzón." : ""}</p>
          ${tipo === "temporal" ? `<label class="campo"><span>Hasta <i>*</i></span><input type="date" name="hasta" min="${Reglas.hoy()}" value="${Reglas.hoy(3)}"></label>` : ""}
          <label class="campo"><span>Motivo / soporte <i>*</i></span><textarea name="motivo" rows="3" placeholder="Ej. oficio, resultado de la inspección…"></textarea></label>`,
        acciones: [{ texto: "Cancelar", valor: null }, {
          texto: tipo === "total" ? "Desbloquear" : "Aplicar desbloqueo temporal", tipo: "primario", valor: "ok",
          antes: (f) => Reglas.desbloquear(sel(), { tipo, hasta: f.hasta ? f.hasta.value : "", motivo: f.motivo.value }),
        }],
      }).then((r) => { if (r.valor) { UI.toast("Desbloqueo registrado."); recargar(); } });
      $("#d-total").onclick = () => dlg("total");
      $("#d-temp").onclick = () => dlg("temporal");
    }
  });

  /** Diálogo de rechazo, reutilizado en Aprobaciones. */
  window.dialogoRechazo = (caso) => UI.modal({
    titulo: `Rechazar ${caso.Title}`,
    cuerpo: `<p>El funcionario recibirá un correo con el motivo. No se notificará al depósito.</p>
      <label class="campo"><span>Motivo del rechazo <i>*</i></span><textarea name="motivo" rows="3"></textarea></label>`,
    acciones: [{ texto: "Cancelar", valor: null }, { texto: "Rechazar", tipo: "peligro", valor: "ok", antes: (f) => Reglas.rechazar(caso.ID, f.motivo.value) }],
  }).then((r) => { if (r.valor) UI.toast("Caso rechazado."); return !!r.valor; });
})();
