/* Administración (scrAdmin): usuarios y roles, puertos/depósitos con sus correos, divisiones (con sus GIT internos), parámetros y auditoría. */
(function () {
  const { esc, ico, chip, fFechaHora } = UI;

  const opc = (lista, valor, vacio) => (vacio ? `<option value="">${vacio}</option>` : "") + lista.map(([v, t]) => `<option value="${esc(v)}" ${String(valor) === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("");
  const act = (v) => `<span class="chip chip-${v ? "verde" : "gris"}">${v ? "Activo" : "Inactivo"}</span>`;
  const depsOpc = () => Datos.todos("BQ_Dependencias").map((d) => [d.Codigo, d.Title]);

  const TABS = {
    usuarios: {
      titulo: "Usuarios y roles", lista: "BQ_Usuarios", orden: (a, b) => a.Title.localeCompare(b.Title),
      columnas: [["Nombre", (u) => `<b>${esc(u.Title)}</b>`], ["Correo", (u) => esc(u.Correo)], ["Rol", (u) => esc((ESQUEMA.roles.find((r) => r.codigo === u.Rol) || {}).nombre || u.Rol)],
        ["División · GIT", (u) => esc(u.DependenciaCodigo ? Reglas.divGit({ DependenciaNombre: (Reglas.dependencia(u.DependenciaCodigo) || {}).Title, Grupo: u.Grupo }) : "Todas")], ["Activo", (u) => act(u.Activo)]],
      form: (u = {}) => `<div class="rejilla-2">
        <label class="campo"><span>Nombre <i>*</i></span><input name="Title" value="${esc(u.Title)}"></label>
        <label class="campo"><span>Correo <i>*</i></span><input name="Correo" type="email" value="${esc(u.Correo)}"></label>
        <label class="campo"><span>Rol <i>*</i></span><select name="Rol">${opc(ESQUEMA.roles.map((r) => [r.codigo, r.nombre]), u.Rol || "Consulta")}</select></label>
        <label class="campo"><span>División</span><select name="DependenciaCodigo">${opc(depsOpc(), u.DependenciaCodigo, "(ninguna — Admin, Director y Consulta ven todo)")}</select></label>
        <label class="campo"><span>GIT (interno, opcional)</span><input name="Grupo" list="lista-git" value="${esc(u.Grupo)}" placeholder="Ej. GIT Importaciones">
          <datalist id="lista-git">${Datos.todos("BQ_Dependencias").flatMap((d) => Reglas.gruposDe(d.Codigo)).map((g) => `<option value="${esc(g)}">`).join("")}</datalist>
          <small>Solo informativo; debe ser uno de los GIT de su división.</small></label>
        <label class="check"><input type="checkbox" name="Activo" ${u.Activo !== false ? "checked" : ""}> Activo</label></div>`,
      leer: (f) => ({ Title: f.Title.value.trim(), Correo: f.Correo.value.trim().toLowerCase(), Rol: f.Rol.value, DependenciaCodigo: f.DependenciaCodigo.value, Grupo: f.Grupo.value.trim(), Activo: f.Activo.checked }),
    },
    depositos: {
      titulo: "Lugares (puertos, depósitos, zonas francas)", lista: "BQ_Depositos", orden: (a, b) => a.Title.localeCompare(b.Title),
      columnas: [["Código", (d) => `<code>${esc(d.Codigo)}</code>`], ["Nombre", (d) => `<b>${esc(d.Title)}</b>`], ["Tipo", (d) => esc(d.Tipo)],
        ["Correos de notificación", (d) => Reglas.correos(d.Correos).length ? Reglas.correos(d.Correos).map(esc).join("<br>") : `<span class="c-error">${ico("alerta", 14)} Sin correo</span>`], ["Activo", (d) => act(d.Activo)]],
      form: (d = {}) => `<div class="rejilla-2">
        <label class="campo"><span>Código <i>*</i></span><input name="Codigo" value="${esc(d.Codigo)}"></label>
        <label class="campo"><span>Tipo</span><select name="Tipo">${opc(ESQUEMA.catalogos.TipoDeposito.map((t) => [t, t]), d.Tipo || "Depósito")}</select></label>
        <label class="campo span-2"><span>Nombre <i>*</i></span><input name="Title" value="${esc(d.Title)}"></label>
        <label class="campo span-2"><span>Correos de notificación</span><textarea name="Correos" rows="2" placeholder="correo1@…; correo2@…">${esc(d.Correos)}</textarea><small>Uno o varios separados por punto y coma. Sin correo, el lugar solo admite «Solo registro». Tipo «Zona franca» exige FMM.</small></label>
        <label class="check"><input type="checkbox" name="Activo" ${d.Activo !== false ? "checked" : ""}> Activo</label></div>`,
      leer: (f) => ({ Codigo: f.Codigo.value.trim().toUpperCase(), Title: f.Title.value.trim(), Tipo: f.Tipo.value, Correos: f.Correos.value.trim(), Activo: f.Activo.checked }),
    },
    dependencias: {
      titulo: "Divisiones", lista: "BQ_Dependencias", orden: (a, b) => a.Title.localeCompare(b.Title),
      columnas: [["Código", (d) => `<code>${esc(d.Codigo)}</code>`], ["Nombre", (d) => `<b>${esc(d.Title)}</b>`], ["Correo", (d) => esc(d.Correo || "—")], ["GIT internos", (d) => Reglas.gruposDe(d.Codigo).map(esc).join("<br>") || "—"], ["Activo", (d) => act(d.Activo)]],
      form: (d = {}) => `<div class="rejilla-2">
        <label class="campo"><span>Código <i>*</i></span><input name="Codigo" value="${esc(d.Codigo)}"></label>
        <label class="campo"><span>Correo <i>*</i></span><input name="Correo" value="${esc(d.Correo)}"><small>Recibe copia de sus bloqueos, las solicitudes del Director y los avisos de coordinación.</small></label>
        <label class="campo span-2"><span>Nombre <i>*</i></span><input name="Title" value="${esc(d.Title)}"></label>
        <label class="campo span-2"><span>GIT internos</span><textarea name="Grupos" rows="2" placeholder="GIT Importaciones; GIT Registro y Control">${esc(d.Grupos)}</textarea><small>Separados por punto y coma. Solo informativos para quien consulta: no se envían a los lugares.</small></label>
        <label class="check"><input type="checkbox" name="Activo" ${d.Activo !== false ? "checked" : ""}> Activo</label></div>`,
      leer: (f) => ({ Codigo: f.Codigo.value.trim().toUpperCase(), Title: f.Title.value.trim(), Correo: f.Correo.value.trim(), Grupos: f.Grupos.value.split(";").map((g) => g.trim()).filter(Boolean).join("; "), Activo: f.Activo.checked }),
    },
    parametros: {
      titulo: "Parámetros", lista: "BQ_Parametros", orden: (a, b) => a.Title.localeCompare(b.Title), sinNuevo: true,
      columnas: [["Clave", (p) => `<code>${esc(p.Title)}</code>`], ["Valor", (p) => `<b>${esc(p.Valor)}</b>`]],
      form: (p = {}) => `<label class="campo"><span>${esc(p.Title)}</span><input name="Valor" value="${esc(p.Valor)}"></label><input type="hidden" name="Title" value="${esc(p.Title)}">`,
      leer: (f) => ({ Title: f.Title.value, Valor: f.Valor.value.trim() }),
    },
  };

  App.vista("admin", (cont, tab) => {
    tab = tab || "usuarios";
    const pest = Object.entries(TABS).map(([k, t]) => `<a href="#/admin/${k}" class="${k === tab ? "activo" : ""}">${t.titulo}</a>`).join("") + `<a href="#/admin/auditoria" class="${tab === "auditoria" ? "activo" : ""}">Auditoría</a>`;
    cont.innerHTML = `${App.cabecera("Administración", "Catálogos que usa la app. Los cambios quedan en la auditoría.",
      `<button class="btn" id="reset">${ico("reintentar")} Restablecer datos de ejemplo</button>`)}
      <nav class="pestanas">${pest}</nav><section class="tarjeta" id="panel"></section>`;
    cont.querySelector("#reset").onclick = async () => {
      const r = await UI.modal({ titulo: "Restablecer datos", cuerpo: "<p>Se borran todos los datos del prototipo y se cargan de nuevo los de ejemplo.</p>", acciones: [{ texto: "Cancelar", valor: null }, { texto: "Restablecer", tipo: "peligro", valor: "ok" }] });
      if (r.valor) { const yo = Reglas.sesion.Correo; Semilla.cargar(); Reglas.iniciarSesion(yo); UI.toast("Datos restablecidos."); App.render(); }
    };
    const panel = cont.querySelector("#panel");
    if (tab === "auditoria") {
      const h = Datos.todos("BQ_Historial").sort((a, b) => b.Fecha.localeCompare(a.Fecha) || b.ID - a.ID).slice(0, 200);
      panel.innerHTML = `<div class="tabla-cont"><table class="tabla"><thead><tr><th>Fecha</th><th>Acción</th><th>Radicado</th><th>Usuario</th><th>Detalle</th></tr></thead><tbody>
        ${h.map((x) => `<tr><td>${fFechaHora(x.Fecha)}</td><td><b>${esc(x.Title)}</b></td><td>${x.CasoId ? `<a href="#/caso/${x.CasoId}">${esc(x.Radicado)}</a>` : "—"}</td><td>${esc(Reglas.nombreDe(x.UsuarioCorreo))}</td><td>${esc(x.Detalle)}</td></tr>`).join("")}</tbody></table></div>`;
      return;
    }
    const T = TABS[tab];
    if (!T) { panel.innerHTML = UI.vacio("buscar", "Sección no encontrada"); return; }
    const filas = Datos.todos(T.lista).sort(T.orden);
    panel.innerHTML = `<div class="tarjeta-cab"><h2>${T.titulo} (${filas.length})</h2>${T.sinNuevo ? "" : `<button class="btn btn-primario" id="nuevo">${ico("nuevo")} Agregar</button>`}</div>
      <div class="tabla-cont"><table class="tabla clicable"><thead><tr>${T.columnas.map((c) => `<th>${c[0]}</th>`).join("")}<th></th></tr></thead>
      <tbody>${filas.map((f) => `<tr data-id="${f.ID}">${T.columnas.map((c) => `<td>${c[1](f)}</td>`).join("")}<td><button class="btn-icono" aria-label="Editar">${ico("ajustes", 16)}</button></td></tr>`).join("")}</tbody></table></div>`;
    const editar = (fila) => UI.modal({
      titulo: fila ? `Editar · ${fila.Title}` : `Agregar · ${T.titulo}`, ancho: 620, cuerpo: T.form(fila || undefined),
      acciones: [{ texto: "Cancelar", valor: null }, { texto: "Guardar", tipo: "primario", valor: "ok", antes: (f) => Reglas.guardarCatalogo(T.lista, fila ? fila.ID : null, T.leer(f)) }],
    }).then((r) => { if (r.valor) { UI.toast("Guardado."); App.render(); } });
    panel.querySelectorAll("tr[data-id]").forEach((tr) => tr.onclick = () => editar(Datos.porId(T.lista, tr.dataset.id)));
    const n = panel.querySelector("#nuevo"); if (n) n.onclick = () => editar(null);
  });
})();
