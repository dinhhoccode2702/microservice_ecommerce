# 🚀 E-Commerce Microservices

## Overview
This is a complete microservices transformation of the Shopping App, featuring:
- 8 independent services
- Kong API Gateway
- MongoDB & Redis data stores
- Docker containerization
- Health checks & graceful shutdown
- Inter-service HTTP communication with retry pattern

## Architecture

```
                        ┌─────────────────┐
                        │   Frontend      │
                        │   (Port 5173)   │
                        └────────┬────────┘
                                 │
                                 ▼
                    ┌────────────────────────┐
                    │   Kong API Gateway     │
                    │      (Port 8000)       │
                    └───────────┬────────────┘
                                │
        ┌───────────┬───────────┼───────────┬───────────┬───────────┐
        │           │           │           │           │           │
        ▼           ▼           ▼           ▼           ▼           ▼
   ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐
   │  Auth   │ │ Product │ │  Cart   │ │  Order  │ │ Payment │ │ Coupon  │
   │  3001   │ │  3002   │ │  3003   │ │  3004   │ │  3005   │ │  3006   │
   └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘
        │           │           │           │           │           │
   ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐     │      ┌─────────┐
   │ MongoDB │ │ MongoDB │ │  Redis  │ │ MongoDB │     │      │ MongoDB │
   │ + Redis │ │ + Redis │ │         │ │         │     │      │ + Redis │
   └─────────┘ └─────────┘ └─────────┘ └─────────┘     │      └─────────┘
                                                       │
                    ┌──────────┬───────────────────────┤
                    │          │                       │
               ┌────▼────┐ ┌───▼────┐            ┌────▼────┐
               │Analytics│ │ Worker │            │  Stripe │
               │  3007   │ │  3008  │            │(External)│
               └────┬────┘ └────┬───┘            └─────────┘
                    │           │
               ┌────▼────┐ ┌────▼───┐
               │  Redis  │ │ Redis  │
               │ (cache) │ │(queue) │
               └─────────┘ └────────┘
```

## Services

| Service | Port | Database | Description |
|---------|------|----------|-------------|
| Auth | 3001 | MongoDB + Redis | User authentication, JWT tokens, refresh tokens |
| Product | 3002 | MongoDB + Redis | Product CRUD, caching, stock management |
| Cart | 3003 | Redis | Shopping cart management |
| Order | 3004 | MongoDB | Order creation, checkout flow |
| Payment | 3005 | - | Stripe payment integration, webhooks |
| Coupon | 3006 | MongoDB + Redis | Coupon management, validation |
| Analytics | 3007 | Redis (cache) | Dashboard analytics, aggregation |
| Worker | 3008 | Redis (queue) | Background job processing |

## Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 20+ (for local development)

### Running with Docker

```bash
# Navigate to Update_app folder
cd Update_app

# Build and start all services
docker-compose up --build

# Or run in background
docker-compose up -d --build

# View logs
docker-compose logs -f

# Stop all services
docker-compose down
```

### Environment Variables

1. Copy `services/.env.example` to each service folder as `.env`
2. Fill in the required values:
   - `JWT_SECRET` & `JWT_REFRESH_SECRET` - Generate secure random strings
   - `STRIPE_SECRET_KEY` & `STRIPE_WEBHOOK_SECRET` - From Stripe dashboard
   - `CLOUDINARY_*` - From Cloudinary dashboard

## API Endpoints (via Kong Gateway - port 8000)

### Auth Service
```
POST   /api/auth/signup          - Register new user
POST   /api/auth/login           - Login user
POST   /api/auth/logout          - Logout user
POST   /api/auth/refresh-token   - Refresh access token
GET    /api/auth/profile         - Get user profile
```

### Product Service
```
GET    /api/products             - Get all products
GET    /api/products/featured    - Get featured products
GET    /api/products/recommendations - Get recommended products
GET    /api/products/category/:category - Get by category
GET    /api/products/:id         - Get single product
POST   /api/products             - Create product (admin)
PUT    /api/products/:id         - Update product (admin)
PATCH  /api/products/:id/featured - Toggle featured (admin)
DELETE /api/products/:id         - Delete product (admin)
```

### Cart Service
```
GET    /api/cart                 - Get user's cart
POST   /api/cart                 - Add item to cart
PUT    /api/cart/:productId      - Update item quantity
DELETE /api/cart/:productId      - Remove item from cart
DELETE /api/cart                 - Clear cart
```

### Order Service
```
POST   /api/orders/checkout      - Create checkout session
POST   /api/orders/checkout-success - Confirm payment success
GET    /api/orders/my-orders     - Get user's orders
GET    /api/orders/:orderId      - Get single order
PATCH  /api/orders/:orderId/cancel - Cancel order
```

### Payment Service
```
GET    /api/payments/history     - Get payment history
POST   /api/payments/webhook     - Stripe webhook
```

### Coupon Service
```
GET    /api/coupons/my-coupons   - Get user's coupons
POST   /api/coupons/validate     - Validate coupon code
POST   /api/coupons/admin        - Create coupon (admin)
GET    /api/coupons/admin        - Get all coupons (admin)
PATCH  /api/coupons/admin/:id    - Update coupon (admin)
DELETE /api/coupons/admin/:id    - Delete coupon (admin)
```

### Analytics Service (Admin only)
```
GET    /api/analytics/dashboard  - Get dashboard data
GET    /api/analytics/sales      - Get sales analytics
GET    /api/analytics/daily-sales - Get daily sales data
```

## Project Structure

```
Update_app/
├── docker-compose.yml          # Docker orchestration
├── README.md                   # This file
├── gateway/
│   └── kong.yml               # API Gateway configuration
└── services/
    ├── .env.example           # Environment template
    ├── shared/
    │   ├── httpClient.js      # HTTP client with retry pattern
    │   └── healthCheck.js     # Health check utilities
    ├── auth-service/
    │   ├── package.json
    │   ├── Dockerfile
    │   └── src/
    │       ├── index.js
    │       ├── models/user.model.js
    │       ├── controllers/auth.controller.js
    │       ├── middleware/auth.middleware.js
    │       └── routes/auth.routes.js
    ├── product-service/
    │   ├── package.json
    │   ├── Dockerfile
    │   └── src/...
    ├── cart-service/
    │   ├── package.json
    │   ├── Dockerfile
    │   └── src/...
    ├── order-service/
    │   ├── package.json
    │   ├── Dockerfile
    │   └── src/...
    ├── payment-service/
    │   ├── package.json
    │   ├── Dockerfile
    │   └── src/...
    ├── coupon-service/
    │   ├── package.json
    │   ├── Dockerfile
    │   └── src/...
    ├── analytics-service/
    │   ├── package.json
    │   ├── Dockerfile
    │   └── src/...
    └── worker-service/
        ├── package.json
        ├── Dockerfile
        └── src/...
```

## Features Implemented

### Phase 1-3 (Monolithic Improvements)
- ✅ Database Indexing
- ✅ Health Check & Graceful Shutdown
- ✅ Enhanced Redis Caching

### Phase 4-7 (Microservices)
- ✅ Service Separation (8 services)
- ✅ Kong API Gateway with CORS, rate limiting
- ✅ Inter-service HTTP Communication
- ✅ Retry Pattern with Exponential Backoff
- ✅ JWT Token Validation across services
- ✅ Centralized auth middleware

### Future Phases
- 🔲 Phase 8-9: Kafka Message Queue
- 🔲 Phase 10: Distributed Tracing (OpenTelemetry)
- 🔲 Phase 11: Kubernetes Deployment
- 🔲 Phase 12: CI/CD Pipeline
- 🔲 Phase 13: Security Hardening

## Development

### Running Individual Services

```bash
# Install dependencies
cd services/auth-service
npm install

# Start in dev mode
npm run dev
```

### Health Checks

Each service exposes a `/health` endpoint:
```bash
# Auth service
curl http://localhost:3001/health

# Product service
curl http://localhost:3002/health
```

### Testing the Full Flow

1. **Register**: `POST http://localhost:8000/api/auth/signup`
   ```json
   { "name": "Test User", "email": "test@test.com", "password": "123456" }
   ```

2. **Login**: `POST http://localhost:8000/api/auth/login`
   ```json
   { "email": "test@test.com", "password": "123456" }
   ```

3. **Browse Products**: `GET http://localhost:8000/api/products`

4. **Add to Cart**: `POST http://localhost:8000/api/cart`
   ```json
   { "productId": "...", "quantity": 1 }
   ```

5. **Checkout**: `POST http://localhost:8000/api/orders/checkout`
   ```json
   { "couponCode": "DISCOUNT10" }
   ```

6. **Payment**: Redirect to Stripe Checkout URL

7. **Confirm**: `POST http://localhost:8000/api/orders/checkout-success`
   ```json
   { "sessionId": "cs_..." }
   ```

## Troubleshooting

### Services not starting
```bash
# Check logs
docker-compose logs -f service-name

# Restart specific service
docker-compose restart auth-service

# Rebuild and restart
docker-compose up -d --build service-name
```

### Database connection issues
```bash
# Check MongoDB status
docker-compose ps mongodb

# Check MongoDB logs
docker-compose logs mongodb

# Connect to MongoDB shell
docker exec -it mongodb mongosh
```

### Kong Gateway issues
```bash
# Check Kong status
docker-compose logs kong

# List all routes
curl http://localhost:8001/routes

# List all services
curl http://localhost:8001/services
```

### Redis issues
```bash
# Check Redis
docker exec -it redis redis-cli ping

# Monitor Redis commands
docker exec -it redis redis-cli monitor
```

## Contributing

1. Fork the repository
2. Create feature branch
3. Make changes
4. Test locally with Docker
5. Submit pull request

## License

MIT
