===== Dockerfile =====

FROM node:18-alpine

WORKDIR /app

# Install build dependencies
RUN apk add --no-cache python3 make g++

# Copy and install server
COPY pacs-server/package*.json ./pacs-server/
WORKDIR /app/pacs-server
RUN npm ci --only=production

# Copy server code
COPY pacs-server/ .

# Install frontend
WORKDIR /app
COPY pacs-web-frontend/package*.json ./pacs-web-frontend/
WORKDIR /app/pacs-web-frontend
RUN npm ci

# Copy frontend code and build
COPY pacs-web-frontend/ .
RUN npm run build

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

# Create data directory
RUN mkdir -p /pacs-data && chown nodejs:nodejs /pacs-data

USER nodejs

WORKDIR /app/pacs-server

EXPOSE 8000

ENV NODE_ENV=production
ENV STORAGE_PATH=/pacs-data

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:8000/api/auth/verify', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

CMD ["node", "pacs-server.js"]


===== docker-compose.yml =====

version: '3.8'

services:
  pacs-system:
    build: .
    container_name: pacs-system
    ports:
      - "8000:8000"  # API Server
    volumes:
      - pacs-storage:/pacs-data
      - pacs-logs:/pacs-data/logs
    environment:
      - PORT=8000
      - JWT_SECRET=${JWT_SECRET:-change-me-in-production}
      - STORAGE_PATH=/pacs-data
      - CORS_ORIGIN=http://localhost,http://127.0.0.1
      - NODE_ENV=production
      - LOG_LEVEL=info
    restart: unless-stopped
    networks:
      - pacs-network
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/api/auth/verify"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

  # Optional: Nginx reverse proxy for frontend and API
  nginx:
    image: nginx:alpine
    container_name: pacs-nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/etc/nginx/ssl:ro
      - pacs-frontend:/usr/share/nginx/html:ro
    depends_on:
      - pacs-system
    networks:
      - pacs-network
    restart: unless-stopped

volumes:
  pacs-storage:
    driver: local
  pacs-logs:
    driver: local
  pacs-frontend:
    driver: local

networks:
  pacs-network:
    driver: bridge


===== docker-entrypoint.sh =====

#!/bin/bash
set -e

echo "Starting PACS Server..."

# Create necessary directories
mkdir -p /pacs-data/images
mkdir -p /pacs-data/database
mkdir -p /pacs-data/logs

# Check if storage is accessible
if [ ! -w /pacs-data ]; then
    echo "WARNING: /pacs-data is not writable!"
fi

echo "Storage path: $STORAGE_PATH"
echo "Port: $PORT"

# Start the server
exec node pacs-server.js


===== .dockerignore =====

node_modules
npm-debug.log
.git
.gitignore
README.md
.env
.env.local
.DS_Store
coverage
build
dist


===== docker-compose.prod.yml =====

version: '3.8'

services:
  pacs-system:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: pacs-system-prod
    ports:
      - "8000:8000"
    volumes:
      - pacs-storage:/pacs-data
      - /etc/ssl/certs:/etc/ssl/certs:ro
    environment:
      - PORT=8000
      - JWT_SECRET=${JWT_SECRET}
      - STORAGE_PATH=/pacs-data
      - CORS_ORIGIN=${CORS_ORIGIN}
      - NODE_ENV=production
      - LOG_LEVEL=warning
    restart: on-failure:5
    networks:
      - pacs-network
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL
    cap_add:
      - NET_BIND_SERVICE
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/api/health"]
      interval: 60s
      timeout: 10s
      retries: 3
      start_period: 60s

  nginx:
    image: nginx:alpine
    container_name: pacs-nginx-prod
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.prod.conf:/etc/nginx/nginx.conf:ro
      - /etc/ssl/certs/pacs.crt:/etc/nginx/ssl/pacs.crt:ro
      - /etc/ssl/private/pacs.key:/etc/nginx/ssl/pacs.key:ro
      - pacs-frontend:/usr/share/nginx/html:ro
    depends_on:
      pacs-system:
        condition: service_healthy
    networks:
      - pacs-network
    restart: on-failure:5
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL
      - NET_RAW
    cap_add:
      - NET_BIND_SERVICE

volumes:
  pacs-storage:
    driver: local
    driver_opts:
      type: none
      o: bind
      device: /mnt/pacs-storage
  pacs-frontend:
    driver: local

networks:
  pacs-network:
    driver: bridge
    driver_opts:
      com.docker.network.bridge.name: br-pacs


===== Build & Deploy Commands =====

# Build image
docker build -t pacs-system:latest .

# Run container
docker run -d \
  --name pacs-system \
  -p 8000:8000 \
  -v pacs-storage:/pacs-data \
  -e JWT_SECRET="your-secret-key" \
  pacs-system:latest

# Using Docker Compose (development)
docker-compose up -d
docker-compose logs -f

# Using Docker Compose (production)
docker-compose -f docker-compose.prod.yml up -d
docker-compose -f docker-compose.prod.yml logs -f

# Stop services
docker-compose down

# Clean up
docker-compose down -v  # Remove volumes too

# Push to registry
docker tag pacs-system:latest myregistry/pacs-system:latest
docker push myregistry/pacs-system:latest

# Pull from registry
docker pull myregistry/pacs-system:latest
docker run -d -p 8000:8000 myregistry/pacs-system:latest

# View logs
docker logs pacs-system

# Execute command in container
docker exec -it pacs-system ls /pacs-data

# Backup volume
docker run --rm -v pacs-storage:/data -v $(pwd):/backup alpine tar czf /backup/pacs-backup.tar.gz /data

# Restore volume
docker run --rm -v pacs-storage:/data -v $(pwd):/backup alpine tar xzf /backup/pacs-backup.tar.gz -C /

# Scale with load balancer (advanced)
docker service create \
  --name pacs-system \
  --replicas 3 \
  -p 8000:8000 \
  pacs-system:latest
