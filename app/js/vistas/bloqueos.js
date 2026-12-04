/* Pantallas Bloqueos (scrBloqueos: pantalla principal, con el resumen que antes estaba en Inicio y el semáforo del plazo)
 * y Detalle del caso (scrCaso, que reemplaza a la antigua Trazabilidad: muestra qué otras divisiones tienen el documento). */
(function () {
  const { esc, ico, chip, semaforo, docTxt, fFecha, fFechaHora, hace } = UI;
  const filtros = { texto: "", estado: "", dep: "", depo: "", sem: "", mios: false, compartidos: false };
  const esRadicado = (t) => /^(DSA|MIG)/i.test(t.trim());

  /** Documento para mostrar en tablas: BL y/o FMM tal cual. */
  const celdaDoc = (d) => (Reglas.tiene(d.Title) ? `<b>${docTxt(d.Title)}</b>` : `<span class="doc-vacio">sin BL</span>`) +
    (Reglas.tiene(d.FMM) ? `<small class="bloque">FMM ${docTxt(d.FMM)}</small>` : "");

  // ------------------------------------------------------------------ lista
  function lista(cont, q) {
    const s = Reglas.sesion;
    const mia = Reglas.miDependencia();
    const V = Reglas.VIGENTES;
    if (q) Object.assign(filtros, { texto: q, estado: "", sem: "", compartidos: false });   // búsqueda desde la barra superior
    const deps = Datos.todos("BQ_Dependencias").sort((a, b) => a.Title.localeCompare(b.Title));
    const depos = Datos.todos("BQ_Depositos").sort((a, b) => a.Title.localeCompare(b.Title));
    const compartido = (casoId) => Reglas.docsCaso(casoId).some((d) => V.includes(d.Estado) && Reglas.coincidencias(d).some((o) => o.CasoId !== d.CasoId && o.DependenciaCodigo !== d.DependenciaCodigo && V.includes(o.Estado)));

    // ----- resumen (lo que antes era la pantalla Inicio)
    const misCasos = Datos.filtrar("BQ_Casos", (c) => c.Estado === "Vigente" && (!mia || c.DependenciaCodigo === mia));
    const cuenta = { verde: 0, amarillo: 0, rojo: 0 };
    misCasos.forEach((c) => cuenta[Reglas.semaforo(c).color]++);
    const nComp = misCasos.filter((c) => compartido(c.ID)).length;
    const misDocs = Datos.filtrar("BQ_Documentos", (d) => !mia || d.DependenciaCodigo === mia);
    const activos = misDocs.filter((d) => V.includes(d.Estado));
    // otras divisiones ya desbloquearon y esperan el MÍO para avisar al depósito
    const meEsperan = activos.flatMap((d) => Reglas.coincidencias(d).filter((o) => o.EsperaOtrasDependencias && o.DepositoCodigo === d.DepositoCodigo && o.CasoId !== d.CasoId).map((o) => ({ d, o })));
    const vencidos = misDocs.filter((d) => Reglas.estadoEfectivo(d) === "Temporal vencido");
    const plazo = Number(Reglas.param("PlazoDiasHabiles") || 5);
    const hora = new Date().getHours();
    const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
    const kpiSem = (color, n, t, sub) => `<button type="button" class="kpi kpi-sem sem-${color} ${filtros.sem === color ? "activo" : ""}" data-sem="${color}" aria-pressed="${filtros.sem === color}"><i></i><div><b>${n}</b><span>${t}</span><small>${sub}</small></div></button>`;

    cont.innerHTML = `
      ${App.cabecera(`${saludo}, ${esc(s.Title.split(" ")[0])}`, mia ? `Casos de <b>${esc(Reglas.dependencia(mia).Title)}</b>. Los de otras divisiones se ven desde el detalle cuando comparten un documento con los suyos.`
        : "Casos de todas las divisiones. Busque por radicado, BL, FMM, razón social o NIT (por el inicio del texto, como en Power Apps).",
        (Reglas.puede("registrar") ? `<a class="btn btn-primario" href="#/nuevo">${ico("nuevo")} Nuevo bloqueo</a>` : "") +
        (Reglas.puede("masiva") ? `<a class="btn" href="#/masiva">${ico("capas")} Carga masiva</a>` : ""))}
      <section class="kpis">
        ${kpiSem("rojo", cuenta.rojo, "Vencidos", `más de ${plazo} días hábiles`)}
        ${kpiSem("amarillo", cuenta.amarillo, "Por vencer", `día ${plazo - 1} o ${plazo}`)}
        ${kpiSem("verde", cuenta.verde, "En tiempo", `hasta el día ${plazo - 2}`)}
        <button type="button" class="kpi kpi-azul ${filtros.compartidos ? "activo" : ""}" id="k-comp" aria-pressed="${filtros.compartidos}">${ico("traza", 22)}<div><b>${nComp}</b><span>Con otras divisiones</span><small>vigentes que comparten documento</small></div></button>
      </section>
      <p class="leyenda-sem">${ico("reloj", 14)}<span>Semáforo de los casos vigentes: plazo de <b>${plazo} días hábiles</b> desde el registro (sin sábados, domingos ni festivos). Pulse un recuadro para filtrar.</span></p>
      ${meEsperan.length || vencidos.length ? `<section class="alertas">
        ${meEsperan.map(({ d, o }) => `<div class="aviso aviso-alerta">${ico("traza")}<div><b>${esc(o.DependenciaNombre)}</b> ya desbloqueó ${docTxt(Reglas.etiqueta(d))} en ${esc(d.DepositoNombre)}. <b>Falta el desbloqueo de ${esc(d.DependenciaNombre)}</b> (${esc(d.Radicado)}) para avisar al depósito.</div><a class="btn btn-sm" href="#/caso/${d.CasoId}">Revisar</a></div>`).join("")}
        ${vencidos.map((d) => `<div class="aviso aviso-alerta">${ico("reloj")}<div>El desbloqueo temporal de ${docTxt(Reglas.etiqueta(d))} (${esc(d.Radicado)}) venció el ${UI.fFecha(d.DesbloqueoTemporalHasta)}. Restablezca el bloqueo o desbloquee definitivamente.</div><a class="btn btn-sm" href="#/caso/${d.CasoId}">Revisar</a></div>`).join("")}
      </section>` : ""}
      <div class="filtros tarjeta">
        <label class="campo crece"><span>Buscar</span><input id="f-texto" type="search" value="${esc(filtros.texto)}" placeholder="DSA2026…, MSCU…, FMM, razón social o NIT" spellcheck="false"></label>
        <label class="campo"><span>Estado</span><select id="f-estado"><option value="">Todos</option>${ESQUEMA.catalogos.EstadoCaso.map((e) => `<option ${filtros.estado === e ? "selected" : ""}>${e}</option>`).join("")}</select></label>
        ${mia ? "" : `<label class="campo"><span>División</span><select id="f-dep"><option value="">Todas</option>${deps.map((d) => `<option value="${d.Codigo}" ${filtros.dep === d.Codigo ? "selected" : ""}>${esc(d.Title)}</option>`).join("")}</select></label>`}
        <label class="campo"><span>Lugar</span><select id="f-depo"><option value="">Todos</option>${depos.map((d) => `<option value="${d.Codigo}" ${filtros.depo === d.Codigo ? "selected" : ""}>${esc(d.Title)}</option>`).join("")}</select></label>
        <label class="campo"><span>Semáforo</span><select id="f-sem"><option value="">Todos</option>${[["rojo", "Vencido"], ["amarillo", "Por vencer"], ["verde", "En tiempo"]].map(([v, t]) => `<option value="${v}" ${filtros.sem === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        <div class="pila-check">
          <label class="check"><input type="checkbox" id="f-mios" ${filtros.mios ? "checked" : ""}> Solo los que yo registré</label>
          <label class="check"><input type="checkbox" id="f-comp" ${filtros.compartidos ? "checked" : ""}> Con otras divisiones</label>
        </div>
      </div>
      <section class="tarjeta"><div id="res"></div></section>`;

    const $ = (q) => cont.querySelector(q);
    const dep = () => mia || filtros.dep;
    const semDe = (casoId) => Reglas.semaforo(Datos.porId("BQ_Casos", casoId));
    function casos() {
      const t = filtros.texto.trim();
      return Datos.filtrar("BQ_Casos", (c) =>
        (!t || c.Title.toUpperCase().startsWith(t.toUpperCase())) &&
        (!filtros.estado || c.Estado === filtros.estado) &&
        (!dep() || c.DependenciaCodigo === dep()) &&
        (!filtros.depo || c.DepositoCodigo === filtros.depo) &&
        (!filtros.mios || c.RegistradoPorCorreo === s.Correo))
        .filter((c) => !filtros.sem || (Reglas.semaforo(c) || {}).color === filtros.sem)
        .filter((c) => !filtros.compartidos || compartido(c.ID))
        .sort((a, b) => b.FechaRegistro.localeCompare(a.FechaRegistro));
    }
    /** Búsqueda por BL / FMM / NIT / razón social: se muestra por DOCUMENTO (galería sobre BQ_Documentos), porque en
     *  SharePoint «ID in colIds» no es delegable. Igual que en Power Apps (galDocsBusqueda en scrBloqueos). */
    function documentos() {
      const est = { "Vigente": Reglas.VIGENTES, "Cerrado": ["Desbloqueado", "Trasladado", "Movilización autorizada"] };
      return Reglas.buscarDocumentos(filtros.texto).docs.filter((d) =>
        (!filtros.estado || est[filtros.estado].includes(d.Estado)) &&
        (!dep() || d.DependenciaCodigo === dep()) && (!filtros.depo || d.DepositoCodigo === filtros.depo))
        .filter((d) => !filtros.mios || (Datos.porId("BQ_Casos", d.CasoId) || {}).RegistradoPorCorreo === s.Correo)
        .filter((d) => !filtros.sem || (semDe(d.CasoId) || {}).color === filtros.sem)
        .sort((a, b) => (b.FechaBloqueo || b.Created).localeCompare(a.FechaBloqueo || a.Created));
    }
    function pintar() {
      const t = filtros.texto.trim();
      if (t && !esRadicado(t)) {
        const docs = documentos();
        $("#res").innerHTML = docs.length ? `<div class="tabla-meta">${docs.length} documento(s) para «${esc(t)}» (BL, FMM, NIT o razón social)</div><div class="tabla-cont"><table class="tabla clicable">
          <thead><tr><th>Documento</th><th>Importador</th><th>NIT</th><th>Radicado</th>${mia ? "" : "<th>División · GIT</th>"}<th>Lugar</th><th>Estado</th><th>Semáforo</th></tr></thead>
          <tbody>${docs.map((d) => `<tr data-href="#/caso/${d.CasoId}"><td>${celdaDoc(d)}</td><td>${esc(d.Importador || "—")}</td><td>${esc(d.NIT || "—")}</td>
            <td class="nowrap"><a href="#/caso/${d.CasoId}">${esc(d.Radicado)}</a></td>${mia ? "" : `<td>${esc(Reglas.divGit(d))}</td>`}<td>${esc(d.DepositoNombre)}</td><td>${chip(Reglas.estadoEfectivo(d))}</td><td>${semaforo(semDe(d.CasoId))}</td></tr>`).join("")}</tbody></table></div>`
          : UI.vacio("buscar", "No hay documentos con esos filtros", mia ? "Solo se buscan los documentos de su división. Si otra división también lo bloqueó, lo verá en el detalle de su caso." : "La búsqueda es por el inicio del BL, FMM, NIT o razón social.");
      } else {
        const lista = casos();
        $("#res").innerHTML = lista.length ? `<div class="tabla-meta">${lista.length} caso(s)</div><div class="tabla-cont"><table class="tabla clicable">
          <thead><tr><th>Radicado</th><th>Registro</th><th>Semáforo</th>${mia ? "" : "<th>División · GIT</th>"}<th>Lugar</th><th>Documentos</th><th>Comunicación</th><th>Estado</th></tr></thead>
          <tbody>${lista.map((c) => `<tr data-href="#/caso/${c.ID}">
            <td class="nowrap"><a href="#/caso/${c.ID}"><b>${esc(c.Title)}</b></a>${c.Origen !== "Registro" ? `<small class="bloque">${esc(c.Origen)}</small>` : ""}</td>
            <td>${fFecha(c.FechaRegistro)}<small class="bloque">${esc(c.RegistradoPorNombre)}</small></td>
            <td>${semaforo(Reglas.semaforo(c))}</td>
            ${mia ? "" : `<td>${esc(Reglas.divGit(c))}</td>`}<td>${esc(c.DepositoNombre)}</td>
            <td><span class="trunc doc" title="${esc(c.ResumenDocumentos)}">${c.CantidadDocumentos > 1 ? `<b>${c.CantidadDocumentos}</b> · ` : ""}${esc(c.ResumenDocumentos)}</span>${compartido(c.ID) ? ` <span class="etq etq-aviso">otras divisiones</span>` : ""}</td>
            <td><small>${c.CorreoDestino ? "Correo" : c.OficioRemision ? "Oficio " + esc(c.OficioRemision) : "Sin correo"}</small></td>
            <td>${chip(c.Estado)}</td></tr>`).join("")}</tbody></table></div>`
          : UI.vacio("buscar", "No hay casos con esos filtros", "Pruebe con menos filtros o busque por el BL o FMM.");
      }
      $("#res").querySelectorAll("tr[data-href]").forEach((tr) => tr.onclick = (e) => { if (!e.target.closest("a")) location.hash = tr.dataset.href; });
      cont.querySelectorAll("[data-sem]").forEach((b) => { const on = filtros.sem === b.dataset.sem; b.classList.toggle("activo", on); b.setAttribute("aria-pressed", on); });
      $("#k-comp").classList.toggle("activo", filtros.compartidos); $("#k-comp").setAttribute("aria-pressed", filtros.compartidos);
    }
    let tm;
    $("#f-texto").oninput = (e) => { filtros.texto = e.target.value; clearTimeout(tm); tm = setTimeout(pintar, 200); };
    $("#f-estado").onchange = (e) => { filtros.estado = e.target.value; pintar(); };
    if ($("#f-dep")) $("#f-dep").onchange = (e) => { filtros.dep = e.target.value; pintar(); };
    $("#f-depo").onchange = (e) => { filtros.depo = e.target.value; pintar(); };
    $("#f-sem").onchange = (e) => { filtros.sem = e.target.value; pintar(); };
    $("#f-mios").onchange = (e) => { filtros.mios = e.target.checked; pintar(); };
    $("#f-comp").onchange = (e) => { filtros.compartidos = e.target.checked; pintar(); };
    // los recuadros del semáforo filtran (y vuelven a quitar el filtro si se pulsan otra vez)
    cont.querySelectorAll("[data-sem]").forEach((b) => b.onclick = () => {
      filtros.sem = filtros.sem === b.dataset.sem ? "" : b.dataset.sem;
      $("#f-sem").value = filtros.sem;
      pintar();
    });
    $("#k-comp").onclick = () => { filtros.compartidos = !filtros.compartidos; $("#f-comp").checked = filtros.compartidos; pintar(); };
    pintar();
  }
  App.vista("bloqueos", lista);
  App.vista("inicio", lista);   // enlaces antiguos a «Inicio» abren la misma pantalla

  // ------------------------------------------------------------------ detalle del caso
  App.vista("caso", (cont, id) => {
    const caso = Datos.porId("BQ_Casos", id);
    if (!caso) { cont.innerHTML = UI.vacio("buscar", "Caso no encontrado", `<a href="#/bloqueos">Volver a Bloqueos</a>`); return; }
    if (!Reglas.puedeVerCaso(caso)) { cont.innerHTML = UI.vacio("candado", "Este caso es de otra dependencia", "Solo se ve cuando comparte algún documento con los bloqueos de su dependencia."); return; }
    const docs = Reglas.docsCaso(caso.ID);
    const hist = Datos.filtrar("BQ_Historial", (h) => h.CasoId === caso.ID).sort((a, b) => b.Fecha.localeCompare(a.Fecha) || b.ID - a.ID);
    const correos = Datos.filtrar("BQ_Correos", (c) => c.CasoId === caso.ID).sort((a, b) => b.Fecha.localeCompare(a.Fecha) || b.ID - a.ID);
    const gestiona = Reglas.puede("gestionar", caso) && caso.Estado === "Vigente";
    const ajeno = Reglas.miDependencia() && caso.DependenciaCodigo !== Reglas.miDependencia();
    const conImp = docs.some((d) => Reglas.tiene(d.Importador) || Reglas.tiene(d.NIT));

    /** Otras divisiones con el mismo documento vigente o «en espera» (en cualquier lugar). Reemplaza a la pantalla Trazabilidad. */
    const otras = (d) => Reglas.coincidencias(d).filter((o) => o.CasoId !== caso.ID && o.DependenciaCodigo !== caso.DependenciaCodigo && (Reglas.VIGENTES.includes(o.Estado) || o.EsperaOtrasDependencias));
    const sem = Reglas.semaforo(caso);
    const verCorreos = Reglas.puede("admin");
    const enlaceCaso = (o) => Reglas.puedeVerCaso(Datos.porId("BQ_Casos", o.CasoId)) ? `<a href="#/caso/${o.CasoId}">${esc(o.Radicado)}</a>` : esc(o.Radicado);
    const estadoDoc = (d) => {
      const ef = Reglas.estadoEfectivo(d);
      let x = chip(ef);
      if (d.Estado === "Desbloqueo temporal") x += `<small class="bloque">hasta ${fFecha(d.DesbloqueoTemporalHasta)}</small>`;
      if (["Desbloqueado", "Trasladado", "Movilización autorizada"].includes(d.Estado)) x += `<small class="bloque">${fFecha(d.FechaDesbloqueo)}</small>`;
      if (d.CasoDestinoId) x += `<small class="bloque">→ <a href="#/caso/${d.CasoDestinoId}">${esc(d.CasoDestinoRadicado)}</a></small>`;
      if (ef === "En espera") x += `<small class="bloque c-aviso">Falta: ${esc(Reglas.retenedores(d).map((o) => o.DependenciaNombre).join(", ") || "—")}</small>`;
      if (d.Estado === "Desbloqueo temporal" && gestiona) x += `<button class="btn-texto btn-sm" data-restablecer="${d.ID}">Restablecer bloqueo</button>`;
      return x;
    };

    cont.innerHTML = `
      <a class="volver" href="#/bloqueos">${ico("atras", 16)} Bloqueos</a>
      ${App.cabecera(`${esc(caso.Title)} ${chip(caso.Estado)}`, `${esc(Reglas.divGit(caso))} → ${esc(caso.DepositoNombre)} · registrado ${fFechaHora(caso.FechaRegistro)} por ${esc(caso.RegistradoPorNombre)}`,
        sem ? `<span class="sem-caso">${semaforo(sem)}<small>Plazo: ${sem.plazo} días hábiles desde el registro</small></span>` : "")}
      ${caso.RegistradoPorRol === "Director" ? `<div class="banda">${ico("enviar", 18)}<div><b>Solicitado por el Director DSA CTG</b> (${esc(caso.RegistradoPorNombre)}) a nombre de ${esc(caso.DependenciaNombre)}, que lo gestiona.</div></div>` : ""}
      ${ajeno ? `<div class="banda">${ico("traza", 18)}<div>Caso de <b>${esc(caso.DependenciaNombre)}</b>. Lo ve porque comparte documentos con su dependencia. Solo lectura.</div></div>` : ""}
      ${caso.CasoOrigenId ? `<div class="banda">${ico(caso.Origen === "Movilización" ? "camion" : "traslado", 18)}<div><b>${esc(caso.Origen)}</b> desde <a href="#/caso/${caso.CasoOrigenId}">${esc(caso.CasoOrigenRadicado)}</a>.</div></div>` : ""}
      <div class="detalle">
        <div class="pila">
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Documentos (${docs.length})</h2></div>
            ${gestiona ? `<div class="acciones-doc mb">
              <button class="btn btn-sm btn-primario" data-acc="total" disabled>${ico("abierto", 16)} Desbloquear</button>
              <button class="btn btn-sm" data-acc="temporal" disabled>${ico("reloj", 16)} Desbloqueo temporal</button>
              <button class="btn btn-sm" data-acc="traslado" disabled>${ico("traslado", 16)} Trasladar competencia</button>
              <button class="btn btn-sm" data-acc="movilizar" disabled>${ico("camion", 16)} Autorizar movilización</button></div>` : ""}
            <div class="tabla-cont"><table class="tabla">
              <thead><tr>${gestiona ? `<th style="width:36px"><input type="checkbox" id="todos" aria-label="Seleccionar todos"></th>` : ""}<th>Documento</th>${conImp ? "<th>Importador</th><th>NIT</th>" : ""}<th>Estado</th><th>Otras divisiones con este documento</th></tr></thead>
              <tbody>${docs.map((d) => {
                const o = otras(d);
                return `<tr>${gestiona ? `<td>${Reglas.VIGENTES.includes(d.Estado) ? `<input type="checkbox" class="sel" value="${d.ID}" aria-label="Seleccionar ${esc(Reglas.etiqueta(d))}">` : ""}</td>` : ""}
                  <td>${celdaDoc(d)}${d.Observacion ? `<small class="bloque">${esc(d.Observacion)}</small>` : ""}</td>
                  ${conImp ? `<td>${esc(d.Importador || "—")}</td><td>${esc(d.NIT || "—")}</td>` : ""}
                  <td>${estadoDoc(d)}</td>
                  <td>${o.length ? `<div class="otras-dep">${o.map((x) => `<span><span class="etq etq-aviso">${esc(Reglas.divGit(x))}</span> ${enlaceCaso(x)} ${chip(Reglas.estadoEfectivo(x), "chip-sm")}${x.DepositoCodigo !== caso.DepositoCodigo ? ` <small>(${esc(x.DepositoNombre)})</small>` : ""}</span>`).join("")}</div>` : "<small>—</small>"}</td></tr>`;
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
              <dt>Comunicación al lugar</dt><dd>${caso.CorreoDestino ? `${ico("correo", 14)} Correo desde el buzón a ${esc(caso.CorreoDestino)}` : `Solo registro${caso.OficioRemision ? ` · oficio <b>${esc(caso.OficioRemision)}</b>` : ""}`}</dd>
              ${caso.OficioRemision && caso.CorreoDestino ? `<dt>Oficio de remisión</dt><dd>${esc(caso.OficioRemision)}</dd>` : ""}
              ${(caso.Adjuntos || []).length ? `<dt>Adjuntos</dt><dd>${caso.Adjuntos.map((a) => `<span class="adj">${ico("archivo", 14)} ${esc(a.nombre)}</span>`).join("")}</dd>` : ""}
              <dt>Origen</dt><dd>${esc(caso.Origen)}${caso.LoteId ? ` · ${esc(caso.LoteId)}` : ""}</dd>
              <dt>Observaciones</dt><dd class="pre">${esc(caso.Observaciones || "—")}</dd>
            </dl>
          </section>
          ${verCorreos ? `<section class="tarjeta">
            <h2>Correos (${correos.length})</h2>
            ${correos.length ? `<ul class="lista-correos">${correos.map((c) => `<li><a href="#/correos/${c.ID}">${ico("correo", 16)}<span><b>${esc(c.Title)}</b><small>${esc(c.Para)} · ${hace(c.Fecha)}</small></span></a></li>`).join("")}</ul>` : `<p class="ayuda">No se han enviado correos para este caso.</p>`}
          </section>` : ""}
        </div>
      </div>`;

    const recargar = () => App.render();
    cont.querySelectorAll("[data-restablecer]").forEach((b) => b.onclick = () => {
      try { Reglas.restablecerBloqueo(Number(b.dataset.restablecer)); UI.toast("Bloqueo restablecido."); recargar(); }
      catch (e) { if (!e.errores) throw e; UI.toast(e.errores.join(" "), "error"); }
    });
    if (!gestiona) return;
    const sel = () => Array.from(cont.querySelectorAll(".sel:checked")).map((x) => Number(x.value));
    const act = () => cont.querySelectorAll("[data-acc]").forEach((b) => (b.disabled = !sel().length));
    cont.querySelectorAll(".sel").forEach((c) => c.onchange = act);
    cont.querySelector("#todos").onchange = (e) => { cont.querySelectorAll(".sel").forEach((c) => (c.checked = e.target.checked)); act(); };
    const opciones = (lista, valor) => lista.map((x) => `<option value="${x.Codigo}" ${x.Codigo === valor ? "selected" : ""}>${esc(x.Title)}${x.Tipo ? ` (${esc(x.Tipo)})` : ""}</option>`).join("");

    const dialogos = {
      total: () => {
        const ret = sel().map((i) => Datos.porId("BQ_Documentos", i)).map((d) => ({ d, r: Reglas.retenedores(d) })).filter((x) => x.r.length);
        return UI.modal({
          titulo: "Desbloquear documentos",
          cuerpo: `<p>${sel().length} documento(s) seleccionados.</p>
            ${ret.length ? `<div class="aviso aviso-alerta">${ico("traza")}<div>${ret.map(({ d, r }) => `<b>${esc(Reglas.etiqueta(d))}</b> sigue bloqueado por ${esc(r.map((o) => o.DependenciaNombre).join(", "))}.`).join("<br>")}
              <br>Para esos documentos <b>no se avisa al lugar</b>: se le informa a esa(s) dependencia(s) que falta su desbloqueo.</div></div>`
              : `<p>Se enviará el correo de desbloqueo al lugar con copia a su dependencia.</p>`}
            <label class="campo"><span>Motivo / soporte <i>*</i></span><textarea name="motivo" rows="3" placeholder="Ej. oficio, resultado de la inspección…"></textarea></label>`,
          acciones: [{ texto: "Cancelar", valor: null }, { texto: "Desbloquear", tipo: "primario", valor: "ok", antes: (f) => { dialogos.res = Reglas.desbloquear(sel(), { tipo: "total", motivo: f.motivo.value }); } }],
        }).then((r) => {
          if (!r.valor) return;
          const x = dialogos.res;
          UI.toast(x.espera.length ? `Desbloqueado. ${x.liberados.length ? x.liberados.length + " notificado(s) al lugar; " : ""}${x.espera.length} en espera de otras dependencias.` : "Desbloqueado y notificado al lugar.");
          recargar();
        });
      },
      temporal: () => UI.modal({
        titulo: "Desbloqueo temporal",
        cuerpo: `<p>${sel().length} documento(s) seleccionados. Se notificará al lugar.</p>
          <label class="campo"><span>Hasta <i>*</i></span><input type="date" name="hasta" min="${Reglas.hoy()}" value="${Reglas.hoy(3)}"></label>
          <label class="campo"><span>Motivo / soporte <i>*</i></span><textarea name="motivo" rows="3"></textarea></label>`,
        acciones: [{ texto: "Cancelar", valor: null }, { texto: "Aplicar desbloqueo temporal", tipo: "primario", valor: "ok", antes: (f) => Reglas.desbloquear(sel(), { tipo: "temporal", hasta: f.hasta.value, motivo: f.motivo.value }) }],
      }).then((r) => { if (r.valor) { UI.toast("Desbloqueo temporal registrado."); recargar(); } }),
      traslado: () => UI.modal({
        titulo: "Trasladar competencia",
        cuerpo: `<p>${sel().length} documento(s) pasan a otra dependencia, que los gestionará desde ahora con un radicado nuevo. <b>El bloqueo sigue vigente</b> y al lugar no se le envía nada.</p>
          <label class="campo"><span>División que asume <i>*</i></span><select name="dep"><option value="">Seleccione…</option>${opciones(Datos.filtrar("BQ_Dependencias", (d) => d.Activo && d.Codigo !== caso.DependenciaCodigo).sort((a, b) => a.Title.localeCompare(b.Title)))}</select></label>
          <label class="campo"><span>Motivo <i>*</i></span><textarea name="motivo" rows="3" placeholder="Ej. se surtió la nacionalización; compete a Acciones de Control."></textarea></label>`,
        acciones: [{ texto: "Cancelar", valor: null }, { texto: "Trasladar", tipo: "primario", valor: "ok", antes: (f) => { dialogos.res = Reglas.trasladarCompetencia(caso.ID, sel(), { DependenciaDestino: f.dep.value, motivo: f.motivo.value }); } }],
      }).then((r) => { if (r.valor) { UI.toast(`Competencia trasladada: ${dialogos.res.Title} · ${dialogos.res.DependenciaNombre}.`); recargar(); } }),
      movilizar: () => {
        const ds = sel().map((i) => Datos.porId("BQ_Documentos", i));
        return UI.modal({
          titulo: "Autorizar movilización", ancho: 640,
          cuerpo: `<p>La mercancía podrá salir de <b>${esc(caso.DepositoNombre)}</b> <b>solo hacia el destino</b> que indique, donde se vuelve a bloquear al llegar.
            Se envía un correo al lugar actual (autoriza la salida) y otro al destino (bloquear al arribo).</p>
            <div class="rejilla-2">
              <label class="campo"><span>Destino <i>*</i></span><select name="destino"><option value="">Seleccione…</option>${opciones(Reglas.depositosActivos().filter((d) => d.Codigo !== caso.DepositoCodigo))}</select></label>
              <label class="campo"><span>Dependencia responsable en destino</span><select name="dep">${opciones(Datos.filtrar("BQ_Dependencias", (d) => d.Activo).sort((a, b) => a.Title.localeCompare(b.Title)), caso.DependenciaCodigo)}</select></label>
            </div>
            <fieldset class="campo"><span>FMM de ingreso <small>(obligatorio si el destino es zona franca)</small></span>
              <div class="lista-fmm">${ds.map((d) => `<span>${docTxt(Reglas.etiqueta(d))}</span><input name="fmm-${d.ID}" value="${esc(d.FMM)}" placeholder="FMM" aria-label="FMM de ${esc(Reglas.etiqueta(d))}" spellcheck="false">`).join("")}</div></fieldset>
            <label class="campo"><span>Motivo / soporte <i>*</i></span><textarea name="motivo" rows="3"></textarea></label>`,
          acciones: [{ texto: "Cancelar", valor: null }, { texto: "Autorizar y notificar", tipo: "primario", valor: "ok", antes: (f) => {
            const FMM = {}; ds.forEach((d) => { FMM[d.ID] = f[`fmm-${d.ID}`].value; });
            dialogos.res = Reglas.autorizarMovilizacion(caso.ID, sel(), { DepositoDestino: f.destino.value, DependenciaDestino: f.dep.value, FMM, motivo: f.motivo.value });
          } }],
        }).then((r) => { if (r.valor) { UI.toast(`Movilización autorizada. Bloqueo al arribo: ${dialogos.res.Title}.`); recargar(); } });
      },
    };
    cont.querySelectorAll("[data-acc]").forEach((b) => b.onclick = () => dialogos[b.dataset.acc]());
  });
})();
