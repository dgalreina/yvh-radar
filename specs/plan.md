# Plan técnico

## 1. Estructura

```
src/
  domain/                      # puro: sin Express ni Mongoose
    types.ts                   # Point, Candidate, Coordinates
    protocol.ts                # interfaz Protocol
    registry.ts                # Map name -> Protocol (única "lista" a tocar)
    protocols/
      avoidMech.ts
      avoidCrossfire.ts
      assistAllies.ts
      prioritizeMech.ts
      closestEnemies.ts
      furthestEnemies.ts
    selectTarget.ts            # pipeline O(n)
  application/
    radarService.ts            # selectTarget + persistir auditoría
    auditService.ts            # list / get / delete
    errors.ts                  # NotFoundError (sin conocimiento de HTTP)
  repositories/
    auditRepository.ts         # interfaz
    mongoAuditRepository.ts    # Mongoose: schema, modelo e implementación
  http/
    routes/{radar,audit}.ts
    controllers/{radarController,auditController}.ts
    middleware/{validate,errorHandler}.ts
    schemas/radarSchema.ts     # validación del body
    errors.ts                  # HttpError
  config.ts                    # lee env
  app.ts                       # createApp(deps) sin listen (testeable)
  server.ts                    # conecta Mongo y escucha
  **/*.test.ts                 # Jest, junto al código (dominio y HTTP)
scripts/                       # audit-list.sh, audit-get.sh, audit-delete.sh
docker-compose.yml             # mongo
```

## 2. Diseño del dominio

```ts
interface Candidate { point: Point; distSq: number; }

interface Protocol {
  name: string;
  priority: number;                              // menor = antes
  filter?: (c: Candidate) => boolean;            // true = se mantiene
  compare?: (a: Candidate, b: Candidate) => number; // <0 gana a, >0 gana b, 0 empate
}
```

- `registry.ts` construye un `Map<string, Protocol>`; exporta `defaultRegistry` y `knownProtocolNames()`.
- Prioridades: assist-allies 10, prioritize-mech 20, closest 30, furthest 30.

### Pipeline (`selectTarget(scan, protocols)`)

1. Resolver protocolos (dedup) → `filters[]` y `comparators[]` (ordenados por `priority` **una vez**, antes del bucle).
2. Un único `for` sobre `scan`:
   - `distSq = x*x + y*y`; saltar si `> 10000` o `enemies.number == 0`.
   - Saltar si algún filtro devuelve false.
   - Si no hay mejor, o `better(candidate, best)` → es el nuevo mejor.
3. `better(a, b)`: recorre comparadores; el primero con resultado ≠ 0 decide; si todos empatan → `false` (se mantiene el primero en orden de llegada).
4. Devolver `best?.point.coordinates ?? null`.

### Comparadores con fallback

`assist-allies` y `prioritize-mech` son comparadores binarios (tiene/no tiene). El fallback sale gratis: si nadie cumple, todos empatan y se pasa al siguiente criterio, sin descartar nada. No requieren lógica especial.

### Verificación contra tests clave

- Test 12: `prioritize-mech`(20) antes que `closest`(30) → entre los mech, el más cercano es (0,11) ✓.
- Test 13: avoid-crossfire filtra mech con aliados (0,11) → mech más cercano restante (11,58) ✓.

## 3. Persistencia

- Schema Mongoose: `{ request: Mixed, result: Mixed (x,y o null), createdAt }` con índice descendente en `createdAt`.
- `AuditRepository`: `create`, `list({limit, skip})` → `{items,total}` ordenado por `createdAt` desc, `findById`, `deleteById`. El servicio depende de la interfaz; los tests de dominio no tocan Mongo.
- Respuesta JSON mapea `_id` → `id` y oculta `__v`.

## 4. HTTP

- `createApp({ radarService, auditService })` para poder probar la API sin Mongo, con un repositorio en memoria.
- `express.json()` con manejo de JSON malformado → 400 (vía errorHandler).
- Validación con **zod**: esquema único del body; `protocols` es `z.array(z.string())` refinado contra `knownProtocolNames()` (registro), por lo que un protocolo nuevo se acepta sin tocar el esquema. `enemies.number` y `allies`: `z.number().int().min(0)`; `type`: `z.enum(["soldier","mech"])`; coordenadas: `z.number().finite()`. Sin validación de incompatibilidades.
- Query de `/audit`: `limit` entero > 0 (si no, 400) recortado a 100, def. 20; `skip` entero >= 0. Cabecera `X-Total-Count` (requiere `count` en el repositorio: `list` devuelve `{items,total}`). El body es un array plano.
- Ids: validar ObjectId en middleware → 400; no encontrado → 404 (`HttpError`).
- Respuesta de `/radar`: `res.json(result)`. Express serializa `{"x":0,"y":40}` sin espacios y en el orden de inserción, así que el string coincide con `tests.sh`. Se construye el objeto como `{ x, y }` explícitamente para garantizar el orden. `null` se serializa como `null`.
- `errorHandler`: mapea `HttpError`→status, `NotFoundError`→404, errores de body-parser→su 4xx, resto→500 sin filtrar stack.

## 5. Configuración

`config.ts`: `PORT` (def. 8888), `MONGO_URI` (def. `mongodb://localhost:27017/yvh-radar`). `.env.example` ya existe en la raíz; se alineará.

## 6. Tests

- Jest + ts-jest (`jest.config.js` ya existe).
- Unitarios de dominio: cada protocolo aislado, combinaciones, orden de protocolos irrelevante, borde distancia 100 vs 100.01, `number <= 0`, fallback, sin objetivo → null, desempate por orden de llegada (comparación estricta), `number == 0` ignorado, los 13 casos de `test_cases.txt` como test parametrizado.
- Un test que demuestre la extensibilidad: registrar un protocolo de ejemplo sin tocar el pipeline.

## 7. Dependencias

Runtime: `express`, `mongoose`, `zod`, `dotenv`. Dev: `typescript`, `tsx`, `jest`, `ts-jest`, `@types/*`.
Nota: ya hay `package.json` y `package-lock.json` en la raíz; los revisaré antes de modificarlos.

## 8. Scripts y docs

- Scripts `.sh` con `curl`, base URL por `API_URL` (def. `http://localhost:8888`).
- README: requisitos, `docker compose up -d`, `npm install`, `npm run dev|build|start|test`, `./tests.sh`, uso de scripts, ejemplos de curl.

## 9. Riesgos

| Riesgo | Mitigación |
|---|---|
| Coma flotante en el límite de 100 | Comparar `distSq` con 10000, enteros exactos. |
| Orden de claves en la respuesta | Construir `{x, y}` explícitamente; verificar con `tests.sh`. |
| `tests.sh` requiere bash en Windows | Usar Git Bash. |
| Prioridad dependiente del orden de llegada | Ordenar por `priority` en el pipeline; test específico. |
