FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache curl

COPY order-service/package*.json ./
RUN npm install --omit=dev

# Copy shared folder
COPY shared ./shared

COPY order-service/src ./src

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001
USER nodejs

EXPOSE 3005

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3005/health || exit 1

CMD ["node", "src/server.js"]
