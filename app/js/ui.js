/* Utilidades de interfaz: plantillas, íconos, formato, avisos y ventanas modales.
 * Equivalencias Power Apps: toast → Notify(); modal → contenedor con Visible = locMostrarDialogo. */
(function () {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Íconos de trazo (24x24), estilo Fluent.
  const P = {
    inicio: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
    nuevo: "M12 5v14M5 12h14",
    lista: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01",
    buscar: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4.3-4.3",
    traza: "M4 6h6v4H4zM14 14h6v4h-6zM7 10v4a2 2 0 0 0 2 2h5M14 6h6v4h-6zM10 8h4",
    aprobar: "M9 12l2 2 4-4M12 3l7 4v5c0 4.5-3 8-7 9-4-1-7-4.5-7-9V7z",
    correo: "M3 6h18v12H3zM3 7l9 6 9-6",
    subir: "M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
    ajustes: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.1V4a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
    candado: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
    abierto: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 7.5-2",
    usuario: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
    salir: "M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3",
    alerta: "M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
    info: "M12 8h.01M11 12h1v5h1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
    reloj: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
    archivo: "M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5",
    cerrar: "M6 6l12 12M18 6 6 18",
    flecha: "M9 6l6 6-6 6",
    atras: "M15 6l-6 6 6 6",
    check: "M5 12l5 5 9-10",
    enviar: "M4 12 20 4l-6 16-3-7z",
    descargar: "M12 4v12M7 11l5 5 5-5M4 20h16",
    papelera: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
    menu: "M4 6h16M4 12h16M4 18h16",
    reintentar: "M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5",
    edificio: "M4 21V5l8-2v18M12 21V9l8 2v10M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2",
    capas: "M12 3 3 8l9 5 9-5zM3 13l9 5 9-5",
    traslado: "M4 8h13l-3-3M20 16H7l3 3",
    camion: "M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  };
  const ico = (n, t = 18) => `<svg class="ico" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || P.info}"/></svg>`;

  const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  function fFecha(iso) {
    if (!iso) return "—";
    const d = iso.length === 10 ? new Date(iso + "T12:00:00") : new Date(iso);
    return `${String(d.getDate()).padStart(2, "0")} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
  }
  function fFechaHora(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    return `${fFecha(iso)} · ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
  function hace(iso) {
    if (!iso) return "";
    const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (min < 1) return "hace un momento";
    if (min < 60) return `hace ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `hace ${h} h`;
    const d = Math.round(h / 24);
    return d === 1 ? "ayer" : `hace ${d} días`;
  }

  const COLOR = {
    "Bloqueado": "rojo", "Vigente": "rojo", "Desbloqueo temporal": "morado", "Temporal vencido": "naranja",
    "Desbloqueado": "verde", "Cerrado": "verde", "En espera": "ambar", "Trasladado": "azul", "Movilización autorizada": "azul",
  };
  const chip = (txt, extra = "") => `<span class="chip chip-${COLOR[txt] || "gris"} ${extra}">${esc(txt)}</span>`;
  /** Semáforo del plazo (Reglas.semaforo): punto de color + texto. Casos cerrados: «—». */
  const semaforo = (s, corto = false) => s
    ? `<span class="sem sem-${s.color}" title="${s.n} día(s) hábil(es) desde el registro · plazo ${s.plazo}"><i></i>${esc(corto ? s.nombre : s.texto)}</span>`
    : `<span class="sem sem-gris"><i></i>—</span>`;
  /** BL / FMM tal como se digitaron: se respetan espacios internos y finales (white-space: pre-wrap). */
  const docTxt = (t) => `<span class="doc">${esc(t)}</span>`;
  const iniciales = (n) => String(n || "?").split(/\s+/).map((p) => p.replace(/[^\p{L}]/gu, "")).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";

  function toast(msg, tipo = "ok") {
    let cont = document.getElementById("toasts");
    if (!cont) { cont = document.createElement("div"); cont.id = "toasts"; cont.setAttribute("role", "status"); document.body.appendChild(cont); }
    const t = document.createElement("div");
    t.className = `toast toast-${tipo}`;
    t.innerHTML = `${ico(tipo === "ok" ? "check" : tipo === "error" ? "alerta" : "info")}<span>${msg}</span>`;
    cont.appendChild(t);
    setTimeout(() => { t.classList.add("sale"); setTimeout(() => t.remove(), 300); }, 4200);
  }

  /** Ventana modal. acciones: [{texto, tipo:'primario'|'peligro'|'', valor}] → Promise<{valor, form}> */
  function modal({ titulo, cuerpo, acciones = [{ texto: "Cerrar", valor: null }], ancho = 560, alAbrir }) {
    return new Promise((resolve) => {
      const fondo = document.createElement("div");
      fondo.className = "modal-fondo";
      fondo.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(titulo)}" style="max-width:${ancho}px">
        <header><h2>${esc(titulo)}</h2><button class="btn-icono" data-cerrar aria-label="Cerrar">${ico("cerrar")}</button></header>
        <form class="modal-cuerpo" novalidate>${cuerpo}<div class="errores" hidden></div></form>
        <footer>${acciones.map((a, i) => `<button type="button" class="btn ${a.tipo ? "btn-" + a.tipo : ""}" data-i="${i}">${a.icono ? ico(a.icono) : ""}${esc(a.texto)}</button>`).join("")}</footer></div>`;
      document.body.appendChild(fondo);
      const form = fondo.querySelector("form");
      const cerrar = (valor) => { fondo.remove(); document.removeEventListener("keydown", tecla); resolve({ valor, form }); };
      const tecla = (e) => { if (e.key === "Escape") cerrar(null); };
      document.addEventListener("keydown", tecla);
      fondo.querySelector("[data-cerrar]").onclick = () => cerrar(null);
      fondo.addEventListener("mousedown", (e) => { if (e.target === fondo) cerrar(null); });
      fondo.addEventListener("click", (e) => { if (e.target.closest('a[href^="#"]')) cerrar(null); });
      fondo.querySelectorAll("footer button").forEach((b) => b.onclick = async () => {
        const a = acciones[Number(b.dataset.i)];
        if (a.antes) {
          try { await a.antes(form); } catch (err) { mostrarErrores(fondo.querySelector(".errores"), err); return; }
        }
        cerrar(a.valor);
      });
      form.onsubmit = (e) => e.preventDefault();
      if (alAbrir) alAbrir(form);
      const f = form.querySelector("input,select,textarea,button");
      if (f) f.focus();
    });
  }

  function mostrarErrores(caja, err) {
    const lista = err && err.errores ? err.errores : [String(err && err.message || err)];
    caja.hidden = false;
    caja.innerHTML = `<div class="aviso aviso-error">${ico("alerta")}<div><b>Revise lo siguiente</b><ul>${lista.map((m) => `<li>${esc(m)}</li>`).join("")}</ul></div></div>`;
    caja.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function vacio(icono, titulo, texto = "") {
    return `<div class="vacio">${ico(icono, 36)}<b>${esc(titulo)}</b>${texto ? `<span>${texto}</span>` : ""}</div>`;
  }

  function descargar(nombre, contenido, tipo = "text/csv;charset=utf-8") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
  }

  window.UI = { esc, ico, fFecha, fFechaHora, hace, chip, semaforo, docTxt, iniciales, toast, modal, mostrarErrores, vacio, descargar };
})();
