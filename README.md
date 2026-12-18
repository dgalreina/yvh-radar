# YVH Radar — módulo de selección de objetivos

Servicio HTTP (Express + TypeScript + MongoDB) que decide qué punto debe atacar el droide YVH según los protocolos recibidos, y audita cada petición y resultado.

## Requisitos

- Node.js >= 20.19
- Docker (para MongoDB) o una instancia de Mongo accesible
- `curl` y bash (en Windows, Git Bash) para `tests.sh` y los scripts

## Puesta en marcha

```bash
docker compose up -d        # MongoDB 7 en localhost:27017
npm install
cp .env.example .env        # opcional; ver variables abajo
npm run dev                 # desarrollo (tsx watch), puerto 8888
# o, en producción:
npm run build && npm start
```

Variables de entorno:

| Variable | Defecto |
|---|---|
| `PORT` | `8888` |
| `MONGO_URI` | `mongodb://localhost:27017/yvh-radar` |

## Pruebas

```bash
npm test            # dominio (incluye los casos de test_cases.txt) y API HTTP, sin necesidad de Mongo
./tests.sh          # aceptación contra el servidor en marcha (puerto 8888)
```

## API

### `POST /radar`

```bash
curl -X POST localhost:8888/radar -H 'Content-Type: application/json' -d '{
  "protocols": ["closest-enemies", "avoid-mech"],
  "scan": [{"coordinates": {"x": 0, "y": 40}, "enemies": {"type": "soldier", "number": 10}}]
}'
# {"x":0,"y":40}
```

- Sin objetivo válido: `200` con `null` (también se audita).
- Body inválido (protocolo desconocido, `type` distinto de soldier/mech, números negativos o no enteros, JSON malformado…): `400` con `{"error","details"}`. Los 400 no se auditan.
- Límites: body de 5 MB, 50.000 puntos en `scan` y 100 elementos en `protocols`. Un 400 devuelve como mucho 20 errores en `details`.
- Protocolos: `closest-enemies`, `furthest-enemies`, `assist-allies`, `avoid-crossfire`, `prioritize-mech`, `avoid-mech`. El orden en que llegan no importa; cada uno tiene prioridad fija.
- Objetivos a más de 100 de distancia (desde 0,0) y puntos con `enemies.number` 0 se ignoran. Empate total: gana el primero de la lista.

### Auditoría

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/audit?limit=&skip=` | `200`, **array** ordenado de más reciente a más antiguo. Total en cabecera `X-Total-Count`. `limit` def. 20, máx. 100 (mayores se recortan); `limit`/`skip` inválidos → `400`. |
| GET | `/audit/:id` | `200` / `404` / `400` (id con formato inválido) |
| DELETE | `/audit/:id` | `204` / `404` / `400` |

Registro: `{ "id", "request", "result", "createdAt" }`.

### Scripts

```bash
./scripts/audit-list.sh [limit] [skip]
./scripts/audit-get.sh <id>
./scripts/audit-delete.sh <id>
```

Usan `API_URL` (def. `http://localhost:8888`) y muestran cabeceras y cuerpo.

## Arquitectura

```
routes -> controller -> service -> dominio puro -> repository (interfaz + Mongo)
```

- `src/domain/`: sin dependencias de Express ni Mongo. `selectTarget` hace un único recorrido O(n) (filtros → comparadores encadenados por prioridad), sin ordenar los puntos.
- **Añadir un protocolo nuevo**: crear un fichero en `src/domain/protocols/` que exporte un `Protocol` (`name`, `priority`, `filter?`, `compare?`) y añadirlo a la lista de `src/domain/registry.ts`. La validación de `protocols` se alimenta del registro, así que no hay que tocar nada más.
- Prioridades: `assist-allies` 10 < `prioritize-mech` 20 < `closest/furthest-enemies` 30.
