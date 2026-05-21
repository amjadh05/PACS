/**
 * PACS Web Frontend - React Application
 * Complete viewer with modern design, admin panel, and image analysis tools
 */

import React, { useState, useEffect, useRef } from 'react';
import './App.css';

// ============================================================================
// CONFIGURATION
// ============================================================================

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

const api = {
  async request(endpoint, options = {}) {
    const token = localStorage.getItem('pacs_token');
    const headers = {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` }),
      ...options.headers
    };

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers
    });

    if (response.status === 401) {
      localStorage.removeItem('pacs_token');
      window.location.href = '/login';
    }

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'API Error');
    return data;
  },

  login: (username, password) =>
    api.request('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  
  getStudies: (params = {}) =>
    api.request('/api/studies?' + new URLSearchParams(params)),
  
  createStudy: (study) =>
    api.request('/api/studies', { method: 'POST', body: JSON.stringify(study) }),
  
  getStudy: (id) =>
    api.request(`/api/studies/${id}`),
  
  updateStudy: (id, data) =>
    api.request(`/api/studies/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  
  deleteStudy: (id) =>
    api.request(`/api/studies/${id}`, { method: 'DELETE' }),
  
  uploadImage: (studyId, file, metadata = {}) => {
    const formData = new FormData();
    formData.append('image', file);
    Object.entries(metadata).forEach(([k, v]) => formData.append(k, v));
    return api.request(`/api/studies/${studyId}/images`, {
      method: 'POST',
      body: formData,
      headers: { 'Authorization': `Bearer ${localStorage.getItem('pacs_token')}` }
    });
  },
  
  getImageMetadata: (id) =>
    api.request(`/api/images/${id}/metadata`),
  
  getStats: () =>
    api.request('/api/admin/stats'),
  
  getUsers: () =>
    api.request('/api/admin/users'),
  
  createUser: (user) =>
    api.request('/api/admin/users', { method: 'POST', body: JSON.stringify(user) }),
  
  search: (query, filters) =>
    api.request('/api/search', { method: 'POST', body: JSON.stringify({ query, filters }) })
};

// ============================================================================
// LOGIN COMPONENT
// ============================================================================

function LoginPage({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await api.login(username, password);
      localStorage.setItem('pacs_token', response.token);
      onLogin(response.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="logo">
            <svg viewBox="0 0 100 100" width="60" height="60">
              <rect x="20" y="20" width="60" height="60" fill="none" stroke="currentColor" strokeWidth="2" rx="8"/>
              <circle cx="50" cy="50" r="15" fill="currentColor" opacity="0.3"/>
              <line x1="35" y1="50" x2="65" y2="50" stroke="currentColor" strokeWidth="2"/>
              <line x1="50" y1="35" x2="50" y2="65" stroke="currentColor" strokeWidth="2"/>
            </svg>
          </div>
          <h1>PACS System</h1>
          <p>Medical Imaging Platform</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              required
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </div>

          {error && <div className="error-message">{error}</div>}

          <button type="submit" disabled={loading} className="login-button">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="login-footer">
          <p><strong>Demo Credentials:</strong></p>
          <p>Radiologist: radiologist / radio123</p>
          <p>Doctor: doctor / doctor123</p>
          <p>Admin: admin / admin123</p>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// IMAGE VIEWER COMPONENT (MODERN VIEW)
// ============================================================================

function ModernImageViewer({ image, onClose }) {
  const canvasRef = useRef(null);
  const [windowCenter, setWindowCenter] = useState(image.windowCenter || 40);
  const [windowWidth, setWindowWidth] = useState(image.windowWidth || 400);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showMeasure, setShowMeasure] = useState(false);
  const [metadata, setMetadata] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchMetadata();
  }, []);

  const fetchMetadata = async () => {
    try {
      const data = await api.getImageMetadata(image.id);
      setMetadata(data);
    } catch (err) {
      console.error('Failed to fetch metadata:', err);
    }
  };

  const renderImage = async () => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const response = await fetch(`${API_BASE_URL}/api/images/${image.id}`, {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('pacs_token')}` }
    });
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      for (let i = 0; i < data.length; i += 4) {
        const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
        const windowed = ((gray - windowCenter + windowWidth / 2) / windowWidth * 255);
        const clamped = Math.max(0, Math.min(255, windowed));

        data[i] = clamped;
        data[i + 1] = clamped;
        data[i + 2] = clamped;
      }

      ctx.putImageData(imageData, 0, 0);
      URL.revokeObjectURL(url);
    };

    img.src = url;
  };

  useEffect(() => {
    renderImage();
  }, [windowCenter, windowWidth]);

  return (
    <div className="modern-viewer">
      <div className="viewer-header">
        <div className="header-info">
          <h2>Image Viewer</h2>
          <div className="patient-info">
            {metadata && (
              <>
                <span>{metadata.patientName}</span>
                <span>•</span>
                <span>{metadata.patientID}</span>
              </>
            )}
          </div>
        </div>
        <button onClick={onClose} className="close-button">✕</button>
      </div>

      <div className="viewer-layout">
        <div className="viewer-main">
          <canvas ref={canvasRef} className="image-canvas" />
          
          <div className="viewer-overlay">
            <div className="instance-number">
              Instance #{image.instanceNumber}
            </div>
          </div>
        </div>

        <div className="viewer-controls">
          <div className="control-section">
            <h3>Window Controls</h3>
            
            <div className="control-group">
              <label>Window Center</label>
              <input
                type="range"
                min="-200"
                max="200"
                value={windowCenter}
                onChange={(e) => setWindowCenter(parseInt(e.target.value))}
              />
              <span className="control-value">{windowCenter}</span>
            </div>

            <div className="control-group">
              <label>Window Width</label>
              <input
                type="range"
                min="50"
                max="1000"
                value={windowWidth}
                onChange={(e) => setWindowWidth(parseInt(e.target.value))}
              />
              <span className="control-value">{windowWidth}</span>
            </div>

            <div className="control-group">
              <label>Zoom</label>
              <input
                type="range"
                min="0.5"
                max="3"
                step="0.1"
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
              />
              <span className="control-value">{(zoom * 100).toFixed(0)}%</span>
            </div>
          </div>

          <div className="control-section">
            <h3>Tools</h3>
            <button
              onClick={() => setShowMeasure(!showMeasure)}
              className={`tool-button ${showMeasure ? 'active' : ''}`}
            >
              📏 Measure
            </button>
          </div>

          <div className="control-section">
            <h3>Image Info</h3>
            {metadata && (
              <div className="image-metadata">
                <div className="metadata-item">
                  <label>Series:</label>
                  <span>{metadata.seriesDescription}</span>
                </div>
                <div className="metadata-item">
                  <label>Size:</label>
                  <span>{(metadata.size / 1024 / 1024).toFixed(2)} MB</span>
                </div>
                <div className="metadata-item">
                  <label>Uploaded:</label>
                  <span>{new Date(metadata.uploadedAt).toLocaleString()}</span>
                </div>
                <div className="metadata-item">
                  <label>By:</label>
                  <span>{metadata.uploadedBy}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// STUDY LIST & BROWSER
// ============================================================================

function StudyBrowser({ user }) {
  const [studies, setStudies] = useState([]);
  const [selectedStudy, setSelectedStudy] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({});
  const [loading, setLoading] = useState(true);
  const [showDetailView, setShowDetailView] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);

  useEffect(() => {
    loadStudies();
  }, []);

  const loadStudies = async () => {
    try {
      setLoading(true);
      const data = await api.getStudies();
      setStudies(data.studies);
    } catch (err) {
      console.error('Failed to load studies:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    try {
      const data = await api.search(searchQuery, filters);
      setStudies(data.studies);
    } catch (err) {
      console.error('Search failed:', err);
    }
  };

  if (selectedImage) {
    return <ModernImageViewer image={selectedImage} onClose={() => setSelectedImage(null)} />;
  }

  return (
    <div className="study-browser">
      <div className="browser-header">
        <h1>Study Browser</h1>
        <div className="search-bar">
          <input
            type="text"
            placeholder="Search by patient name, ID, or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
          />
          <button onClick={handleSearch}>🔍 Search</button>
        </div>
      </div>

      <div className="browser-layout">
        <div className="study-list">
          {loading ? (
            <div className="loading">Loading studies...</div>
          ) : studies.length === 0 ? (
            <div className="empty-state">
              <p>No studies found</p>
            </div>
          ) : (
            studies.map((study) => (
              <div
                key={study.id}
                className={`study-item ${selectedStudy?.id === study.id ? 'active' : ''}`}
                onClick={() => setSelectedStudy(study)}
              >
                <div className="study-item-header">
                  <h3>{study.patientName}</h3>
                  <span className="modality-badge">{study.modality}</span>
                </div>
                <div className="study-item-meta">
                  <p><strong>ID:</strong> {study.patientID}</p>
                  <p><strong>Date:</strong> {study.studyDate}</p>
                  <p><strong>Images:</strong> {study.images.length}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {selectedStudy && (
          <div className="study-detail">
            <div className="detail-header">
              <h2>{selectedStudy.patientName}</h2>
              {user.role === 'radiologist' && (
                <button className="edit-button">Edit Study</button>
              )}
            </div>

            <div className="detail-content">
              <div className="detail-section">
                <h3>Study Information</h3>
                <div className="detail-grid">
                  <div className="detail-item">
                    <label>Patient ID:</label>
                    <span>{selectedStudy.patientID}</span>
                  </div>
                  <div className="detail-item">
                    <label>Study Date:</label>
                    <span>{selectedStudy.studyDate}</span>
                  </div>
                  <div className="detail-item">
                    <label>Modality:</label>
                    <span>{selectedStudy.modality}</span>
                  </div>
                  <div className="detail-item">
                    <label>Description:</label>
                    <span>{selectedStudy.studyDescription}</span>
                  </div>
                </div>
              </div>

              <div className="detail-section">
                <h3>Images ({selectedStudy.images.length})</h3>
                <div className="image-grid">
                  {selectedStudy.images.map((image) => (
                    <div
                      key={image.id}
                      className="image-tile"
                      onClick={() => setSelectedImage(image)}
                    >
                      <div className="image-preview">
                        <div className="placeholder-thumbnail">
                          <span>#{image.instanceNumber}</span>
                        </div>
                      </div>
                      <div className="image-info">
                        <p className="image-series">{image.seriesDescription}</p>
                        <p className="image-size">
                          {(image.size / 1024 / 1024).toFixed(1)} MB
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// ADMIN PANEL
// ============================================================================

function AdminPanel() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [showNewUserForm, setShowNewUserForm] = useState(false);
  const [newUser, setNewUser] = useState({ username: '', password: '', role: 'doctor', email: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [statsData, usersData] = await Promise.all([
        api.getStats(),
        api.getUsers()
      ]);
      setStats(statsData);
      setUsers(usersData);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.createUser(newUser);
      setNewUser({ username: '', password: '', role: 'doctor', email: '' });
      setShowNewUserForm(false);
      await loadData();
    } catch (err) {
      alert('Failed to create user: ' + err.message);
    }
  };

  if (loading) return <div className="loading">Loading admin data...</div>;

  return (
    <div className="admin-panel">
      <h1>Administration Panel</h1>

      <div className="admin-grid">
        <div className="admin-card">
          <div className="stat-header">
            <h3>Total Studies</h3>
          </div>
          <div className="stat-value">{stats?.totalStudies || 0}</div>
        </div>

        <div className="admin-card">
          <div className="stat-header">
            <h3>Total Images</h3>
          </div>
          <div className="stat-value">{stats?.totalImages || 0}</div>
        </div>

        <div className="admin-card">
          <div className="stat-header">
            <h3>Storage Usage</h3>
          </div>
          <div className="stat-value">{stats?.storageUsage || '0 GB'}</div>
        </div>

        <div className="admin-card">
          <div className="stat-header">
            <h3>Total Users</h3>
          </div>
          <div className="stat-value">{stats?.totalUsers || 0}</div>
        </div>
      </div>

      <div className="admin-section">
        <div className="section-header">
          <h2>Users</h2>
          <button onClick={() => setShowNewUserForm(!showNewUserForm)} className="add-button">
            + Add User
          </button>
        </div>

        {showNewUserForm && (
          <form onSubmit={handleCreateUser} className="user-form">
            <div className="form-group">
              <label>Username</label>
              <input
                type="text"
                value={newUser.username}
                onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Role</label>
              <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
                <option value="doctor">Doctor</option>
                <option value="radiologist">Radiologist</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              />
            </div>
            <button type="submit">Create User</button>
          </form>
        )}

        <div className="users-table">
          <table>
            <thead>
              <tr>
                <th>Username</th>
                <th>Email</th>
                <th>Role</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.username}</td>
                  <td>{user.email}</td>
                  <td><span className={`role-badge role-${user.role}`}>{user.role}</span></td>
                  <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN APP
// ============================================================================

function App() {
  const [user, setUser] = useState(null);
  const [currentPage, setCurrentPage] = useState('studies');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('pacs_token');
    if (token) {
      setUser(JSON.parse(localStorage.getItem('pacs_user') || '{}'));
    }
    setLoading(false);
  }, []);

  const handleLogin = (userData) => {
    setUser(userData);
    localStorage.setItem('pacs_user', JSON.stringify(userData));
    setCurrentPage('studies');
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('pacs_token');
    localStorage.removeItem('pacs_user');
    setCurrentPage('login');
  };

  if (loading) return <div className="loading">Loading PACS System...</div>;

  if (!user) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="app">
      <nav className="app-nav">
        <div className="nav-brand">
          <svg viewBox="0 0 40 40" width="32" height="32">
            <rect x="8" y="8" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" rx="3"/>
            <circle cx="20" cy="20" r="6" fill="currentColor" opacity="0.5"/>
          </svg>
          <span>PACS System</span>
        </div>

        <div className="nav-menu">
          <button
            onClick={() => setCurrentPage('studies')}
            className={`nav-item ${currentPage === 'studies' ? 'active' : ''}`}
          >
            📋 Studies
          </button>
          {user.role === 'admin' && (
            <button
              onClick={() => setCurrentPage('admin')}
              className={`nav-item ${currentPage === 'admin' ? 'active' : ''}`}
            >
              ⚙️ Admin
            </button>
          )}
        </div>

        <div className="nav-user">
          <span className="user-badge">{user.username}</span>
          <button onClick={handleLogout} className="logout-button">
            Sign Out
          </button>
        </div>
      </nav>

      <main className="app-main">
        {currentPage === 'studies' && <StudyBrowser user={user} />}
        {currentPage === 'admin' && user.role === 'admin' && <AdminPanel />}
      </main>
    </div>
  );
}

export default App;
