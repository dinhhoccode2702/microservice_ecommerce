FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache wget

COPY worker-service/package*.json ./
RUN npm install --production

# Copy shared folder
COPY shared ./shared

COPY worker-service/src ./src

EXPOSE 3009

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3009/health || exit 1

CMD ["node", "src/server.js"]
