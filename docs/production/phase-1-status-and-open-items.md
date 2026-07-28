# Fase 1: estado y pendientes

Cierre de la Fase 1 del roadmap (`legacy-feature-promotion-roadmap.md`),
desplegada en producción el 2026-07-27. Este documento existe para que una
sesión nueva pueda continuar sin la conversación original.

## Qué está entregado

Rama `feat/form-catalog-foundation`, 22 commits, sin mergear a `main`.
Producción corre esa rama; `main` sigue en `4dfa39e`.

- Catálogo global versionado (`form_template_definitions`), activación por
  organización (`organization_form_templates`) y respuestas
  (`form_responses`), en tres migraciones aditivas.
- `app_private.has_form_domain_access` concentra la matriz rol→dominio.
  `app_private.player_may_access_own` más `is_linked_player` cubren el acceso
  propio del jugador.
- RLS de solo lectura en las tres tablas. Toda escritura pasa por
  `publish_form_template`, `retire_form_template` y `submit_form_response`,
  que auditan.
- Módulo `src/modules/forms/` y ruta `/admin/forms` protegida por
  `forms.manage`.

Verificación al cierre: lint, typecheck, typecheck:edge y build en 0;
Vitest 27 archivos / 164 tests; pgTAP 9 archivos / 286 aserciones.

## Límite deliberado

La Fase 1 entrega el contrato de datos, no la captura. Publicar una plantilla
la activa para la organización y nada más. `submit_form_response` y
`formsRepository.submitResponse` existen y están probados, pero **ninguna
pantalla los invoca**. Eso es la Fase 2.

## Estado de producción

Proyecto Supabase `AMS` (`dgwqfysptggofurenlze`, sa-east-1).
Al 2026-07-27: 1 organización, 1 miembro, 1 jugador, 1 plantilla publicada,
0 respuestas. Catálogo con sus 5 definiciones.

El ledger de migraciones estuvo desalineado: producción tenía las 7
migraciones de plataforma bajo versiones inexistentes en el repo
(`20260726210316`-`210412`). Se repararon con `supabase migration repair`
—las 7 locales marcadas como aplicadas, las 7 fantasma revertidas— antes de
aplicar las 3 nuevas. Si vuelve a aparecer una divergencia así, revisar el
ledger antes de cualquier `db push`.

## Pendientes, en orden de importancia

Ninguno bloquea. Conviene cerrarlos antes de que la Fase 2 cargue datos
reales, mientras las tablas siguen casi vacías.

1. `/admin/forms` no tiene spec de Playwright. `tests/e2e/roster.spec.ts` es
   el modelo a seguir.
2. `parseFormFields` no rechaza claves de campo duplicadas. El spec declara
   que `key` es único dentro de una definición, pero esa invariante no está
   verificada ni en SQL ni en TypeScript.
3. `form_responses(organization_id, submitted_by_user_id)` no tiene índice de
   soporte. Borrar una membresía hace seq scan. Irrelevante hoy, no cuando la
   tabla crezca.
4. `has_form_domain_access` es `security definer` sin necesitarlo: no lee
   ninguna tabla directamente. Pasarla a `invoker` reduce la superficie
   privilegiada y además permite que Postgres la inline dentro de la política.
5. Los envoltorios `(select ...)` de las políticas nuevas son SubPlans
   correlacionados, no InitPlans izados. Se evalúan por fila. Aceptado como
   costo de tener políticas sin joins; conviene revisar el plan de ejecución
   con índices cuando `form_responses` crezca.
6. `organization_form_templates` usa `is_active_member` para lectura, así que
   un nutricionista ve que el club activó `medical.injury-report`. Es
   metadata de activación, no datos de respuesta, pero es una decisión de
   alcance que conviene dejar escrita.
7. El spec promete que el catálogo se agrupa por dominio y que los errores de
   escritura salen por toast de `sonner`. La implementación renderiza una
   lista plana y usa un `role="alert"` en línea, que es lo que hace
   `MembersPage`. Corregir el spec, no el código.

## Próximo paso

Fase 2 del roadmap: carga de datos y asistencia. Promover primero asistencia
y un formulario dinámico representativo, con validación, estados de envío,
edición controlada y trazabilidad. Termina cuando un entrenador autorizado
puede registrar y corregir respuestas, y un usuario sin capacidad recibe
denegación tanto en la interfaz como en la base.
