# Roadmap de promoción de funcionalidades legacy

## Propósito

Este documento permite continuar, en sesiones independientes, la incorporación
de las funcionalidades históricas de AMS a la aplicación productiva sin
debilitar autenticación, aislamiento entre organizaciones, autorización ni
trazabilidad.

La referencia funcional auditada es `origin/main` en el commit `3738bdd`
(`fix: remove Nutrición & Suplementación card from DataEntry`). La base
productiva reconciliada vive en `feat/ams-production-foundation`.

## Límite actual

El build estándar selecciona `src/app/ProductionApp.tsx`. El árbol histórico
completo permanece en `src/app/DemoApp.tsx` y solo se activa mediante
`npm run dev:demo` o `npm run build:demo`.

Producción expone actualmente:

- autenticación, callback, configuración de cuenta y espera de membresía;
- inicio productivo;
- consulta del plantel;
- administración de atletas y equipos;
- invitación y consulta de miembros;
- configuración básica de la organización;
- una ruta de auditoría informativa, todavía sin consulta de eventos;
- el catálogo de formularios en `/admin/forms`, con publicación y retiro por
  organización (Fase 1, desplegada el 2026-07-27).

La Fase 1 entrega el contrato de datos, no la captura. `submit_form_response`
y `formsRepository.submitResponse` existen y están probados, pero ninguna
pantalla los invoca todavía: publicar una plantilla la activa para la
organización y nada más. La carga de respuestas es la Fase 2.

## Despliegue

Los despliegues de este proyecto se bloquean antes de compilar si el autor
del commit no es un miembro del equipo de Vercel. La cuenta de Vercel es
`mati.cirillo@gmail.com`; commitear con otra identidad deja el despliegue en
estado `BLOCKED`, tanto desde un push de GitHub como desde la CLI, porque la
CLI reenvía la metadata de git local.

Antes de trabajar, verificar:

```powershell
git config user.email
```

Debe ser un email registrado en la cuenta de Vercel.

No se debe importar una página de `src/pages` directamente desde
`ProductionApp`. Cada promoción debe crear un módulo productivo bajo
`src/modules/<dominio>`, con repositorio tipado, autorización explícita y
pruebas propias.

## Inventario pendiente

| Dominio | Implementación histórica | Destino productivo sugerido | Dependencias principales |
|---|---|---|---|
| Calendario | `/calendar`, agenda, día, semana, mes, equipo, turnos y plantillas | `/calendar` | equipos, atletas, miembros, zonas horarias y RLS |
| Carga de datos | `/data-entry` y formularios físicos, asistencia, antropometría y formularios dinámicos | `/data-entry`, `/forms/:templateId` | catálogo de formularios, respuestas, capacidades y auditoría |
| Wellness | check-in y dashboard de predisposición | `/wellness`, `/dashboards/wellness` | formularios, respuestas temporales y visibilidad médica |
| Nutrición | formularios y dashboard antropométrico | `/nutrition`, `/dashboards/nutrition` | mediciones, unidades y acceso a datos sensibles |
| Medicina | partes de lesiones y dashboard médico | `/medical`, `/dashboards/medical` | clasificación de datos sensibles y políticas más restrictivas |
| Preparación física | campo, fuerza, GPS y dashboard físico | `/physical`, `/dashboards/physical` | sesiones, métricas, unidades e importación |
| Dashboards generales | manager, jugador, dashboards personalizados y constructor | `/dashboards` | fuentes productivas, filtros por organización y publicación |
| Reportes | filtros, tablas y exportación CSV | `/reports` | consultas paginadas, permisos de exportación y registro de auditoría |
| Secuencias de juego | carga, importación y dashboard analítico | `/sequences` | partidos, equipos, archivos e idempotencia de importación |
| Video tagging | reproductor, eventos, timeline, estadísticas, plantillas e informes IA | `/video` | almacenamiento, partidos, secuencias, procesamiento y costos |
| Administración legacy | usuarios, divisiones, matriz de permisos, branding y builders | rutas `/admin/*` específicas | membresías/capacidades productivas y comandos privilegiados |

`GameSequencesImport.tsx` existía como fuente histórica, aunque `main` ya
redirigía la navegación de importación hacia `DataEntry`. Su flujo debe
consolidarse en una sola experiencia productiva.

## Historial de datos de referencia

Las siguientes migraciones de `origin/main@3738bdd` son material de análisis,
no migraciones aptas para copiar directamente al esquema productivo:

- `supabase/migrations/20260701000000_foundation.sql`
- `supabase/migrations/20260701000100_video_tagging.sql`
- `supabase/migrations/20260701000200_youtube_tagging.sql`
- `supabase/migrations/20260701000300_sportscode_tagging.sql`
- `supabase/migrations/20260702000400_timeline_lanes.sql`
- `supabase/migrations/20260702000500_event_coordinates.sql`
- `supabase/migrations/20260710000000_event_forms.sql`
- `supabase/migrations/20260714000000_game_sequences.sql`

Para consultar una de ellas sin alterar el árbol:

```powershell
git show origin/main:supabase/migrations/20260710000000_event_forms.sql
```

Cada dominio debe recibir una migración nueva, posterior a las migraciones de
plataforma actuales. No se deben restaurar los ocho archivos dentro del
directorio activo porque su modelo de usuarios, divisiones y permisos precede
al modelo productivo de perfiles, organizaciones, membresías y capacidades.

## Reglas de arquitectura para cada promoción

1. La organización activa se obtiene del contexto autenticado; nunca se acepta
   un `organization_id` del navegador como autoridad.
2. Toda tabla funcional incluye pertenencia organizacional verificable y RLS.
3. Las escrituras privilegiadas pasan por RPC o Edge Function cuando necesitan
   comprobaciones que no puedan expresarse de forma segura desde el cliente.
4. Las consultas viven en un repositorio de dominio y usan
   `src/shared/api/supabase.ts` y los tipos generados.
5. Las rutas se protegen con `RequireCapability` y una entrada explícita en
   `src/app/router/routePolicy.ts`.
6. Los datos médicos, nutricionales y de wellness reciben capacidades
   separadas de lectura y escritura.
7. Los mocks y `localStorage` del modo demo no forman parte de la
   implementación productiva.
8. Toda importación es idempotente, informa errores por fila y registra actor,
   organización, archivo y resultado.
9. Las pantallas productivas reutilizan el shell y los tokens visuales actuales;
   no trasladan estilos globales legacy.
10. Los textos nuevos deben guardarse en UTF-8 y revisarse para evitar
    caracteres dañados heredados.

## Secuencia recomendada

### Fase 1: contratos y catálogo de datos

Crear capacidades por dominio, tablas de plantillas y respuestas, repositorios
tipados y auditoría de escrituras. Esta fase termina cuando dos organizaciones
de prueba no pueden leer ni modificar datos entre sí y el catálogo puede
publicarse sin depender de mocks.

### Fase 2: carga de datos y asistencia

Promover primero asistencia y un formulario dinámico representativo. Incorporar
validación, estados de envío, edición controlada y trazabilidad. Esta fase
termina cuando un entrenador autorizado puede registrar y corregir respuestas,
y un usuario sin capacidad recibe denegación tanto en UI como en base de datos.

### Fase 3: wellness, nutrición, medicina y preparación física

Migrar cada área como entrega independiente. Medicina se implementa después de
validar el patrón de datos sensibles con wellness. Cada entrega termina con
políticas específicas, repositorio, formulario, consulta histórica y prueba de
aislamiento organizacional.

### Fase 4: dashboards y reportes

Construir dashboards sobre repositorios productivos, sin consultas directas a
tablas desde componentes. Agregar paginación y exportación autorizada. Esta fase
termina cuando los indicadores coinciden con fixtures de base de datos
conocidos y las exportaciones quedan registradas.

### Fase 5: calendario

Modelar eventos, participantes, recurrencia, asistencia y zona horaria antes de
trasladar las siete vistas legacy. Esta fase termina con creación, edición,
cancelación y visualización consistente en escritorio y móvil.

### Fase 6: secuencias de juego

Promover partidos, secuencias e importación con claves idempotentes. Reutilizar
equipos y atletas del módulo de plantel. Esta fase termina cuando reimportar el
mismo archivo no duplica eventos y el dashboard respeta organización y equipo.

### Fase 7: video tagging

Separar almacenamiento del video, metadatos del partido, eventos etiquetados,
timeline, estadísticas e informes generados. Definir límites de tamaño, formato
y costo antes de habilitar cargas. Esta fase termina con un flujo completo
subir-reproducir-etiquetar-guardar-consultar y recuperación ante fallas.

### Fase 8: builders y administración avanzada

Reemplazar `UserManagement`, `DivisionManager` y `PermissionMatrix` por
extensiones del modelo productivo; luego promover constructores de formularios,
dashboards y branding. Esta fase termina sin duplicar la fuente de verdad de
membresías o capacidades.

## Método de trabajo por sesión

Al comenzar una sesión:

```powershell
git fetch origin
git status --short --branch
git log --oneline -5
npm test
```

Seleccionar un solo dominio y documentar:

- tablas y políticas que necesita;
- capacidades de lectura, escritura y administración;
- ruta productiva;
- repositorio y tipos públicos;
- estados vacío, carga, error y acceso denegado;
- prueba de aislamiento entre dos organizaciones.

La implementación debe seguir este orden dentro del dominio:

1. migración y pruebas SQL;
2. tipos generados;
3. repositorio;
4. pruebas del repositorio;
5. página y componentes productivos;
6. política de ruta;
7. prueba de navegación;
8. verificación visual en Preview.

## Verificación

Comprobación rápida durante el desarrollo:

```powershell
npx vitest run src/modules/forms
npm run typecheck
npm run build
```

Antes de considerar una fase lista:

```powershell
npm run lint
npm run typecheck
npm run typecheck:edge
npm test
npm run test:db
npm run build
npm run test:e2e
```

La verificación en Vercel Preview debe cubrir inicio de sesión, recarga directa
de la ruta, pérdida y recuperación de foco, escritorio, viewport móvil, estado
vacío, error de red y cierre de sesión.

## Criterio de promoción completa

Una funcionalidad deja de ser legacy únicamente cuando:

- ya no importa `src/legacy`, `src/pages` ni clientes legacy;
- no depende de mocks ni almacenamiento local;
- su esquema tiene migración progresiva y prueba de RLS;
- todas sus rutas tienen capacidad declarada;
- los estados de interfaz están diseñados y son responsivos;
- la suite focalizada, typecheck y build pasan;
- el flujo fue validado contra un proyecto Supabase Preview aislado;
- existe una estrategia de rollback que no elimina datos.

Cuando todos los dominios cumplan esos criterios, `DemoApp` y las dependencias
legacy podrán eliminarse en una entrega separada y reversible.
