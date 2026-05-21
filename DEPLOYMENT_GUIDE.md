# PACS Healthcare System - Complete Installation & Deployment Guide

## Overview
This PACS (Picture Archiving and Communication System) is a complete medical imaging solution with:
- **Backend Server**: Express.js with REST API
- **Frontend**: React web interface with modern UI
- **Storage**: Local, NAS, or Windows Server compatible
- **Security**: JWT authentication, role-based access control
- **Features**: Study management, image viewing, admin panel, advanced tools

---

## Table of Contents
1. [System Requirements](#system-requirements)
2. [Quick Start](#quick-start)
3. [Installation on Windows Server](#installation-on-windows-server)
4. [Installation on NAS (Linux/Docker)](#installation-on-nas-linuxdocker)
5. [Local Development Setup](#local-development-setup)
6. [Configuration](#configuration)
7. [Deployment](#deployment)
8. [Security Best Practices](#security-best-practices)
9. [Troubleshooting](#troubleshooting)

---

## System Requirements

### Minimum Requirements
- **RAM**: 4GB (8GB+ recommended)
- **Disk Space**: 100GB+ for medical images
- **Network**: 1Gbps connection recommended
- **OS**: Windows Server 2019+, Linux (CentOS/Ubuntu), or NAS with Docker support

### Software Dependencies
- **Node.js**: 16.x or higher
- **npm**: 8.x or higher
- **React**: 18.x
- **Express**: 4.x

### Supported Platforms
- ✅ Windows Server 2019, 2022
- ✅ Ubuntu 20.04 LTS, 22.04 LTS
- ✅ CentOS 7, 8, Stream
- ✅ Synology NAS (with Docker)
- ✅ QNAP NAS (with Container Station)
- ✅ Local NAS with Linux/Docker

---

## Quick Start (Local Development)

### Step 1: Clone Repository
```bash
git clone <repo-url> pacs-system
cd pacs-system
```

### Step 2: Install Backend Dependencies
```bash
cd pacs-server
npm install
```

### Step 3: Configure Environment
```bash
cp .env.example .env
# Edit .env with your settings
nano .env
```

### Step 4: Start Server
```bash
npm start
# Server runs on http://localhost:8000
```

### Step 5: Install Frontend Dependencies
```bash
cd pacs-web-frontend
npm install
```

### Step 6: Configure API URL
```bash
# In .env (create if not exists)
REACT_APP_API_URL=http://localhost:8000
```

### Step 7: Start Frontend
```bash
npm start
# Frontend runs on http://localhost:3000
```

### Step 8: Login
- **Radiologist**: radiologist / radio123
- **Doctor**: doctor / doctor123
- **Admin**: admin / admin123

---

## Installation on Windows Server

### Prerequisites
- Windows Server 2019 or 2022
- Administrator access
- Node.js installed (https://nodejs.org/)

### Step 1: Prepare Storage
```powershell
# Create PACS storage directory
New-Item -Type Directory -Path "C:\PACS-Storage"
New-Item -Type Directory -Path "C:\PACS-Storage\images"
New-Item -Type Directory -Path "C:\PACS-Storage\database"
New-Item -Type Directory -Path "C:\PACS-Storage\logs"

# Set folder permissions (run as Administrator)
icacls "C:\PACS-Storage" /grant:r "Users:(OI)(CI)F"
```

### Step 2: Clone/Download PACS
```powershell
cd C:\
git clone <repo-url> PACS-System
cd PACS-System
```

### Step 3: Install Backend
```powershell
cd pacs-server
npm install
```

### Step 4: Configure Server (.env)
```powershell
# Create .env file
$env = @"
PORT=8000
JWT_SECRET=your-secure-jwt-key-here
STORAGE_PATH=C:\PACS-Storage
CORS_ORIGIN=http://localhost:3000,http://<server-ip>:3000
"@

$env | Out-File -Encoding UTF8 ".env"
```

### Step 5: Install Frontend
```powershell
cd ..\pacs-web-frontend
npm install
```

### Step 6: Build Frontend
```powershell
npm run build
```

### Step 7: Create Windows Services (Optional but Recommended)

**For Backend (using NSSM - Non-Sucking Service Manager)**
```powershell
# Download NSSM from https://nssm.cc/download
# Extract and run:

nssm install PACS-Server "C:\Program Files\nodejs\node.exe" "C:\PACS-System\pacs-server\pacs-server.js"
nssm set PACS-Server AppDirectory "C:\PACS-System\pacs-server"
nssm set PACS-Server AppEnvironmentExtra NODE_ENV=production
nssm start PACS-Server
```

**For Frontend (using IIS)**
```powershell
# Install IIS (if not already installed)
Install-WindowsFeature Web-Server, Web-App-Dev, Web-App-Proxy

# Create IIS application
# Point to: C:\PACS-System\pacs-web-frontend\build
```

### Step 8: Firewall Rules
```powershell
# Allow port 8000 (API)
New-NetFirewallRule -DisplayName "PACS API" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8000

# Allow port 3000 (Frontend) or 80/443 (IIS)
New-NetFirewallRule -DisplayName "PACS Web" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000
```

---

## Installation on NAS (Linux/Docker)

### Option A: Docker Installation (Recommended for Synology/QNAP)

#### Dockerfile for PACS
```dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy server
COPY pacs-server/ ./pacs-server/
WORKDIR /app/pacs-server
RUN npm install

# Copy frontend
WORKDIR /app
COPY pacs-web-frontend/ ./pacs-web-frontend/
WORKDIR /app/pacs-web-frontend
RUN npm install && npm run build

# Expose ports
EXPOSE 8000 3000

# Start script
COPY docker-entrypoint.sh /
RUN chmod +x /docker-entrypoint.sh

ENTRYPOINT ["/docker-entrypoint.sh"]
```

#### Docker Compose (docker-compose.yml)
```yaml
version: '3.8'

services:
  pacs-server:
    build: .
    container_name: pacs-system
    ports:
      - "8000:8000"
      - "3000:3000"
    volumes:
      - pacs-storage:/pacs-data
      - pacs-logs:/pacs-logs
    environment:
      - PORT=8000
      - JWT_SECRET=your-secret-key-here
      - STORAGE_PATH=/pacs-data
      - NODE_ENV=production
    restart: unless-stopped
    networks:
      - pacs-network

volumes:
  pacs-storage:
    driver: local
  pacs-logs:
    driver: local

networks:
  pacs-network:
    driver: bridge
```

#### Deploy on Synology NAS
```bash
# SSH into NAS
ssh admin@nas-ip

# Create directories
mkdir -p /volume1/pacs-system
cd /volume1/pacs-system

# Create docker-compose.yml
nano docker-compose.yml
# Paste the content above

# Start containers
docker-compose up -d

# View logs
docker-compose logs -f
```

#### Deploy on QNAP NAS
```bash
# Use Container Station GUI or SSH:
cd /share/CACHEDEV1_DATA/container

# Create docker-compose.yml
nano docker-compose.yml

# Pull and run
docker-compose up -d
```

### Option B: Direct Installation on Linux NAS

#### Ubuntu/Debian
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2 (process manager)
sudo npm install -g pm2

# Clone PACS
cd /opt
sudo git clone <repo-url> pacs-system
cd pacs-system

# Install dependencies
cd pacs-server
npm install
cd ../pacs-web-frontend
npm install
npm run build
cd /opt/pacs-system

# Create PM2 ecosystem config
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'pacs-server',
      script: './pacs-server/pacs-server.js',
      instances: 1,
      exec_mode: 'cluster',
      env: {
        PORT: 8000,
        NODE_ENV: 'production',
        STORAGE_PATH: '/mnt/nas/pacs-data'
      }
    }
  ]
};
EOF

# Start with PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup

# Serve frontend with Nginx
sudo apt install -y nginx
sudo nano /etc/nginx/sites-available/pacs

# Configure Nginx:
upstream pacs_api {
  server localhost:8000;
}

server {
  listen 80;
  server_name your-nas-ip;

  location /api {
    proxy_pass http://pacs_api;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
  }

  location / {
    root /opt/pacs-system/pacs-web-frontend/build;
    try_files $uri /index.html;
  }
}

# Enable site
sudo ln -s /etc/nginx/sites-available/pacs /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

---

## Local Development Setup

### 1. Clone Repository
```bash
git clone <repo-url>
cd pacs-system
```

### 2. Backend Setup
```bash
cd pacs-server
npm install
cp .env.example .env
# Edit .env for local development
npm run dev  # Uses nodemon for auto-reload
```

### 3. Frontend Setup
```bash
cd pacs-web-frontend
npm install
# Create .env file
echo "REACT_APP_API_URL=http://localhost:8000" > .env
npm start
```

---

## Configuration

### Environment Variables (.env)

```bash
# Server
PORT=8000
NODE_ENV=production

# Security
JWT_SECRET=generate-a-secure-key-here

# Storage
STORAGE_PATH=/path/to/pacs-storage
# Windows: C:\PACS-Storage
# Linux: /mnt/pacs-storage
# NAS: /volume1/pacs-data or similar

# CORS
CORS_ENABLED=true
CORS_ORIGIN=http://localhost:3000,http://nas-ip:3000

# Logging
LOG_LEVEL=info

# Upload limits
MAX_UPLOAD_SIZE=500  # MB

# Security
ANONYMIZE_STUDIES=false  # Set to true for HIPAA compliance
SESSION_TIMEOUT=24  # hours
```

### Default Users
- **Admin**: admin / admin123 (can manage users, system settings)
- **Radiologist**: radiologist / radio123 (can upload, view, annotate images)
- **Doctor**: doctor / doctor123 (can view assigned studies)

Change these passwords immediately in production!

---

## Deployment

### Production Checklist

- [ ] Change all default passwords
- [ ] Generate secure JWT_SECRET
- [ ] Configure SSL/TLS certificates
- [ ] Set up regular backups
- [ ] Configure firewall rules
- [ ] Enable audit logging
- [ ] Set up monitoring and alerts
- [ ] Configure HIPAA compliance settings
- [ ] Test disaster recovery
- [ ] Document admin procedures

### SSL/TLS Configuration (Nginx)

```nginx
server {
  listen 443 ssl http2;
  server_name your-domain.com;

  ssl_certificate /etc/ssl/certs/your-cert.pem;
  ssl_certificate_key /etc/ssl/private/your-key.pem;

  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_ciphers HIGH:!aNULL:!MD5;
  ssl_prefer_server_ciphers on;

  # Redirect HTTP to HTTPS
  return 301 https://$server_name$request_uri;
}
```

### Backup Strategy

```bash
#!/bin/bash
# Backup script for PACS data

BACKUP_DIR="/backups/pacs"
STORAGE_PATH="/pacs-storage"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR

# Backup PACS data
tar -czf $BACKUP_DIR/pacs-backup-$DATE.tar.gz $STORAGE_PATH

# Keep only last 30 days
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete

# Optional: Upload to cloud storage (AWS S3, Google Cloud, etc.)
# aws s3 cp $BACKUP_DIR/pacs-backup-$DATE.tar.gz s3://your-bucket/
```

---

## Security Best Practices

### 1. Network Security
- Use VPN for remote access
- Implement firewall rules (whitelist IPs)
- Use SSL/TLS encryption
- Regular security updates

### 2. Authentication
- Change default credentials
- Implement strong password policy
- Enable 2FA (optional enhancement)
- Regular access audits

### 3. Data Protection
- Enable study anonymization
- Regular backups to secure location
- Encrypt sensitive data
- HIPAA compliance mode

### 4. Access Control
- Role-based access (Admin, Radiologist, Doctor)
- Audit logging of all actions
- Monitor suspicious activities
- Regular permission reviews

### 5. Server Hardening
```bash
# Linux security hardening
sudo apt install fail2ban
sudo systemctl enable fail2ban

# Firewall rules
sudo ufw enable
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

---

## Troubleshooting

### Issue: Cannot connect to API
```bash
# Check if server is running
curl http://localhost:8000/api/auth/login

# Check logs
tail -f pacs-storage/logs/pacs-server.log

# Restart server
pm2 restart pacs-server
```

### Issue: Storage path not found
```bash
# Windows
dir C:\PACS-Storage

# Linux
ls -la /mnt/pacs-storage

# Create if missing
mkdir -p /path/to/pacs-storage
chmod 755 /path/to/pacs-storage
```

### Issue: Image upload fails
- Check disk space: `df -h`
- Check file permissions: `chmod 755 pacs-storage/images`
- Check max upload size in .env
- Check browser console for detailed errors

### Issue: NAS mount issues
```bash
# Remount NAS
sudo umount /mnt/nas
sudo mount -t nfs nas-server:/export/pacs /mnt/nas -o defaults

# Or use fstab for permanent mount
echo "nas-server:/export/pacs /mnt/nas nfs defaults 0 0" | sudo tee -a /etc/fstab
sudo mount -a
```

### Port Already in Use
```bash
# Find process using port 8000
lsof -i :8000

# Kill process
kill -9 <PID>

# Or use different port in .env
PORT=8001
```

---

## Support & Monitoring

### Monitor Application
```bash
# Using PM2
pm2 monit
pm2 logs pacs-server

# Check system resources
top
free -h
df -h
```

### Health Check Endpoint (to add to server)
```bash
curl http://nas-ip:8000/api/health
```

### Backup Verification
```bash
# Test restore
tar -tzf backup-file.tar.gz | head -20
```

---

## Next Steps

1. **Customize**: Modify colors, logos, and branding
2. **Integrate**: Connect with existing hospital systems via HL7/FHIR
3. **Enhance**: Add advanced image processing, AI analysis
4. **Scale**: Implement load balancing for high volume
5. **Monitor**: Set up dashboards and alerts

---

## License & Support

This PACS system is provided as-is. For production use, ensure compliance with:
- HIPAA (Health Insurance Portability and Accountability Act)
- GDPR (if handling EU patient data)
- Local healthcare regulations
- Medical device standards (if applicable)

For issues or questions, refer to the project documentation or contact support.
