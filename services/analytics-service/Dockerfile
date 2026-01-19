FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache wget

COPY analytics-service/package*.json ./
RUN npm install --production

# Copy shared folder
COPY shared ./shared

COPY analytics-service/src ./src

EXPOSE 3007

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3007/health || exit 1

CMD ["node", "src/server.js"]
