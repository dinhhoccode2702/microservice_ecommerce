FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache wget

COPY payment-service/package*.json ./
RUN npm install --production

# Copy shared folder
COPY shared ./shared

COPY payment-service/src ./src

EXPOSE 3003

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3003/health || exit 1

CMD ["node", "src/server.js"]
