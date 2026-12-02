/* Pantalla Trazabilidad (scrTrazabilidad): todo lo que ha pasado con un BL, un NIT o un importador, en todas las dependencias. */
(function () {
  const { esc, ico, chip, fFecha, fFechaHora } = UI;

  App.vista("trazabilidad", (cont, q) => {
    q = q || "";
    cont.innerHTML = `
      ${App.cabecera("Trazabilidad", "Cruce de todos los bloqueos de un documento de transporte, NIT o importador, sin importar qué dependencia los registró.")}
      <form class="tarjeta buscador-grande" id="f-traza" role="search">
        ${ico("buscar", 22)}<input id="q" type="search" value="${esc(q)}" placeholder="BL, NIT o nombre del importador (inicio del texto)" aria-label="Buscar en trazabilidad">
        <button class="btn btn-primario">Buscar</button>
      </form>
      <div id="res-traza" class="pila"></div>`;
    cont.querySelector("#f-traza").onsubmit = (e) => { e.preventDefault(); App.ir("trazabilidad/" + encodeURIComponent(cont.querySelector("#q").value.trim())); };
    const res = cont.querySelector("#res-traza");
    if (!q) {
      // sin búsqueda: BL activos en más de una dependencia
      const m = {};
      Datos.filtrar("BQ_Documentos", (d) => ["Bloqueado", "Desbloqueo temporal", "Pendiente aprobación"].includes(d.Estado)).forEach((d) => (m[d.BLNorm] = m[d.BLNorm] || []).push(d));
      const multi = Object.entries(m).filter(([, ds]) => new Set(ds.map((d) => d.DependenciaCodigo)).size > 1);
      res.innerHTML = `<section class="tarjeta"><h2>BL bloqueados por más de una dependencia</h2>
        ${multi.length ? `<div class="tabla-cont"><table class="tabla"><thead><tr><th>BL</th><th>Dependencias</th><th>Depósitos</th></tr></thead><tbody>
        ${multi.map(([bl, ds]) => `<tr><td><a href="#/trazabilidad/${bl}"><b>${esc(ds[0].Title)}</b></a></td><td>${[...new Set(ds.map((d) => d.DependenciaNombre))].map((x) => `<span class="etq etq-aviso">${esc(x)}</span>`).join(" ")}</td><td>${[...new Set(ds.map((d) => d.DepositoNombre))].map(esc).join(", ")}</td></tr>`).join("")}
        </tbody></table></div>` : UI.vacio("traza", "Ningún BL está bloqueado por varias dependencias a la vez")}</section>`;
      return;
    }
    const nBL = Reglas.normBL(q), nTxt = Reglas.normTexto(q), nNit = Reglas.normNIT(q);
    // Exacto por BL primero; si no hay, por inicio de BL, NIT o importador (todas delegables con StartsWith).
    let docs = Reglas.trazabilidad(nBL);
    let modo = "exacto";
    if (!docs.length) {
      modo = "parcial";
      docs = Datos.filtrar("BQ_Documentos", (d) => (nBL.length >= 3 && d.BLNorm.startsWith(nBL)) || (nNit.length >= 3 && d.NIT.startsWith(nNit)) || (nTxt.length >= 3 && d.ImportadorNorm.startsWith(nTxt)));
    }
    if (!docs.length) {
      res.innerHTML = `<section class="tarjeta">${UI.vacio("check", `«${esc(q)}» no tiene bloqueos registrados`, "Ninguna dependencia lo ha bloqueado en la app.")}</section>`;
      return;
    }
    const grupos = {};
    docs.forEach((d) => (grupos[d.BLNorm] = grupos[d.BLNorm] || []).push(d));
    res.innerHTML = (modo === "parcial" ? `<p class="ayuda">${Object.keys(grupos).length} documento(s) que empiezan por «${esc(q)}» (BL, NIT o importador).</p>` : "") +
      Object.entries(grupos).map(([bl, ds]) => {
        ds.sort((a, b) => (b.FechaBloqueo || b.Created).localeCompare(a.FechaBloqueo || a.Created));
        const activos = ds.filter((d) => ["Bloqueado", "Desbloqueo temporal"].includes(d.Estado));
        const deps = [...new Set(activos.map((d) => d.DependenciaNombre))];
        const hist = Datos.filtrar("BQ_Historial", (h) => ds.some((d) => d.CasoId === h.CasoId)).sort((a, b) => b.Fecha.localeCompare(a.Fecha)).slice(0, 12);
        return `<section class="tarjeta traza">
          <div class="traza-cab">
            <div><small>Documento de transporte</small><h2 class="mono">${esc(ds[0].Title)}</h2>
              <small>${[...new Set(ds.map((d) => d.Importador).filter(Boolean))].map(esc).join(" · ") || "Importador no registrado"}${ds.find((d) => d.NIT) ? " · NIT " + esc(ds.find((d) => d.NIT).NIT) : ""}</small></div>
            <div class="traza-estado ${activos.length ? "on" : "off"}">${ico(activos.length ? "candado" : "abierto", 22)}
              <div><b>${activos.length ? "BLOQUEADO" : "Sin bloqueo vigente"}</b><small>${activos.length ? `por ${deps.length} dependencia(s): ${deps.map(esc).join(", ")}` : `${ds.length} registro(s) históricos`}</small></div></div>
          </div>
          <div class="tabla-cont"><table class="tabla">
            <thead><tr><th>Dependencia</th><th>Radicado</th><th>Puerto / depósito</th><th>Estado</th><th>Bloqueo</th><th>Desbloqueo</th></tr></thead>
            <tbody>${ds.map((d) => `<tr><td><b>${esc(d.DependenciaNombre)}</b></td><td><a href="#/caso/${d.CasoId}">${esc(d.Radicado)}</a></td><td>${esc(d.DepositoNombre)}</td>
              <td>${chip(Reglas.estadoEfectivo(d))}${d.Estado === "Desbloqueo temporal" ? `<small class="bloque">hasta ${fFecha(d.DesbloqueoTemporalHasta)}</small>` : ""}</td>
              <td>${fFecha(d.FechaBloqueo)}</td><td>${d.FechaDesbloqueo ? fFecha(d.FechaDesbloqueo) : "—"}</td></tr>`).join("")}</tbody></table></div>
          <details><summary>Historial de los casos (${hist.length})</summary>
            <ol class="linea">${hist.map((h) => `<li><span class="punto"></span><div><b>${esc(h.Title)}</b> · ${esc(h.Radicado)} <small>${fFechaHora(h.Fecha)} · ${esc(Reglas.nombreDe(h.UsuarioCorreo))}</small><p>${esc(h.Detalle)}</p></div></li>`).join("")}</ol></details>
        </section>`;
      }).join("");
  });
})();
