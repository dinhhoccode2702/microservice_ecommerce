FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache curl

COPY product-service/package*.json ./
RUN npm install --omit=dev

# Copy shared folder
COPY shared ./shared

COPY product-service/src ./src

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001
USER nodejs

EXPOSE 3002

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3002/health || exit 1

CMD ["node", "src/server.js"]
