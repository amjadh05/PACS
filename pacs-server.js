/**
 * PACS Server - Picture Archiving and Communication System
 * Supports local NAS and Windows Server deployment
 * API-based architecture for web interface integration
 */

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs-extra');
const path = require('path');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// ============================================================================
// CONFIGURATION
// ============================================================================

const app = express();
const PORT = process.env.PORT || 8000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const STORAGE_PATH = process.env.STORAGE_PATH || path.join(__dirname, 'pacs-data');
const DB_PATH = path.join(STORAGE_PATH, 'database');
const IMAGES_PATH = path.join(STORAGE_PATH, 'images');
const LOGS_PATH = path.join(STORAGE_PATH, 'logs');

// Ensure directories exist
[STORAGE_PATH, DB_PATH, IMAGES_PATH, LOGS_PATH].forEach(dir => {
  fs.ensureDirSync(dir);
});

// ============================================================================
// MIDDLEWARE
// ============================================================================

app.use(cors());
app.use(express.json({ limit: '500mb' }));
app.use(express.urlencoded({ limit: '500mb', extended: true }));

// File upload configuration
const upload = multer({
  storage: multer.diskStorage({
    destination: IMAGES_PATH,
    filename: (req, file, cb) => {
      cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`);
    }
  }),
  limits: { fileSize: 1024 * 1024 * 500 } // 500MB
});

// Logging middleware
const log = (message, type = 'info') => {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] [${type.toUpperCase()}] ${message}\n`;
  console.log(logMessage);
  fs.appendFileSync(path.join(LOGS_PATH, 'pacs-server.log'), logMessage);
};

// JWT Authentication Middleware
const authenticate = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// Role-based access control
const authorize = (roles = []) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
};

// ============================================================================
// DATABASE HELPERS (File-based for simplicity, upgrade to SQL for production)
// ============================================================================

const DB = {
  read: (file) => {
    const filePath = path.join(DB_PATH, `${file}.json`);
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
    return [];
  },

  write: (file, data) => {
    const filePath = path.join(DB_PATH, `${file}.json`);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  },

  append: (file, item) => {
    const data = DB.read(file);
    data.push(item);
    DB.write(file, data);
    return item;
  }
};

// Initialize default users
const initializeUsers = () => {
  const users = DB.read('users');
  if (users.length === 0) {
    DB.write('users', [
      {
        id: '1',
        username: 'admin',
        password: crypto.createHash('sha256').update('admin123').digest('hex'),
        role: 'admin',
        email: 'admin@pacs.local',
        createdAt: new Date().toISOString()
      },
      {
        id: '2',
        username: 'radiologist',
        password: crypto.createHash('sha256').update('radio123').digest('hex'),
        role: 'radiologist',
        email: 'radiologist@pacs.local',
        createdAt: new Date().toISOString()
      },
      {
        id: '3',
        username: 'doctor',
        password: crypto.createHash('sha256').update('doctor123').digest('hex'),
        role: 'doctor',
        email: 'doctor@pacs.local',
        createdAt: new Date().toISOString()
      }
    ]);
  }
};

initializeUsers();

// ============================================================================
// AUTHENTICATION ENDPOINTS
// ============================================================================

// Login
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  const users = DB.read('users');
  const passwordHash = crypto.createHash('sha256').update(password).digest('hex');
  const user = users.find(u => u.username === username && u.password === passwordHash);

  if (!user) {
    log(`Failed login attempt for user: ${username}`, 'warning');
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role, email: user.email },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  log(`User logged in: ${username}`, 'info');
  res.json({ token, user: { id: user.id, username: user.username, role: user.role, email: user.email } });
});

// Verify token
app.post('/api/auth/verify', authenticate, (req, res) => {
  res.json({ valid: true, user: req.user });
});

// ============================================================================
// STUDY MANAGEMENT ENDPOINTS
// ============================================================================

// Create new study
app.post('/api/studies', authenticate, (req, res) => {
  const { patientName, patientID, studyDescription, modality, studyDate } = req.body;

  if (!patientID || !patientName) {
    return res.status(400).json({ error: 'Patient ID and name required' });
  }

  const study = {
    id: crypto.randomUUID(),
    patientID,
    patientName,
    studyDescription: studyDescription || 'No description',
    modality: modality || 'UNKNOWN',
    studyDate: studyDate || new Date().toISOString().split('T')[0],
    createdAt: new Date().toISOString(),
    createdBy: req.user.username,
    images: [],
    status: 'active'
  };

  DB.append('studies', study);
  log(`Study created: ${study.id} for patient ${patientName}`, 'info');
  res.status(201).json(study);
});

// Get all studies
app.get('/api/studies', authenticate, (req, res) => {
  const { patientID, modality, limit = 50, offset = 0 } = req.query;
  let studies = DB.read('studies');

  if (patientID) studies = studies.filter(s => s.patientID === patientID);
  if (modality) studies = studies.filter(s => s.modality === modality);

  const total = studies.length;
  const paginated = studies.slice(offset, offset + limit).reverse();

  res.json({ total, count: paginated.length, studies: paginated });
});

// Get study by ID
app.get('/api/studies/:id', authenticate, (req, res) => {
  const studies = DB.read('studies');
  const study = studies.find(s => s.id === req.params.id);

  if (!study) {
    return res.status(404).json({ error: 'Study not found' });
  }

  res.json(study);
});

// Update study
app.put('/api/studies/:id', authenticate, authorize(['radiologist', 'admin']), (req, res) => {
  const { studyDescription, status } = req.body;
  const studies = DB.read('studies');
  const study = studies.find(s => s.id === req.params.id);

  if (!study) {
    return res.status(404).json({ error: 'Study not found' });
  }

  if (studyDescription) study.studyDescription = studyDescription;
  if (status) study.status = status;
  study.lastModifiedAt = new Date().toISOString();
  study.lastModifiedBy = req.user.username;

  DB.write('studies', studies);
  log(`Study updated: ${req.params.id} by ${req.user.username}`, 'info');
  res.json(study);
});

// Delete study
app.delete('/api/studies/:id', authenticate, authorize(['admin']), (req, res) => {
  const studies = DB.read('studies');
  const studyIndex = studies.findIndex(s => s.id === req.params.id);

  if (studyIndex === -1) {
    return res.status(404).json({ error: 'Study not found' });
  }

  const study = studies[studyIndex];
  
  // Delete associated images
  study.images.forEach(imgId => {
    const imgPath = path.join(IMAGES_PATH, imgId);
    if (fs.existsSync(imgPath)) fs.removeSync(imgPath);
  });

  studies.splice(studyIndex, 1);
  DB.write('studies', studies);
  log(`Study deleted: ${req.params.id} by ${req.user.username}`, 'warning');
  res.json({ message: 'Study deleted' });
});

// ============================================================================
// IMAGE UPLOAD & RETRIEVAL
// ============================================================================

// Upload image to study
app.post('/api/studies/:id/images', authenticate, upload.single('image'), (req, res) => {
  const studies = DB.read('studies');
  const study = studies.find(s => s.id === req.params.id);

  if (!study) {
    return res.status(404).json({ error: 'Study not found' });
  }

  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const image = {
    id: req.file.filename,
    instanceNumber: study.images.length + 1,
    filename: req.file.originalname,
    size: req.file.size,
    uploadedAt: new Date().toISOString(),
    uploadedBy: req.user.username,
    seriesDescription: req.body.seriesDescription || 'Series',
    windowCenter: parseInt(req.body.windowCenter) || 40,
    windowWidth: parseInt(req.body.windowWidth) || 400
  };

  study.images.push(image);
  DB.write('studies', studies);
  log(`Image uploaded: ${image.id} to study ${req.params.id}`, 'info');
  res.status(201).json(image);
});

// Get image
app.get('/api/images/:id', authenticate, (req, res) => {
  const imagePath = path.join(IMAGES_PATH, req.params.id);

  if (!fs.existsSync(imagePath)) {
    return res.status(404).json({ error: 'Image not found' });
  }

  res.sendFile(imagePath);
});

// Get image metadata
app.get('/api/images/:id/metadata', authenticate, (req, res) => {
  const studies = DB.read('studies');
  let image = null;

  for (const study of studies) {
    const img = study.images.find(i => i.id === req.params.id);
    if (img) {
      image = { ...img, studyId: study.id, patientName: study.patientName, patientID: study.patientID };
      break;
    }
  }

  if (!image) {
    return res.status(404).json({ error: 'Image metadata not found' });
  }

  res.json(image);
});

// ============================================================================
// USER MANAGEMENT (ADMIN ONLY)
// ============================================================================

// Get all users
app.get('/api/admin/users', authenticate, authorize(['admin']), (req, res) => {
  const users = DB.read('users').map(u => {
    const { password, ...user } = u;
    return user;
  });
  res.json(users);
});

// Create user
app.post('/api/admin/users', authenticate, authorize(['admin']), (req, res) => {
  const { username, password, role, email } = req.body;

  if (!username || !password || !role) {
    return res.status(400).json({ error: 'Username, password, and role required' });
  }

  const users = DB.read('users');
  if (users.find(u => u.username === username)) {
    return res.status(400).json({ error: 'Username already exists' });
  }

  const user = {
    id: crypto.randomUUID(),
    username,
    password: crypto.createHash('sha256').update(password).digest('hex'),
    role,
    email: email || '',
    createdAt: new Date().toISOString()
  };

  DB.append('users', user);
  log(`New user created: ${username} with role ${role}`, 'info');
  res.status(201).json({ id: user.id, username: user.username, role: user.role, email: user.email });
});

// ============================================================================
// SYSTEM STATISTICS & MONITORING
// ============================================================================

// Get statistics
app.get('/api/admin/stats', authenticate, authorize(['admin']), (req, res) => {
  const studies = DB.read('studies');
  const users = DB.read('users');

  let totalImages = 0;
  let totalSize = 0;
  const modalityCount = {};

  studies.forEach(study => {
    totalImages += study.images.length;
    study.images.forEach(img => {
      totalSize += img.size || 0;
      modalityCount[study.modality] = (modalityCount[study.modality] || 0) + 1;
    });
  });

  res.json({
    totalStudies: studies.length,
    totalImages,
    totalSize,
    totalUsers: users.length,
    modalityCount,
    storageUsage: `${(totalSize / (1024 * 1024 * 1024)).toFixed(2)} GB`
  });
});

// ============================================================================
// SEARCH & FILTER
// ============================================================================

// Advanced search
app.post('/api/search', authenticate, (req, res) => {
  const { query, filters = {} } = req.body;
  let studies = DB.read('studies');

  if (query) {
    const q = query.toLowerCase();
    studies = studies.filter(s =>
      s.patientName.toLowerCase().includes(q) ||
      s.patientID.toLowerCase().includes(q) ||
      s.studyDescription.toLowerCase().includes(q)
    );
  }

  if (filters.modality) {
    studies = studies.filter(s => s.modality === filters.modality);
  }

  if (filters.dateFrom) {
    studies = studies.filter(s => s.studyDate >= filters.dateFrom);
  }

  if (filters.dateTo) {
    studies = studies.filter(s => s.studyDate <= filters.dateTo);
  }

  res.json({ total: studies.length, studies: studies.reverse() });
});

// ============================================================================
// ERROR HANDLING & SERVER START
// ============================================================================

app.use((err, req, res, next) => {
  log(`Error: ${err.message}`, 'error');
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

app.listen(PORT, '0.0.0.0', () => {
  log(`PACS Server started on port ${PORT}`, 'info');
  log(`Storage path: ${STORAGE_PATH}`, 'info');
});
