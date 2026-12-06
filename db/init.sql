-- ============================================================================
-- Cuidarte+ (CreaLab SpA) - Esquema de Base de Datos PostgreSQL
-- Cumple con ERS v2.0 (RF-1 a RF-5, NFR-SEG, RB-1 a RB-3)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Roles del sistema
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(30) NOT NULL UNIQUE CHECK (nombre IN ('administrador', 'medico', 'paciente')),
    descripcion TEXT NOT NULL,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Empresas / Centros de Salud (Sec. 2.3: cada usuario pertenece a una o más empresas)
CREATE TABLE IF NOT EXISTS empresas (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    rut_empresa VARCHAR(20) NOT NULL UNIQUE,
    direccion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Usuarios
CREATE TABLE IF NOT EXISTS usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre_usuario VARCHAR(60) NOT NULL UNIQUE,
    correo VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    nombre_completo VARCHAR(150) NOT NULL,
    rut VARCHAR(20) UNIQUE,
    rol_id INTEGER NOT NULL REFERENCES roles(id),
    consentimiento_datos BOOLEAN NOT NULL DEFAULT TRUE,
    consentimiento_fecha TIMESTAMPTZ DEFAULT NOW(),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    eliminado_en TIMESTAMPTZ,
    ultimo_acceso TIMESTAMPTZ,
    intentos_fallidos INTEGER NOT NULL DEFAULT 0,
    bloqueado_hasta TIMESTAMPTZ,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Relación Usuarios <-> Empresas (N:M)
CREATE TABLE IF NOT EXISTS usuario_empresas (
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    empresa_id INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    PRIMARY KEY (usuario_id, empresa_id)
);

-- 5. Refresh Tokens & Revocación (RF-1.2, NFR-SEG-9)
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expira_en TIMESTAMPTZ NOT NULL,
    revocado BOOLEAN NOT NULL DEFAULT FALSE,
    revocado_en TIMESTAMPTZ,
    ip_origen VARCHAR(64),
    user_agent TEXT,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Access Tokens Revocados (Blacklist para logout inmediato de JWT activos)
CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti VARCHAR(64) PRIMARY KEY,
    expira_en TIMESTAMPTZ NOT NULL,
    revocado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Pacientes (RF-2.2 a RF-2.5, NFR-SEG-3 cifrado en reposo en campos sensibles)
CREATE TABLE IF NOT EXISTS pacientes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID UNIQUE REFERENCES usuarios(id) ON DELETE SET NULL,
    empresa_id INTEGER NOT NULL REFERENCES empresas(id),
    rut VARCHAR(20) NOT NULL UNIQUE,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    fecha_nacimiento DATE NOT NULL,
    correo VARCHAR(150),
    -- Campos cifrados en reposo (AES-256-GCM desde backend)
    telefono_cifrado TEXT,
    direccion_cifrada TEXT,
    prevision VARCHAR(80),
    grupo_sanguineo VARCHAR(10),
    antecedentes_cifrados TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    eliminado_en TIMESTAMPTZ,
    creado_por UUID REFERENCES usuarios(id),
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Exámenes Médicos (RF-3.1 a RF-3.3, RF-4.1)
CREATE TABLE IF NOT EXISTS examenes_medicos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id UUID NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    medico_id UUID NOT NULL REFERENCES usuarios(id),
    empresa_id INTEGER NOT NULL REFERENCES empresas(id),
    tipo_examen VARCHAR(150) NOT NULL,
    categoria VARCHAR(100) NOT NULL DEFAULT 'Laboratorio Clínico',
    fecha_examen DATE NOT NULL,
    laboratorio VARCHAR(150),
    estado VARCHAR(30) NOT NULL DEFAULT 'disponible' CHECK (estado IN ('pendiente', 'en_proceso', 'disponible', 'revisado')),
    -- Resumen clínico y observaciones cifradas en reposo (NFR-SEG-3)
    observaciones_cifradas TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    eliminado_en TIMESTAMPTZ,
    eliminado_por UUID REFERENCES usuarios(id),
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Documentos Médicos (RF-4.2, RF-4.3, RF-4.4)
CREATE TABLE IF NOT EXISTS documentos_medicos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examen_id UUID NOT NULL REFERENCES examenes_medicos(id) ON DELETE CASCADE,
    nombre_original VARCHAR(255) NOT NULL,
    nombre_storage VARCHAR(255) NOT NULL UNIQUE,
    mime_type VARCHAR(120) NOT NULL,
    extension VARCHAR(15) NOT NULL,
    tamano_bytes BIGINT NOT NULL,
    sha256_hash VARCHAR(64) NOT NULL,
    cifrado BOOLEAN NOT NULL DEFAULT TRUE,
    subido_por UUID NOT NULL REFERENCES usuarios(id),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    eliminado_en TIMESTAMPTZ,
    eliminado_por UUID REFERENCES usuarios(id),
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Auditoría y Alertas de Seguridad (RF-5.1, NFR-SEG-6)
CREATE TABLE IF NOT EXISTS auditoria (
    id BIGSERIAL PRIMARY KEY,
    usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    nombre_usuario VARCHAR(60),
    rol VARCHAR(30),
    accion VARCHAR(80) NOT NULL,
    entidad VARCHAR(60) NOT NULL,
    entidad_id VARCHAR(80),
    nivel VARCHAR(15) NOT NULL DEFAULT 'INFO' CHECK (nivel IN ('INFO', 'WARN', 'ALERT')),
    detalle JSONB DEFAULT '{}'::jsonb,
    ip_origen VARCHAR(64),
    user_agent TEXT,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para rendimiento (NFR-PERF-1: CRUD < 300ms)
CREATE INDEX IF NOT EXISTS idx_usuarios_rol ON usuarios(rol_id) WHERE activo = TRUE;
CREATE INDEX IF NOT EXISTS idx_pacientes_rut ON pacientes(rut) WHERE activo = TRUE;
CREATE INDEX IF NOT EXISTS idx_pacientes_nombres ON pacientes(LOWER(nombres), LOWER(apellidos)) WHERE activo = TRUE;
CREATE INDEX IF NOT EXISTS idx_examenes_paciente ON examenes_medicos(paciente_id, fecha_examen DESC) WHERE activo = TRUE;
CREATE INDEX IF NOT EXISTS idx_documentos_examen ON documentos_medicos(examen_id) WHERE activo = TRUE;
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria(creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_accion ON auditoria(accion, nivel);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_usuario ON refresh_tokens(usuario_id) WHERE revocado = FALSE;

-- Datos base esenciales (roles y empresas iniciales)
INSERT INTO roles (nombre, descripcion) VALUES
    ('administrador', 'Acceso completo a gestión de usuarios, roles, pacientes, exámenes y auditoría'),
    ('medico', 'Registra y gestiona pacientes, exámenes médicos y documentos clínicos'),
    ('paciente', 'Visualiza sus propios exámenes médicos y descarga documentos asociados (solo lectura)')
ON CONFLICT (nombre) DO NOTHING;

INSERT INTO empresas (nombre, rut_empresa, direccion) VALUES
    ('Centro Médico Cuidarte+ Providencia', '76.451.230-8', 'Av. Providencia 1245, Providencia, Santiago'),
    ('Clínica CreaLab Salud Ñuñoa', '77.892.110-3', 'Av. Irarrázaval 2890, Ñuñoa, Santiago')
ON CONFLICT (rut_empresa) DO NOTHING;
