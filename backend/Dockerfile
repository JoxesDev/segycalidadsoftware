FROM node:22-alpine

WORKDIR /app

# Crear usuario no privilegiado por seguridad
RUN addgroup -S cuidarte && adduser -S cuidarte -G cuidarte

COPY package*.json ./
RUN npm install --omit=dev

COPY src ./src

RUN mkdir -p /app/storage/documentos && chown -R cuidarte:cuidarte /app

USER cuidarte

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:4000/api/health || exit 1

CMD ["node", "src/server.js"]
