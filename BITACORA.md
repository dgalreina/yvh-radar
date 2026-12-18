# Bitacora de la mision

Registro del proceso de desarrollo asistido por IA: directrices, fases de recalibracion y prompts exactos.

## 0. Diseño y revisión en chat con otro asistente

Antes de abrir Claude Code, el diseño y la revisión se hicieron en una conversación
con otro asistente (Claude en chat), que no tocó el proyecto. Aquí se registra qué
propuso el asistente y qué decidí yo.

### Mensajes míos (literales)

1. (Adjunto el PDF) "Mira tengo que hacer esta aplicación, hacemos un primer planteamiento? Lo resolvemos con sdd?"
2. (respuesta a dudas del asistente) "A tus dudas. La 1 la doy por supuesta. La 2 como dice ese en caso negativo cualquier
   otro pues es preferencia. 3. Supongo que devolvemos un null o algo así? Y objeto vacío?
   4. No lo sé"
3. (Adjunto tests.sh y test_cases.txt)

### Propuestas del asistente
- Patrones: Strategy + Registry; pipeline filtros -> comparadores; capas.
- Separar protocolos en filtros y preferencias; prioridad numérica fija por protocolo.
- Eficiencia O(n) con un único recorrido, sin ordenar.
- Esqueleto del proyecto y prompt inicial para Claude Code.
- Validó el diseño contra los 13 casos de test con una implementación desechable (no incluida).
- Detectó en la revisión de la spec la incoherencia D4 y los tres desvíos de F4
  (body original, límite de 100 KB, 500 si cae Mongo).

### Decisiones mías
- Usar SDD y este método: diseñar en chat y ejecutar en Claude Code.
- Interpretar assist-allies y prioritize-mech como preferencias con fallback.
- Sin objetivo válido: `null` (propuesta mía, adoptada).
- D2 (`protocols: []` válido): decisión mía tras dudar con el asistente.
- Aceptar o ajustar D1-D8 tras la revisión, y pasar la corrección a Claude Code (F2, F4).

## 1. Directrices entregadas a la unidad

- Stack obligatorio: Express, TypeScript, MongoDB. Puerto 8888.
- Metodo: Spec-Driven Development (spec -> plan -> tasks -> implementacion).
- Criterio de aceptacion: `tests.sh` (comparacion exacta del string de respuesta).
- Decisiones de diseno (propuestas por el asistente de chat, ver seccion 0, y adoptadas por el ingeniero):
  - Strategy + Registry con prioridad numerica por protocolo.
  - Dos tipos de protocolo: filtros y preferencias (comparadores).
  - El orden de llegada de los protocolos no determina la prioridad.
  - Eficiencia O(n): un unico recorrido, sin ordenar.
  - Sin objetivo valido: 200 con `null`, y se audita igualmente.

## 2. Fases de recalibracion

| # | Que propuso la unidad | Que corregi y por que |
|---|-----------------------|-----------------------|
| F1 | Genera `specs/spec.md`, `plan.md` y `tasks.md` sin codigo, segun el prompt inicial. Anade decisiones propias (D1-D8 en spec.md: desempate por orden de llegada, `protocols` vacio permitido, protocolo desconocido -> 400, 400 no auditados, DELETE 204, paginacion en `/audit`) y compara `distSq` con 10000 para evitar coma flotante en el limite de 100. | Las decisiones D1-D8 son de la IA, no mias: las valido o corrijo antes de implementar. Verificado a mano que los tests 9-13 salen con las prioridades definidas (prioritize-mech=20 antes que closest=30). |
| F2 | (Revision de F1) La unidad propuso D1-D8. | Aprobadas todas, con correcciones mias: (D2, D5) dejar escritas como decisiones del ingeniero; (D3) validar `protocols` como array de strings contra el registro, sin validar incompatibilidades; (D4) incoherencia detectada por el asistente de chat y validada por mi: si `allies` negativo da 400, `enemies.number` negativo/no entero tambien, y 0 solo ignora el punto; validar `type` y coordenadas; (D6) 404 en id inexistente y 400 en id con formato invalido; (D8) orden por fecha desc, array plano con total en `X-Total-Count`, `limit` invalido -> 400 y >100 recortado. Spec y plan actualizados. |
| F3 | Implementacion completa (T1-T22): dominio con Strategy+Registry, pipeline O(n), persistencia Mongoose, HTTP con zod, scripts y README. | Adaptaciones al repo existente: los tests van junto al codigo (`src/**/*.test.ts`, segun `jest.config.js`) y se usa `tsx` en vez de `ts-node-dev`; unica dependencia nueva, `zod`. **Desvio de proceso de la IA**: el plan decia TDD (test primero) pero escribio el dominio antes que los tests; compensado con 36 tests (incl. los 13 de `test_cases.txt` leidos del fichero, limite 100/100.01, fallbacks, orden de protocolos, extensibilidad). Verificado: `npm test` 36/36, `tsc` sin errores, `./tests.sh` 13/13 contra Mongo real, y a mano 400/404/204/`X-Total-Count`/limit/skip/ids invalidos/JSON malformado y los tres scripts. |
| F4 | (Revision de F3 hecha con el asistente de chat; el ingeniero la valida y pide corregirla) Se detectan tres desvios que la unidad no habia visto: (1) `validateBody` reemplazaba `req.body` por la salida de zod, que descarta campos desconocidos, asi que la auditoria no guardaba el body "tal cual"; (2) `express.json()` limita a 100 KB y un scan grande daria 413; (3) si Mongo cae, `POST /radar` da 500. | (1) Corregido en codigo: ya no se reescribe `req.body`. (2) Limite subido a 5 MB. (3) Decision mia, documentada en spec: se mantiene el 500 porque el enunciado exige persistir en un sistema critico y no se devuelve un objetivo sin auditar. Nuevo `src/app.test.ts` (5 tests HTTP con repositorio en memoria) que cubre string exacto, body original auditado, scan de ~1 MB, 500 por fallo de persistencia y 400 no auditado. Total 41 tests. |
| F5 | (Revision final con Claude Opus en Claude Code, primero en solo lectura) Confirma 41/41 tests, `tsc` sin errores y `./tests.sh` 13/13. Propone: (1) dar permiso de ejecucion a los `.sh`, que en Linux dan `Permission denied`; (2) aceptar `protocols` como string suelto, por la frase "Protocolo o lista de protocolos"; (3) reducir la espera con Mongo caido, que tardaba 30 s en dar el 500; (4) anadir tests de `/audit`; (5) que `auditService` no importe `HttpError` de la capa HTTP; (6) valorar un resumen en `GET /audit` en vez de los scans completos, aunque recomienda dejarlo; (7) regenerar el zip, que llevaba finales de linea CRLF y fallaba en Linux. | (2) **Rechazada por mi**: una lista es un array, y tanto el ejemplo del enunciado (con un solo protocolo) como los 13 casos usan array; se mantiene D3, con el motivo anadido en la spec. (6) **No se aplica**, siguiendo la recomendacion de la unidad: `limit` ya acota el numero de registros y el listado muestra la peticion completa. **Aplicadas** (1), (3), (4) y (5): permisos en git; `serverSelectionTimeoutMS` de 3 s; 11 tests nuevos de `/audit`; `NotFoundError` en la capa de aplicacion, que el `errorHandler` traduce a 404. (7) **Aplicada**: zip regenerado desde git con finales de linea LF y permisos de ejecucion. Verificado: `npm test` 52/52, `tsc` sin errores, `./tests.sh` 13/13 contra Mongo real y 500 en 3,0 s con Mongo parado. Esta fila la redacto la unidad a peticion mia. |
| F6 | (Segundo repaso con Claude Opus, a peticion mia, instalando el zip desde cero) Detecta un fallo que la unidad no vio en F5: un body invalido con muchos elementos generaba un error por elemento; con 4,8 MB, la respuesta 400 ocupaba 165 MB y el proceso llegaba a 1,4 GB de memoria. Subir el limite del body a 5 MB en F4 lo habia agravado. Tambien: (2) `npm audit` avisa de `mongoose` y `zod`; (3) algunos campos desconocidos que Mongo no puede guardar dan 500; (4) `plan.md` y README desfasados. | (1) **Corregido**: maximo de 50.000 puntos y 100 protocolos, comprobado antes de validar los elementos, y 20 errores por respuesta. Mismo body: 177 MB de memoria y respuesta de menos de 0,1 MB. Actualizar `zod` no bastaba: se probo y consumia mas. (2) **Corregido**: `mongoose` 9 y `zod` 4, 0 avisos en `npm audit --omit=dev`; los de MongoDB no afectaban a este uso. (3) **Se mantiene** el 500 y se documenta en la spec: no se devuelve un objetivo sin auditar. (4) **Corregido**. Verificado: `npm test` 56/56 (4 tests nuevos), `tsc` sin errores y `./tests.sh` 13/13 contra Mongo real. Esta fila la redacto la unidad a peticion mia. |

## 3. Prompts exactos

### Prompt 1 (inicial)

Ver `PROMPT_INICIAL.md`.

### Prompt 2 (F2, revision de la spec)

> D1: de acuerdo. Con un unico recorrido y comparacion estricta (<, no <=) sale solo y es determinista.
> D2: de acuerdo. El enunciado no dice nada, y "sin criterios, el primero valido" es coherente. La alternativa (400) tambien seria defendible, asi que dejalo escrito en la spec como decision tuya.
> D3: de acuerdo, y es el mas importante. Validar contra el registro es lo que cumple el requisito de extensibilidad. Dos detalles: valida tambien que protocols sea un array de strings, y no valides combinaciones incompatibles (el enunciado garantiza que no llegan).
> D4: de acuerdo, pero hay una incoherencia con lo que le pedimos antes. Si allies negativo da 400, enemies.number negativo o no entero deberia tratarse igual. Propongo: 400 si es negativo o no entero, y con 0 el punto simplemente se ignora (no hay enemigos). Valida tambien que type sea soldier o mech y que las coordenadas sean numericas.
> D5: aceptable, con una pega. Un 400 no tiene resultado que auditar, asi que es coherente con "peticiones y resultados". Pero en un sistema "critico" podria interesar saber que se rechazo. No lo cambiaria, solo dejalo explicito en la spec como decision.
> D6: de acuerdo. Anade que DELETE y GET de un id inexistente devuelven 404, y que un id con formato invalido devuelve 400.
> D7: de acuerdo. Es coherente con la regla del "sin objetivo": peticion valida, resultado null, auditada.
> D8: de acuerdo, con dos cosas. Ordena por fecha descendente, porque el enunciado habla de "las ultimas interacciones". Y decide la forma de la respuesta: no sabemos si quien lo evalue espera un array plano. Lo mas seguro es devolver un array y poner el total en una cabecera (X-Total-Count). Si prefieres un envoltorio {items,total,limit,skip}, documentalo en el README. Ademas, limit no numerico o <= 0 deberia dar 400 y los valores por encima de 100 se recortan a 100.

### Prompt 3 (F3, aprobacion)

> Adelante

### Prompt 4 (F3b, publicacion)

> subelo a mi cuante de github como repo publico

### Prompt 5 (entrega)

> genera tambien el zip de entrega

### Prompt 6 (F4, revision de la implementacion)

> Auditoria "tal cual". La spec dice que request es el body recibido tal cual, pero validateBody sustituye req.body por el resultado de zod, que descarta campos desconocidos. Para un registro de auditoria, guarda el body original (o cambia la spec).
> Limite de tamano. express.json() tiene un limite de 100 KB por defecto. Un scan muy grande daria 413. Los tests caben de sobra (el mayor pesa unos 4 KB por linea), asi que es opcional, pero sube el limite si quieres cubrirlo.
> Si Mongo cae, POST /radar devuelve 500 aunque el calculo estaba hecho. Dado que el enunciado exige persistir, es defendible; anotalo como decision en la spec.

### Prompt 7 (F5, revisión con Opus)

> dada las especificacion que te mando y los test echa un ojo a este proyecto y dime si lo ves optimo, eficiente y en definitiva perfecto. No modifiques nada, solo notificamelo

### Prompt 8 (F5, seguimiento de la revision)

> he rellenado la bitacora

> pero espera independientemente de la bitacora, me diste antes mejoras reales del codigo

### Prompt 9 (F5, rechazo de la propuesta 2)

> el 2 no se... entiendo que lista de protocolos es un array

### Prompt 10 (F5, aplicacion de las mejoras)

> si aplicalas y rellena la bitacora con lo que creas conveniente

### Prompt 11 (F5, aprobacion del commit, el push y el zip)

> si

### Prompt 12 (F6, segundo repaso)

> repasa de nuevo el codigo, lo ves perfecto ahora?

### Prompt 13 (F6, aprobacion de las correcciones)

> si
