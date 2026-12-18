Vamos a hacer una prueba tecnica de backend con Spec-Driven Development.
Stack obligatorio: Node + Express + TypeScript + MongoDB. Puerto 8888.
En la raiz estan tests.sh y test_cases.txt: son el criterio de
aceptacion (comparan el string exacto de la respuesta).
Ya existen package.json, tsconfig.json, jest.config.js, docker-compose.yml
(Mongo), .env.example y BITACORA.md: usalos y no los rehagas.

IMPORTANTE: NO escribas codigo todavia. Fase 1: crea en /specs los
ficheros spec.md, plan.md y tasks.md. Espera mi revision antes de implementar.

CONTEXTO
Modulo de seleccion de objetivos de un droide. POST /radar recibe
{protocols: string[], scan: [{coordinates:{x,y}, enemies:{type:"soldier"|"mech",
number}, allies?:number}]} y devuelve {"x":N,"y":N} del punto a atacar.
Ademas hay que persistir cada peticion y resultado en Mongo y exponer
GET /audit, GET /audit/:id y DELETE /audit/:id.

REGLAS DE DOMINIO
- Distancia euclidea desde (0,0). Puntos con distancia > 100 se ignoran
  (100 es valido). Puntos con enemies.number <= 0 se ignoran.
- Dos tipos de protocolo:
  * Filtros: avoid-mech (descarta mech), avoid-crossfire (descarta puntos con allies > 0).
  * Preferencias (comparadores): assist-allies, prioritize-mech, closest-enemies, furthest-enemies.
- assist-allies y prioritize-mech son preferencias con fallback: si ningun
  punto cumple, no se descarta nada y se pasa al siguiente criterio.
- El ORDEN en que llegan los protocolos NO determina la prioridad. Cada
  protocolo tiene una prioridad numerica fija: preferencias de grupo
  (assist-allies, prioritize-mech) antes que las de distancia
  (closest-enemies, furthest-enemies). Los tests 12 y 13 lo demuestran.
- Los protocolos recibidos son siempre compatibles entre si.
- Sin objetivo valido: responder 200 con null y auditar igualmente.
- Body invalido: 400.

DISENO (decisiones mias, respetalas)
- Strategy + Registry: interfaz Protocol { name, priority, filter?, compare? }.
  Un protocolo nuevo = un fichero + una linea de registro, sin tocar nada mas.
- Pipeline: filtros -> comparadores ordenados por priority y encadenados -> mejor punto.
- Eficiencia: O(n). Distancia calculada una vez por punto, un unico
  recorrido quedandose con el mejor. Sin sort.
- Capas: routes -> controller -> service -> dominio puro -> repository
  (interfaz + implementacion Mongo con Mongoose). El dominio no importa
  Express ni Mongo.
- Errores y validacion en middleware. Configuracion por variables de entorno.

ENTREGABLES
- Scripts .sh en /scripts para listar auditoria, ver detalle y borrar un registro.
- README con instrucciones de ejecucion (incluida la Mongo con docker compose).
- Tests unitarios del dominio.

PROCESO
Cada decision relevante o correccion que te pida ira a BITACORA.md
(directrices, iteraciones, que se corrigio y por que). Manten ese fichero
actualizado al final de cada fase.
