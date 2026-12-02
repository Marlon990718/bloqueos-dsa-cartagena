/* Pantalla Inicio: tablero según el rol (scrInicio en Power Apps). */
(function () {
  const { esc, ico, chip, fFechaHora, hace } = UI;

  App.vista("inicio", (cont) => {
    const s = Reglas.sesion;
    const miDep = ["Jefe", "Designado"].includes(s.Rol) ? s.DependenciaCodigo : null;
    const docs = Datos.filtrar("BQ_Documentos", (d) => !miDep || d.DependenciaCodigo === miDep);
    const casos = Datos.filtrar("BQ_Casos", (c) => !miDep || c.DependenciaCodigo === miDep);
    const activos = docs.filter((d) => ["Bloqueado", "Desbloqueo temporal"].includes(d.Estado));
    const vencidos = docs.filter((d) => Reglas.estadoEfectivo(d) === "Temporal vencido");
    const dias = Number(Reglas.param("DiasAlertaDesbloqueoTemporal") || 2);
    const porVencer = docs.filter((d) => d.Estado === "Desbloqueo temporal" && d.DesbloqueoTemporalHasta >= Reglas.hoy() && d.DesbloqueoTemporalHasta <= Reglas.hoy(dias));
    const pendAprob = Reglas.puede("aprobar") ? Reglas.pendientesDeAprobar() : casos.filter((c) => c.Estado === "Pendiente aprobación" && c.RegistradoPorCorreo === s.Correo);
    const errNotif = casos.filter((c) => c.EstadoNotificacion === "Error" && c.Estado === "Activo");
    const multi = (() => {
      const m = {};
      Datos.filtrar("BQ_Documentos", (d) => ["Bloqueado", "Desbloqueo temporal"].includes(d.Estado)).forEach((d) => { (m[d.BLNorm] = m[d.BLNorm] || new Set()).add(d.DependenciaCodigo); });
      return Object.values(m).filter((x) => x.size > 1).length;
    })();
    const recientes = casos.sort((a, b) => b.FechaRegistro.localeCompare(a.FechaRegistro)).slice(0, 8);
    const hora = new Date().getHours();
    const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
    const ambito = miDep ? esc((Reglas.dependencia(miDep) || {}).Title) : "todas las dependencias";

    const kpi = (n, t, icono, color, href, sub = "") => `<a class="kpi kpi-${color}" href="${href}">${ico(icono, 22)}<div><b>${n}</b><span>${t}</span>${sub ? `<small>${sub}</small>` : ""}</div></a>`;

    cont.innerHTML = `
      ${App.cabecera(`${saludo}, ${esc(s.Title.split(" ")[0])}`, `Resumen de ${ambito}.`,
        (Reglas.puede("registrar") ? `<a class="btn btn-primario" href="#/nuevo">${ico("nuevo")} Nuevo bloqueo</a>` : "") +
        (Reglas.puede("masiva") ? `<a class="btn" href="#/masiva">${ico("capas")} Carga masiva</a>` : ""))}
      <section class="kpis">
        ${kpi(activos.length, "Documentos bloqueados", "candado", "rojo", "#/bloqueos")}
        ${kpi(pendAprob.length, Reglas.puede("aprobar") ? "Por aprobar" : "Mis pendientes de aprobación", "aprobar", "ambar", Reglas.puede("aprobar") ? "#/aprobaciones" : "#/bloqueos")}
        ${kpi(vencidos.length + porVencer.length, "Desbloqueos temporales", "reloj", "morado", "#/bloqueos", `${vencidos.length} vencido(s) · ${porVencer.length} por vencer`)}
        ${kpi(multi, "BL con varias dependencias", "traza", "azul", "#/trazabilidad", "todas las dependencias")}
      </section>
      ${vencidos.length || errNotif.length ? `<section class="alertas">
        ${vencidos.map((d) => `<div class="aviso aviso-alerta">${ico("reloj")}<div>El desbloqueo temporal de <b>${esc(d.Title)}</b> (${esc(d.Radicado)}) venció el ${UI.fFecha(d.DesbloqueoTemporalHasta)}. Restablezca el bloqueo o desbloquee definitivamente.</div><a class="btn btn-sm" href="#/caso/${d.CasoId}">Revisar</a></div>`).join("")}
        ${errNotif.map((c) => `<div class="aviso aviso-error">${ico("correo")}<div>No se pudo notificar <b>${esc(c.Title)}</b> a ${esc(c.DepositoNombre)} (sin correo configurado o fallo del envío).</div><a class="btn btn-sm" href="#/caso/${c.ID}">Revisar</a></div>`).join("")}
      </section>` : ""}
      <section class="tarjeta">
        <div class="tarjeta-cab"><h2>Últimos registros</h2><a href="#/bloqueos">Ver todos ${ico("flecha", 14)}</a></div>
        ${recientes.length ? `<div class="tabla-cont"><table class="tabla clicable">
          <thead><tr><th>Radicado</th><th>Registrado</th><th>Dependencia</th><th>Puerto / depósito</th><th>Documentos</th><th>Estado</th><th>Notificación</th></tr></thead>
          <tbody>${recientes.map((c) => `<tr data-href="#/caso/${c.ID}">
            <td><a href="#/caso/${c.ID}"><b>${esc(c.Title)}</b></a>${c.LoteId ? ` <span class="etq" title="${esc(c.LoteId)}">lote</span>` : ""}</td>
            <td title="${fFechaHora(c.FechaRegistro)}">${hace(c.FechaRegistro)}<small class="bloque">${esc(c.RegistradoPorNombre)}</small></td>
            <td>${esc(c.DependenciaNombre)}</td><td>${esc(c.DepositoNombre)}</td>
            <td><span class="trunc" title="${esc(c.ResumenDocumentos)}">${esc(c.ResumenDocumentos)}</span></td>
            <td>${chip(c.Estado)}</td><td>${chip(c.EstadoNotificacion)}</td></tr>`).join("")}</tbody></table></div>`
          : UI.vacio("lista", "Aún no hay registros", Reglas.puede("registrar") ? `<a href="#/nuevo">Registrar el primer bloqueo</a>` : "")}
      </section>`;
    cont.querySelectorAll("tr[data-href]").forEach((tr) => tr.onclick = (e) => { if (!e.target.closest("a")) location.hash = tr.dataset.href; });
  });
})();
