/* Pantalla Aprobaciones (scrAprobaciones): el jefe aprueba o rechaza lo que registran sus funcionarios designados. */
(function () {
  const { esc, ico, chip, fFechaHora, hace } = UI;

  App.vista("aprobaciones", (cont) => {
    const lista = Reglas.pendientesDeAprobar();
    cont.innerHTML = `
      ${App.cabecera("Aprobaciones", "Bloqueos registrados por funcionarios designados. Al aprobar se notifica al depósito (si el registro lo pide).")}
      <div class="pila" id="lista-aprob">
        ${lista.length ? lista.map((c) => {
          const docs = Datos.filtrar("BQ_Documentos", (d) => d.CasoId === c.ID);
          return `<section class="tarjeta aprob" data-id="${c.ID}">
            <div class="tarjeta-cab"><div><h2><a href="#/caso/${c.ID}">${esc(c.Title)}</a> ${chip(c.Modo)}</h2>
              <p class="sub">${esc(c.RegistradoPorNombre)} · ${hace(c.FechaRegistro)} (${fFechaHora(c.FechaRegistro)})</p></div>
              <div class="paso-acc"><button class="btn btn-peligro-sec" data-rechazar>${ico("cerrar", 16)} Rechazar</button>
              <button class="btn btn-primario" data-aprobar>${ico("aprobar", 16)} Aprobar${c.Modo === "Notificar" ? " y notificar" : ""}</button></div></div>
            <dl class="dl dl-fila"><dt>Dependencia</dt><dd>${esc(c.DependenciaNombre)}</dd><dt>Puerto / depósito</dt><dd>${esc(c.DepositoNombre)}</dd>
              ${c.OficioRemision ? `<dt>Oficio</dt><dd>${esc(c.OficioRemision)}</dd>` : ""}${c.Observaciones ? `<dt>Observaciones</dt><dd>${esc(c.Observaciones)}</dd>` : ""}</dl>
            <div class="tabla-cont"><table class="tabla"><thead><tr><th>BL</th><th>Importador</th><th>NIT</th><th>Cruce con otras dependencias</th></tr></thead><tbody>
              ${docs.map((d) => { const c2 = Reglas.conflictos(d.BLNorm, "__ninguna__").avisos.filter((m) => !m.includes(c.Title));
                return `<tr><td><b>${esc(d.Title)}</b></td><td>${esc(d.Importador || "—")}</td><td>${esc(d.NIT || "—")}</td><td>${c2.length ? c2.map((m) => `<small class="bloque c-aviso">${esc(m)}</small>`).join("") : "<small>—</small>"}</td></tr>`; }).join("")}
            </tbody></table></div></section>`;
        }).join("") : `<section class="tarjeta">${UI.vacio("check", "No hay bloqueos pendientes de aprobación")}</section>`}
      </div>`;
    cont.querySelectorAll(".aprob").forEach((sec) => {
      const id = Number(sec.dataset.id);
      sec.querySelector("[data-aprobar]").onclick = () => {
        try { const c = Reglas.aprobar(id); UI.toast(`${c.Title} aprobado${c.EstadoNotificacion === "Enviada" ? " y notificado." : "."}`); App.render(); }
        catch (e) { if (!e.errores) throw e; UI.toast(e.errores.join(" "), "error"); }
      };
      sec.querySelector("[data-rechazar]").onclick = () => dialogoRechazo(Datos.porId("BQ_Casos", id)).then((ok) => ok && App.render());
    });
  });
})();
