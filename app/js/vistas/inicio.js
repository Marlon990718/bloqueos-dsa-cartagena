/* Pantalla Inicio: tablero según el rol (scrInicio en Power Apps). Una dependencia ve lo suyo; Admin y Consulta, todo. */
(function () {
  const { esc, ico, chip, docTxt, fFechaHora, hace } = UI;

  App.vista("inicio", (cont) => {
    const s = Reglas.sesion;
    const mia = Reglas.miDependencia();
    const V = Reglas.VIGENTES;
    const docs = Datos.filtrar("BQ_Documentos", (d) => !mia || d.DependenciaCodigo === mia);
    const casos = Datos.filtrar("BQ_Casos", (c) => !mia || c.DependenciaCodigo === mia);
    const activos = docs.filter((d) => V.includes(d.Estado));
    const compartidos = activos.filter((d) => Reglas.coincidencias(d).some((o) => o.CasoId !== d.CasoId && o.DependenciaCodigo !== d.DependenciaCodigo && V.includes(o.Estado)));
    const enEspera = docs.filter((d) => d.Estado === "Desbloqueado" && d.EsperaOtrasDependencias);
    // otras dependencias ya desbloquearon y esperan el MÍO para avisar al depósito
    const meEsperan = activos.flatMap((d) => Reglas.coincidencias(d).filter((o) => o.EsperaOtrasDependencias && o.DepositoCodigo === d.DepositoCodigo && o.CasoId !== d.CasoId).map((o) => ({ d, o })));
    const vencidos = docs.filter((d) => Reglas.estadoEfectivo(d) === "Temporal vencido");
    const dias = Number(Reglas.param("DiasAlertaDesbloqueoTemporal") || 2);
    const porVencer = docs.filter((d) => d.Estado === "Desbloqueo temporal" && d.DesbloqueoTemporalHasta >= Reglas.hoy() && d.DesbloqueoTemporalHasta <= Reglas.hoy(dias));
    const recientes = casos.sort((a, b) => b.FechaRegistro.localeCompare(a.FechaRegistro)).slice(0, 8);
    const hora = new Date().getHours();
    const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
    const ambito = mia ? esc((Reglas.dependencia(mia) || {}).Title) : "todas las dependencias";

    const kpi = (n, t, icono, color, href, sub = "") => `<a class="kpi kpi-${color}" href="${href}">${ico(icono, 22)}<div><b>${n}</b><span>${t}</span>${sub ? `<small>${sub}</small>` : ""}</div></a>`;

    cont.innerHTML = `
      ${App.cabecera(`${saludo}, ${esc(s.Title.split(" ")[0])}`, `Resumen de ${ambito}.`,
        (Reglas.puede("registrar") ? `<a class="btn btn-primario" href="#/nuevo">${ico("nuevo")} Nuevo bloqueo</a>` : "") +
        (Reglas.puede("masiva") ? `<a class="btn" href="#/masiva">${ico("capas")} Carga masiva</a>` : ""))}
      <section class="kpis">
        ${kpi(activos.length, "Documentos bloqueados", "candado", "rojo", "#/bloqueos")}
        ${kpi(compartidos.length, "Compartidos con otras dependencias", "traza", "azul", "#/trazabilidad")}
        ${kpi(enEspera.length, "Desbloqueos en espera", "abierto", "ambar", "#/trazabilidad", "otra dependencia aún lo bloquea")}
        ${kpi(vencidos.length + porVencer.length, "Desbloqueos temporales", "reloj", "morado", "#/bloqueos", `${vencidos.length} vencido(s) · ${porVencer.length} por vencer`)}
      </section>
      ${meEsperan.length || vencidos.length ? `<section class="alertas">
        ${meEsperan.map(({ d, o }) => `<div class="aviso aviso-alerta">${ico("traza")}<div><b>${esc(o.DependenciaNombre)}</b> ya desbloqueó ${docTxt(Reglas.etiqueta(d))} en ${esc(d.DepositoNombre)}. <b>Falta el desbloqueo de ${esc(d.DependenciaNombre)}</b> (${esc(d.Radicado)}) para avisar al depósito.</div><a class="btn btn-sm" href="#/caso/${d.CasoId}">Revisar</a></div>`).join("")}
        ${vencidos.map((d) => `<div class="aviso aviso-alerta">${ico("reloj")}<div>El desbloqueo temporal de ${docTxt(Reglas.etiqueta(d))} (${esc(d.Radicado)}) venció el ${UI.fFecha(d.DesbloqueoTemporalHasta)}. Restablezca el bloqueo o desbloquee definitivamente.</div><a class="btn btn-sm" href="#/caso/${d.CasoId}">Revisar</a></div>`).join("")}
      </section>` : ""}
      <section class="tarjeta">
        <div class="tarjeta-cab"><h2>Últimos registros</h2><a href="#/bloqueos">Ver todos ${ico("flecha", 14)}</a></div>
        ${recientes.length ? `<div class="tabla-cont"><table class="tabla clicable">
          <thead><tr><th>Radicado</th><th>Registrado</th>${mia ? "" : "<th>Dependencia</th>"}<th>Lugar</th><th>Documentos</th><th>Estado</th></tr></thead>
          <tbody>${recientes.map((c) => `<tr data-href="#/caso/${c.ID}">
            <td><a href="#/caso/${c.ID}"><b>${esc(c.Title)}</b></a>${c.Origen !== "Registro" ? `<small class="bloque">${esc(c.Origen)}</small>` : ""}</td>
            <td title="${fFechaHora(c.FechaRegistro)}">${hace(c.FechaRegistro)}<small class="bloque">${esc(c.RegistradoPorNombre)}</small></td>
            ${mia ? "" : `<td>${esc(c.DependenciaNombre)}</td>`}<td>${esc(c.DepositoNombre)}</td>
            <td><span class="trunc doc" title="${esc(c.ResumenDocumentos)}">${esc(c.ResumenDocumentos)}</span></td>
            <td>${chip(c.Estado)}</td></tr>`).join("")}</tbody></table></div>`
          : UI.vacio("lista", "Aún no hay registros", Reglas.puede("registrar") ? `<a href="#/nuevo">Registrar el primer bloqueo</a>` : "")}
      </section>`;
    cont.querySelectorAll("tr[data-href]").forEach((tr) => tr.onclick = (e) => { if (!e.target.closest("a")) location.hash = tr.dataset.href; });
  });
})();
