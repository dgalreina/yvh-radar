# Spec — Módulo de selección de objetivos YVH

## 1. Objetivo

Servicio HTTP que, dado el escaneo del módulo de visión y una lista de protocolos, devuelve las coordenadas del siguiente punto a atacar. Cada petición y su resultado se persisten en MongoDB y se pueden consultar y borrar vía HTTP.

## 2. Stack y restricciones

- Node + Express + TypeScript + MongoDB (Mongoose). Puerto **8888** (configurable por `PORT`).
- Criterio de aceptación: `./tests.sh` contra `test_cases.txt`. Compara el **string exacto** de la respuesta.
- Configuración solo por variables de entorno (`PORT`, `MONGO_URI`).

## 3. API

### 3.1 `POST /radar`

Request:

```json
{
  "protocols": ["closest-enemies", "avoid-mech"],
  "scan": [
    { "coordinates": {"x": 0, "y": 40}, "enemies": {"type": "soldier", "number": 10}, "allies": 3 }
  ]
}
```

| Campo | Tipo | Reglas |
|---|---|---|
| `protocols` | `string[]` | Obligatorio. Debe ser un array de strings; cada valor debe ser un protocolo registrado. No se validan combinaciones incompatibles (el enunciado garantiza que no llegan). |
| `scan` | `array` | Obligatorio. |
| `scan[].coordinates.x/y` | número finito (no NaN/Infinity) | Obligatorio. |
| `scan[].enemies.type` | `"soldier" \| "mech"` | Obligatorio. |
| `scan[].enemies.number` | entero >= 0 | Obligatorio. Negativo o no entero → 400. Con 0 el punto es válido pero se ignora (no hay enemigos). |
| `scan[].allies` | entero >= 0 | Opcional. Ausente = 0. Negativo o no entero → 400. |

Respuestas:

| Caso | Status | Body |
|---|---|---|
| Hay objetivo | 200 | `{"x":N,"y":N}` (claves en ese orden, sin espacios) |
| Ningún objetivo válido | 200 | `null` |
| Body inválido | 400 | `{"error": "...", "details": [...]}` |

Ambos 200 se auditan. Los 400 **no** se auditan (no hay cálculo).

### 3.2 Auditoría

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/audit` | 200, **array plano** ordenado por `createdAt` descendente (las últimas primero). Total de registros en la cabecera `X-Total-Count`. Soporta `?limit=` (def. 20) y `?skip=` (def. 0). |
| GET | `/audit/:id` | 200 con el registro; 404 si no existe; 400 si el id no es un ObjectId válido. |
| DELETE | `/audit/:id` | 204; 404 si no existe; 400 si el id es inválido. |

Parámetros de `GET /audit`: `limit` debe ser entero > 0 (no numérico o <= 0 → 400); valores > 100 se recortan a 100. `skip` debe ser entero >= 0 (si no, 400).

Registro de auditoría: `{ id, request, result, createdAt }`. `request` es el body recibido **tal cual** (incluidos campos desconocidos; no se reescribe con el resultado de la validación); `result` es `{x,y}` o `null`.

## 4. Reglas de dominio

### 4.1 Normalización previa

- Distancia euclídea desde (0,0). Se compara el **cuadrado** de la distancia con 100² = 10000 para evitar errores de coma flotante. Distancia exactamente 100 es **válida**; mayor se ignora.
- Se ignoran los puntos con `enemies.number == 0` (la validación ya rechaza negativos).
- Distancia calculada **una vez** por punto.

### 4.2 Tipos de protocolo

**Filtros** (descartan puntos):

| Protocolo | Regla |
|---|---|
| `avoid-mech` | Descarta puntos con enemigo `mech`. |
| `avoid-crossfire` | Descarta puntos con `allies > 0`. |

**Preferencias** (comparadores; ordenan candidatos):

| Protocolo | Prioridad | Regla |
|---|---|---|
| `assist-allies` | 10 | Prefiere puntos con `allies > 0`. Fallback: si ninguno cumple, no descarta nada. |
| `prioritize-mech` | 20 | Prefiere puntos con `mech`. Fallback: si ninguno cumple, cualquier otro vale. |
| `closest-enemies` | 30 | Menor distancia. |
| `furthest-enemies` | 30 | Mayor distancia. |

### 4.3 Prioridad

- El **orden en que llegan** los protocolos no influye. Cada protocolo tiene una prioridad numérica fija (menor número = se evalúa antes). Las preferencias de grupo van antes que las de distancia.
- Los comparadores se encadenan por prioridad: el siguiente solo desempata cuando el anterior da empate.
- Los protocolos recibidos son siempre compatibles entre sí. No se valida la incompatibilidad (p. ej. closest + furthest); si llegara, gana el primero por prioridad estable.
- Protocolos duplicados en la petición se deduplican.

### 4.4 Desempate final

Si todos los comparadores empatan, gana el **primer punto en orden de llegada**. Se obtiene solo con un único recorrido y comparación estricta (el candidato sustituye al mejor únicamente si es estrictamente mejor), sin lógica adicional. Sin comparadores (`protocols` vacío), se devuelve el primer punto válido.

### 4.5 Algoritmo

1. Para cada punto: calcular `distSq`; descartar si `distSq > 10000`, `number == 0` o si algún filtro lo rechaza.
2. Si sobrevive, compararlo con el mejor actual con la cadena de comparadores; quedarse con el mejor.
3. Devolver sus coordenadas o `null`.

Complejidad O(n · p), con p = número de protocolos (constante pequeña). Un solo recorrido, sin `sort`.

## 5. Extensibilidad

Un protocolo nuevo = **un fichero** que implementa `Protocol { name, priority, filter?, compare? }` + **una línea** en el registro. No se toca el pipeline, el servicio ni los controladores. La validación de `protocols` se alimenta del registro, así que acepta el nombre nuevo automáticamente.

## 6. Requisitos no funcionales

- Tamaño máximo del body JSON: **5 MB** (el defecto de Express, 100 KB, daría 413 con scans grandes).
- Máximo de **50.000 puntos** en `scan` y **100 elementos** en `protocols`; si se superan, 400. La longitud se comprueba antes de validar los elementos, y un 400 devuelve como mucho **20 errores**: sin estos topes, un body inválido de 5 MB generaba un error por elemento y agotaba la memoria.
- Los campos desconocidos que Mongo no puede almacenar (carácter nulo en la clave, clave `_bsontype`, anidamiento excesivo) dan **500**, como cualquier fallo de persistencia: no se devuelve un objetivo sin auditar.
- Persistencia obligatoria: si la auditoría no se puede guardar (p. ej. Mongo caído), `POST /radar` responde **500** aunque el cálculo estuviera hecho. **Decisión**: el enunciado exige persistir cada petición y resultado en un sistema crítico, así que no se devuelve un objetivo no auditado. Alternativa: responder igualmente y registrar el fallo. Con Mongo caído se espera como máximo **3 s** a encontrar servidor (`serverSelectionTimeoutMS`; el driver espera 30 s por defecto); el mismo límite se aplica al arrancar.

- Capas: routes → controller → service → dominio puro → repository (interfaz + implementación Mongo). El dominio no importa Express ni Mongoose.
- Validación y manejo de errores en middleware.
- Tests unitarios del dominio (Jest).

## 7. Entregables

- Código fuente TypeScript.
- `scripts/audit-list.sh`, `scripts/audit-get.sh <id>`, `scripts/audit-delete.sh <id>`.
- `README.md`: instalación, Mongo con docker compose, ejecución, tests, uso de scripts.
- `BITACORA.md` actualizada al cierre de cada fase.

## 8. Criterios de aceptación

- `./tests.sh` pasa los 13 casos.
- Tests unitarios del dominio en verde.
- Auditoría funcional con los tres scripts.

## 9. Decisiones

Propuestas por la unidad y validadas por el ingeniero (con los ajustes indicados).

| # | Decisión | Estado |
|---|---|---|
| D1 | Empate total → primer punto en orden de llegada (recorrido único, comparación estricta). | Aprobada. |
| D2 | `protocols: []` es válido y devuelve el primer punto válido. El enunciado no lo cubre; **decisión del ingeniero**. Alternativa defendible: 400. | Aprobada, documentada como decisión. |
| D3 | Protocolo desconocido → 400, validado contra el registro (cumple la extensibilidad). Además `protocols` debe ser array de strings, también con un solo protocolo, como en el ejemplo del enunciado y en los 13 casos de prueba; un string suelto da 400. No se validan incompatibilidades. | Aprobada con ajustes. |
| D4 | Valores inválidos → 400: `allies` y `enemies.number` negativos o no enteros; `type` distinto de soldier/mech; coordenadas no numéricas. `number == 0` → punto ignorado. | Aprobada, ampliada. |
| D5 | Los 400 no se auditan: no hay resultado que registrar. **Decisión explícita**; en un sistema crítico podría interesar auditar rechazos. | Aprobada, documentada como decisión. |
| D6 | `DELETE` → 204. Id inexistente en GET/DELETE → 404. Id con formato inválido → 400. | Aprobada, ampliada. |
| D7 | `scan: []` → 200 `null`, auditado. | Aprobada. |
| D8 | `GET /audit`: array plano, orden `createdAt` desc, total en `X-Total-Count`, `limit` > 100 recortado a 100, `limit` inválido → 400. Si se prefiriera envoltorio `{items,total,limit,skip}`, documentarlo en el README. | Aprobada, ampliada. |
| D9 | Auditoría guarda el body original sin reescribir; límite de body 5 MB; fallo de persistencia → 500 (ver §6). | Añadida tras revisión del ingeniero. |
| D10 | Topes de 50.000 puntos, 100 protocolos y 20 errores por respuesta (ver §6). | Propuesta por la unidad en la revisión final, aprobada por el ingeniero. |
