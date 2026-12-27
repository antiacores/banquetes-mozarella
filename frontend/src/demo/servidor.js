/**
 * API simulada para la demo: responde dentro del navegador, sin servidor ni
 * base de datos. Los cambios viven en memoria y se pierden al recargar.
 *
 * Solo se carga con VITE_MODO_DEMO=true (ver lib/api.js). Imita las reglas de
 * app/routers; si cambia una regla allá, hay que cambiarla también aquí.
 */
import { AxiosError } from "axios";
import { crearDatos, hoy } from "./datos";
import { pdfCotizacion, pdfTrabajadores } from "./pdf";

const db = crearDatos();
const nuevoId = () => db.siguienteId++;
const ACTIVOS = ["cotizacion", "pendiente", "confirmado"];

class ErrorApi extends Error {
  constructor(estado, detalle) {
    super(detalle);
    this.estado = estado;
  }
}

function buscar(lista, campo, id, mensaje) {
  const fila = lista.find(f => f[campo] === Number(id));
  if (!fila) throw new ErrorApi(404, mensaje);
  return fila;
}

function quitar(lista, condicion) {
  for (let i = lista.length - 1; i >= 0; i--) if (condicion(lista[i])) lista.splice(i, 1);
}

const articulo = id => db.articulos.find(a => a.id_articulo === Number(id));
const nombreArticulo = id => articulo(id)?.nombre ?? `#${id}`;
const perfil = () => localStorage.getItem("perfil");

function soloJefe() {
  if (perfil() !== "jefe") throw new ErrorApi(403, "Acceso restringido al administrador");
}

// ── Inventario ───────────────────────────────────────────────

function apartado(idArticulo, excluirEvento) {
  return db.detalles.reduce((suma, d) => {
    const evento = db.eventos.find(e => e.id_evento === d.id_evento);
    const cuenta = d.id_articulo === idArticulo && d.id_evento !== excluirEvento && ACTIVOS.includes(evento?.estado);
    return cuenta ? suma + d.cantidad_asignada : suma;
  }, 0);
}

const disponibleReal = (a, excluirEvento) =>
  Math.max(0, a.cantidad_disponible - apartado(a.id_articulo, excluirEvento));

const conDisponible = a => ({ ...a, cantidad_disponible_real: disponibleReal(a) });

function moverExistencias(idArticulo, cantidad) {
  const a = articulo(idArticulo);
  if (!a) return;
  a.cantidad_total = Math.max(0, a.cantidad_total + cantidad);
  a.cantidad_disponible = Math.max(0, a.cantidad_disponible + cantidad);
}

// ── Respuestas compuestas ────────────────────────────────────

function verRenta(r) {
  const articulos = r.articulos.map(a => ({ ...a, nombre_articulo: nombreArticulo(a.id_articulo) }));
  return { ...r, articulos, total: articulos.reduce((t, a) => t + a.cantidad * a.precio_unitario, 0) };
}

const verBaja = b => ({ ...b, nombre_articulo: nombreArticulo(b.id_articulo) });

const totalesCliente = c => ({
  ...c,
  total_eventos: db.eventos.filter(e => e.id_cliente === c.id_cliente).length,
  total_rentas: db.rentas.filter(r => r.id_cliente === c.id_cliente).length,
});

function verDetalle(d) {
  const a = articulo(d.id_articulo);
  return {
    ...d,
    nombre_articulo: nombreArticulo(d.id_articulo),
    imagen_url: a?.imagen_url ?? null,
    cantidad_disponible_real: a ? disponibleReal(a, d.id_evento) : 0,
    cantidad_disponible_bd: a?.cantidad_disponible ?? 0,
    cantidad_total: a?.cantidad_total ?? 0,
    precio_base: a?.costo_unitario ?? 0,
  };
}

const detallesDe = idEvento => db.detalles.filter(d => d.id_evento === Number(idEvento));

function cajonDe(idEvento) {
  const id = Number(idEvento);
  if (!db.cajon.some(c => c.id_evento === id)) {
    db.plantillaCajon.forEach((nombre, i) => db.cajon.push({
      id_cajon: nuevoId(), id_evento: id, nombre, cantidad: null, modelo_color: null, orden: i + 1, precio: null,
    }));
  }
  return db.cajon.filter(c => c.id_evento === id).sort((a, b) => a.orden - b.orden);
}

function resumen() {
  const activos = db.articulos.filter(a => a.estado === "activo");
  const sumar = (lista, campo) => lista.reduce((t, a) => t + a[campo], 0);
  const mes = hoy().slice(0, 7);
  const usos = {};
  db.detalles.forEach(d => { usos[d.id_articulo] = (usos[d.id_articulo] || 0) + d.cantidad_asignada; });
  return {
    total_inventario: {
      total_piezas: sumar(activos, "cantidad_total"),
      total_disponibles: sumar(activos, "cantidad_disponible"),
      total_articulos_distintos: activos.length,
    },
    eventos_este_mes: db.eventos.filter(e => e.fecha.startsWith(mes)).length,
    articulos_bajo_stock: activos
      .filter(a => a.cantidad_disponible < a.cantidad_minima)
      .map(a => ({ ...a, faltante: a.cantidad_minima - a.cantidad_disponible })),
    top10_articulos: Object.entries(usos)
      .sort((a, b) => b[1] - a[1]).slice(0, 10)
      .map(([id, total]) => ({ id_articulo: Number(id), nombre: nombreArticulo(id), total_asignaciones: total })),
    disponibilidad_por_categoria: db.categorias.map(c => {
      const suyos = activos.filter(a => a.id_categoria === c.id_categoria);
      const total = sumar(suyos, "cantidad_total");
      const disponible = suyos.reduce((t, a) => t + disponibleReal(a), 0);
      return {
        id_categoria: c.id_categoria, categoria: c.nombre, total, disponible,
        porcentaje_disponible: total ? Math.round((disponible / total) * 1000) / 10 : null,
      };
    }).filter(c => c.total > 0).sort((a, b) => a.porcentaje_disponible - b.porcentaje_disponible),
    alertas_disponibilidad: [],
  };
}

function finalizarEvento(id, { devoluciones }) {
  const evento = buscar(db.eventos, "id_evento", id, "Evento no encontrado");
  if (evento.estado === "finalizado") throw new ErrorApi(400, "Este evento ya fue finalizado");
  const bajas = [];
  devoluciones.forEach(item => {
    const d = db.detalles.find(x => x.id_detalle === item.id_detalle);
    if (d) d.cantidad_devuelta = item.cantidad_devuelta;
    const faltan = item.cantidad_asignada - item.cantidad_devuelta;
    if (faltan <= 0) return;
    db.bajas.push({
      id_baja: nuevoId(), id_articulo: item.id_articulo, id_evento: evento.id_evento, cantidad: faltan,
      motivo: item.motivo_baja || "otro", descripcion: item.descripcion_baja || "No devuelto al finalizar evento",
      fecha: hoy(), nombre_trabajador: null, estado_autorizacion: "aprobada", notas_jefe: null,
    });
    moverExistencias(item.id_articulo, -faltan);
    bajas.push({ articulo: nombreArticulo(item.id_articulo), no_devuelto: faltan, motivo: item.motivo_baja || "otro" });
  });
  evento.estado = "finalizado";
  return { mensaje: "Evento finalizado correctamente", bajas_registradas: bajas, total_bajas: bajas.length };
}

function registrarBaja(datos) {
  if (!articulo(datos.id_articulo)) throw new ErrorApi(400, "El artículo no existe");
  const esJefe = perfil() === "jefe";
  if (!esJefe && !datos.nombre_trabajador)
    throw new ErrorApi(400, "El trabajador debe escribir su nombre para registrar una baja");
  const baja = {
    id_baja: nuevoId(), id_evento: null, descripcion: null, ...datos,
    fecha: hoy(), nombre_trabajador: datos.nombre_trabajador || "Visitante",
    estado_autorizacion: esJefe ? "aprobada" : "pendiente", notas_jefe: null,
  };
  db.bajas.push(baja);
  if (esJefe) moverExistencias(baja.id_articulo, -baja.cantidad);
  return {
    id_baja: baja.id_baja, estado_autorizacion: baja.estado_autorizacion,
    mensaje: esJefe ? "Baja registrada y aprobada." : "Baja registrada. Pendiente de autorización del jefe.",
  };
}

function autorizarBaja(id, { accion, notas_jefe }) {
  soloJefe();
  const baja = buscar(db.bajas, "id_baja", id, "Baja no encontrada");
  if (baja.estado_autorizacion !== "pendiente") throw new ErrorApi(400, "Esta baja ya fue procesada");
  baja.estado_autorizacion = accion === "aprobar" ? "aprobada" : "rechazada";
  baja.notas_jefe = notas_jefe ?? null;
  if (accion === "aprobar") moverExistencias(baja.id_articulo, -baja.cantidad);
  return verBaja(baja);
}

function eliminarBaja(id) {
  soloJefe();
  const baja = buscar(db.bajas, "id_baja", id, "Baja no encontrada");
  if (baja.estado_autorizacion === "aprobada") moverExistencias(baja.id_articulo, baja.cantidad);
  quitar(db.bajas, b => b === baja);
}

function filasPdf(tipo, id) {
  if (tipo === "renta") {
    const r = verRenta(buscar(db.rentas, "id_renta", id, "Renta no encontrada"));
    return {
      nombre: r.nombre_cliente, fecha: r.fecha_entrega,
      filas: r.articulos.map(a => ({ nombre: a.nombre_articulo, cantidad: a.cantidad, precio: a.precio_unitario })),
    };
  }
  const e = buscar(db.eventos, "id_evento", id, "Evento no encontrado");
  return {
    nombre: e.nombre_cliente || "Sin nombre", fecha: e.fecha,
    filas: [
      ...detallesDe(id).map(verDetalle).map(d => ({
        nombre: d.nombre_articulo, cantidad: d.cantidad_asignada, precio: d.precio_override ?? d.precio_base,
      })),
      ...db.cajon.filter(c => c.id_evento === Number(id) && c.cantidad > 0)
        .map(c => ({ nombre: c.nombre, cantidad: Number(c.cantidad), precio: Number(c.precio) || 0 })),
    ],
  };
}

function extrasPdf(p) {
  return [["Flete", p.flete], ["Pista", p.pista], ["Carpa", p.carpa], ["Cócteles", p.cocteles],
    ...(p.extras || []).map(e => [e.nombre, e.monto])]
    .filter(([, monto]) => monto > 0)
    .map(([nombre, monto]) => ({ nombre, cantidad: 1, precio: monto }));
}

// ── Rutas: [método, patrón, función(id, cuerpo, parámetros)] ──

const RUTAS = [
  ["post", /^\/auth\/cambiar-password$/, () => { throw new ErrorApi(403, "Esta acción está desactivada en la demo."); }],

  ["get", /^\/dashboard\/resumen$/, () => { soloJefe(); return resumen(); }],
  ["get", /^\/dashboard\/proximos-eventos$/, (_, __, p) => db.eventos
    .filter(e => e.fecha >= hoy() && e.estado !== "cancelado")
    .sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, p.limite ?? 10)],

  ["get", /^\/categorias\/$/, () => [...db.categorias].sort((a, b) => a.nombre.localeCompare(b.nombre))],
  ["post", /^\/categorias\/$/, (_, datos) => {
    if (db.categorias.some(c => c.nombre === datos.nombre)) throw new ErrorApi(400, "Ya existe una categoría con ese nombre");
    const nueva = { id_categoria: nuevoId(), ...datos };
    db.categorias.push(nueva);
    return nueva;
  }],
  ["put", /^\/categorias\/(\d+)$/, (id, datos) => Object.assign(buscar(db.categorias, "id_categoria", id, "Categoría no encontrada"), datos)],
  ["delete", /^\/categorias\/(\d+)$/, id => {
    if (db.articulos.some(a => a.id_categoria === Number(id)))
      throw new ErrorApi(400, "No se puede eliminar: hay artículos en esta categoría. Mueve o elimina los artículos primero.");
    quitar(db.categorias, c => c.id_categoria === Number(id));
  }],

  ["get", /^\/articulos\/$/, (_, __, p) => db.articulos
    .filter(a => (p.id_categoria == null || p.id_categoria === "" || a.id_categoria === Number(p.id_categoria)) && (!p.estado || a.estado === p.estado))
    .sort((a, b) => a.nombre.localeCompare(b.nombre)).map(conDisponible)],
  ["post", /^\/articulos\/$/, (_, datos) => {
    const nuevo = { id_articulo: nuevoId(), estado: "activo", imagen_url: null, observaciones: null, ...datos };
    nuevo.id_categoria = Number(nuevo.id_categoria);
    db.articulos.push(nuevo);
    return conDisponible(nuevo);
  }],
  ["put", /^\/articulos\/(\d+)$/, (id, datos) => {
    const a = Object.assign(buscar(db.articulos, "id_articulo", id, "Artículo no encontrado"), datos);
    a.id_categoria = Number(a.id_categoria);
    return conDisponible(a);
  }],
  ["delete", /^\/articulos\/(\d+)$/, id => {
    if (db.detalles.some(d => d.id_articulo === Number(id)))
      throw new ErrorApi(400, "No se puede eliminar: tiene movimientos en eventos. Cámbialo a 'inactivo'.");
    if (db.bajas.some(b => b.id_articulo === Number(id)))
      throw new ErrorApi(400, "No se puede eliminar: tiene bajas registradas. Cámbialo a 'inactivo'.");
    quitar(db.articulos, a => a.id_articulo === Number(id));
  }],
  // La foto se queda en el navegador del visitante
  ["post", /^\/imagenes\/articulo\/(\d+)$/, (id, form) => {
    const a = buscar(db.articulos, "id_articulo", id, "Artículo no encontrado");
    a.imagen_url = URL.createObjectURL(form.get("archivo"));
    return { imagen_url: a.imagen_url, id_articulo: a.id_articulo };
  }],
  ["delete", /^\/imagenes\/articulo\/(\d+)$/, id => { buscar(db.articulos, "id_articulo", id, "Artículo no encontrado").imagen_url = null; }],

  ["get", /^\/eventos\/$/, (_, __, p) => db.eventos
    .filter(e => !p.estado || e.estado === p.estado).sort((a, b) => a.fecha.localeCompare(b.fecha))],
  ["get", /^\/eventos\/(\d+)$/, id => buscar(db.eventos, "id_evento", id, "Evento no encontrado")],
  ["post", /^\/eventos\/$/, (_, datos) => {
    const nuevo = { id_evento: nuevoId(), id_cliente: null, estado: "cotizacion", ...datos };
    db.eventos.push(nuevo);
    return nuevo;
  }],
  ["put", /^\/eventos\/(\d+)$/, (id, datos) => Object.assign(buscar(db.eventos, "id_evento", id, "Evento no encontrado"), datos)],
  ["delete", /^\/eventos\/(\d+)$/, id => {
    db.bajas.forEach(b => { if (b.id_evento === Number(id)) b.id_evento = null; });
    quitar(db.detalles, d => d.id_evento === Number(id));
    quitar(db.cajon, c => c.id_evento === Number(id));
    quitar(db.eventos, e => e.id_evento === Number(id));
  }],
  ["post", /^\/eventos\/(\d+)\/finalizar$/, finalizarEvento],

  ["get", /^\/detalle-evento\/evento\/(\d+)$/, id => detallesDe(id).map(verDetalle)],
  ["get", /^\/detalle-evento\/evento\/(\d+)\/alertas$/, id => ({
    id_evento: Number(id),
    alertas: detallesDe(id).map(verDetalle)
      .filter(d => d.cantidad_asignada > d.cantidad_disponible_real)
      .map(d => ({
        id_articulo: d.id_articulo, nombre_articulo: d.nombre_articulo, cantidad_solicitada: d.cantidad_asignada,
        cantidad_disponible: d.cantidad_disponible_real, faltante: d.cantidad_asignada - d.cantidad_disponible_real,
      })),
  })],
  ["post", /^\/detalle-evento\/$/, (_, datos) => {
    const nuevo = { id_detalle: nuevoId(), cantidad_devuelta: 0, precio_override: null, observaciones: null, ...datos };
    db.detalles.push(nuevo);
    return { id_detalle: nuevo.id_detalle };
  }],
  ["put", /^\/detalle-evento\/(\d+)$/, (id, datos) => Object.assign(buscar(db.detalles, "id_detalle", id, "Detalle no encontrado"), datos)],
  ["delete", /^\/detalle-evento\/(\d+)$/, id => quitar(db.detalles, d => d.id_detalle === Number(id))],

  ["get", /^\/cajon\/evento\/(\d+)$/, cajonDe],
  ["post", /^\/cajon\/evento\/(\d+)$/, (id, datos) => {
    const nuevo = { id_cajon: nuevoId(), id_evento: Number(id), cantidad: null, modelo_color: null, precio: null, ...datos };
    db.cajon.push(nuevo);
    return nuevo;
  }],
  ["put", /^\/cajon\/(\d+)$/, (id, datos) => Object.assign(buscar(db.cajon, "id_cajon", id, "Item no encontrado"), datos)],
  ["delete", /^\/cajon\/(\d+)$/, id => quitar(db.cajon, c => c.id_cajon === Number(id))],
  ["delete", /^\/cajon\/evento\/(\d+)\/reset$/, id => quitar(db.cajon, c => c.id_evento === Number(id))],

  ["get", /^\/bajas\/$/, (_, __, p) => db.bajas
    .filter(b => !p.estado || b.estado_autorizacion === p.estado)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id_baja - a.id_baja).map(verBaja)],
  ["post", /^\/bajas\/$/, (_, datos) => registrarBaja(datos)],
  ["put", /^\/bajas\/(\d+)\/autorizar$/, autorizarBaja],
  ["delete", /^\/bajas\/(\d+)$/, eliminarBaja],

  ["get", /^\/clientes\/$/, () => {
    soloJefe();
    return [...db.clientes].sort((a, b) => a.nombre.localeCompare(b.nombre)).map(totalesCliente);
  }],
  ["get", /^\/clientes\/(\d+)$/, id => ({
    ...buscar(db.clientes, "id_cliente", id, "Cliente no encontrado"),
    eventos: db.eventos.filter(e => e.id_cliente === Number(id)).sort((a, b) => b.fecha.localeCompare(a.fecha)),
  })],
  ["post", /^\/clientes\/$/, (_, datos) => {
    const nuevo = { id_cliente: nuevoId(), ...datos };
    db.clientes.push(nuevo);
    return nuevo;
  }],
  ["put", /^\/clientes\/(\d+)$/, (id, datos) => Object.assign(buscar(db.clientes, "id_cliente", id, "Cliente no encontrado"), datos)],
  ["delete", /^\/clientes\/(\d+)$/, id => {
    db.eventos.forEach(e => { if (e.id_cliente === Number(id)) e.id_cliente = null; });
    quitar(db.clientes, c => c.id_cliente === Number(id));
  }],

  ["get", /^\/rentas\/$/, () => {
    soloJefe();
    return [...db.rentas].sort((a, b) => b.fecha_entrega.localeCompare(a.fecha_entrega)).map(verRenta);
  }],
  ["get", /^\/rentas\/(\d+)$/, id => verRenta(buscar(db.rentas, "id_renta", id, "Renta no encontrada"))],
  ["post", /^\/rentas\/$/, (_, datos) => {
    if (!datos.articulos?.length) throw new ErrorApi(400, "Debes incluir al menos un artículo.");
    const nueva = { id_renta: nuevoId(), fecha_devolucion: null, estado: "cotizacion", notas: null, ...datos };
    nueva.articulos = datos.articulos.map(a => ({ id_detalle_renta: nuevoId(), ...a }));
    db.rentas.push(nueva);
    return verRenta(nueva);
  }],
  ["put", /^\/rentas\/(\d+)$/, (id, datos) => {
    const renta = buscar(db.rentas, "id_renta", id, "Renta no encontrada");
    if (datos.articulos && !datos.articulos.length) throw new ErrorApi(400, "La lista de artículos no puede estar vacía.");
    const { articulos, ...generales } = datos;
    Object.assign(renta, generales);
    if (articulos) renta.articulos = articulos.map(a => ({ id_detalle_renta: nuevoId(), ...a }));
    return verRenta(renta);
  }],
  ["delete", /^\/rentas\/(\d+)$/, id => quitar(db.rentas, r => r.id_renta === Number(id))],

  ["get", /^\/pdf\/(evento|renta)\/(\d+)\/trabajadores$/, (tipo, _, __, id) => pdfTrabajadores(filasPdf(tipo, id))],
  ["post", /^\/pdf\/(evento|renta)\/(\d+)\/cotizacion$/, (tipo, cuerpo, _, id) => {
    const datos = filasPdf(tipo, id);
    return pdfCotizacion({ ...datos, filas: [...datos.filas, ...extrasPdf(cuerpo)] });
  }],
];

export async function responder(config) {
  const metodo = (config.method || "get").toLowerCase();
  const cuerpo = typeof config.data === "string" ? JSON.parse(config.data) : config.data;
  const respuesta = (data, status, statusText) => ({ data, status, statusText, headers: {}, config, request: null });
  try {
    for (const [m, patron, accion] of RUTAS) {
      const partes = m === metodo && config.url.match(patron);
      if (!partes) continue;
      const datos = await accion(partes[1], cuerpo ?? {}, config.params ?? {}, partes[2]);
      // Copia, para que la pantalla no modifique los datos por accidente
      return respuesta(datos instanceof Blob ? datos : structuredClone(datos ?? null), 200, "OK");
    }
    throw new ErrorApi(404, "Esta función no está disponible en la demo.");
  } catch (e) {
    const estado = e instanceof ErrorApi ? e.estado : 500;
    if (estado === 500) console.error(e);
    throw new AxiosError(e.message, "ERR_DEMO", config, null, respuesta({ detail: e.message }, estado, "Error"));
  }
}
