# CLAUDE.md

Guía para asistentes de IA (y personas) que trabajen en este repositorio.

## Proyecto

Sistema de inventario, eventos y rentas para una empresa de banquetes. Se hizo para un cliente: trata cada cambio que llegue a `main` como un cambio en producción. Resumen e instalación en [README.md](README.md).

## Estructura

- `app/`: API con FastAPI. Un archivo por módulo en `routers/`; tablas en `models.py`.
- `database/`: scripts SQL numerados que se corren a mano y en orden. No hay herramienta de migraciones.
- `frontend/src/`: `pages/` (pantallas), `components/` (piezas) y `lib/` (API, sesión, búsqueda, PDF).

## Comandos

```bash
uvicorn app.main:app --reload   # API, desde la raíz
cd frontend && npm run dev      # interfaz
cd frontend && npm run build    # comprobar que compila
cd frontend && npm run lint     # oxlint
```

No hay pruebas automáticas. Prueba a mano el flujo que cambies, con una base local y datos ficticios.

## Reglas

- **Español** en textos, comentarios, nombres de dominio y commits.
- **Secretos solo en `.env`.** Ni contraseñas, ni llaves, ni datos reales de clientes en el código, los scripts SQL, las capturas o los commits.
- **Cambios de base de datos:** crea un script nuevo con el número siguiente, que se pueda correr dos veces sin dañar nada. No edites los anteriores.
- **Permisos en la API.** Un módulo solo para el jefe lleva `Depends(solo_jefe)`; ocultarlo en la pantalla no basta.
- Un router nuevo no funciona hasta registrarlo en `app/main.py`.

## Cuidado con el inventario

- **Las bajas se descuentan solo en `app/inventario.py`.** No ajustes existencias por bajas en otro archivo ni con triggers: antes se hacía en los dos lados y cada baja se descontaba dos veces.
- Una baja pendiente o rechazada **no** cambia existencias; solo la aprobada.
- Asignar artículos a un evento tampoco las cambia: lo apartado se calcula al consultar, sumando los eventos activos.
- `trg_reposicion` es el único trigger de existencias que queda: suma las reposiciones.
- Si tocas cantidades, comprueba `cantidad_total` y `cantidad_disponible` antes y después.

## Demo en el navegador

- `frontend/src/demo` simula la API con datos ficticios cuando `VITE_MODO_DEMO=true`. Sin esa variable no se incluye en la publicación.
- La demo usa una marca inventada (`lib/marca.js`, `demo/logo.svg` y `demo/public/icono.png`); el logo del cliente no debe aparecer ahí.
- Nunca pongas esa variable en el proyecto de Vercel que usa el cliente.
- Si cambias una regla o ruta en `app/routers`, actualiza también `demo/servidor.js`.

## Otros detalles

- `proveedores.py` y `reposiciones.py` existen, pero no están registrados en `main.py`, y sus pantallas no tienen ruta.
- `components/layout/Sidebar.jsx` no se usa; el menú activo está en `Layout.jsx`.
- `allow_origins` en `app/main.py` solo incluye el sitio publicado.
- Los PDF se descargan con un enlace creado al momento (`lib/pdf.js`) para que funcionen en celular.

## Git

- No trabajes directo en `main`. Una rama por cambio (`feature/…`, `fix/…`, `docs/…`) y pull request.
- Mensajes en español que digan qué cambia y por qué.
