// Datos inventados para la demo. Nada de aquí viene del sistema real.

function enDias(dias) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  const dos = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

const CATEGORIAS = ["Mobiliario", "Cristalería", "Vajilla", "Mantelería", "Decoración", "Carpas"];

// [categoría, nombre, cantidad, mínimo, precio]
const ARTICULOS = [
  [1, "Silla Tiffany blanca", 200, 30, 45],
  [1, "Silla Crossback madera", 120, 20, 55],
  [1, "Mesa redonda 1.80 m", 40, 8, 350],
  [1, "Mesa imperial", 12, 2, 620],
  [1, "Periquera alta", 16, 4, 180],
  [2, "Copa de champagne", 300, 50, 12],
  [2, "Copa de vino tinto", 250, 50, 12],
  [2, "Vaso old fashioned", 38, 40, 10],
  [3, "Plato base dorado", 300, 50, 25],
  [3, "Plato trinche blanco", 260, 50, 14],
  [4, "Mantel blanco redondo", 80, 15, 95],
  [4, "Camino de mesa lino", 60, 10, 55],
  [5, "Centro de mesa floral", 50, 10, 280],
  [5, "Candelabro dorado", 6, 8, 150],
  [6, "Carpa 10x20", 3, 1, 8500],
];

const CAJON = [
  "Charolas", "Jarras de cristal", "Jarras para café", "Hieleras", "Paneras",
  "Mesas de servicio", "Percheros", "Garrafones", "Mandiles", "Paños de limpieza",
];

const detalle = (id_detalle, id_evento, id_articulo, cantidad_asignada, cantidad_devuelta = 0) => ({
  id_detalle, id_evento, id_articulo, cantidad_asignada, cantidad_devuelta,
  precio_override: null, observaciones: null,
});

export function crearDatos() {
  return {
    categorias: CATEGORIAS.map((nombre, i) => ({ id_categoria: i + 1, nombre, descripcion: null })),
    articulos: ARTICULOS.map(([id_categoria, nombre, cantidad, minimo, precio], i) => ({
      id_articulo: i + 1, id_categoria, nombre,
      cantidad_total: cantidad, cantidad_disponible: cantidad, cantidad_minima: minimo,
      costo_unitario: precio, estado: "activo", observaciones: null, imagen_url: null,
    })),
    clientes: [
      { id_cliente: 1, nombre: "Familia Ejemplo", telefono: "000 000 0000", correo: "familia@ejemplo.com", direccion: null, notas: "Prefiere montaje por la mañana" },
      { id_cliente: 2, nombre: "Empresa Ejemplo", telefono: "000 000 0000", correo: "eventos@ejemplo.com", direccion: null, notas: "Pide factura" },
    ],
    eventos: [
      { id_evento: 1, id_cliente: 1, nombre_cliente: "Familia Ejemplo", fecha: enDias(6), tipo: "Boda", lugar: "Hacienda de Prueba", num_invitados: 150, estado: "confirmado", observaciones: null },
      { id_evento: 2, id_cliente: 2, nombre_cliente: "Empresa Ejemplo", fecha: enDias(13), tipo: "Corporativo", lugar: "Salón Centro", num_invitados: 80, estado: "pendiente", observaciones: null },
      { id_evento: 3, id_cliente: null, nombre_cliente: "Cliente Ejemplo", fecha: enDias(27), tipo: "XV años", lugar: "Jardín de Prueba", num_invitados: 120, estado: "cotizacion", observaciones: null },
      { id_evento: 4, id_cliente: 1, nombre_cliente: "Familia Ejemplo", fecha: enDias(-20), tipo: "Bautizo", lugar: "Terraza de Prueba", num_invitados: 60, estado: "finalizado", observaciones: null },
    ],
    detalles: [
      detalle(1, 1, 1, 150), detalle(2, 1, 3, 20), detalle(3, 1, 6, 150), detalle(4, 1, 9, 150), detalle(5, 1, 13, 18),
      detalle(6, 2, 2, 80), detalle(7, 2, 3, 25), detalle(8, 2, 7, 80),
      detalle(9, 4, 2, 30, 30), detalle(10, 4, 11, 8, 8),
    ],
    rentas: [
      {
        id_renta: 1, nombre_cliente: "Cliente Ejemplo", telefono: "000 000 0000",
        fecha_entrega: enDias(1), fecha_devolucion: enDias(2), estado: "confirmada", notas: "Entregar antes de las 10:00",
        articulos: [
          { id_detalle_renta: 1, id_articulo: 2, cantidad: 40, precio_unitario: 55 },
          { id_detalle_renta: 2, id_articulo: 5, cantidad: 4, precio_unitario: 180 },
        ],
      },
    ],
    bajas: [
      { id_baja: 1, id_articulo: 6, id_evento: 4, cantidad: 3, motivo: "roto", descripcion: "Se cayó una caja al descargar", fecha: enDias(-1), nombre_trabajador: "Trabajador Ejemplo", estado_autorizacion: "pendiente", notas_jefe: null },
    ],
    cajon: [],
    plantillaCajon: CAJON,
    siguienteId: 100,
  };
}

export const hoy = () => enDias(0);
