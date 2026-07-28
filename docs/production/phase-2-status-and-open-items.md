# Fase 2: estado y pendientes

Cierre de la Fase 2 del roadmap (`legacy-feature-promotion-roadmap.md`), carga
de datos y asistencia. Este documento existe para que una sesión nueva pueda
continuar sin la conversación original.

## Qué está entregado

Rama `feat/data-entry-attendance`, sacada de `main` una vez que la Fase 1 se
mergeó ahí. `main` ahora sí refleja lo que corre en producción.

- Clave natural `(organization_id, organization_form_template_id, player_id,
  recorded_at)` sobre `form_responses`. `submit_form_response` pasó de `insert`
  a upsert: corregir una respuesta es reenviarla con el mismo `recorded_at`.
- `submit_form_response_batch`, que respalda la grilla: una verificación de
  permiso, una de publicación, y después un upsert validado por entrada, todo
  en una transacción. Rechaza lote vacío, más de 200 entradas y jugador
  repetido.
- Auditoría: `form_response.submitted`, `form_response.updated` y
  `form_response.batch_submitted`. Ninguna lleva valores de respuesta.
- Módulo `src/modules/dataEntry/` con `/data-entry` (hub), `/data-entry/attendance`
  (grilla plantel × fecha) y `/data-entry/form/:definitionKey` (runner genérico
  dirigido por el JSON de `fields`).
- Capacidad `data-entry.access` para owner, coach, medical y nutritionist.
- "Carga de datos" salió de la lista "Próximamente" del inicio.

Verificación al cierre: lint, typecheck, typecheck:edge y build en 0;
Vitest 31 archivos / 206 tests; pgTAP 10 archivos / 315 aserciones;
Playwright 19 tests.

## Estado de producción

Desplegada el 2026-07-28. Las dos migraciones se aplicaron al proyecto Supabase
`AMS` (`dgwqfysptggofurenlze`) con `supabase db push`; esta vez el ledger remoto
coincidía con el local y no hizo falta reparar nada. Antes de aplicar: 0
respuestas, 1 activación, 1 jugador, 1 organización, así que el índice único no
tenía duplicados posibles.

El código se desplegó con `vercel --prod` desde `main`, ya con las Fases 1 y 2
mergeadas, y quedó aliased a `ams-seven-vert.vercel.app`.

Dos cosas que conviene saber para la próxima sesión:

- **La Production Branch del proyecto Vercel sigue siendo
  `feat/form-catalog-foundation`.** Ningún push de esta sesión disparó un
  build, ni el de `main`. El despliegue salió por CLI. Hasta que ese campo
  cambie a `main` en el panel, un push a esa rama vieja pisa producción con el
  código de la Fase 1, y los pushes a `main` no despliegan nada.
- Ni el plugin de Vercel ni su servidor MCP exponen herramientas para cambiar
  esa configuración o para disparar un redeploy de un proyecto conectado a git:
  todo lo que ofrecen es lectura, más un `deploy_to_vercel` que sube un árbol de
  archivos. El camino agéntico para desplegar este proyecto es la CLI.

## Por qué el upsert y no un RPC de corrección

La Fase 1 dejaba insertar dos respuestas del mismo atleta para la misma sesión,
y "corregir" no tenía camino. Una grilla masiva rompe eso la primera vez que
alguien toca guardar dos veces. Con la clave natural hay un solo camino de
escritura por forma en lugar de dos que pueden divergir, y la grilla normaliza
`recorded_at` a medianoche UTC de la fecha elegida, así que reenviar el martes
corrige el martes. Un parte de lesión cargado a otra hora conserva otro
`recorded_at` y no colisiona.

Detalle de implementación que conviene conocer: PL/pgSQL prohíbe que una
variable `rowtype` comparta una lista `INTO` con otro destino, así que no se
puede devolver la fila y `xmax <> 0` en el mismo `returning`. Ambos comandos
resuelven la distinción con un `select ... for update` previo, que además
serializa correcciones concurrentes de la misma respuesta.

## Pendientes de la Fase 1 cerrados aquí

Claves de campo duplicadas (check en el catálogo más rechazo en
`parseFormFields`), índice `(organization_id, submitted_by_user_id)`,
`has_form_domain_access` pasada a `security invoker`, spec de la Fase 1
corregido, y `/admin/forms` con spec de Playwright.

Queda abierto el punto 5 de la Fase 1: los envoltorios `(select ...)` de las
políticas son SubPlans correlacionados que se evalúan por fila. Conviene
revisarlo con un plan de ejecución real cuando `form_responses` crezca.

## Hallazgos ajenos a la fase

Tres cosas estaban rotas desde antes y se arreglaron para poder verificar:

1. **`npm run test:e2e` nunca había pasado.** `auth.setup.ts` esperaba
   `getByRole('heading', { name: 'AMS' })`, y nunca existió un encabezado con
   ese nombre: la marca es un `<strong>` dentro de un enlace. El setup fallaba
   y los 13 tests reales no llegaban a correr, así que dos desfasajes más
   quedaron ocultos: la invitación fallaba con 500 porque en esta máquina nunca
   se creó `supabase/functions/.env` desde su `.env.example` —el paso ya está
   documentado en `docs/operations/bootstrap-and-environments.md`—, y
   `roster.spec.ts` esperaba `(archivado)` cuando la pantalla dice
   `· archivado` desde `ffd7eee`.
2. **`RosterAdminPage.test.tsx` fallaba de forma reproducible.** Una sola
   evaluación de `*ByRole(..., { name })` calcula el nombre accesible de cada
   candidato y cuesta unos 2,8 s en esta máquina, más que el timeout de 1000 ms
   de Testing Library. El primer intento agotaba el presupuesto y `waitFor`
   nunca reintentaba, aunque el dato llegaba a los ~100 ms. Se subió
   `asyncUtilTimeout` a 10 s y `testTimeout` de Vitest a 30 s, el primero por
   debajo del segundo para que una espera agotada falle con el mensaje útil de
   Testing Library.

## Límite deliberado

- Sin captura para el jugador. Que un jugador cargue su propio check-in de
  bienestar es Fase 3, que es dueña de la experiencia de wellness completa. El
  hub filtra por capacidad de escritura, así que un jugador lo ve vacío.
- Sin pantalla de historial. La lectura llega hasta donde hace falta para
  corregir. El historial por dominio es Fase 3; los reportes, Fase 4.
- Sin importación CSV. La pantalla legacy tenía una, pero el roadmap exige que
  toda importación sea idempotente, informe errores por fila y registre actor,
  archivo y resultado. Es una entrega propia.

## Pendientes, en orden de importancia

1. La grilla de asistencia carga el plantel completo sin paginar. Con un plantel
   de más de 200 atletas el lote se rechaza por el límite del comando, y la
   pantalla todavía no lo comunica antes de intentar guardar.
2. `submit_form_response_batch` valida entrada por entrada y corta en la
   primera que falla, así que informa un solo error por intento. Con una grilla
   grande eso obliga a guardar, corregir y reintentar de a uno.
3. Dos envíos simultáneos de la misma respuesta por primera vez pueden auditar
   `submitted` en el que terminó actualizando. La ventana es estrecha y la
   consecuencia es una etiqueta de auditoría imprecisa, nunca una respuesta
   perdida o duplicada.
4. El runner genérico no muestra las respuestas ya cargadas de otras fechas, así
   que corregir exige recordar atleta y fecha.
5. Varias aserciones de `008_form_catalog_rls.test.sql` cuentan filas de forma
   global, así que `npm run test:db` exige `npx supabase db reset` antes si
   quedó estado de una corrida de Playwright. `010_form_capture.test.sql` sí
   acota sus contadores a lo que crea su propia transacción; conviene llevar
   `008` al mismo criterio.

## Próximo paso

Fase 3 del roadmap: wellness, nutrición, medicina y preparación física como
entregas independientes. Wellness primero, porque valida el patrón de datos
sensibles antes de que medicina lo herede. Cada entrega termina con políticas
específicas, repositorio, formulario, consulta histórica y prueba de
aislamiento organizacional.
