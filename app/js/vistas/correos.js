/* Correos enviados (solo en el prototipo): muestra exactamente lo que enviaría Power Automate desde el buzón de bloqueos.
 * En producción esto es la carpeta «Elementos enviados» del buzón compartido; no se replica en una lista. */
(function () {
  const { esc, ico, fFechaHora, hace } = UI;

  App.vista("correos", (cont, idSel) => {
    const s = Reglas.sesion;
    const mios = [s.Correo, ...(Reglas.miDependencia() ? Reglas.correosDependencia(Reglas.miDependencia()) : [])].map((x) => x.toLowerCase());
    const todos = Datos.filtrar("BQ_Correos", (c) => Reglas.puede("verTodo") || mios.some((m) => `${c.Para}; ${c.CC}`.toLowerCase().includes(m)))
      .sort((a, b) => b.Fecha.localeCompare(a.Fecha) || b.ID - a.ID);
    const sel = todos.find((c) => c.ID === Number(idSel)) || todos[0];
    cont.innerHTML = `
      ${App.cabecera("Correos enviados", `Simulación del buzón <b>${esc(Reglas.param("BuzonBloqueos"))}</b>. ${Reglas.puede("verTodo") ? "Ve todos los correos." : "Ve los correos dirigidos a usted o a su dependencia (destinatario o copia)."}`)}
      ${todos.length ? `<div class="correo-layout">
        <ul class="bandeja tarjeta">${todos.map((c) => `<li><a href="#/correos/${c.ID}" class="${sel && c.ID === sel.ID ? "activo" : ""}">
          <span class="tipo tipo-${esc(c.Tipo).toLowerCase().replace(/\s/g, "")}">${esc(c.Tipo)}</span>
          <b>${esc(c.Title)}</b><small>Para: ${esc(c.Para)}</small><small>${hace(c.Fecha)}</small></a></li>`).join("")}</ul>
        <article class="correo tarjeta">
          <h2>${esc(sel.Title)}</h2>
          <dl class="cabecera-correo"><dt>De</dt><dd>${esc(sel.De)}</dd><dt>Para</dt><dd>${esc(sel.Para)}</dd>${sel.CC ? `<dt>CC</dt><dd>${esc(sel.CC)}</dd>` : ""}<dt>Fecha</dt><dd>${fFechaHora(sel.Fecha)}</dd>
          ${sel.CasoId ? `<dt>Caso</dt><dd><a href="#/caso/${sel.CasoId}">${esc(sel.Radicado)}</a></dd>` : ""}</dl>
          <div class="cuerpo-correo">${sel.Html}</div>
        </article></div>` : `<section class="tarjeta">${UI.vacio("correo", "No hay correos para usted")}</section>`}`;
  });
})();
