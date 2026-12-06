/**
 * Escáner SAST (Análisis Estático de Seguridad) para Cuidarte+ (IL 2.3 / NFR-SEG-5).
 * Analiza backend/src y frontend/src en busca de antipatrones OWASP Top 10
 * y verifica la presencia de controles de seguridad obligatorios.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TARGET_DIRS = [
  path.join(ROOT, 'backend', 'src'),
  path.join(ROOT, 'frontend', 'src'),
];

const RULES = [
  {
    id: 'SAST-001',
    owasp: 'A03:2021 Injection',
    severity: 'CRITICAL',
    title: 'Uso peligroso de eval() o new Function()',
    regex: /\b(eval\s*\(|new\s+Function\s*\()/g,
  },
  {
    id: 'SAST-002',
    owasp: 'A03:2021 XSS',
    severity: 'HIGH',
    title: 'Inyección HTML sin sanitizar (dangerouslySetInnerHTML / innerHTML)',
    regex: /\b(dangerouslySetInnerHTML|\.innerHTML\s*=)/g,
  },
  {
    id: 'SAST-003',
    owasp: 'A03:2021 SQL Injection',
    severity: 'CRITICAL',
    title: 'Concatenación directa de variables en consulta SQL',
    regex: /db\.query\s*\(\s*['"`][^'"`]*\b(SELECT|INSERT|UPDATE|DELETE)\b[^'"`]*\+\s*[a-zA-Z_]/gi,
  },
  {
    id: 'SAST-004',
    owasp: 'A02:2021 Cryptographic Failures',
    severity: 'HIGH',
    title: 'Uso de algoritmos criptográficos débiles (MD5 / SHA1 / DES)',
    regex: /createHash\s*\(\s*['"`](md5|sha1)['"`]\s*\)|createCipher\s*\(/gi,
  },
  {
    id: 'SAST-005',
    owasp: 'A07:2021 Identification & Auth',
    severity: 'MEDIUM',
    title: 'Almacenamiento de JWT en localStorage (preferir sessionStorage/HttpOnly cookie)',
    regex: /localStorage\.setItem\s*\(\s*['"`][^'"`]*(token|jwt|auth)/gi,
  },
  {
    id: 'SAST-006',
    owasp: 'A05:2021 Security Misconfiguration',
    severity: 'MEDIUM',
    title: 'CORS abierto con comodín (*)',
    regex: /origin\s*:\s*['"`]\*['"`]/g,
  },
  {
    id: 'SAST-007',
    owasp: 'A09:2021 Logging Failures',
    severity: 'MEDIUM',
    title: 'Exposición de contraseñas en console.log',
    regex: /console\.log\s*\([^)]*(password|contrasena|jwt_secret)/gi,
  },
];

const walk = (dir, acc = []) => {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, acc);
    } else if (/\.(js|jsx|ts|tsx)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
};

const files = TARGET_DIRS.flatMap((d) => walk(d));
const findings = [];
let totalLines = 0;

for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);
  totalLines += lines.length;
  const relPath = path.relative(ROOT, file).replace(/\\/g, '/');

  for (const rule of RULES) {
    lines.forEach((line, idx) => {
      if (rule.regex.test(line)) {
        findings.push({
          ruleId: rule.id,
          owasp: rule.owasp,
          severity: rule.severity,
          title: rule.title,
          file: relPath,
          line: idx + 1,
          snippet: line.trim().slice(0, 120),
        });
      }
      rule.regex.lastIndex = 0;
    });
  }
}

// Verificación positiva de controles de seguridad obligatorios (ERS NFR-SEG & NFR-USAB)
const appJs = fs.readFileSync(path.join(ROOT, 'backend', 'src', 'app.js'), 'utf8');
const cryptoJs = fs.readFileSync(path.join(ROOT, 'backend', 'src', 'utils', 'crypto.js'), 'utf8');
const authJs = fs.readFileSync(path.join(ROOT, 'backend', 'src', 'middlewares', 'auth.js'), 'utf8');
const layoutJsx = fs.readFileSync(path.join(ROOT, 'frontend', 'src', 'components', 'Layout.jsx'), 'utf8');

const controls = [
  { name: 'Helmet CSP & HTTP Security Headers (NFR-SEG-5)', ok: appJs.includes('helmet(') },
  { name: 'Rate Limiting anti-fuerza bruta / DoS (NFR-SEG-5)', ok: appJs.includes('rateLimit(') },
  { name: 'Sanitización global contra XSS (NFR-SEG-5)', ok: appJs.includes('sanitizeRequestBody') },
  { name: 'Cifrado en reposo AES-256-GCM (NFR-SEG-3)', ok: cryptoJs.includes('aes-256-gcm') },
  { name: 'Verificación de revocación JWT en backend (RF-1.2)', ok: authJs.includes('revoked_tokens') },
  { name: 'Control de acceso RBAC en backend (NFR-SEG-4)', ok: authJs.includes('authorizeRoles') },
  { name: 'Controles ARIA y accesibilidad adulto mayor (NFR-USAB-1)', ok: layoutJsx.includes('aria-label') && layoutJsx.includes('skip-link') },
];

const report = {
  executedAt: new Date().toISOString(),
  filesScanned: files.length,
  totalLinesOfCode: totalLines,
  rulesEvaluated: RULES.length,
  findingsCount: findings.length,
  findings,
  securityControlsVerified: controls,
};

console.log('=== REPORTE SAST CUIDARTE+ ===');
console.log(`Archivos analizados : ${report.filesScanned}`);
console.log(`Líneas de código    : ${report.totalLinesOfCode}`);
console.log(`Reglas OWASP        : ${report.rulesEvaluated}`);
console.log(`Hallazgos SAST      : ${report.findingsCount}`);
console.log('\nControles de seguridad verificados:');
for (const c of controls) {
  console.log(`  [${c.ok ? 'OK' : 'FAIL'}] ${c.name}`);
}

if (findings.length > 0) {
  console.log('\nHallazgos detectados:');
  console.table(findings);
  process.exitCode = 1;
}
