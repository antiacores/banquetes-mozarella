/**
 * PDF sencillos para la demo, armados en el navegador.
 * Los del sistema real los genera app/routers/pdfs.py.
 */
import LOGO_B64 from "../assets/logo.js";

const ANCHO = 612, ALTO = 792; // carta, en puntos
const BEIGE = "0.839 0.824 0.784", OSCURO = "0.29 0.27 0.25", NEGRO = "0.1 0.1 0.1", BLANCO = "1 1 1";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const fechaLarga = f => { const [a, m, d] = f.split("-").map(Number); return `${d} de ${MESES[m - 1]} de ${a}`; };
const dinero = n => `$${Number(n).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// El PDF usa un byte por letra (WinAnsi), suficiente para español
const limpio = t => String(t).replace(/[^\x20-\x7e\xa0-\xff]/g, "?").replace(/([\\()])/g, "\\$1");
const medidor = document.createElement("canvas").getContext("2d");
function anchoTexto(texto, tam, negrita) {
  medidor.font = `${negrita ? "bold " : ""}${tam}px Helvetica, Arial, sans-serif`;
  return medidor.measureText(texto).width;
}

const caja = (x, y, w, h, color) => `${color} rg ${x} ${y} ${w} ${h} re f\n`;
function texto(t, x, y, { tam = 9, negrita = false, color = NEGRO, alinear = "izq" } = {}) {
  const w = alinear === "izq" ? 0 : anchoTexto(String(t), tam, negrita);
  const inicio = alinear === "der" ? x - w : alinear === "centro" ? x - w / 2 : x;
  return `BT ${color} rg /${negrita ? "B" : "N"} ${tam} Tf ${inicio.toFixed(2)} ${y} Td (${limpio(t)}) Tj ET\n`;
}

async function logoJpeg() {
  const img = new Image();
  img.src = LOGO_B64;
  await img.decode();
  const lienzo = document.createElement("canvas");
  lienzo.width = img.naturalWidth * 2;
  lienzo.height = img.naturalHeight * 2;
  const ctx = lienzo.getContext("2d");
  ctx.fillStyle = "#d6d2c8";
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  return { datos: atob(lienzo.toDataURL("image/jpeg", 0.95).split(",")[1]), w: lienzo.width, h: lienzo.height };
}

function marco(logo, titulo, nombre, fecha) {
  const escala = Math.min(184 / logo.w, 82 / logo.h);
  const w = logo.w * escala, h = logo.h * escala;
  let s = caja(0, ALTO - 108, 227, 108, BEIGE);
  s += `q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${((227 - w) / 2).toFixed(1)} ${(ALTO - 54 - h / 2).toFixed(1)} cm /Logo Do Q\n`;
  s += texto(titulo, ANCHO - 57, ALTO - 43, { tam: 18, negrita: true, alinear: "der" });
  s += texto(nombre, ANCHO - 57, ALTO - 65, { tam: 11, alinear: "der" });
  s += texto(fechaLarga(fecha), ANCHO - 57, ALTO - 85, { tam: 11, alinear: "der" });
  s += caja(0, 0, 257, 51, BEIGE) + caja(355, 0, 257, 51, OSCURO);
  s += texto("000 000 0000", 34, 26) + texto("Documento de demostración", ANCHO - 23, 24, { tam: 8, color: BLANCO, alinear: "der" });
  return s;
}

function tabla(columnas, filas, y) {
  const alto = 22, x0 = 42, total = 528;
  let s = "", x = x0;
  const linea = yy => `0.7 0.69 0.67 RG 0.5 w ${x0} ${yy} m ${x0 + total} ${yy} l S\n`;
  s += caja(x0, y - alto, total, alto, "0.95 0.94 0.92");
  [columnas.map(c => c.titulo), ...filas].forEach((fila, i) => {
    x = x0;
    fila.forEach((valor, j) => {
      const { w, alinear = "izq" } = columnas[j];
      const xx = alinear === "der" ? x + w - 8 : alinear === "centro" ? x + w / 2 : x + 8;
      s += texto(valor, xx, y - i * alto - 14, { negrita: i === 0, alinear });
      x += w;
    });
    s += linea(y - (i + 1) * alto);
  });
  return s + linea(y);
}

async function documento(titulo, { nombre, fecha }, columnas, filas, final) {
  const logo = await logoJpeg();
  const POR_PAGINA = 22;
  const paginas = [];
  for (let i = 0; i === 0 || i < filas.length; i += POR_PAGINA) {
    const parte = filas.slice(i, i + POR_PAGINA);
    let s = marco(logo, titulo, nombre, fecha) + tabla(columnas, parte, ALTO - 140);
    if (i + POR_PAGINA >= filas.length) s += final(ALTO - 140 - (parte.length + 1) * 22);
    paginas.push(s);
  }

  const objetos = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${paginas.length} /Kids [${paginas.map((_, i) => `${6 + i * 2} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    `<< /Type /XObject /Subtype /Image /Width ${logo.w} /Height ${logo.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.datos.length} >>\nstream\n${logo.datos}\nendstream`,
  ];
  paginas.forEach((s, i) => objetos.push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] /Contents ${7 + i * 2} 0 R /Resources << /Font << /N 3 0 R /B 4 0 R >> /XObject << /Logo 5 0 R >> >> >>`,
    `<< /Length ${s.length} >>\nstream\n${s}endstream`,
  ));

  let pdf = "%PDF-1.4\n";
  const posiciones = objetos.map((o, i) => {
    const p = pdf.length;
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return p;
  });
  const inicio = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  pdf += posiciones.map(p => `${String(p).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicio}\n%%EOF`;
  return new Blob([Uint8Array.from(pdf, c => c.charCodeAt(0))], { type: "application/pdf" });
}

export function pdfTrabajadores(datos) {
  const columnas = [
    { titulo: "Cantidad", w: 88, alinear: "centro" }, { titulo: "Artículo", w: 220 },
    { titulo: "Devuelto", w: 90, alinear: "centro" }, { titulo: "Observaciones", w: 130 },
  ];
  return documento("Lista de carga", datos, columnas, datos.filas.map(f => [f.cantidad, f.nombre, "", ""]),
    y => texto("Nombre y firma de entregado: ______________________________", 42, y - 40)
       + texto("Nombre y firma de devolución: ______________________________", 42, y - 70));
}

export function pdfCotizacion(datos) {
  const columnas = [
    { titulo: "Cantidad", w: 88, alinear: "centro" }, { titulo: "Descripción", w: 240 },
    { titulo: "Precio unit.", w: 100, alinear: "der" }, { titulo: "Total", w: 100, alinear: "der" },
  ];
  const total = datos.filas.reduce((t, f) => t + f.cantidad * f.precio, 0);
  return documento("Cotización", datos, columnas,
    datos.filas.map(f => [f.cantidad, f.nombre, dinero(f.precio), dinero(f.cantidad * f.precio)]),
    y => texto(`TOTAL   ${dinero(total)}`, 562, y - 24, { tam: 12, negrita: true, alinear: "der" }));
}
