# Bitacora de la mision

Registro del proceso de desarrollo asistido por IA: directrices, fases de recalibracion y prompts exactos.

## 1. Directrices entregadas a la unidad

- Stack obligatorio: Express, TypeScript, MongoDB. Puerto 8888.
- Metodo: Spec-Driven Development (spec -> plan -> tasks -> implementacion).
- Criterio de aceptacion: `tests.sh` (comparacion exacta del string de respuesta).
- Decisiones de diseno tomadas por el ingeniero (no propuestas por la IA):
  - Strategy + Registry con prioridad numerica por protocolo.
  - Dos tipos de protocolo: filtros y preferencias (comparadores).
  - El orden de llegada de los protocolos no determina la prioridad.
  - Eficiencia O(n): un unico recorrido, sin ordenar.
  - Sin objetivo valido: 200 con `null`, y se audita igualmente.

## 2. Fases de recalibracion

| # | Que propuso la unidad | Que corregi y por que |
|---|-----------------------|-----------------------|
| F1 | Genera `specs/spec.md`, `plan.md` y `tasks.md` sin codigo, segun el prompt inicial. Anade decisiones propias (D1-D8 en spec.md: desempate por orden de llegada, `protocols` vacio permitido, protocolo desconocido -> 400, 400 no auditados, DELETE 204, paginacion en `/audit`) y compara `distSq` con 10000 para evitar coma flotante en el limite de 100. | Pendiente de mi revision. Las decisiones D1-D8 son de la IA, no mias: las valido o corrijo antes de implementar. Verificado a mano que los tests 9-13 salen con las prioridades definidas (prioritize-mech=20 antes que closest=30). |
| F2 | (Revision de F1) La unidad propuso D1-D8. | Aprobadas todas, con correcciones mias: (D2, D5) dejar escritas como decisiones del ingeniero; (D3) validar `protocols` como array de strings contra el registro, sin validar incompatibilidades; (D4) incoherencia detectada: si `allies` negativo da 400, `enemies.number` negativo/no entero tambien, y 0 solo ignora el punto; validar `type` y coordenadas; (D6) 404 en id inexistente y 400 en id con formato invalido; (D8) orden por fecha desc, array plano con total en `X-Total-Count`, `limit` invalido -> 400 y >100 recortado. Spec y plan actualizados. |
| F3 | Implementacion completa (T1-T22): dominio con Strategy+Registry, pipeline O(n), persistencia Mongoose, HTTP con zod, scripts y README. | Adaptaciones al repo existente: los tests van junto al codigo (`src/**/*.test.ts`, segun `jest.config.js`) y se usa `tsx` en vez de `ts-node-dev`; unica dependencia nueva, `zod`. **Desvio de proceso de la IA**: el plan decia TDD (test primero) pero escribio el dominio antes que los tests; compensado con 36 tests (incl. los 13 de `test_cases.txt` leidos del fichero, limite 100/100.01, fallbacks, orden de protocolos, extensibilidad). Verificado: `npm test` 36/36, `tsc` sin errores, `./tests.sh` 13/13 contra Mongo real, y a mano 400/404/204/`X-Total-Count`/limit/skip/ids invalidos/JSON malformado y los tres scripts. |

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

### Prompt 4

(pegar aqui cada prompt posterior, tal cual se emitio)
