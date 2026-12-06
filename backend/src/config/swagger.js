const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'API RESTful Cuidarte+ — CreaLab SpA',
    version: '2.0.0',
    description:
      'Documentación OpenAPI / Swagger del Sistema de Exámenes Médicos Cuidarte+. Incluye autenticación JWT + Refresh Token con revocación, control de acceso por roles (RBAC), cifrado AES-256-GCM en reposo, almacenamiento cifrado de documentos y auditoría de acciones críticas (RF-1 a RF-5).',
  },
  servers: [
    { url: '/api', description: 'Servidor actual' },
    { url: 'http://localhost:4000/api', description: 'Desarrollo local' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      LoginRequest: {
        type: 'object',
        required: ['nombre_usuario', 'contrasena'],
        properties: {
          nombre_usuario: { type: 'string', example: 'admin' },
          contrasena: { type: 'string', example: 'AdminCuidarte#2026' },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['nombre_usuario', 'correo', 'contrasena'],
        properties: {
          nombre_usuario: { type: 'string', example: 'maria.gonzalez' },
          correo: { type: 'string', format: 'email', example: 'maria@cuidarte.cl' },
          contrasena: { type: 'string', example: 'PacienteSegura#2026' },
          nombre_completo: { type: 'string', example: 'María Elena González' },
          rut: { type: 'string', example: '12.345.678-5' },
          consentimiento_datos: { type: 'boolean', example: true },
        },
      },
      PatientRequest: {
        type: 'object',
        required: ['rut', 'nombres', 'apellidos', 'fecha_nacimiento'],
        properties: {
          rut: { type: 'string', example: '10.234.567-K' },
          nombres: { type: 'string', example: 'Rosa Amelia' },
          apellidos: { type: 'string', example: 'Soto Contreras' },
          fecha_nacimiento: { type: 'string', format: 'date', example: '1954-08-15' },
          correo: { type: 'string', format: 'email', example: 'rosa.soto@ejemplo.cl' },
          telefono: { type: 'string', example: '+56 9 8765 4321' },
          direccion: { type: 'string', example: 'Los Alerces 420, Ñuñoa' },
          prevision: { type: 'string', example: 'FONASA B' },
          grupo_sanguineo: { type: 'string', example: 'O+' },
          antecedentes: { type: 'string', example: 'Hipertensión arterial controlada' },
        },
      },
      ExamRequest: {
        type: 'object',
        required: ['paciente_id', 'tipo_examen', 'fecha_examen'],
        properties: {
          paciente_id: { type: 'string', format: 'uuid' },
          tipo_examen: { type: 'string', example: 'Perfil Lipídico Completo' },
          categoria: { type: 'string', example: 'Laboratorio Clínico' },
          fecha_examen: { type: 'string', format: 'date', example: '2026-06-15' },
          laboratorio: { type: 'string', example: 'Laboratorio Central Cuidarte+' },
          estado: {
            type: 'string',
            enum: ['pendiente', 'en_proceso', 'disponible', 'revisado'],
          },
          observaciones: { type: 'string', example: 'Resultados dentro de rango normal.' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Sistema'],
        summary: 'Verificación de disponibilidad y conexión a PostgreSQL',
        responses: { 200: { description: 'Sistema operativo' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Autenticación (RF-1)'],
        summary: 'Iniciar sesión con usuario y contraseña (RF-1.1)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } },
        },
        responses: {
          200: { description: 'Autenticación exitosa con JWT y refresh token' },
          401: { description: 'Credenciales inválidas' },
          423: { description: 'Cuenta temporalmente bloqueada por intentos fallidos' },
        },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Autenticación (RF-1)'],
        summary: 'Registro rápido de usuario como rol paciente por defecto (RF-2.1)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } },
        },
        responses: { 201: { description: 'Usuario registrado con rol paciente' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Autenticación (RF-1)'],
        summary: 'Renovar par JWT mediante rotación de refresh token (RF-1.2)',
        responses: { 200: { description: 'Tokens renovados' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Autenticación (RF-1)'],
        summary: 'Cerrar sesión y revocar tokens activos (RF-1.2)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Sesión revocada' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Autenticación (RF-1)'],
        summary: 'Obtener perfil del usuario autenticado',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Perfil de usuario' } },
      },
    },
    '/usuarios': {
      get: {
        tags: ['Usuarios (RF-2.6 a RF-2.8)'],
        summary: 'Listar usuarios registrados (Solo Administrador)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Lista de usuarios' }, 403: { description: 'Prohibido' } },
      },
      post: {
        tags: ['Usuarios (RF-2.6 a RF-2.8)'],
        summary: 'Crear usuario con rol y empresas (Solo Administrador)',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Usuario creado' } },
      },
    },
    '/usuarios/{id}': {
      put: {
        tags: ['Usuarios (RF-2.6 a RF-2.8)'],
        summary: 'Editar usuario y asignar roles (RF-2.7)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Usuario actualizado' } },
      },
      delete: {
        tags: ['Usuarios (RF-2.6 a RF-2.8)'],
        summary: 'Eliminación lógica de usuario (RF-2.8)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Usuario eliminado lógicamente' } },
      },
    },
    '/pacientes': {
      get: {
        tags: ['Pacientes (RF-2.2 a RF-2.5)'],
        summary: 'Buscar y listar pacientes (Médico / Administrador)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'q', in: 'query', schema: { type: 'string' }, description: 'Filtro por nombre, RUT o correo' }],
        responses: { 200: { description: 'Lista de pacientes' } },
      },
      post: {
        tags: ['Pacientes (RF-2.2 a RF-2.5)'],
        summary: 'Registrar nuevo paciente (RF-2.3)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/PatientRequest' } } },
        },
        responses: { 201: { description: 'Paciente creado' } },
      },
    },
    '/pacientes/{id}': {
      get: {
        tags: ['Pacientes (RF-2.2 a RF-2.5)'],
        summary: 'Visualizar ficha de paciente y sus exámenes médicos (RF-2.5 / NFR-USAB-4)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Ficha clínica del paciente' } },
      },
      put: {
        tags: ['Pacientes (RF-2.2 a RF-2.5)'],
        summary: 'Actualizar datos de paciente (RF-2.4)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Paciente actualizado' } },
      },
    },
    '/examenes': {
      get: {
        tags: ['Exámenes Médicos (RF-3 / RF-4.1)'],
        summary: 'Listar exámenes médicos (Paciente solo ve propios)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Listado de exámenes' } },
      },
      post: {
        tags: ['Exámenes Médicos (RF-3 / RF-4.1)'],
        summary: 'Registrar examen médico con carga de múltiples archivos (RF-3.1)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'multipart/form-data': { schema: { $ref: '#/components/schemas/ExamRequest' } } },
        },
        responses: { 201: { description: 'Examen registrado' } },
      },
    },
    '/examenes/{id}': {
      put: {
        tags: ['Exámenes Médicos (RF-3 / RF-4.1)'],
        summary: 'Editar examen y adjuntar documentos (RF-3.2)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Examen actualizado' } },
      },
      delete: {
        tags: ['Exámenes Médicos (RF-3 / RF-4.1)'],
        summary: 'Eliminación lógica de examen médico (RF-3.3)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Examen eliminado lógicamente' } },
      },
    },
    '/documentos': {
      get: {
        tags: ['Documentos Clínicos (RF-4)'],
        summary: 'Listar documentos médicos accesibles según rol',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Lista de documentos' } },
      },
    },
    '/documentos/examen/{examenId}': {
      post: {
        tags: ['Documentos Clínicos (RF-4)'],
        summary: 'Subir múltiples documentos cifrados en reposo (RF-4.3 / RF-4.4)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'examenId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 201: { description: 'Documentos cargados' } },
      },
    },
    '/documentos/{id}/descargar': {
      get: {
        tags: ['Documentos Clínicos (RF-4)'],
        summary: 'Descargar o visualizar documento clínico descifrado (RF-4.2)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'inline', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: { 200: { description: 'Flujo binario del documento' } },
      },
    },
    '/documentos/{id}': {
      delete: {
        tags: ['Documentos Clínicos (RF-4)'],
        summary: 'Eliminación lógica de documento médico (RF-3.3)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Documento eliminado lógicamente' } },
      },
    },
    '/auditoria': {
      get: {
        tags: ['Auditoría (RF-5)'],
        summary: 'Consultar registros de auditoría y alertas de seguridad (Solo Administrador)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Registros de auditoría' } },
      },
    },
    '/roles': {
      get: {
        tags: ['Roles y Empresas'],
        summary: 'Listar roles del sistema',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Roles disponibles' } },
      },
    },
    '/dashboard': {
      get: {
        tags: ['Dashboard'],
        summary: 'Resumen de métricas según rol del usuario autenticado',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Resumen de indicadores' } },
      },
    },
  },
};

module.exports = swaggerSpec;
