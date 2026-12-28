// Nombre y logo que muestra la interfaz. La demo usa una marca inventada
// para no enseñar la del cliente; cada publicación incluye solo la suya.
import LOGO_CLIENTE from "../assets/logo.js";
import LOGO_DEMO from "../demo/logo.svg?inline";

export const MARCA = import.meta.env.VITE_MODO_DEMO === "true"
  ? { nombre: "Banquetes Demo", logo: LOGO_DEMO }
  : { nombre: "Eventos Mozzarella", logo: LOGO_CLIENTE };
