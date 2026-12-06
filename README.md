# Cuidarte+ — Sistema de Exámenes Médicos (CreaLab SpA)

Plataforma web full-stack desarrollada conforme a la **Especificación de Requerimientos de Software (ERS v2.0)** y los estándares de **ISY1102 — Seguridad y Calidad en el Desarrollo de Software (Duoc UC)**.

---

## Arquitectura y Stack Tecnológico (ERS Sec. 4)

| Capa | Tecnologías | Versiones |
| :--- | :--- | :--- |
| **Frontend (SPA)** | React, Material UI, Tailwind CSS, Axios, React Router, Vite | React `19.1.1`, MUI `7.3.4`, Tailwind `3.4.14`, Axios `1.13.1` |
| **Backend (API REST)** | Node.js, Express, `pg`, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `multer`, `express-validator`, Swagger UI | Express `4.19.2`, PG `8.12.0`, JWT `9.0.2`, CORS `2.8.5` |
| **Base de Datos** | PostgreSQL 16 (consultas 100% parametrizadas, índices y soft-delete) | PostgreSQL `16-alpine` |
| **Contenedores / TLS** | Docker Compose + Nginx reverse proxy con soporte TLS (`HTTPS :8443`) | Nginx `1.27-alpine` |

---

## Matriz de Cumplimiento de Requerimientos

### Requerimientos Funcionales (RF)
- **RF-1.1 / RF-1.2 (Autenticación y Sesión):** Login con `nombre_usuario` y contraseña, bloqueo temporal tras 5 intentos fallidos, JWT de corta vigencia (`15m`), Refresh Token con rotación en BD y revocación inmediata en logout (`revoked_tokens`).
- **RF-2.1 (Registro Rápido):** Registro en `/registro` con validación en vivo de política de contraseñas (12+ caracteres, mayúscula, minúscula, número y símbolo), consentimiento Ley 19.628 / 21.719 y rol `paciente` por defecto.
- **RF-2.2 a RF-2.5 (Pacientes):** Búsqueda por RUT/nombre/correo, registro con validación de RUT chileno módulo 11, edición y vista de ficha clínica completa con flujo escalado **Paciente → Exámenes** (`NFR-USAB-4`).
- **RF-2.6 a RF-2.8 (Usuarios):** Administración exclusiva de rol `administrador` para listar, crear, editar, asignar roles/empresas y eliminar lógicamente usuarios.
- **RF-3.1 a RF-3.3 (Exámenes Médicos):** CRUD completo para `medico` y `administrador`, carga de **múltiples archivos** por examen y **eliminación lógica** con diálogo de confirmación obligatoria.
- **RF-4.1 a RF-4.4 (Documentos Clínicos):** Visualización y descarga segura solo para usuarios autorizados (`paciente` solo accede a los propios), formatos `PDF, DOC, DOCX, PPT, PPTX, JPG, PNG`, validación de *magic bytes*, almacenamiento interno cifrado (`AES-256-GCM`) con verificación de integridad `SHA-256`.
- **RF-5.1 (Auditoría):** Registro estructurado en tabla `auditoria` de inicios/cierres de sesión, intentos fallidos, accesos denegados (`ALERT`), CRUD de usuarios/pacientes/exámenes y subidas/descargas de documentos, con visor filtrable y exportación CSV.

### Requerimientos No Funcionales y Reglas de Negocio
- **NFR-SEG-1..9:** TLS en Nginx (`https://localhost:8443`), `bcrypt`, cifrado en reposo `AES-256-GCM` para datos sensibles de pacientes, observaciones clínicas y documentos, RBAC en backend (`RB-1`, `RB-2`, `RB-3`), Helmet CSP/HSTS, sanitización XSS, rate-limiting, logs redactados sin secretos y script de respaldo (`scripts/backup.ps1`).
- **NFR-USAB-1..4 (Adultos Mayores):** Barra permanente de accesibilidad (`A` / `A+` / `A++` y **Modo Alto Contraste**), controles táctiles ≥ `46px`, navegación por teclado con foco visible, etiquetas ARIA y guías contextuales.

---

## Ejecución Rápida con Docker Compose (Recomendado)

1. Copiar variables de entorno (opcional, trae valores seguros de desarrollo por defecto):
   ```powershell
   Copy-Item .env.example .env
   ```
2. Levantar PostgreSQL, Backend y Frontend (con TLS):
   ```powershell
   docker compose up --build -d
   ```
3. Acceder a los servicios:
   - **Frontend HTTP:** http://localhost:8080
   - **Frontend HTTPS (TLS):** https://localhost:8443
   - **Documentación Swagger / OpenAPI:** http://localhost:4000/api/docs
   - **Healthcheck API:** http://localhost:4000/api/health

---

## Ejecución en Desarrollo Local (sin Docker para Node)

### 1. Base de datos PostgreSQL
Ejecutar `db/init.sql` en una instancia de PostgreSQL (o levantar solo el contenedor de BD con `docker compose up -d db`).

### 2. Backend
```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run dev
```
*(Con `AUTO_SEED=true`, el primer arranque crea automáticamente los usuarios, pacientes, exámenes y PDFs cifrados de ejemplo.)*

### 3. Frontend
```powershell
cd frontend
npm install
npm run dev
```
Abrir http://localhost:5173

---

## Credenciales de Demostración (Semilla Automática)

| Rol | Usuario | Contraseña | Acceso |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin` | `AdminCuidarte#2026` | Usuarios, Roles, Pacientes, Exámenes, Documentos, Auditoría |
| **Médico** | `dr.araya` | `MedicoCuidarte#2026` | Pacientes, Exámenes (crear/editar/eliminar/subir archivos), Documentos |
| **Paciente** | `rosa.soto` | `PacienteCuidarte#2026` | Solo lectura de sus propios exámenes y descarga de documentos |

---

## Pruebas Automatizadas y Respaldos

### Ejecutar pruebas unitarias y de integración (Jest + Supertest)
```powershell
cd backend
npm test
```

### Respaldo de Base de Datos (NFR-SEG-7)
```powershell
.\scripts\backup.ps1
```
