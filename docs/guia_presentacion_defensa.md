# Guía de Presentación y Defensa Individual — EFT ISY1102 (32%)

- **Duración máxima exposición grupal:** 10 minutos (todos los integrantes deben exponer).
- **Ronda de preguntas del docente:** 5 minutos (evaluación individual).

---

## Estructura Sugerida de Exposición (10 minutos — 3 integrantes)

### Integrante 1 (Minutos 0:00 – 3:20): Contexto, Requerimientos y Marco Legal (`IE1`, `IE3`)
- Evolución de **Atlas → Cuidarte+ v2.0** (CreaLab SpA) para gestión clínica de pacientes, exámenes y documentos.
- Por qué **calidad + seguridad + cumplimiento legal** son indivisibles al tratar datos sensibles de salud:
  - **Ley 19.628 / 21.719** (consentimiento expreso, cifrado AES-256-GCM en reposo, minimización).
  - **Ley 20.584** (reserva de la ficha clínica, paciente solo ve y descarga lo propio — RB-1).
  - **Ley 21.459** (integridad SHA-256, auditoría con IP/usuario/alertas `ALERT`, TLS).
- **Demo breve (30 s):** Mostrar Login en `http://localhost:8080`, barra de accesibilidad `A / A+ / A++` y **Modo Alto Contraste** para adultos mayores (`NFR-USAB-1`).

### Integrante 2 (Minutos 3:20 – 6:40): Plan de Pruebas, Automatización y Seguridad (`IE5`, `IE7`, `IE9`)
- Clasificación de pruebas aplicadas y su propósito:
  - **Funcionales:** Unitarias (RUT módulo 11, bcrypt, AES-256-GCM) e Integración API (Supertest + Swagger `/api/docs`).
  - **No Funcionales:** Seguridad (SAST OWASP + SCA `npm audit` + RBAC/IDOR + JWT revocado), Rendimiento (200 usuarios concurrentes), Usabilidad/Accesibilidad (WCAG 2.1) y Compatibilidad.
- **Resultados reales obtenidos:**
  - `23/23` pruebas automatizadas aprobadas en `3,56 s`.
  - **SAST:** `0` hallazgos en `52` archivos (`7.938` líneas de código) y `7/7` controles verificados.
  - **Rendimiento:** `200/200` HTTP 200, **P95 = 185,79 ms** (umbral ERS `< 300 ms`), `961,5 req/s`.
  - **SCA (`npm audit`):** `0` críticas; se detectaron vulnerabilidades **Altas** en `express@4.19.2` y `axios@1.13.1` debido a versiones fijadas en la ERS, explicando mitigación real y plan de actualización.

### Integrante 3 (Minutos 6:40 – 10:00): Pipeline DevSecOps, Mejoras y Plan de Mantenimiento (`IL 3.2`, `IE11`)
- Diagrama de controles automatizados CI/CD (**Commit → SAST/SCA → Jest/Vite → Carga/DAST → Deploy Docker TLS**).
- Propuestas priorizadas: actualizar `express`/`axios`, MFA TOTP para Admin/Médico, *code-splitting* React (`React.lazy`), Playwright + `axe-core`, Vault/KMS.
- **Plan de Mantenimiento (ISO/IEC 14764):**
  - *Correctivo* (SLA < 4 h críticos), *Preventivo* (backups diarios `backup.ps1` + SHA-256, parches semanales, renovación TLS), *Adaptativo* (cambios Ley 21.719 / MINSAL y LTS) y *Perfectivo* (cobertura > 80%, optimización móvil).
  - Ventanas de mantenimiento seguras (`NFR-DIS-2`: domingos 02:00–04:00, staging + rollback).

---

## Banco de Preguntas Frecuentes del Docente (Defensa Individual)

1. **¿Qué diferencia hay entre pruebas SAST, SCA y DAST y cuáles aplicaron?**
   - *Respuesta:* **SAST** analiza el código fuente en reposo sin ejecutarlo (`scripts/sast-audit.js` contra reglas OWASP Top 10); **SCA** analiza librerías de terceros en busca de CVEs (`npm audit`, detectando `express@4.19.2` y `axios@1.13.1`); **DAST** evalúa la aplicación en ejecución desde el exterior (cabeceras HTTP, Swagger, pruebas de IDOR/RBAC y OWASP ZAP).
2. **¿Cómo evitan que un paciente descargue exámenes de otro paciente (IDOR)?**
   - *Respuesta:* En `documentos.controller.js`, el backend verifica el rol desde el JWT firmado y compara `doc.paciente_usuario_id !== req.user.id`. Si no coincide, bloquea con **HTTP 403** y registra una alerta `ALERT` (`ACCESO_DENEGADO_DOCUMENTO`) en la tabla `auditoria` (verificado en **CP-13**).
3. **¿Cómo protegen los documentos clínicos si alguien roba el disco del servidor?**
   - *Respuesta:* Todos los archivos se cifran en reposo con **AES-256-GCM** usando un IV aleatorio de 12 bytes y se guardan con UUID `.enc` fuera de rutas públicas; además se almacena su hash **SHA-256** para detectar cualquier alteración antes de entregar el archivo (**CP-15**).
4. **¿Qué ocurre si un usuario cierra sesión y un atacante reutiliza su JWT?**
   - *Respuesta:* Al hacer `POST /api/auth/logout`, el identificador único del token (`jti`) se inserta en la tabla `revoked_tokens` y los `refresh_tokens` se marcan como revocados. El middleware `auth.js` consulta `revoked_tokens` en cada petición y rechaza el token con **HTTP 401** (**CP-05 y CP-06**).
5. **¿Por qué es obligatorio un Plan de Mantenimiento para el cumplimiento normativo?**
   - *Respuesta:* Porque nuevas vulnerabilidades (como los CVEs en `express@4.19.2`), certificados TLS que caducan y actualizaciones reglamentarias de la Ley 21.719 degradan el cumplimiento con el tiempo. El mantenimiento preventivo, adaptativo y correctivo asegura que confidencialidad, integridad y disponibilidad (99,5%) se preserven durante todo el ciclo de vida.
