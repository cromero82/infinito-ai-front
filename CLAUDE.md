# CLAUDE.md — Frontend POS (`infinito-ai-front`)

Frontend Angular (paquete histórico Vex) del POS. **Proyecto ACTIVO**: aquí sí se modifica código en las próximas semanas.

## Stack y arranque

- Angular 21 · Angular Material · Tailwind · paquete base Vex.
- `npm run dev` → sirve en **`:4200`**. `npm start` = health server + FE. Build prod: `npm run build`.

## Contexto (leer bajo demanda)

- Reglas GUI en **`.cursor/rules/`**: las esenciales son `pos-app-map.mdc`, `pos-component-inventory.mdc`, `pos-route-inventory.mdc` y `tickets-pos-focus-coordinator.md`.
- Repos activos aliados: `pos-relational-data-service` (BE, `:8088`).

### ⚠️ Zona sensible: flujo Ventas / Tickets (foco y lectora)

El POS depende de una **lectora de código de barras** sobre `#productSearchInput`. Regla práctica: si el síntoma es *"se pierde texto"*, *"el modal se abre dos veces"* o *"el foco no vuelve al buscador"*:

1. Leer primero `.cursor/rules/tickets-pos-focus-coordinator.md` y `tickets-detalle-ticket-guardrails.mdc`.
2. Preferir `hold` / `release` / `requestDefaultFocus` (`TicketsPosFocusService`) **antes** de introducir nuevos `setTimeout` de foco.
3. Debounces de búsqueda: `400 ms` en `detalle-ticket.component.ts` y en `selector-productos.component.ts` (no acortar sin probar con lectora).

Narrativo de referencia: `PROJECT_CONTEXT.md` (raíz). Confirmación pagos electrónicos: `prompts-general-pos/contextos-ia/confirmacion-pagos-electronicos.md`.

## Reglas del repo

- No `git reset --hard`, no force-push, **no commitear sin pedido explícito**.
- No romper el ciclo de foco del buscador de productos (ver zona sensible).
- Los repos hermanos (BE, security, smtp, puente, launcher, `prompts-general-pos`) **no se modifican** salvo pedido explícito; se usan solo como contexto.

## Estilo (eficiencia de tokens)

- **No saludes**; no abras con "Claro/Perfecto/Listo".
- **Solo responde lo pedido**, directo y corto (bullets); no expliques el código ni el diff.
- No re-leas sin cambio; no adivines APIs/versiones — verifica leyendo.
- Al terminar: 1 línea de estado si aporta. Dato faltante → 1 pregunta concisa.