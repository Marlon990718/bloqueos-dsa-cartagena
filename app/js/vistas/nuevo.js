/* Pantalla Nuevo bloqueo (scrNuevo en Power Apps).
 * Un solo formulario en 4 bloques + resumen fijo a la derecha que dice exactamente qué va a pasar al registrar. */
(function () {
  const { esc, ico } = UI;
  const filaVacia = () => ({ BL: "", FMM: "", Importador: "", NIT: "" });

  App.vista("nuevo", (cont) => {
    const s = Reglas.sesion;
    const deps = Reglas.dependenciasPermitidas();
    const depositos = Reglas.depositosActivos();
    const st = {
      DependenciaCodigo: deps.length === 1 ? deps[0].Codigo : "", Grupo: deps.length === 1 ? Reglas.grupoPorDefecto(deps[0].Codigo) : "",
      DepositoCodigo: "", Notificar: true, OficioRemision: "", Adjuntos: [], Observaciones: "",
      Documentos: [filaVacia()], verImportador: false, verFMM: false,
    };
    const tipos = [...new Set(depositos.map((d) => d.Tipo))];
    const aNombreDe = () => st.DependenciaCodigo && s.DependenciaCodigo !== st.DependenciaCodigo; // Director / admin registrando para una división

    cont.innerHTML = `
      ${App.cabecera("Nuevo bloqueo", "La fecha y el radicado se asignan automáticamente al registrar.")}
      <div class="form-2col">
        <form id="f-nuevo" class="pila" novalidate autocomplete="off">
          <section class="tarjeta">
            <div class="paso"><span>1</span><h2>¿Quién bloquea y dónde?</h2></div>
            <div class="rejilla-2">
              <label class="campo"><span>División que ordena el bloqueo <i>*</i></span>
                <select id="dep" ${deps.length === 1 ? "disabled" : ""}>
                  ${deps.length > 1 ? `<option value="">Seleccione…</option>` : ""}
                  ${deps.map((d) => `<option value="${d.Codigo}" ${d.Codigo === st.DependenciaCodigo ? "selected" : ""}>${esc(d.Title)}</option>`).join("")}
                </select>
                ${deps.length === 1 ? `<small>Su división.</small>` : s.Rol === "Director" ? `<small>Como Director DSA CTG puede solicitarlo a nombre de cualquier división; se le notificará para que lo gestione.</small>` : ""}</label>
              <label class="campo" id="campo-git" hidden><span>GIT <span class="opcional">(interno, opcional)</span></span>
                <select id="git"></select><small>Solo informativo dentro de la app: no se envía al lugar.</small></label>
              <label class="campo"><span>Puerto, depósito o zona franca <i>*</i></span>
                <select id="depo"><option value="">Seleccione…</option>
                  ${tipos.map((t) => `<optgroup label="${esc(t)}">${depositos.filter((d) => d.Tipo === t).map((d) => `<option value="${d.Codigo}">${esc(d.Title)} (${esc(d.Codigo)})</option>`).join("")}</optgroup>`).join("")}
                </select>
                <small id="depo-correo">Al elegirlo, la app sabe a qué correo notificar.</small></label>
            </div>
          </section>

          <section class="tarjeta">
            <div class="paso"><span>2</span><h2>Documentos</h2>
              <div class="paso-acc">
                <button type="button" class="btn btn-sm" id="pegar">${ico("archivo", 16)} Pegar varios</button>
                <button type="button" class="btn btn-sm" id="ver-fmm" aria-pressed="false">${ico("nuevo", 16)} FMM</button>
                <button type="button" class="btn btn-sm" id="ver-imp" aria-pressed="false">${ico("nuevo", 16)} Importador y NIT</button>
              </div></div>
            <p class="ayuda" id="ayuda-docs"></p>
            <div class="tabla-cont"><table class="tabla tabla-edicion" id="t-docs"><thead></thead><tbody></tbody></table></div>
            <div class="fila-btn"><button type="button" class="btn btn-texto" id="agregar">${ico("nuevo", 16)} Agregar documento</button>
              <button type="button" class="btn btn-texto" id="copiar-imp" hidden title="Copia el importador y NIT de la primera fila en las filas vacías">Repetir importador</button></div>
          </section>

          <section class="tarjeta">
            <div class="paso"><span>3</span><h2>¿Se envía el correo al lugar?</h2></div>
            <div class="segmentado" role="radiogroup" aria-label="Comunicación al lugar">
              <label><input type="radio" name="modo" value="si" checked><span>${ico("enviar")}<b>Registrar y notificar</b><small>Se envía el correo desde el buzón de bloqueos, con copia a usted y a su dependencia.</small></span></label>
              <label><input type="radio" name="modo" value="no"><span>${ico("archivo")}<b>Solo registro</b><small>La comunicación ya se hizo por fuera de la app. Indique el oficio o adjunte el correo.</small></span></label>
            </div>
            <div id="solo-registro" class="rejilla-2" hidden>
              <label class="campo"><span>Oficio de remisión</span><input id="oficio" placeholder="Ej. 1-48-201-0456"><small>Obligatorio si no adjunta el correo enviado.</small></label>
              <label class="campo"><span>Correo enviado (.msg, .eml o .pdf)</span><input id="adjuntos" type="file" multiple accept=".msg,.eml,.pdf,.png,.jpg"><small id="adj-lista">Opcional si indica el oficio.</small></label>
            </div>
          </section>

          <section class="tarjeta">
            <div class="paso"><span>4</span><h2>Observaciones <span class="opcional">(opcional)</span></h2></div>
            <label class="campo"><span class="sr">Observaciones</span><textarea id="obs" rows="3" placeholder="Motivo del bloqueo u otra información que deba conocer el lugar (va en el correo)."></textarea></label>
          </section>
          <div class="errores" hidden></div>
        </form>

        <aside class="resumen tarjeta" id="resumen" aria-live="polite"></aside>
      </div>`;

    const $ = (sel) => cont.querySelector(sel);
    const tabla = $("#t-docs"), tbody = tabla.querySelector("tbody");
    const zf = () => Reglas.esZonaFranca(st.DepositoCodigo);
    const conFMM = () => zf() || st.verFMM;

    function filaHTML(d, i) {
      const bl = `<td><input data-k="BL" value="${esc(d.BL)}" placeholder="${zf() ? "Opcional" : "Ej. MSCU1234567"}" aria-label="BL fila ${i + 1}" spellcheck="false"><div class="cruce" data-cruce></div></td>`;
      const fmm = conFMM() ? `<td><input data-k="FMM" value="${esc(d.FMM)}" placeholder="${zf() ? "Ej. 2026-001234" : "Opcional"}" aria-label="FMM fila ${i + 1}" spellcheck="false"></td>` : "";
      const imp = st.verImportador ? `<td><input data-k="Importador" value="${esc(d.Importador)}" placeholder="Opcional" aria-label="Razón social fila ${i + 1}"></td>
        <td><input data-k="NIT" value="${esc(d.NIT)}" placeholder="Opcional" inputmode="numeric" aria-label="NIT fila ${i + 1}"></td>` : "";
      return `<tr data-i="${i}">${bl}${fmm}${imp}
        <td><button type="button" class="btn-icono" data-quitar aria-label="Quitar fila ${i + 1}" ${st.Documentos.length === 1 ? "disabled" : ""}>${ico("papelera", 16)}</button></td></tr>`;
    }
    function pintarFilas() {
      const z = zf();
      tabla.querySelector("thead").innerHTML = `<tr><th style="width:34%">BL / documento de transporte ${z ? '<span class="opcional">(opcional)</span>' : "<i>*</i>"}</th>
        ${conFMM() ? `<th style="width:22%">FMM ${z ? "<i>*</i>" : '<span class="opcional">(opcional)</span>'}</th>` : ""}
        ${st.verImportador ? `<th>Razón social del importador</th><th style="width:140px">NIT</th>` : ""}<th style="width:44px"></th></tr>`;
      $("#ayuda-docs").innerHTML = z
        ? `${ico("info", 14)} <b>Zona franca:</b> el <b>FMM</b> es obligatorio y el BL es opcional.`
        : "Uno o varios BL. Se guardan <b>exactamente como los escriba</b> (con guiones o espacios), porque así los conoce el puerto.";
      $("#ver-fmm").hidden = z;
      $("#ver-imp").setAttribute("aria-pressed", st.verImportador);
      $("#ver-imp").innerHTML = `${ico(st.verImportador ? "cerrar" : "nuevo", 16)} Importador y NIT`;
      $("#ver-fmm").innerHTML = `${ico(st.verFMM ? "cerrar" : "nuevo", 16)} FMM`;
      $("#copiar-imp").hidden = !st.verImportador;
      tbody.innerHTML = st.Documentos.map(filaHTML).join("");
      tbody.querySelectorAll("tr").forEach((tr) => cruce(tr));
      resumen();
    }
    function cruce(tr) {
      const i = Number(tr.dataset.i);
      const d = st.Documentos[i];
      const caja = tr.querySelector("[data-cruce]");
      if (!Reglas.tiene(d.BL) && !Reglas.tiene(d.FMM)) { caja.innerHTML = ""; return; }
      const dupLocal = st.Documentos.some((x, j) => j !== i && Reglas.mismoDoc(x, d));
      const c = Reglas.conflictos(d, st.DependenciaCodigo, st.DepositoCodigo);
      caja.innerHTML = [
        dupLocal ? `<span class="c-error">${ico("alerta", 14)} Repetido en este registro</span>` : "",
        ...c.errores.map((m) => `<span class="c-error">${ico("alerta", 14)} ${esc(m)}</span>`),
        ...c.avisos.map((m) => `<span class="c-aviso">${ico("traza", 14)} ${esc(m)}</span>`),
      ].join("");
    }
    let t;
    tbody.addEventListener("input", (e) => {
      const tr = e.target.closest("tr");
      st.Documentos[Number(tr.dataset.i)][e.target.dataset.k] = e.target.value;
      clearTimeout(t);
      t = setTimeout(() => { tbody.querySelectorAll("tr").forEach(cruce); resumen(); }, 200);
    });
    tbody.addEventListener("keydown", (e) => {
      // Enter en la última fila agrega otra (rápido para digitar muchos documentos)
      if (e.key === "Enter") { e.preventDefault(); const tr = e.target.closest("tr"); if (Number(tr.dataset.i) === st.Documentos.length - 1) agregar(); }
    });
    tbody.addEventListener("click", (e) => {
      const b = e.target.closest("[data-quitar]");
      if (!b) return;
      st.Documentos.splice(Number(b.closest("tr").dataset.i), 1);
      pintarFilas();
    });
    function agregar() {
      st.Documentos.push(filaVacia());
      pintarFilas();
      tbody.querySelector("tr:last-child input").focus();
    }
    $("#agregar").onclick = agregar;
    $("#ver-imp").onclick = () => { st.verImportador = !st.verImportador; pintarFilas(); };
    $("#ver-fmm").onclick = () => { st.verFMM = !st.verFMM; pintarFilas(); };
    $("#copiar-imp").onclick = () => {
      const p = st.Documentos[0];
      st.Documentos.forEach((d, i) => { if (i && !d.Importador && !d.NIT) { d.Importador = p.Importador; d.NIT = p.NIT; } });
      pintarFilas();
    };
    $("#pegar").onclick = async () => {
      const r = await UI.modal({
        titulo: "Pegar varios documentos", ancho: 640,
        cuerpo: `<p class="ayuda">Copie desde Excel las columnas <b>BL · FMM · Razón social · NIT</b> (o solo la columna BL) y péguelas aquí.
          También puede escribir los BL separados por saltos de línea. Lo copiado desde Excel se guarda <b>tal cual</b>.</p>
          <textarea name="txt" rows="10" class="mono" placeholder="MSCU1234567&#9;&#9;IMPORTADORA X SAS&#9;900123456&#10;MSCU1234568&#10;MSCU1234569"></textarea>`,
        acciones: [{ texto: "Cancelar", valor: null }, { texto: "Agregar", tipo: "primario", valor: "ok" }],
      });
      if (r.valor !== "ok") return;
      const txt = r.form.txt.value.replace(/\r/g, "");
      const filas = txt.includes("\t") ? txt.split("\n").map((l) => l.split("\t")) : txt.split(/[\n,;]+/).map((x) => [x.trim()]);
      const nuevos = filas.filter((c) => c.some(Reglas.tiene) && !/^(BL|DOCUMENTO)\b/i.test(String(c[0]).trim()))
        .map((c) => ({ BL: Reglas.tal(c[0]), FMM: Reglas.tal(c[1]), Importador: String(c[2] || "").trim(), NIT: String(c[3] || "").trim() }));
      st.Documentos = st.Documentos.filter((d) => d.BL || d.FMM || d.Importador || d.NIT).concat(nuevos);
      if (!st.Documentos.length) st.Documentos.push(filaVacia());
      if (nuevos.some((d) => d.Importador || d.NIT)) st.verImportador = true;
      if (nuevos.some((d) => d.FMM)) st.verFMM = true;
      pintarFilas();
      UI.toast(`${nuevos.length} documento(s) agregados.`);
    };

    function pintarGit() {
      const gs = Reglas.gruposDe(st.DependenciaCodigo);
      $("#campo-git").hidden = !gs.length;
      $("#git").innerHTML = `<option value="">(sin GIT)</option>` + gs.map((g) => `<option ${g === st.Grupo ? "selected" : ""}>${esc(g)}</option>`).join("");
    }
    $("#dep").onchange = (e) => { st.DependenciaCodigo = e.target.value; st.Grupo = Reglas.grupoPorDefecto(st.DependenciaCodigo); pintarGit(); pintarFilas(); };
    $("#git").onchange = (e) => { st.Grupo = e.target.value; resumen(); };
    $("#depo").onchange = (e) => {
      st.DepositoCodigo = e.target.value;
      const d = Reglas.deposito(st.DepositoCodigo);
      const correos = d ? Reglas.correos(d.Correos) : [];
      $("#depo-correo").innerHTML = !d ? "Al elegirlo, la app sabe a qué correo notificar."
        : correos.length ? `${ico("correo", 14)} Se notifica a: <b>${correos.map(esc).join(", ")}</b>`
          : `<span class="c-error">${ico("alerta", 14)} Este lugar no tiene correo configurado: solo podrá usar «Solo registro».</span>`;
      pintarFilas();
    };
    cont.querySelectorAll("input[name=modo]").forEach((r) => r.onchange = () => {
      st.Notificar = cont.querySelector("input[name=modo]:checked").value === "si";
      $("#solo-registro").hidden = st.Notificar;
      resumen();
    });
    $("#oficio").oninput = (e) => { st.OficioRemision = e.target.value; resumen(); };
    $("#adjuntos").onchange = (e) => {
      st.Adjuntos = Array.from(e.target.files).map((f) => ({ nombre: f.name, tamano: f.size }));
      $("#adj-lista").textContent = st.Adjuntos.length ? st.Adjuntos.map((a) => a.nombre).join(", ") : "Opcional si indica el oficio.";
      resumen();
    };
    $("#obs").oninput = (e) => { st.Observaciones = e.target.value; };

    function resumen() {
      const dep = Reglas.dependencia(st.DependenciaCodigo);
      const depo = Reglas.deposito(st.DepositoCodigo);
      const docs = st.Documentos.filter((d) => Reglas.tiene(d.BL) || Reglas.tiene(d.FMM));
      const errores = docs.some((d) => Reglas.conflictos(d, st.DependenciaCodigo, st.DepositoCodigo).errores.length);
      const otras = [...new Set(docs.flatMap((d) => Reglas.conflictos(d, st.DependenciaCodigo, st.DepositoCodigo).otras.map((o) => o.DependenciaNombre)))];
      const para = depo ? Reglas.correos(depo.Correos) : [];
      const n = st.Notificar;
      $("#resumen").innerHTML = `
        <h2>Resumen</h2>
        <dl class="dl">
          <dt>Fecha de registro</dt><dd>${UI.fFecha(Reglas.hoy())} <small>(automática)</small></dd>
          <dt>Radicado</dt><dd><small>Se asigna al registrar: ${esc(Reglas.param("PrefijoRadicado"))}${new Date().getFullYear()}…</small></dd>
          <dt>División</dt><dd>${dep ? esc(dep.Title) : "<i class='falta'>Sin elegir</i>"}${st.Grupo ? `<br><small>${esc(st.Grupo)} (interno)</small>` : ""}</dd>
          <dt>Lugar</dt><dd>${depo ? esc(depo.Title) : "<i class='falta'>Sin elegir</i>"}</dd>
          <dt>Documentos</dt><dd><b>${docs.length}</b></dd>
        </dl>
        ${aNombreDe() && dep ? `<div class="banda">${ico("enviar", 16)}<div><b>Solicitud a nombre de ${esc(dep.Title)}</b><br><small>Se le notifica a ${esc(dep.Correo || "la división")} para que gestione el bloqueo.</small></div></div>` : ""}
        ${otras.length ? `<div class="banda banda-ambar">${ico("traza", 16)}<div><b>Coordinación</b><br><small>Ya lo tiene bloqueado: ${otras.map(esc).join(", ")}. Al registrar se avisa a esa(s) dependencia(s) y a la suya.</small></div></div>` : ""}
        <div class="resumen-correo ${n ? "" : "apagado"}">
          <b>${ico("correo", 16)} ${n ? "Correo que se enviará" : "No se envía correo al lugar"}</b>
          ${n ? `<div><small>De</small> ${esc(Reglas.param("BuzonBloqueos"))}</div>
            <div><small>Para</small> ${para.length ? para.map(esc).join(", ") : "<i class='falta'>—</i>"}</div>
            <div><small>CC</small> ${esc(s.Correo)} (usted)${dep && dep.Correo ? ", " + esc(dep.Correo) : ""}</div>`
            : `<div>${Reglas.tiene(st.OficioRemision) ? `Oficio <b>${esc(st.OficioRemision)}</b>` : st.Adjuntos.length ? `Correo adjunto: ${esc(st.Adjuntos[0].nombre)}` : "<i class='falta'>Falta oficio o correo adjunto</i>"}</div>`}
        </div>
        <button class="btn btn-primario btn-bloque" id="registrar" ${errores ? "disabled" : ""}>${ico(n ? "enviar" : "check")} ${n ? "Registrar y notificar" : "Registrar"}</button>
        ${errores ? `<p class="c-error mt">${ico("alerta", 14)} Hay documentos que su dependencia ya bloqueó en este lugar. Quítelos para continuar.</p>` : ""}`;
      $("#registrar").onclick = registrar;
    }

    function registrar() {
      const caja = $(".errores");
      const antes = Datos.todos("BQ_Correos").length;
      try {
        const caso = Reglas.registrarCaso(st);
        caja.hidden = true;
        const enviados = Datos.todos("BQ_Correos").slice(antes);
        UI.modal({
          titulo: "Bloqueo registrado", ancho: 600,
          cuerpo: `<div class="exito">${ico("check", 40)}<h3>${esc(caso.Title)}</h3>
            <p>${caso.CantidadDocumentos} documento(s) · ${esc(caso.DepositoNombre)}</p>
            <p>${caso.CorreoDestino ? `Se notificó a <b>${esc(caso.CorreoDestino)}</b> con copia a usted.` : "Quedó registrado sin enviar correo al lugar."}</p></div>
            ${enviados.length ? `<ul class="lista-simple">${enviados.map((c) => `<li>${ico("correo", 14)} <b>${esc(c.Tipo)}</b> · ${esc(c.Para)}</li>`).join("")}</ul>` : ""}`,
          acciones: [{ texto: "Registrar otro", valor: "otro" }, ...(enviados.length && Reglas.puede("admin") ? [{ texto: "Ver correos", valor: "correo" }] : []), { texto: "Ver el caso", tipo: "primario", valor: "caso" }],
        }).then((r) => {
          if (r.valor === "caso") App.ir("caso/" + caso.ID);
          else if (r.valor === "correo") App.ir("correos/" + enviados[0].ID);
          else App.render();
        });
      } catch (e) {
        if (!e.errores) throw e;
        UI.mostrarErrores(caja, e);
      }
    }

    pintarGit();
    pintarFilas();
  });
})();
