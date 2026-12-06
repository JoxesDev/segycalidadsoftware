# Informe Técnico — Evaluación Final Transversal (EFT)
## Sistema de Exámenes Médicos “Cuidarte+” (v2.0) — CreaLab SpA

**Institución:** Duoc UC — Escuela de Informática y Telecomunicaciones  
**Asignatura:** ISY1102 — Seguridad y Calidad en el Desarrollo de Software  
**Integrantes:** [Completar: Integrante 1, Integrante 2, Integrante 3]  
**Carrera:** [Completar: Ingeniería en Informática / Analista Programador]  
**Sección / Grupo:** [Completar: Sección XXX — Grupo X]  
**Docente:** [Completar: Nombre del Docente]  
**Fecha:** Diciembre 2026  

---

## 1. Introducción y contexto del sistema

### 1.1 Descripción de la empresa y evolución del proyecto
**CreaLab SpA** es una empresa chilena especializada en soluciones tecnológicas web seguras para pequeñas y medianas organizaciones. Tras la primera iteración de aseguramiento de calidad sobre la plataforma inicial *Atlas*, el alcance evolucionó en la **Especificación de Requerimientos de Software (ERS) v2.0** hacia **Cuidarte+**: una plataforma web para centros de salud orientada a la gestión integral de pacientes, exámenes médicos, documentos clínicos digitales y auditoría de seguridad.

Dado que Cuidarte+ trata **datos personales y datos sensibles de salud** en Chile (RUT, direcciones, teléfonos, antecedentes clínicos e informes de laboratorio), la calidad del software, la seguridad de la información y el cumplimiento normativo son componentes indivisibles del proceso de desarrollo.

### 1.2 Objetivos del sistema y roles
- **Administrador:** Administra usuarios, edita cuentas, asigna roles y centros de salud, gestiona pacientes y exámenes y revisa el módulo de auditoría y alertas de seguridad (RB-2).
- **Médico:** Busca, registra, edita y visualiza pacientes, y registra, edita o elimina lógicamente exámenes médicos con múltiples archivos adjuntos (RB-3).
- **Paciente:** Visualiza exclusivamente sus propios exámenes médicos y descarga copias de sus documentos clínicos (solo lectura, RB-1).
- **Usuario anónimo / visitante:** Accede únicamente al flujo de registro rápido e inicio de sesión, sin acceso a datos.

### 1.3 Arquitectura actualizada de la solución
Cuidarte+ utiliza una arquitectura multicapa contenerizada con Docker Compose:
- **Frontend (SPA):** React `v19.1.1`, Material UI `v7.3.4`, Tailwind CSS `v3.4.14`, Axios `v1.13.1`, servido sobre Nginx con soporte TLS (`HTTPS :8443`) y barra permanente de accesibilidad para adultos mayores (`A / A+ / A++` y Alto Contraste).
- **Backend (API RESTful JSON):** Node.js + Express `v4.19.2`, `pg v8.12.0`, `jsonwebtoken v9.0.2`, `cors v2.8.5`, `bcryptjs`, `helmet`, `express-rate-limit`, `express-validator`, `multer v2` y documentación OpenAPI 3.0 en `/api/docs`.
- **Base de Datos y Almacenamiento:** PostgreSQL 16 (consultas 100% parametrizadas, índices y eliminación lógica) + almacenamiento interno cifrado en reposo con **AES-256-GCM** y verificación de integridad **SHA-256** (`/storage/documentos/*.enc`).

---

## 2. Clasificación de requerimientos

### 2.1 Requerimientos Funcionales (RF) y Reglas de Negocio (RB)

| Código | Módulo | Descripción | Implementación en Cuidarte+ |
| :--- | :--- | :--- | :--- |
| **RF-1.1 / RF-1.2** | Autenticación y Sesión | Autenticación con `nombre_usuario` y contraseña; cierre de sesión con revocación de JWT y soporte de refresh token. | `/api/auth/login`, `/refresh`, `/logout`, tablas `revoked_tokens` y `refresh_tokens`. |
| **RF-2.1** | Registro de Usuarios | Registro rápido (usuario, contraseña, correo) asignando rol `paciente` por defecto. | `/api/auth/register` y `RegisterPage` con validación de política en vivo. |
| **RF-2.2 a RF-2.5** | Gestión de Pacientes | Médico/Admin busca, registra, edita y visualiza ficha clínica del paciente. | `/api/pacientes`, validación RUT módulo 11, `PatientsPage` y `PatientDetailPage`. |
| **RF-2.6 a RF-2.8** | Gestión de Usuarios | Administrador lista usuarios, edita roles/empresas y elimina lógicamente cuentas. | `/api/usuarios`, `/api/roles` y `UsersPage`. |
| **RF-3.1 a RF-3.3** | Exámenes Médicos | Médico registra, edita y elimina lógicamente (con confirmación) exámenes y múltiples documentos. | `/api/examenes`, `multer` multi-archivo, `ConfirmDialog` y soft-delete. |
| **RF-4.1 a RF-4.4** | Visualización y Documentos | Paciente visualiza y descarga solo sus exámenes/documentos; formatos PDF, DOC/DOCX, PPT/PPTX, JPG, PNG en storage interno. | `/api/documentos/:id/descargar`, `DocumentPreviewModal` y cifrado AES-256-GCM. |
| **RF-5.1** | Auditoría | Registro de acciones críticas (CRUD, login/logout, descargas y alertas `ALERT`). | Tabla `auditoria`, `logAudit` y `AuditPage` con exportación CSV. |
| **RB-1 / RB-2 / RB-3** | Reglas de Negocio | RB-1: Paciente solo lectura sobre datos propios; RB-2: Admin acceso completo; RB-3: Médico consulta cualquier paciente. | Middleware `authorizeRoles` + control de pertenencia `usuario_id` en backend. |

### 2.2 Requerimientos No Funcionales (ISO/IEC 25010)
- **Seguridad (`NFR-SEG-1..9`):** TLS obligatorio en tránsito, `bcrypt` + política configurable (≥12 caracteres, mayúscula, minúscula, número y símbolo), cifrado AES-256-GCM en reposo, RBAC en backend, defensa contra CSRF/XSS/SQLi, logs redactados sin secretos, respaldos SHA-256 y JWT revocable.
- **Rendimiento (`NFR-PERF-1..3`):** CRUD simples `< 300 ms`, carga móvil `< 2 s`, soporte para `200` usuarios concurrentes y carga/descarga `< 10 s`.
- **Usabilidad y Accesibilidad (`NFR-USAB-1..4`):** Tipografía legible (base 16px escalable a 20px), contraste WCAG 2.1 AA/AAA + modo Alto Contraste, controles táctiles ≥46px, etiquetas ARIA, navegación por teclado y flujo escalado **Paciente → Exámenes**.
- **Disponibilidad y Mantenimiento (`NFR-DIS-1..2`):** 99,5% mensual y ventanas de mantenimiento con migración segura.
- **Compatibilidad (`NFR-COMPAT-1..2`):** Últimas 2 versiones de Chrome, Firefox, Safari y Edge; diseño responsivo desktop/tablet/móvil.

### 2.3 Marco Legal y Normativo Aplicable en Chile (IE1 / IE3)

| Normativa / Estándar | Exigencia Aplicable | Evidencia en Cuidarte+ |
| :--- | :--- | :--- |
| **Ley N° 19.628 y Ley N° 21.719 (Protección de Datos Personales)** | Consentimiento expreso, minimización, confidencialidad y medidas técnicas de seguridad para datos sensibles de salud. | Registro de consentimiento con fecha en BD, cifrado AES-256-GCM de datos personales/clínicos y archivos, y eliminación lógica auditable. |
| **Ley N° 20.584 (Derechos y Deberes de los Pacientes)** | Reserva estricta de la ficha clínica y derecho del paciente a obtener copia de sus exámenes. | Control RBAC + bloqueo de ataques IDOR (HTTP 403 + alerta `ALERT`), auditoría de descargas y descarga accesible. |
| **Ley N° 21.459 (Delitos Informáticos)** | Prevención de acceso ilícito y preservación de evidencia digital ante incidentes. | TLS en tránsito, bloqueo por 5 intentos fallidos, integridad SHA-256 en archivos y trazas de auditoría con IP/usuario/rol. |
| **OWASP Top 10 / ASVS, ISO/IEC 25010 y WCAG 2.1** | Mitigación de Broken Access Control, Injection, Cryptographic Failures, Vulnerable Components e inclusión digital. | Consultas parametrizadas `pg`, Helmet CSP/HSTS, sanitización XSS, magic bytes, SonarQube/SAST/SCA y barra de accesibilidad. |

---

## 3. Ajustes del plan de pruebas

### 3.1 Alcance, Objetivos y Criterios de Aceptación (IE7)
- **Alcance:** Nueva iteración v2.0 cubriendo RF-1 a RF-5, RB-1 a RB-3, seguridad OWASP, análisis estático SonarQube/SAST/SCA, rendimiento (200 concurrentes), accesibilidad adulto mayor y compatibilidad responsiva.
- **Criterios de aceptación:** 100% de pruebas automatizadas aprobadas, 0 vulnerabilidades críticas en código propio, cobertura ≥ 80% para Quality Gate en SonarQube, latencia P95 `< 300 ms` y auditoría registrando toda acción crítica.

### 3.2 Clasificación de Tipos de Pruebas y su Propósito (IE5)

| Tipo de Prueba | Clasificación | Propósito en Aseguramiento de Calidad | Aplicación en Cuidarte+ |
| :--- | :--- | :--- | :--- |
| **Unitarias** | Funcional / Caja Blanca | Validar de forma aislada lógica crítica y funciones criptográficas. | RUT módulo 11, política contraseñas, bcrypt, AES-256-GCM, XSS y magic bytes. |
| **Integración API** | Funcional / Caja Gris | Verificar contratos REST, middlewares JWT/RBAC, persistencia y errores. | Suite Supertest sobre `/api/auth`, `/usuarios`, `/pacientes`, `/examenes`, `/documentos`, `/auditoria`. |
| **Seguridad (SAST/SCA/DAST)** | No Funcional / Seguridad | Identificar vulnerabilidades en código fuente, dependencias y control de acceso en ejecución. | SonarQube Community, `sast-audit.js`, `npm audit`, pruebas de IDOR, JWT revocado y fuerza bruta. |
| **Rendimiento y Carga** | No Funcional / Eficiencia | Verificar tiempos de respuesta y estabilidad bajo concurrencia. | `perf-benchmark.js` con 200 usuarios concurrentes (`NFR-PERF-1` y `NFR-PERF-3`). |
| **Usabilidad y Accesibilidad** | No Funcional / Usabilidad | Garantizar uso sin barreras para adultos mayores. | WCAG 2.1, escalado `A/A+/A++`, alto contraste, teclado, ARIA y flujo Paciente → Exámenes. |
| **Compatibilidad y Regresión** | No Funcional / Portabilidad | Asegurar comportamiento uniforme en navegadores/móviles sin romper funciones previas. | Build Vite SPA + pruebas responsivas + re-ejecución automatizada Jest. |

### 3.3 Enfoques y Herramientas Seleccionadas (IE9)

| Enfoque | Herramienta | Función en la Detección de Defectos y Vulnerabilidades |
| :--- | :--- | :--- |
| **Pruebas Unitarias e Integración** | Jest v29 + Supertest v7 | Automatiza validaciones funcionales, RBAC, IDOR, revocación JWT y genera cobertura `lcov.info`. |
| **SAST y Calidad de Código** | **SonarQube Community LTS** (`sonar-scanner-cli` + `sonar-project.properties`) y `scripts/sast-audit.js` | Audita Bugs, Vulnerabilities, Security Hotspots, Code Smells, Duplicación (<3%) y Cobertura LCOV (≥80%) bajo Quality Gate. |
| **SCA (Dependencias)** | `npm audit` (GHSA / CVE) | Detecta vulnerabilidades conocidas en librerías directas y transitivas de backend y frontend. |
| **DAST y Contrato API** | Swagger OpenAPI 3.0 + OWASP ZAP | Inspección interactiva de endpoints, cabeceras de seguridad (CSP, HSTS, X-Frame-Options) y pruebas dinámicas. |
| **Rendimiento y Carga** | `scripts/perf-benchmark.js` / k6 / JMeter | Simula 200 solicitudes concurrentes midiendo promedio, P50, P95, P99 y throughput (req/s). |

### 3.4 Recursos y Cronograma (2 Semanas)
- **Semana 1 (Días 1–5):** Análisis ERS v2.0, clasificación RF/NFR, ajuste del plan de pruebas, diseño de casos de prueba y automatización de suites Jest/Supertest.
- **Semana 2 (Días 6–10):** Ejecución de SAST/SonarQube, SCA (`npm audit`), pruebas de carga (200 concurrentes), remediación de hallazgos, plan de mantenimiento, informe final y defensa.

---

## 4. Diseño de casos de pruebas

| ID | Requisito | Tipo | Escenario / Entradas | Salida Esperada | Resultado Obtenido | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-01** | NFR-DIS-1 / SEG-5 | Seguridad | `GET /api/health` | HTTP 200 y cabeceras Helmet (`nosniff`, `SAMEORIGIN`). | HTTP 200 y cabeceras verificadas (39 ms). | PASS |
| **CP-02** | Sec. 3.1.2 | Contrato API | `GET /api/docs.json` | Especificación OpenAPI 3.0.3 válida. | OpenAPI 3.0.3 completo (7 ms). | PASS |
| **CP-03** | RF-1.1 / SEG-9 | Funcional | `POST /api/auth/login` válido (`admin`). | HTTP 200 + `accessToken`, `refreshToken` y auditoría. | Tokens emitidos y auditados. | PASS |
| **CP-04** | RF-1.1 / SEG-5 | Seguridad | 5° intento fallido consecutivo de login. | HTTP 401, bloqueo temporal 15 min y alerta `ALERT`. | Cuenta bloqueada y alerta generada. | PASS |
| **CP-05** | RF-1.2 | Funcional | `POST /api/auth/logout` con Bearer JWT. | HTTP 200, JTI en `revoked_tokens` y refresh revocado. | Sesión revocada correctamente. | PASS |
| **CP-06** | RF-1.2 / SEG-9 | Seguridad | `GET /api/auth/me` con JWT revocado. | HTTP 401 `Sesión revocada`. | Acceso rechazado (3 ms). | PASS |
| **CP-07** | RF-2.1 / Sec. 2.4 | Validación | `POST /api/auth/register` con clave débil. | HTTP 400 `Contraseña insegura`. | Rechazado por política de 12+ caracteres. | PASS |
| **CP-08** | NFR-SEG-4 / RB-1 | RBAC | `GET /api/auditoria` como `paciente`. | HTTP 403 + evento `ACCESO_DENEGADO` (`ALERT`). | HTTP 403 y alerta `ALERT` verificada. | PASS |
| **CP-09** | RB-1 / RF-3.1 | RBAC | `POST /api/examenes` como `paciente`. | HTTP 403 Prohibido. | Bloqueado en backend. | PASS |
| **CP-10** | RF-2.2 / SEG-3 | Funcional | `GET /api/pacientes?q=Rosa` como `medico`. | HTTP 200 con campos sensibles descifrados. | Teléfono y dirección descifrados. | PASS |
| **CP-11** | RF-2.3 / SEG-5 | Validación | `POST /api/pacientes` con RUT inválido `12.345.678-0`. | HTTP 400 `RUT inválido` (módulo 11). | Rechazado server-side. | PASS |
| **CP-12** | RF-3.3 / RF-5.1 | Funcional | `DELETE /api/examenes/:id` como `medico`. | HTTP 200, eliminación lógica y log `WARN`. | Soft-delete ejecutado y auditado. | PASS |
| **CP-13** | RF-4.2 / Ley 20.584 | IDOR | Descargar documento ajeno como `paciente`. | HTTP 403 Acceso denegado + alerta `ALERT`. | Ataque IDOR bloqueado. | PASS |
| **CP-14** | RF-5.1 / RB-2 | Funcional | `GET /api/auditoria` como `administrador`. | HTTP 200 con logs y resumen de alertas. | Logs y resumen devueltos. | PASS |
| **CP-15** | NFR-SEG-3 | Cripto | Alterar 1 byte de buffer PDF cifrado AES-256-GCM. | Excepción inmediata por AuthTag inválido. | Manipulación detectada. | PASS |
| **CP-16** | RF-4.3 / SEG-5 | Seguridad | Subir ejecutable renombrado `.pdf` + XSS `<script>`. | Magic bytes rechazan archivo; XSS saneado. | Bloqueado y saneado. | PASS |
| **CP-17** | NFR-PERF-1 / 3 | Rendimiento | 200 peticiones HTTP concurrentes a Express. | 100% HTTP 200 y P95 `< 300 ms`. | 200/200 OK; P95 = 185,79 ms; 961,5 req/s. | PASS |
| **CP-18** | NFR-USAB-1 / COMPAT | Usabilidad | Compilación SPA React + controles accesibles. | Build sin errores + ARIA/contraste/escalado. | `vite build` OK (6,60 s); ARIA OK. | PASS |

---

## 5. Ejecución de pruebas e integración DevSecOps (IL 3.2)

### 5.1 Flujo de Integración de Controles Automatizados CI/CD
```
[1. Commit / PR] -> [2. SAST SonarQube + SCA npm audit (Gate: 0 Críticas)]
                 -> [3. Jest + Supertest (31/31 PASS, LCOV >= 80%) + Vite Build]
                 -> [4. Benchmark 200 Concurrentes (P95 < 300 ms) + DAST/Swagger]
                 -> [5. Deploy Docker Compose + Nginx TLS (:8443) + Auditoría y Backup]
```

### 5.2 Ejecución Efectuada en la Iteración v2.0
1. **Pruebas Unitarias, Integración y Cobertura (`npm run test:coverage`):** 3 suites (`security.utils.test.js`, `api.integration.test.js`, `controllers.coverage.test.js`), **31 / 31 tests aprobados (100%)**, cobertura de **81,52% en líneas**, **80,61% en sentencias** y **84,14% en funciones**, generando `backend/coverage/lcov.info`.
2. **Análisis Estático SAST y SonarQube (`scripts/sast-audit.js` + `scripts/run-sonar.ps1`):** 54 archivos fuente (`7.910` líneas de código), **0 hallazgos SAST** y **7/7 controles de seguridad y accesibilidad verificados `[OK]`**.
3. **Análisis SCA (`npm audit`):** 0 vulnerabilidades críticas; hallazgos documentados en versiones fijadas por ERS (`express@4.19.2`, `axios@1.13.1`).
4. **Benchmark de Rendimiento (`scripts/perf-benchmark.js`):** 200 solicitudes concurrentes respondidas 100% HTTP 200 en `208 ms` (`961,5 req/s`), latencia promedio `154,14 ms`, **P95 = `185,79 ms`** (< 300 ms).

---

## 6. Resultados, evidencias y análisis de hallazgos

### 6.1 Resumen de Métricas Obtenidas

| Dimensión Evaluada | Métrica Obtenida | Umbral ERS / Estándar | Cumplimiento |
| :--- | :--- | :--- | :--- |
| **Pruebas Automatizadas (Jest + Supertest)** | 31 / 31 aprobadas (100%) en 9,28 s | 100% casos críticos PASS | CUMPLE |
| **Cobertura LCOV (SonarQube)** | **81,52% Líneas** / 80,61% Sentencias / 84,14% Funciones | ≥ 80% Quality Gate | CUMPLE |
| **Análisis Estático SAST / SonarQube** | 0 hallazgos en 54 archivos (7.910 LOC); 7/7 controles OK | 0 críticos / 0 bugs | CUMPLE |
| **Análisis SCA (`npm audit`)** | 0 Críticas; 3 Altas backend (`express@4.19.2`), 1 Alta frontend (`axios@1.13.1`) | 0 críticas + plan de mitigación | CON HALLAZGOS |
| **Rendimiento y Concurrencia** | 200/200 HTTP 200; **P95 = 185,79 ms**; 961,5 req/s | P95 < 300 ms; 200 concurrentes | CUMPLE |
| **Compilación Producción Frontend** | `vite build` exitoso en 6,60 s (204,72 kB gzip) | Carga < 2 s móvil, 0 errores | CUMPLE |

### 6.2 Remediación de Indicadores SonarQube (Quality Gate)

| Regla SonarQube | Indicador | Riesgo Prevenido | Acción Correctiva Aplicada |
| :--- | :--- | :--- | :--- |
| **S2068 / S6418** | Security Hotspot / Vulnerability | Secretos o contraseñas literales en configuración o login. | Claves efímeras vía `crypto.randomBytes(32)` en `env.js` y retiro de contraseñas demo en `LoginPage.jsx`. |
| **S4830** | Vulnerability | SSL sin verificación de certificados hacia PostgreSQL. | `rejectUnauthorized: true` en `backend/src/config/db.js`. |
| **S5689 / CSP** | Security Hotspot | Cabecera `X-Powered-By` expuesta y `'unsafe-inline'` en CSP. | `app.disable('x-powered-by')` y Helmet CSP estricto en `app.js`. |
| **S5693** | Security Hotspot | Límite de carga de archivos superior a 8 MB. | Límite por defecto ajustado a `8 MB` en `env.js` y `upload.js`. |
| **S5852 (ReDoS)** | Security Hotspot | Regex con backtracking en sanitización XSS. | Sanitizador lineal `O(n)` en `backend/src/middlewares/validate.js`. |
| **S3358 / S2486** | Code Smells | Ternarios anidados y bloques `catch` vacíos. | Mapas `ROLE_COLORS`, simplificación JSX y manejo explícito en `AuthContext.jsx`. |
| **Duplicación (<3%)** | Mantenibilidad | Código repetido en descargas y controles de accesibilidad. | Extracción a `downloadDocument.js` y `AccessibilityControls.jsx`. |
| **Coverage (≥80%)** | Quality Gate | Cobertura inicial 53,39%. | Suite `controllers.coverage.test.js` elevando a **81,52%**. |

### 6.3 Registro de Hallazgos Restantes (SCA y Mejora Continua)
- **H-01 (Alta SCA — A06):** `express@4.19.2` (fijado en ERS Sec. 4.2) presenta avisos en `res.redirect()` y `body-parser`. Mitigado parcialmente al ser API JSON sin `res.redirect()` y con `limit: '1mb'`; se recomienda subir a `express >= 4.21.2`.
- **H-02 (Alta SCA — A06):** `axios@1.13.1` (fijado en ERS Sec. 4.1) reporta aviso `NO_PROXY` SSRF. Bajo riesgo real al ejecutarse exclusivamente en navegador cliente; actualizar en ventana de mantenimiento.
- **H-04 (Baja Rendimiento):** Bundle JS inicial de 204,72 kB gzip; se recomienda aplicar `React.lazy()` por ruta.
- **H-05 (Corregido):** `multer@1.4.x` actualizado a `multer@2.x` y RUTs semilla corregidos con dígito verificador módulo 11 válido.

---

## 7. Propuesta de mejora y Plan de Mantenimiento del Software (IE11)

### 7.1 Propuestas de Mejora Priorizadas
1. **Actualizar `express` (>= 4.21.2) y `axios`** tras aprobación de arquitectura para eliminar alertas SCA.
2. **Implementar MFA (TOTP RFC 6238)** obligatorio para roles `administrador` y `medico`.
3. **Code-splitting con `React.lazy()`** en frontend para optimizar tiempos en redes móviles.
4. **Integrar Playwright + `axe-core` + OWASP ZAP** en GitHub Actions.
5. **Gestor de secretos KMS/Vault** con rotación periódica de `DATA_ENCRYPTION_KEY`.

### 7.2 Plan de Mantenimiento ISO/IEC 14764 (IL 3.4 / IE11)

| Tipo | Frecuencia | Actividades Técnicas | Impacto en Calidad, Seguridad y Cumplimiento |
| :--- | :--- | :--- | :--- |
| **Correctivo** | Bajo demanda (SLA <4h crítico) | Parches urgentes, contención de incidentes, revocación masiva de sesiones y regresión obligatoria. | Preserva uptime 99,5% y mitiga exposición legal (Ley 21.459 / 21.719). |
| **Preventivo** | Diario / Semanal / Trimestral | Backups diarios con verificación SHA-256 (`scripts/backup.ps1`) + prueba mensual de restauración; escaneo semanal SonarQube/`npm audit`; renovación TLS y rotación de claves JWT. | Previene pérdida de datos clínicos (`NFR-SEG-7`) y vulnerabilidades conocidas. |
| **Adaptativo** | Semestral o cambio legal | Actualización LTS de Node, PostgreSQL y React; ajustes ante reglamentos de Ley 21.719 y MINSAL. | Sostiene vigencia jurídica en Chile y compatibilidad de navegadores. |
| **Perfectivo** | Trimestral | Optimización de consultas SQL, ampliación de pruebas E2E y mejoras de accesibilidad con adultos mayores. | Mejora continua de usabilidad, rendimiento y mantenibilidad. |

**Ventanas de mantenimiento (`NFR-DIS-2`):** Domingos 02:00–04:00 hrs con aviso de 48h, respaldo SHA-256 previo, validación en staging y plan de rollback probado.

---

## 8. Conclusiones sobre calidad, seguridad y cumplimiento normativo

La iteración de control de calidad y seguridad sobre **Cuidarte+ v2.0** confirma que la calidad técnica (ISO/IEC 25010), la seguridad ofensiva/defensiva (OWASP) y el cumplimiento legal chileno (Leyes 19.628, 21.719, 20.584 y 21.459) deben integrarse desde el diseño y verificarse de forma automatizada. El sistema logró **31/31 pruebas aprobadas**, **81,52% de cobertura LCOV**, **0 hallazgos SAST**, **P95 de 185,79 ms bajo 200 usuarios concurrentes** y una interfaz inclusiva para adultos mayores. La detección de alertas SCA en librerías fijadas por la ERS reafirma la necesidad del **Plan de Mantenimiento ISO/IEC 14764** y el pipeline DevSecOps para sostener la seguridad y conformidad regulatoria durante todo el ciclo de vida del software.

---

## 9. Anexos

### Anexo A: Referencias
- Ley N° 19.628 y Ley N° 21.719 (Protección de Datos Personales, Chile).
- Ley N° 20.584 (Derechos y Deberes de los Pacientes) y Ley N° 21.459 (Delitos Informáticos).
- ISO/IEC 25010, ISO/IEC 14764, OWASP Top 10:2021 / ASVS 4.0 y WCAG 2.1 AA.
- CreaLab SpA — ERS Sistema de Exámenes Médicos Cuidarte+ v2.0 (24/06/2026).

### Anexo B: Comandos de Reproducción
```powershell
docker compose up --build -d
cd backend; npm run test:coverage
node scripts/sast-audit.js
node scripts/perf-benchmark.js
.\scripts\run-sonar.ps1 -Token "TU_TOKEN_SONARQUBE"
.\scripts\backup.ps1
```
