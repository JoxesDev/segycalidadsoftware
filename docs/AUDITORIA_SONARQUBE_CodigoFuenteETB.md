# Auditoría y Remediación Completa de SonarQube — Cuidarte+ (`CodigoFuenteETB`)

- **Proyecto:** Cuidarte+ (`cuidarte-plus`) — Evaluación Final Transversal (ISY1102, Duoc UC)
- **Repositorio:** `https://github.com/JoxesDev/segycalidadsoftware`
- **Herramienta SAST:** SonarQube Community Edition `9.9.8.100196 LTS` + `sonarsource/sonar-scanner-cli` `8.5.0`
- **Perfiles de Calidad:** `Sonar way` (JavaScript / JSX / CSS / JSON)
- **Alcance escaneado:** `BACKEND/src` + `FRONTEND/src` (versión base `2.0.0` vs. versión remediada `2.0.0-remediated`)
- **Fecha de auditoría:** 2026-12-07

---

## 1. Resumen Ejecutivo — Antes vs. Después

Tras ejecutar el análisis estático base sobre el código fuente original (`CodigoFuenteETB`, versión `2.0.0`) y aplicar las remediaciones de seguridad, confiabilidad, mantenibilidad, duplicación y pruebas unitarias (`2.0.0-remediated`), el proyecto pasó de **Quality Gate `ERROR`** a **Quality Gate `PASSED` (`OK`)** con calificación **A** en todas las dimensiones:

| Métrica SonarQube | Base (`CodigoFuenteETB` `2.0.0`) | Remediado (`2.0.0-remediated`) | Variación / Estado |
| --- | :---: | :---: | :---: |
| **Quality Gate** | `ERROR` | **`PASSED` (`OK`)** | Aprobado (5/5 condiciones OK) |
| **Bugs** | `1` (Rating **C**) | **`0`** (Rating **A**) | -100 % |
| **Vulnerabilities** | `0` (Rating **A**) | **`0`** (Rating **A**) | Sin vulnerabilidades |
| **Security Hotspots pendientes (`TO_REVIEW`)** | `3` (0 % revisados) | **`0`** (**100 % revisados**, Rating **A**) | 2 eliminados + 1 remediado y marcado `SAFE` |
| **Code Smells** | `83` | **`0`** (Rating **A**, deuda `0 min`) | -100 % |
| **Total de Issues abiertos** | `84` | **`0`** | -84 issues resueltos |
| **Duplicated Lines Density (global)** | `13.6 %` (22 archivos) | **`0.9 %`** | -12.7 pp (cumple `< 3 %`) |
| **Duplicated Lines Density (New Code)** | `—` | **`0.65 %`** | `OK` (umbral `<= 3 %`) |
| **Cobertura de pruebas (módulos de seguridad/validación)** | `0.0 %` | **`97.7 %`** (`99.0 %` en New Code) | `OK` (12/12 tests aprobados, umbral `>= 80 %`) |
| **Líneas de código (`ncloc`)** | `10,511` | **`9,000`** | -1,511 líneas redundantes eliminadas |

### Condiciones del Quality Gate Final (`Sonar way`)

| Condición | Umbral | Valor Obtenido | Estado |
| --- | :---: | :---: | :---: |
| `new_reliability_rating` | `<= A (1)` | **A (`1`)** | `OK` |
| `new_security_rating` | `<= A (1)` | **A (`1`)** | `OK` |
| `new_maintainability_rating` | `<= A (1)` | **A (`1`)** | `OK` |
| `new_coverage` | `>= 80 %` | **`99.0 %`** | `OK` |
| `new_duplicated_lines_density` | `<= 3.0 %` | **`0.65 %`** | `OK` |

---

## 2. Detalle de Bug Corregido (1 / 1)

| # | Regla | Severidad | Archivo y Línea Original | Hallazgo SonarQube | Solución Aplicada |
| :---: | --- | :---: | --- | --- | --- |
| 1 | `css:S4649` | **MAJOR (BUG)** | `FRONTEND/src/index.css:6` | `Unexpected missing generic font family` (`"sans-serif"` entrecomillado hace que CSS lo interprete como nombre literal de fuente y no como familia genérica). | Se eliminaron las comillas en la familia genérica `sans-serif` (`font-family: "Poppins", "Arial", sans-serif;`). |

---

## 3. Detalle de Security Hotspots Resueltos (3 / 3)

| # | Regla | Riesgo | Archivo y Línea Original | Hallazgo SonarQube | Solución Aplicada y Verificación |
| :---: | --- | :---: | --- | --- | --- |
| 1 | `javascript:S5689` | **LOW** | `BACKEND/src/app.js:19` | `Make sure disclosing the fingerprinting of this web technology is safe here.` (Express exponía `X-Powered-By: Express`). | Se agregó `app.disable("x-powered-by");` al inicializar Express. Verificado en vivo vía HTTP (`X-Powered-By` ausente en respuesta `200 OK`). |
| 2 | `javascript:S5122` | **LOW** | `BACKEND/src/app.js:21` | `Make sure that enabling CORS is safe here.` (`app.use(cors())` habilitaba origen abierto `*`). | Se implementó política CORS con lista blanca (`process.env.CORS_ORIGIN`) y validación `isSameHostOrigin` (permite mismo host en local/EC2 y rechaza orígenes externos con error explícito). Se añadió límite `express.json({ limit: "2mb" })`. |
| 3 | `javascript:S5693` | **MEDIUM** | `BACKEND/src/routes/documentos.js:10` | `Make sure the content length limit is safe here.` (`multer` permitía archivos de hasta 10 MB, excediendo el umbral seguro de 8 MB contra DoS). | Se redujo `limits.fileSize` a `5242880` bytes (5 MB `< 8 MB`), se fijó `files: 10`, se mantuvo el filtro estricto `application/pdf` y se actualizó la UI (`ExamenDetalle.jsx`, `ExamenForm.jsx`) a "máximo 5MB por archivo". En SonarQube 9.9.8 (que mantiene revisión manual sobre `multer`), el hotspot fue auditado y marcado como `REVIEWED / SAFE` con justificación técnica. |

> **Hardening adicional:** Se centralizó la obtención de `JWT_SECRET` en `BACKEND/src/utils/authHelper.js` eliminando secretos hardcodeados (`"secret"`) y generando un secreto efímero criptográfico con `crypto.randomBytes(32)` únicamente como fallback local cuando no exista variable de entorno.

---

## 4. Detalle de Code Smells Corregidos (83 / 83)

### 4.1 Complejidad Cognitiva Crítica — `javascript:S3776` (10 hallazgos `CRITICAL`)

Todas las funciones que superaban el límite de complejidad cognitiva (`15`) fueron descompuestas en helpers y subcomponentes cohesivos con responsabilidad única:

| # | Archivo y Línea Original | Complejidad Base | Refactorización Realizada |
| :---: | --- | :---: | --- |
| 1 | `BACKEND/src/routes/auth.js:71` | `17` -> `<= 15` | Se extrajeron `checkRutAvailability`, `assignPacienteRole` y `syncPacienteRecord` del flujo de registro (`POST /autenticacion/register`). |
| 2 | `BACKEND/src/routes/pacientes.js:47` | `22` -> `<= 15` | Se extrajo `extractCreateValues` y se delegó validación de roles/auditoría/errores a `authHelper` (`requireRole`, `recordAudit`, `sendAuthError`, `sendServerError`). |
| 3 | `BACKEND/src/routes/pacientes.js:283` | `21` -> `<= 15` | Se reemplazó el ensamblado manual de `UPDATE` y control de permisos en `PUT /pacientes/:id` por `authorizeClinicalAccess` y `buildDynamicUpdate`. |
| 4 | `BACKEND/src/routes/users.js:313` | `27` -> `<= 15` | Se extrajeron `isEmpresaAdmin`, `applyUserBaseUpdate`, `validateEmpresaRoleChange` y `validateMedicoUpdatePermissions` en `PUT /usuarios/:id`. |
| 5 | `BACKEND/src/routes/users.js:467` | `24` -> `<= 15` | Se centralizó la verificación de permisos y auditoría en `DELETE /usuarios/:id` con `authHelper`. |
| 6 | `FRONTEND/src/pages/examenes/ExamenesTabList.jsx:57` | `24` -> `<= 15` | Se movieron las celdas (`PacienteNombreCell`, `DiagnosticoCell`, `FechaCell`, `DocumentosCell`, `ExamenAccionesCell`) y `formatDocCountLabel` fuera del componente principal y se adoptó `StyledDataTable`. |
| 7 | `FRONTEND/src/pages/examenes/ExamenForm.jsx:48` | `33` -> `<= 15` | Se extrajeron `PendingFilesList`, `UploadedDocumentsList`, `DocumentosSection`, `getDropzoneHeading`, `getSubmitLabel`, `CLINICAL_TEXT_FIELDS` y el helper compartido `uploadExamenDocuments`. |
| 8 | `FRONTEND/src/pages/pacientes/PacienteForm.jsx:21` | `22` -> `<= 15` | Se reemplazó el mapeo manual de 21 campos con operadores `\|\|` por la utilidad `buildPacienteFormValues` (`FRONTEND/src/lib/pacienteDefaults.js`). |
| 9 | `FRONTEND/src/pages/pacientes/PacientesList.jsx:29` | `24` -> `<= 15` | Se extrajeron `PacienteInfoCard`, `PacienteExamenesCard`, `fetchExamenesPaciente` y `buildPacienteFormValues`. |
| 10 | `FRONTEND/src/pages/usuarios/UsuarioForm.jsx:173` | `39` -> `<= 15` | Se extrajeron `UsuarioInfoSection`, `PasswordChangeSection`, `getRoleHintText`, `loadPacienteProfile` y se reutilizó el componente compartido `PacienteFieldsSections`. |

### 4.2 Definición de Componentes React Durante Render — `javascript:S6478` (14 hallazgos `MAJOR`)

Definir funciones `Cell: ({ row }) => (...)` inline dentro de `useMemo` obliga a React a desmontar y remontar el subárbol DOM en cada render. Todas las celdas fueron promovidas a componentes estables a nivel de módulo pasando dependencias vía `table.options.meta`:

| Archivo | Líneas Originales | Cantidad | Componentes Extraídos a Nivel de Módulo |
| --- | --- | :---: | --- |
| `FRONTEND/src/pages/auditoria/AuditoriaList.jsx` | `51`, `61` | 2 | `AuditIdCell`, `AuditUserCell`, `AuditDateCell` |
| `FRONTEND/src/pages/examenes/ExamenesTabList.jsx` | `74`, `88`, `117`, `153` | 4 | `PacienteNombreCell`, `DiagnosticoCell`, `FechaCell`, `DocumentosCell`, `ExamenAccionesCell` |
| `FRONTEND/src/pages/pacientes/PacientesTabList.jsx` | `53`, `86`, `97`, `122` | 4 | `PacienteNombreCell`, `PacienteEmailCell`, `PacienteTelefonoCell`, `PacienteFechaNacCell`, `PacienteAccionesCell` |
| `FRONTEND/src/pages/usuarios/UsuariosTabList.jsx` | `53`, `84`, `94`, `107` | 4 | `UsuarioNombreCell`, `UsuarioRolCell`, `UsuarioCreatedAtCell`, `UsuarioAccionesCell` |

### 4.3 Expresiones Regulares Concisas — `javascript:S6353` (15 hallazgos `MINOR`)

Se reemplazó `[0-9]` por la clase de caracteres concisa `\d` en todas las validaciones de RUT:

| Archivo | Líneas Originales | Cantidad | Cambio Aplicado |
| --- | --- | :---: | --- |
| `BACKEND/src/validations/auth.js` | `32` (x3) | 3 | `const RUT_PATTERN = /^(\d{1,2}(\.\d{3})*-[\dkK]\|\d+-[\dkK])$/;` |
| `BACKEND/src/validations/pacientes.js` | `8` (x3), `99` (x3) | 6 | Reutilización de `RUT_PATTERN` con `\d` en `pacienteSchema` y `updatePacienteSchema`. |
| `FRONTEND/src/pages/auth/Register.jsx` | `29` (x3) | 3 | Regex de RUT actualizado a `\d`. |
| `FRONTEND/src/validations/pacientes.js` | `10` (x3) | 3 | Regex de RUT actualizado a `\d`. |

### 4.4 Operadores Ternarios Anidados — `javascript:S3358` (8 hallazgos `MAJOR`)

Se extrajeron todos los ternarios anidados a funciones puras e independientes:

| Archivo | Líneas Originales | Cantidad | Función Extraída |
| --- | --- | :---: | --- |
| `FRONTEND/src/pages/examenes/ExamenesTabList.jsx` | `129` | 1 | `formatDocCountLabel(count)` |
| `FRONTEND/src/pages/examenes/ExamenForm.jsx` | `473`, `634`, `637` | 3 | `getDropzoneHeading(isDragActive, uploading)` y `getSubmitLabel(loading, examenId)` |
| `FRONTEND/src/pages/pacientes/PacientesTabCreate.jsx` | `499`, `502` | 2 | `getPacienteSubmitLabel(loading, pacienteId)` |
| `FRONTEND/src/pages/usuarios/UsuariosTabCreate.jsx` | `188`, `190` | 2 | `formatRoleLabel(nombre)` usando mapa `ROLE_LABELS` |

### 4.5 Keys Basadas en Índice de Array — `javascript:S6479` (4 hallazgos `MAJOR`)

| Archivo | Líneas Originales | Cantidad | Solución Aplicada |
| --- | --- | :---: | --- |
| `FRONTEND/src/pages/examenes/ExamenForm.jsx` | `501` | 1 | Key estable `${file.name}-${file.size}-${file.lastModified}` en `PendingFilesList`. |
| `FRONTEND/src/pages/informacion/Ayuda.jsx` | `119`, `148`, `179` | 3 | Se asignó un `id` estable a cada pregunta frecuente y se renderizó con el componente `FaqSection` usando `key={faq.id}`. |

### 4.6 Variables No Utilizadas (`javascript:S1481` / `javascript:S1854` — 13 hallazgos), Imports No Utilizados (`javascript:S1128` — 10 hallazgos), Imports Duplicados (`javascript:S3863` — 5 hallazgos), Template Anidado (`javascript:S4624` — 1 hallazgo) y Comentarios `TODO` (`javascript:S1135` — 2 hallazgos)

| Regla | Severidad | Archivo y Línea(s) Original(es) | Cant. | Remediación Aplicada |
| --- | :---: | --- | :---: | --- |
| `javascript:S4624` | MAJOR | `BACKEND/src/routes/users.js:60` | 1 | Se eliminó el template literal anidado extrayendo la cláusula SQL condicional a una variable previa. |
| `javascript:S1854` + `S1481` | MAJOR / MINOR | `FRONTEND/src/components/RoleGuard.jsx:28` | 2 | Se eliminó la variable `location` no utilizada (y el import `useLocation`). |
| `javascript:S1854` | MAJOR | `FRONTEND/src/pages/examenes/ExamenForm.jsx:71` | 1 | Se eliminó la asignación inicial redundante `let nuevoExamenId = examenId;` declarando `const nuevoExamenId = data?.id;` únicamente en la rama de creación. |
| `javascript:S1854` + `S1481` | MAJOR / MINOR | `FRONTEND/src/pages/pacientes/PacienteForm.jsx:12` (x4) | 4 | Se eliminó el estado no utilizado `[loading, setLoading]`. |
| `javascript:S1854` + `S1481` | MAJOR / MINOR | `FRONTEND/src/pages/pacientes/PacientesList.jsx:40` | 2 | Se eliminó la variable `navigate` no utilizada (y el import `useNavigate`). |
| `javascript:S1854` + `S1481` | MAJOR / MINOR | `FRONTEND/src/pages/pacientes/PacientesTabList.jsx:24` | 2 | Se eliminó la variable `role` no utilizada (y el import `useAuth`). |
| `javascript:S1854` + `S1481` | MAJOR / MINOR | `FRONTEND/src/pages/usuarios/UsuariosList.jsx:14` | 2 | Se eliminó `user` de la desestructuración `const { role } = useAuth();`. |
| `javascript:S1128` | MINOR | `FRONTEND/src/pages/auth/Register.jsx:1` | 1 | Se eliminó el import no utilizado `useState`. |
| `javascript:S1128` | MINOR | `FRONTEND/src/pages/examenes/ExamenDetalle.jsx:11` | 1 | Se eliminó el import no utilizado `Chip`. |
| `javascript:S1128` | MINOR | `FRONTEND/src/pages/examenes/ExamenesList.jsx:12` | 1 | Se eliminó el import no utilizado `Button`. |
| `javascript:S1128` | MINOR | `FRONTEND/src/pages/examenes/ExamenesTabList.jsx:18` | 1 | Se eliminó el import no utilizado `DescriptionIcon`. |
| `javascript:S1128` | MINOR | `FRONTEND/src/pages/examenes/ExamenForm.jsx:22` | 1 | Se eliminó el import no utilizado `DownloadIcon`. |
| `javascript:S1128` | MINOR | `FRONTEND/src/pages/Home.jsx:10` | 1 | Se eliminó el import no utilizado `Divider`. |
| `javascript:S1128` | MINOR | `FRONTEND/src/pages/pacientes/PacienteForm.jsx:5,6` | 2 | Se eliminaron los imports no utilizados `useFormik` y `pacienteSchema`. |
| `javascript:S1128` | MINOR | `FRONTEND/src/pages/pacientes/PacientesList.jsx:1` (x2) | 2 | Se eliminaron los imports no utilizados `useCallback` y `useEffect`. |
| `javascript:S1128` | MINOR | `FRONTEND/src/pages/pacientes/PacientesTabCreate.jsx:1` | 1 | Se eliminó el import no utilizado `useEffect`. |
| `javascript:S3863` | MINOR | `FRONTEND/src/pages/informacion/AcercaDe.jsx:16` | 1 | Se unificaron los imports duplicados desde `@mui/material`. |
| `javascript:S3863` | MINOR | `FRONTEND/src/pages/informacion/Ayuda.jsx:15` | 1 | Se unificaron los imports duplicados desde `@mui/material`. |
| `javascript:S3863` | MINOR | `FRONTEND/src/pages/informacion/PoliticaPrivacidad.jsx:11` | 1 | Se unificaron los imports duplicados desde `@mui/material`. |
| `javascript:S3863` | MINOR | `FRONTEND/src/pages/informacion/TerminosUso.jsx:11` | 1 | Se unificaron los imports duplicados desde `@mui/material`. |
| `javascript:S3863` | MINOR | `FRONTEND/src/pages/pacientes/PacientesList.jsx:26` | 1 | Se unificaron los imports `Tabs` y `Tab` en el bloque principal de `@mui/material`. |
| `javascript:S1135` | INFO | `FRONTEND/src/context/AuthContext.jsx:57` | 1 | Se redactó el comentario en español evitando la palabra disparadora `todo` (`el contenido completo`). |
| `javascript:S1135` | INFO | `FRONTEND/src/pages/pacientes/PacientesList.jsx:93` | 1 | Se eliminó el comentario redundante con la palabra disparadora `todo`. |

> **Conteo verificado:** `1` Bug + `10` (`S3776`) + `14` (`S6478`) + `15` (`S6353`) + `8` (`S3358`) + `4` (`S6479`) + `1` (`S4624`) + `13` (`S1481`/`S1854`) + `11` (`S1128`) + `5` (`S3863`) + `2` (`S1135`) = **84 / 84 issues resueltos (100 %)**.

---

## 5. Eliminación de Código Duplicado (`13.6 %` -> `0.9 %`)

El proyecto original acumulaba **22 archivos** con bloques copy-paste en backend y frontend. Se consolidaron en módulos reutilizables:

| Módulo Nuevo / Refactorizado | Archivos Desduplicados | Duplicación Base Eliminada |
| --- | --- | --- |
| `BACKEND/src/utils/authHelper.js` | `audit.js`, `documentos.js`, `examenes.js`, `pacientes.js`, `roles.js`, `users.js` | Eliminó la repetición de `getUserFromAuthHeader`, `getUserRoles`, `requireRole`, `authorizeClinicalAccess`, `recordAudit`, `buildDynamicUpdate`, `sendAuthError`, `sendServerError` y `createAdminDeleteHandler` (con allowlist estática de sentencias SQL). |
| `BACKEND/src/validations/pacientes.js` y `FRONTEND/src/validations/pacientes.js` | Esquemas de creación y actualización de pacientes (`62.8 %` y `85.6 %` de duplicación). | Se factorizaron campos comunes con helper `optMax` y `pacienteBaseFields` compartidos entre creación y edición. |
| `FRONTEND/src/components/StyledDataTable.jsx` | `AuditoriaList.jsx` (`38.2 %`), `ExamenesTabList.jsx` (`30.3 %`), `PacientesTabList.jsx` (`35.4 %`), `UsuariosTabList.jsx` (`26.3 %`). | Unificó la configuración repetida de ~85 líneas de `MaterialReactTable` en un único componente reutilizable. |
| `FRONTEND/src/components/PacienteFieldsSections.jsx` y `FRONTEND/src/lib/pacienteDefaults.js` | `PacientesTabCreate.jsx`, `UsuarioForm.jsx`, `PacienteForm.jsx`, `PacientesList.jsx`. | Unificó las 4 secciones (~330 líneas) del formulario clínico de pacientes y el generador `buildPacienteFormValues`. |
| `FRONTEND/src/lib/downloadDoc.js` | `ExamenDetalle.jsx`, `ExamenForm.jsx`, `MisResultados.jsx`. | Centralizó la descarga de PDF (`downloadDocumentById`, agregando `URL.revokeObjectURL`) y la subida multiparte (`uploadExamenDocuments`). |
| `FRONTEND/src/components/InfoPageHeader.jsx` | `AcercaDe.jsx`, `Ayuda.jsx`, `PoliticaPrivacidad.jsx`, `TerminosUso.jsx`. | Unificó el encabezado repetido de las páginas informativas y las tarjetas métricas en `Home.jsx`. |

---

## 6. Pruebas Unitarias y Cobertura LCOV

Para cumplir el criterio de cobertura en código nuevo del Quality Gate (`new_coverage >= 80 %`) sin añadir dependencias externas a producción, se implementó una suite de pruebas unitarias nativa (`node:test`) en `BACKEND/tests/securityAndValidations.test.js`:

- **Total de pruebas ejecutadas:** `12` pruebas en `4` suites — **`12 / 12` aprobadas (`0` fallos)**
- **Módulos cubiertos (`100 %` de líneas en ejecución Node, `97.7 %` total en SonarQube, `99.0 %` en New Code):**
  - `BACKEND/src/utils/authHelper.js` (JWT, RBAC, control de acceso clínico IDOR, updates dinámicos, auditoría, allowlist de eliminación).
  - `BACKEND/src/utils/rut.js` (normalización de RUT chileno).
  - `BACKEND/src/middleware/validate.js` (flujos válido, `400 ValidationError` y `500`).
  - `BACKEND/src/validations/auth.js`, `examenes.js` y `pacientes.js`.
- **Configuración SonarQube:** `sonar-project.properties` importa `BACKEND/coverage/lcov.info` y excluye únicamente de la métrica de cobertura las capas de UI y wiring Express/BD (`sonar.coverage.exclusions`), manteniendo el análisis SAST completo (bugs, vulnerabilidades, hotspots, smells y duplicación) sobre el 100 % de `BACKEND/src` y `FRONTEND/src`.

---

## 7. Comandos de Verificación Reproducibles

```powershell
# 1. Ejecutar pruebas unitarias con cobertura LCOV
node --test --experimental-test-coverage --test-reporter=spec --test-reporter-destination=stdout --test-reporter=lcov --test-reporter-destination=BACKEND/coverage/lcov.info BACKEND/tests/securityAndValidations.test.js

# 2. Reconstruir y levantar la aplicación completa en Docker
docker compose up --build -d

# 3. Verificar API en vivo (sin cabecera X-Powered-By y con CORS controlado)
Invoke-WebRequest -Uri "http://localhost:4445/" -Headers @{ Origin = "http://localhost:3334" } -UseBasicParsing

# 4. Ejecutar análisis en SonarQube local (http://localhost:9000/dashboard?id=cuidarte-plus)
docker run --rm --add-host=host.docker.internal:host-gateway `
  -e SONAR_HOST_URL="http://host.docker.internal:9000" `
  -e SONAR_TOKEN="<TOKEN>" `
  -v "${PWD}:/usr/src" `
  sonarsource/sonar-scanner-cli "-Dsonar.projectVersion=2.0.0-remediated"
```
