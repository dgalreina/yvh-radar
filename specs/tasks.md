# Tareas

Marca `[x]` al completar. Cada bloque termina con una entrada en `BITACORA.md`.

## Fase 1 — Especificación
- [x] spec.md, plan.md, tasks.md
- [x] Revisión del ingeniero (D1–D8 aprobadas con ajustes, ya aplicados en spec.md y plan.md)

## Fase 2 — Andamiaje
- [x] T1. Revisar `package.json`, `tsconfig.json`, `jest.config.js`, `.env.example`, `.gitignore` existentes; completar dependencias y scripts npm.
- [x] T2. `config.ts` (env) y estructura de carpetas.
- [x] T3. `docker-compose.yml` con Mongo (verificar el existente).

## Fase 3 — Dominio (TDD: test primero)
- [x] T4. Tipos (`Point`, `Candidate`) e interfaz `Protocol`.
- [x] T5. Protocolos filtro: `avoid-mech`, `avoid-crossfire` + tests.
- [x] T6. Protocolos comparadores: `assist-allies`, `prioritize-mech`, `closest-enemies`, `furthest-enemies` + tests.
- [x] T7. `registry.ts`.
- [x] T8. `selectTarget` (pipeline O(n), distSq, límite 100, number <= 0, desempate) + tests.
- [x] T9. Test parametrizado con los 13 casos de `test_cases.txt`.
- [x] T10. Test de extensibilidad (protocolo nuevo sin tocar el pipeline).

## Fase 4 — Persistencia y aplicación
- [x] T11. `AuditRepository` (interfaz) + modelo Mongoose + `MongoAuditRepository`.
- [x] T12. `RadarService` (calcula y audita) y `AuditService`.

## Fase 5 — HTTP
- [x] T13. Esquema zod de `/radar` alimentado por el registro.
- [x] T14. Middleware (incl. validación de ids y query de `/audit`): validación, errorHandler (incl. JSON malformado y id inválido), notFound.
- [x] T15. Rutas y controladores: `POST /radar`, `GET /audit`, `GET /audit/:id`, `DELETE /audit/:id`.
- [x] T16. `app.ts` y `server.ts`.

## Fase 6 — Verificación
- [x] T17. `docker compose up -d`, arrancar servidor, `./tests.sh` → 13/13.
- [x] T18. Probar a mano 400 (body, limit, id), `null`, 404, `X-Total-Count`, borrado.
- [x] T19. `npm test` en verde, `tsc --noEmit` sin errores.

## Fase 7 — Entregables
- [x] T20. `scripts/audit-list.sh`, `audit-get.sh`, `audit-delete.sh`.
- [x] T21. `README.md`.
- [x] T22. `BITACORA.md` final: directrices, iteraciones, prompts exactos.
- [ ] T23. Empaquetado / repositorio (pendiente: decisión del ingeniero, ver nota en BITACORA).
