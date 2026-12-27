# Sistema de inventario y eventos para banquetes

Aplicación web para una empresa que renta mobiliario y decoración para eventos. Controla qué piezas hay, cuáles ya están apartadas y qué regresó de cada evento, y genera las cotizaciones y listas de carga en PDF.

La desarrollé de principio a fin como proyecto freelance: base de datos, API, interfaz y despliegue.

**[Probar la demo](https://demo-banquetes.vercel.app)** · sin registro, con datos ficticios que se borran al recargar.

![Detalle de un evento, con aviso de stock insuficiente y artículos asignados](docs/capturas/evento.png)

> Las capturas usan datos y logo ficticios.

## Qué resuelve

Con cientos de artículos y varios eventos a la vez, es fácil prometer las mismas mesas dos veces o perder el rastro de lo que no volvió. El sistema concentra eso en un solo lugar, para la oficina y para el almacén.

## Funciones

- **Eventos:** artículos asignados, precios especiales, avisos de stock insuficiente y cierre con conteo de devoluciones.
- **Rentas:** pedidos sin evento, con fechas de entrega y devolución y total calculado.
- **Inventario:** fotos, categorías, mínimos y búsqueda que ignora acentos y el orden de las palabras.
- **Bajas:** piezas rotas, perdidas o gastadas. Las que registra el almacén pasan por autorización del jefe.
- **PDF:** cotización para el cliente y lista de carga para los trabajadores.
- **Dashboard:** próximos eventos, artículos por reponer y disponibilidad por categoría.
- **Dos perfiles:** `jefe` ve todo; `almacen` no entra a rentas, clientes ni dashboard. El permiso se revisa en la API, no solo en la pantalla.

| Dashboard | Inventario |
|---|---|
| ![Dashboard con próximos eventos y alertas](docs/capturas/dashboard.png) | ![Catálogo de artículos](docs/capturas/articulos.png) |

## Tecnologías

| Parte | Con qué está hecha |
|---|---|
| Interfaz | React 19, Vite, Tailwind CSS 4, React Router, Axios |
| API | Python 3.11, FastAPI, SQLAlchemy, Pydantic |
| Base de datos | PostgreSQL, con triggers y vistas para los indicadores |
| Sesiones | JWT y contraseñas cifradas con bcrypt |
| PDF e imágenes | ReportLab y Supabase Storage |
| Despliegue | Vercel (interfaz) y Render (API) |

```mermaid
flowchart LR
    U[Navegador] --> F[React en Vercel]
    F -->|JSON + JWT| A[FastAPI en Render]
    A --> D[(PostgreSQL)]
    A --> S[Supabase Storage<br/>fotos]
    A --> P[ReportLab<br/>PDF]
```

## Demo

La interfaz puede publicarse como demostración, sin API ni base de datos: `VITE_MODO_DEMO=true` activa una API simulada que responde dentro del navegador (`frontend/src/demo`). Los datos son ficticios, y lo que haga cada visitante se borra al recargar la página.

En Vercel, crea un proyecto **aparte** del sitio en uso, con `frontend` como carpeta raíz y esa variable. Para verla en local:

```bash
cd frontend
npm install
VITE_MODO_DEMO=true npm run dev
```

## Correrlo en local

Necesitas Python 3.11, Node 22 y PostgreSQL. Todos los comandos parten de la raíz del repositorio.

**1. Base de datos con datos de ejemplo**

```bash
createdb banquetes
for n in 01 02 03 04 05 07 09 10 11 12; do
  psql -d banquetes -v ON_ERROR_STOP=1 -f database/${n}_*.sql
done
```

**2. API**

```bash
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r app/requirements.txt
cp .env.example .env      # llena DATABASE_URL y SECRET_KEY
```

Los usuarios de ejemplo no traen contraseña. Genera el hash de una que elijas:

```bash
python -c "import bcrypt, getpass; print(bcrypt.hashpw(getpass.getpass().encode(), bcrypt.gensalt()).decode())"
```

Guárdalo desde `psql -d banquetes`:

```sql
UPDATE Usuario SET contrasena = 'PEGA_AQUI_EL_HASH' WHERE correo = 'jefe@ejemplo.com';
```

La API solo acepta peticiones del sitio publicado. Para usarla en local, agrega `"http://localhost:5173"` a `allow_origins` en `app/main.py`, sin subir ese cambio. Después:

```bash
uvicorn app.main:app --reload
```

La documentación interactiva de la API queda en `http://localhost:8000/docs`.

**3. Interfaz** (en otra terminal)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Abre `http://localhost:5173` y entra con `jefe@ejemplo.com`.

## Estructura

```
app/          API: routers por módulo, modelos y esquemas
database/     Scripts SQL numerados: tablas, triggers, vistas y cambios
frontend/     Interfaz: páginas, componentes y utilidades
docs/         Capturas
```

## Próximos pasos

- Pruebas automáticas, empezando por los movimientos de inventario.
- Conectar los módulos de proveedores y reposiciones, que ya tienen código pero no están activos.
- Leer de una variable de entorno los orígenes permitidos por la API.

## Autora

Antía Cores · [github.com/antiacores](https://github.com/antiacores)
