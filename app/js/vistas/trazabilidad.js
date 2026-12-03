/* Pantalla Trazabilidad (scrTrazabilidad): todo lo que ha pasado con un documento (BL o FMM) en las dependencias.
 * Una dependencia solo ve documentos que ella también tiene o tuvo bloqueados; Admin y Consulta ven todo. */
(function () {
  const { esc, ico, chip, docTxt, fFecha, fFechaHora } = UI;
  const V = () => Reglas.VIGENTES;

  App.vista("trazabilidad", (cont, q) => {
    q = q || "";
    const mia = Reglas.miDependencia();
    cont.innerHTML = `
      ${App.cabecera("Trazabilidad", mia ? "Documentos de su dependencia y qué otras dependencias los tienen bloqueados."
        : "Cruce de todos los bloqueos de un documento, sin importar qué dependencia los registró.")}
      <form class="tarjeta buscador-grande" id="f-traza" role="search">
        ${ico("buscar", 22)}<input id="q" type="search" value="${esc(q)}" placeholder="BL o FMM tal como se escribió (o inicio del BL, FMM, NIT o razón social)" aria-label="Buscar en trazabilidad" spellcheck="false">
        <button class="btn btn-primario">Buscar</button>
      </form>
      <div id="res-traza" class="pila"></div>`;
    cont.querySelector("#f-traza").onsubmit = (e) => { e.preventDefault(); App.ir("trazabilidad/" + encodeURIComponent(cont.querySelector("#q").value)); };
    const res = cont.querySelector("#res-traza");
    if (!Reglas.tiene(q)) {
      // sin búsqueda: documentos vigentes en más de una dependencia (para una dependencia: solo los suyos)
      const vig = Datos.filtrar("BQ_Documentos", (d) => V().includes(d.Estado) || d.EsperaOtrasDependencias);
      const multi = Reglas.agruparVisibles(vig).filter((g) => new Set(g.map((d) => d.DependenciaCodigo)).size > 1);
      res.innerHTML = `<section class="tarjeta"><h2>Documentos con más de una dependencia</h2>
        ${multi.length ? `<div class="tabla-cont"><table class="tabla"><thead><tr><th>Documento</th><th>Dependencias</th><th>Lugares</th></tr></thead><tbody>
        ${multi.map((g) => `<tr><td><a href="#/trazabilidad/${encodeURIComponent(g[0].Title || g[0].FMM)}"><b>${docTxt(Reglas.etiqueta(g[0]))}</b></a></td>
          <td>${g.map((d) => `<span class="etq etq-aviso">${esc(Reglas.divGit(d))}</span> ${chip(Reglas.estadoEfectivo(d), "chip-sm")}`).join("<br>")}</td>
          <td>${[...new Set(g.map((d) => d.DepositoNombre))].map(esc).join(", ")}</td></tr>`).join("")}
        </tbody></table></div>` : UI.vacio("traza", "Ningún documento está bloqueado por varias dependencias a la vez")}</section>`;
      return;
    }
    const { modo, docs } = Reglas.buscarDocumentos(q);
    const grupos = Reglas.agruparVisibles(docs);
    if (!grupos.length) {
      res.innerHTML = `<section class="tarjeta">${docs.length && mia
        ? UI.vacio("candado", `Su dependencia no tiene bloqueos de «${esc(q)}»`, "La trazabilidad de otras dependencias se muestra cuando su dependencia también bloquea el documento (al registrarlo, la app le avisa si ya está bloqueado).")
        : UI.vacio("check", `«${esc(q)}» no tiene bloqueos registrados`, "La búsqueda exacta respeta guiones y espacios. Pruebe con el inicio del documento.")}</section>`;
      return;
    }
    res.innerHTML = (modo === "parcial" ? `<p class="ayuda">${grupos.length} documento(s) que empiezan por «${esc(q.trim())}» (BL, FMM, NIT o razón social).</p>` : "") +
      grupos.map((ds) => {
        const activos = ds.filter((d) => V().includes(d.Estado));
        const deps = [...new Set(activos.map((d) => d.DependenciaNombre))];
        const espera = ds.filter((d) => d.EsperaOtrasDependencias);
        const hist = Datos.filtrar("BQ_Historial", (h) => ds.some((d) => d.CasoId === h.CasoId)).sort((a, b) => b.Fecha.localeCompare(a.Fecha)).slice(0, 15);
        const imp = [...new Set(ds.map((d) => d.Importador).filter(Boolean))];
        return `<section class="tarjeta traza">
          <div class="traza-cab">
            <div><small>Documento</small><h2>${docTxt(Reglas.etiqueta(ds[0]))}</h2>
              <small>${imp.map(esc).join(" · ") || "Importador no registrado"}${ds.find((d) => d.NIT) ? " · NIT " + esc(ds.find((d) => d.NIT).NIT) : ""}</small></div>
            <div class="traza-estado ${activos.length ? "on" : "off"}">${ico(activos.length ? "candado" : "abierto", 22)}
              <div><b>${activos.length ? "BLOQUEADO" : "Sin bloqueo vigente"}</b><small>${activos.length ? `por ${deps.length} dependencia(s): ${deps.map(esc).join(", ")}` : `${ds.length} registro(s) históricos`}</small></div></div>
          </div>
          ${espera.length && activos.length ? `<div class="banda banda-ambar">${ico("traza", 16)}<div>${espera.map((d) => esc(d.DependenciaNombre)).join(", ")} ya lo desbloqueó; el depósito se notificará cuando lo desbloquee ${deps.map(esc).join(", ")}.</div></div>` : ""}
          <div class="tabla-cont"><table class="tabla">
            <thead><tr><th>Dependencia</th><th>Radicado</th><th>Lugar</th><th>Estado</th><th>Bloqueo</th><th>Cierre</th></tr></thead>
            <tbody>${ds.map((d) => `<tr><td><b>${esc(d.DependenciaNombre)}</b>${Reglas.tiene(d.Grupo) ? `<br><small>${esc(d.Grupo)}</small>` : ""}</td><td class="nowrap"><a href="#/caso/${d.CasoId}">${esc(d.Radicado)}</a></td><td>${esc(d.DepositoNombre)}</td>
              <td>${chip(Reglas.estadoEfectivo(d))}${d.Estado === "Desbloqueo temporal" ? `<small class="bloque">hasta ${fFecha(d.DesbloqueoTemporalHasta)}</small>` : ""}${d.CasoDestinoId ? `<small class="bloque">→ <a href="#/caso/${d.CasoDestinoId}">${esc(d.CasoDestinoRadicado)}</a></small>` : ""}</td>
              <td>${fFecha(d.FechaBloqueo)}</td><td>${d.FechaDesbloqueo ? fFecha(d.FechaDesbloqueo) : "—"}</td></tr>`).join("")}</tbody></table></div>
          <details><summary>Historial de los casos (${hist.length})</summary>
            <ol class="linea">${hist.map((h) => `<li><span class="punto"></span><div><b>${esc(h.Title)}</b> · ${esc(h.Radicado)} <small>${fFechaHora(h.Fecha)} · ${esc(Reglas.nombreDe(h.UsuarioCorreo))}</small><p>${esc(h.Detalle)}</p></div></li>`).join("")}</ol></details>
        </section>`;
      }).join("");
  });
})();
