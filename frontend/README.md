# Interfaz

Aplicación en React + Vite del sistema de inventario y eventos. La instalación completa está en el [README principal](../README.md).

```bash
cp .env.example .env   # VITE_API_URL apunta a la API
npm install
npm run dev
```

- `src/pages/`: una pantalla por archivo.
- `src/components/`: piezas compartidas; las básicas (botón, modal, campos) están en `ui.jsx`.
- `src/lib/`: llamadas a la API, sesión, búsqueda flexible y descarga de PDF.
