const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const swaggerUi = require("swagger-ui-express");

const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const pacientesRoutes = require("./routes/pacientes");
const examenesRoutes = require("./routes/examenes");
const documentosRoutes = require("./routes/documentos");
const tipoExamenRoutes = require("./routes/tipo-examen");
const auditRoutes = require("./routes/audit");
const rolesRoutes = require("./routes/roles");

const app = express();
app.disable("x-powered-by");

const allowedOrigins = (
  process.env.CORS_ORIGIN || "https://localhost:3334"
)
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const isSameHostOrigin = (origin, req) => {
  try {
    const reqHost = String(req.headers["x-forwarded-host"] || req.headers.host || "")
      .split(",")[0]
      .trim()
      .split(":")[0]
      .toLowerCase();
    return Boolean(reqHost) && new URL(origin).hostname.toLowerCase() === reqHost;
  } catch {
    return false;
  }
};

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    const isAllowed =
      !origin ||
      allowedOrigins.includes(origin) ||
      isSameHostOrigin(origin, req);

    if (!isAllowed) {
      return callback(new Error("Origen no permitido por la política CORS"));
    }
    return callback(null, { origin: true, credentials: true });
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(morgan("dev"));

const uploadsDir = path.join(__dirname, "..", "uploads", "documentos");
fs.mkdirSync(uploadsDir, { recursive: true });

app.use("/autenticacion", authRoutes);
app.use("/usuarios", userRoutes);
app.use("/pacientes", pacientesRoutes);
app.use("/examenes", examenesRoutes);
app.use("/documentos", documentosRoutes);
app.use("/tipo-examen", tipoExamenRoutes);
app.use("/auditoria", auditRoutes);
app.use("/roles", rolesRoutes);

const openapi = require("./openapi.json");
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapi));
app.get("/openapi.json", (req, res) => {
  res.json(openapi);
});

app.use("/files/documentos", express.static(uploadsDir));

app.get("/", (req, res) => {
  res.json({ name: "cuidarteplus", status: "ok" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`cuidarteplus API escuchando en puerto ${PORT}`);
});
