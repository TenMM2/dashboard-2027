"use strict";

// Valores iniciales. Las metas se cambian desde Ajustes, en la página; la rutina, aquí.
// No cambies los "id": con ellos se guardan tus datos.
const METAS = [
  { id: "ingles", nombre: "Inglés", objetivo: 60 },
  { id: "certificaciones", nombre: "Certificaciones", objetivo: 60 },
];
const RUTINA = [
  { id: "palabras", nombre: "Repasar 15 palabras de inglés" },
  { id: "ofertas", nombre: "Revisar ofertas de empleo" },
  { id: "caminar", nombre: "Caminar 20 minutos" },
];

// Reparto de los 100 puntos del día
const PUNTOS_METAS = 70;
const PUNTOS_RUTINA = 30;

// Meta del año, en horas. También se cambia desde Ajustes.
const ANIO = "2027";
const HORAS_ANUALES = 300;

const CLAVE = "dashboard-2027";
const MINUTOS_DIA = 24 * 60;
const $ = (selector) => document.querySelector(selector);

let diaElegido = null; // null = hoy, aunque pase la medianoche con la página abierta

// --- Fechas

// Fecha local. toISOString() usa la hora UTC y en España cambiaría de día más tarde.
function aTexto(d) {
  const dos = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

function aFecha(texto) {
  const [a, m, d] = texto.split("-").map(Number);
  return new Date(a, m - 1, d);
}

const hoy = () => aTexto(new Date());
const diaVisto = () => diaElegido ?? hoy();

function ayer() {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() - 1);
  return aTexto(fecha);
}

function moverDia(dias) {
  const fecha = aFecha(diaVisto());
  fecha.setDate(fecha.getDate() + dias);
  const nuevo = aTexto(fecha);
  diaElegido = nuevo >= hoy() ? null : nuevo;
  pintar();
}

// --- Datos
// {
//   "2027-01-01": { minutos: { ingles: 30 }, hechas: ["caminar"], objetivos: { ingles: 60 } },
//   ajustes: { ingles: { nombre: "Inglés", objetivo: 60 } },
//   anual: { horas: 300 }
// }
// Cada día recuerda sus objetivos: cambiar una meta no altera la puntuación de días pasados.

const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

const leerDatos = () => JSON.parse(localStorage.getItem(CLAVE)) ?? {};
const guardarDatos = (datos) => localStorage.setItem(CLAVE, JSON.stringify(datos));
const leerMetas = (datos) => METAS.map((meta) => ({ ...meta, ...datos.ajustes?.[meta.id] }));
const objetivosDe = (metas) => Object.fromEntries(metas.map((m) => [m.id, m.objetivo]));

function leerDia(datos, fecha) {
  const dia = datos[fecha] ?? { minutos: {}, hechas: [] };
  dia.objetivos ??= objetivosDe(leerMetas(datos));
  return dia;
}

// Lee, cambia y guarda siempre juntos, para no pisar lo apuntado en otra pestaña.
function cambiarDatos(cambio) {
  try {
    const datos = leerDatos();
    cambio(datos);
    guardarDatos(datos);
  } catch {
    avisar("No se ha podido guardar el último cambio.");
    return;
  }
  pintar();
}

function cambiarDia(cambio) {
  cambiarDatos((datos) => {
    const dia = leerDia(datos, diaVisto());
    cambio(dia);
    datos[diaVisto()] = dia;
  });
  $("#estado").textContent = $("#faltan").textContent; // para lectores de pantalla
}

const leerHoras = (datos) => datos.anual?.horas ?? HORAS_ANUALES;

function minutosDelAnio(datos) {
  let total = 0;
  for (const [fecha, dia] of Object.entries(datos)) {
    if (!ES_FECHA.test(fecha) || !fecha.startsWith(ANIO)) continue;
    for (const { id } of METAS) total += dia.minutos[id] ?? 0;
  }
  return total;
}

function cambiarMetas(ajustes, horas) {
  cambiarDatos((datos) => {
    for (const fecha of Object.keys(datos).filter((c) => ES_FECHA.test(c))) {
      datos[fecha] = leerDia(datos, fecha); // fija el objetivo anterior en los días de la Fase 1
    }
    datos.ajustes = ajustes;
    datos.anual = { horas };
    if (datos[hoy()]) datos[hoy()].objetivos = objetivosDe(leerMetas(datos));
  });
}

function calcularPuntos(dia) {
  const avance = METAS.reduce((suma, { id }) =>
    suma + Math.min(1, (dia.minutos[id] ?? 0) / dia.objetivos[id]), 0) / METAS.length;
  const hechas = RUTINA.filter((tarea) => dia.hechas.includes(tarea.id)).length / RUTINA.length;
  // Hacia abajo, para que 100 signifique "todo hecho". El margen evita errores de decimales.
  return Math.floor(avance * PUNTOS_METAS + hechas * PUNTOS_RUTINA + 1e-9);
}

// --- Copia de seguridad

const esObjeto = (x) => typeof x === "object" && x !== null && !Array.isArray(x);
const esNumero = (x, min) => Number.isInteger(x) && x >= min && x <= MINUTOS_DIA;

function esCopiaValida(datos) {
  return esObjeto(datos) && Object.entries(datos).every(([clave, valor]) => {
    if (!esObjeto(valor)) return false;
    if (clave === "anual") return Number.isInteger(valor.horas) && valor.horas >= 1 && valor.horas <= 8760;
    if (clave === "ajustes") {
      return Object.values(valor).every((m) =>
        esObjeto(m) && typeof m.nombre === "string" && esNumero(m.objetivo, 1));
    }
    return ES_FECHA.test(clave)
      && esObjeto(valor.minutos) && Object.values(valor.minutos).every((n) => esNumero(n, 0))
      && Array.isArray(valor.hechas)
      && (valor.objetivos === undefined || (esObjeto(valor.objetivos)
        && METAS.every((meta) => esNumero(valor.objetivos[meta.id], 1))));
  });
}

const contarDias = (datos) => Object.keys(datos).filter((c) => ES_FECHA.test(c)).length;

function exportar() {
  let datos;
  try {
    datos = leerDatos();
  } catch {
    cerrarYAvisar("No se pueden leer los datos guardados, así que no hay copia que exportar.");
    return;
  }
  const copia = { app: CLAVE, version: 1, datos };
  const url = URL.createObjectURL(new Blob([JSON.stringify(copia, null, 2)], { type: "application/json" }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = `${CLAVE}-copia-${hoy()}.json`;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importar(archivo) {
  let copia;
  try {
    copia = JSON.parse(await archivo.text());
  } catch {
    copia = null;
  }
  if (copia?.app !== CLAVE || copia.version !== 1 || !esCopiaValida(copia.datos)) {
    cerrarYAvisar("Ese archivo no es una copia válida. Tus datos no han cambiado.");
    return;
  }
  const dias = contarDias(copia.datos);
  if (!confirm(`La copia tiene ${dias} día(s) apuntados y sustituirá todo lo que hay ahora. ¿Continuar?`)) return;
  try {
    guardarDatos(copia.datos);
  } catch {
    cerrarYAvisar("No se ha podido guardar la copia en este navegador.");
    return;
  }
  cerrarYAvisar(`Copia recuperada: ${dias} día(s).`);
}

function borrarTodo() {
  if (!confirm("Se borrarán todos los días y tus metas. Sin una copia no se pueden recuperar. ¿Borrar todo?")) return;
  localStorage.removeItem(CLAVE);
  cerrarYAvisar("Datos borrados.");
}

// --- Pantalla

function avisar(texto) {
  $("#aviso").textContent = texto;
  $("#aviso").hidden = !texto;
}

// Hace correr un número desde el que se ve hasta el nuevo.
const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)");
const carreras = new WeakMap();

function correr(elemento, hasta, formato = Math.round) {
  const anterior = carreras.get(elemento);
  if (anterior?.hasta === hasta) return;
  cancelAnimationFrame(anterior?.cuadro);
  const desde = anterior?.visto ?? 0;
  const carrera = { hasta, visto: hasta };
  carreras.set(elemento, carrera);
  if (sinMovimiento.matches || desde === hasta) {
    elemento.textContent = formato(hasta);
    return;
  }
  carrera.visto = desde;
  let inicio;
  const paso = (ahora) => {
    inicio ??= ahora;
    const t = Math.min(1, (ahora - inicio) / 600);
    carrera.visto = desde + (hasta - desde) * (1 - (1 - t) ** 3);
    elemento.textContent = formato(carrera.visto);
    if (t < 1) carrera.cuadro = requestAnimationFrame(paso);
  };
  carrera.cuadro = requestAnimationFrame(paso);
}

function cerrarYAvisar(texto) {
  $("#ajustes").close();
  diaElegido = null;
  pintar();
  avisar(texto);
}

function crearPantalla() {
  for (const meta of METAS) {
    const tarjeta = $("#plantilla-meta").content.cloneNode(true).querySelector("article");
    tarjeta.id = `meta-${meta.id}`;
    const objeto = $(`#objeto-${meta.id}`);
    if (objeto) tarjeta.prepend(objeto.content.cloneNode(true));
    for (const boton of tarjeta.querySelectorAll("button")) {
      const suma = Number(boton.dataset.minutos);
      boton.addEventListener("click", () => cambiarDia((dia) => {
        const total = (dia.minutos[meta.id] ?? 0) + suma;
        dia.minutos[meta.id] = Math.min(MINUTOS_DIA, Math.max(0, total));
      }));
    }
    $("#metas").append(tarjeta);

    const campos = $("#plantilla-campos").content.cloneNode(true).querySelector("fieldset");
    campos.id = `campos-${meta.id}`;
    $("#campos-metas").append(campos);
  }

  for (const tarea of RUTINA) {
    const casilla = document.createElement("input");
    casilla.type = "checkbox";
    casilla.id = `tarea-${tarea.id}`;
    casilla.addEventListener("change", () => {
      const marcada = casilla.checked;
      cambiarDia((dia) => {
        dia.hechas = dia.hechas.filter((id) => id !== tarea.id);
        if (marcada) dia.hechas.push(tarea.id);
      });
    });
    const etiqueta = document.createElement("label");
    etiqueta.append(casilla, tarea.nombre);
    $("#rutina").append(etiqueta);
  }

  for (let i = 0; i < 7; i++) {
    const barra = document.createElement("button");
    barra.type = "button";
    barra.append(...["valor", "barra", "dia"].map((clase) => {
      const parte = document.createElement("span");
      parte.className = clase;
      return parte;
    }));
    barra.addEventListener("click", () => {
      diaElegido = barra.dataset.fecha === hoy() ? null : barra.dataset.fecha;
      pintar();
    });
    $("#barras").append(barra);
  }
}

// Siete días que acaban hoy o, si el día elegido es más antiguo, en ese día.
function pintarSemana(datos) {
  const inicio = new Date();
  inicio.setDate(inicio.getDate() - 6);
  const reciente = diaVisto() >= aTexto(inicio);
  const fin = reciente ? hoy() : diaVisto();
  const corta = { day: "numeric", month: "long" };
  $("#titulo-semana").textContent = reciente ? "Últimos 7 días"
    : `7 días hasta el ${aFecha(fin).toLocaleDateString("es-ES", corta)}`;

  [...$("#barras").children].forEach((barra, i) => {
    const fecha = aFecha(fin);
    fecha.setDate(fecha.getDate() - 6 + i);
    const clave = aTexto(fecha);
    const puntos = calcularPuntos(leerDia(datos, clave));
    barra.dataset.fecha = clave;
    barra.ariaCurrent = clave === diaVisto() ? "date" : null;
    barra.ariaLabel = `${fecha.toLocaleDateString("es-ES", { weekday: "long", ...corta })}: ${puntos} puntos`;
    barra.style.setProperty("--valor", puntos);
    correr(barra.querySelector(".valor"), puntos);
    barra.querySelector(".dia").textContent = fecha.getDate();
  });
}

function pintarCima(datos) {
  const minutos = minutosDelAnio(datos);
  const horas = leerHoras(datos);
  // Hacia abajo: 100 % solo cuando la meta está cumplida de verdad
  const avance = Math.min(100, Math.floor(minutos / (horas * 60) * 1000 + 1e-9) / 10);
  correr($("#cima output"), avance, (n) => n.toLocaleString("es-ES", { maximumFractionDigits: 1 }));
  $("#cima svg").style.setProperty("--avance", Math.min(100, minutos / (horas * 60) * 100));
  $("#cima").classList.toggle("completa", avance === 100);
  const hechas = `${Math.floor(minutos / 60)}\u00a0h ${minutos % 60}\u00a0min de ${horas.toLocaleString("es-ES")}\u00a0h`;
  $("#horas").textContent = avance === 100 ? `¡Has llegado a la cima! ${hechas}` : hechas;
}

function pintar() {
  const esHoy = diaVisto() === hoy();
  const fecha = aFecha(diaVisto()).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  $("#fecha").textContent = esHoy ? `Hoy, ${fecha}` : fecha;
  $("#dia-siguiente").disabled = esHoy;
  $("#ir-a-hoy").ariaCurrent = esHoy ? "true" : null;
  $("#ir-a-ayer").ariaCurrent = diaVisto() === ayer() ? "true" : null;

  let dia, metas;
  try {
    const datos = leerDatos();
    dia = leerDia(datos, diaVisto());
    metas = leerMetas(datos);
    pintarSemana(datos);
    pintarCima(datos);
  } catch {
    avisar("No se pueden leer los datos guardados. Puedes recuperar una copia desde Ajustes.");
    return;
  }
  avisar("");

  const puntos = calcularPuntos(dia);
  const anillo = $("#puntos progress");
  anillo.value = puntos;
  correr($("#puntos output"), puntos, (n) => {
    anillo.style.setProperty("--valor", n); // el anillo avanza a la vez que el número
    return Math.round(n);
  });
  $("#faltan").textContent = puntos === 100 ? "¡Día completo!"
    : `${esHoy ? "Te faltan" : "Faltaron"} ${100 - puntos} puntos`;

  for (const meta of metas) {
    const minutos = dia.minutos[meta.id] ?? 0;
    const objetivo = dia.objetivos[meta.id];
    const tarjeta = $(`#meta-${meta.id}`);
    tarjeta.querySelector("h3").textContent = meta.nombre;
    correr(tarjeta.querySelector("output"), minutos);
    tarjeta.style.setProperty("--lleno", Math.min(1, minutos / objetivo));
    tarjeta.classList.toggle("completa", minutos >= objetivo);
    tarjeta.querySelector(".objetivo").textContent = `/ ${objetivo} min`;
    const barra = tarjeta.querySelector("progress");
    barra.max = objetivo;
    barra.value = Math.min(minutos, objetivo);
    barra.setAttribute("aria-label", `Progreso de ${meta.nombre}`);
    for (const boton of tarjeta.querySelectorAll("button")) {
      boton.setAttribute("aria-label", `${boton.textContent}, ${meta.nombre}`);
    }
  }
  for (const tarea of RUTINA) {
    $(`#tarea-${tarea.id}`).checked = dia.hechas.includes(tarea.id);
  }
}

function abrirAjustes() {
  let metas = METAS;
  let horas = HORAS_ANUALES;
  try {
    const datos = leerDatos();
    metas = leerMetas(datos);
    horas = leerHoras(datos);
  } catch { /* datos dañados: se abre igual para poder importar una copia */ }
  for (const meta of metas) {
    const campos = $(`#campos-${meta.id}`);
    campos.querySelector("legend").textContent = meta.nombre;
    campos.querySelector("[type=text]").value = meta.nombre;
    campos.querySelector("[type=number]").value = meta.objetivo;
  }
  $("#horas-anuales").value = horas;
  $("#ajustes").showModal();
}

// --- Arranque

crearPantalla();
pintar();

$("#dia-anterior").addEventListener("click", () => moverDia(-1));
$("#dia-siguiente").addEventListener("click", () => {
  moverDia(1);
  if ($("#dia-siguiente").disabled) $("#dia-anterior").focus(); // no perder el foco del teclado
});
$("#ir-a-hoy").addEventListener("click", () => {
  diaElegido = null;
  pintar();
});
$("#ir-a-ayer").addEventListener("click", () => {
  diaElegido = ayer();
  pintar();
});

// Brillo del menú: sigue al ratón. La pastilla se mueve sola con CSS.
$(".menu").addEventListener("pointermove", (evento) => {
  const menu = evento.currentTarget;
  menu.style.setProperty("--raton", `${evento.clientX - menu.getBoundingClientRect().left}px`);
});

$("#abrir-ajustes").addEventListener("click", abrirAjustes);
$("#cerrar-ajustes").addEventListener("click", () => $("#ajustes").close());
$("#form-metas").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const ajustes = {};
  for (const { id } of METAS) {
    const campos = $(`#campos-${id}`);
    ajustes[id] = {
      nombre: campos.querySelector("[type=text]").value.trim(),
      objetivo: campos.querySelector("[type=number]").valueAsNumber,
    };
  }
  $("#ajustes").close();
  cambiarMetas(ajustes, $("#horas-anuales").valueAsNumber);
});
$("#exportar").addEventListener("click", exportar);
$("#importar").addEventListener("click", () => $("#archivo").click());
$("#archivo").addEventListener("change", async (evento) => {
  const [archivo] = evento.target.files;
  if (archivo) await importar(archivo);
  evento.target.value = ""; // permite elegir el mismo archivo otra vez
});
$("#borrar").addEventListener("click", borrarTodo);

window.addEventListener("storage", pintar); // cambios hechos en otra pestaña
document.addEventListener("visibilitychange", pintar); // al volver, quizá ya es otro día
