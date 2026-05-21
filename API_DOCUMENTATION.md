# PACS API Documentation

## Base URL
```
http://localhost:8000/api
```

## Authentication
All endpoints (except login) require JWT authentication in the Authorization header:
```
Authorization: Bearer <token>
```

---

## Authentication Endpoints

### Login
**POST** `/auth/login`

Request:
```json
{
  "username": "radiologist",
  "password": "radio123"
}
```

Response:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "1",
    "username": "radiologist",
    "role": "radiologist",
    "email": "radiologist@pacs.local"
  }
}
```

Status: `200 OK` or `401 Unauthorized`

---

### Verify Token
**POST** `/auth/verify`

Headers:
```
Authorization: Bearer <token>
```

Response:
```json
{
  "valid": true,
  "user": {
    "id": "1",
    "username": "radiologist",
    "role": "radiologist",
    "email": "radiologist@pacs.local"
  }
}
```

Status: `200 OK` or `401 Unauthorized`

---

## Study Management

### List Studies
**GET** `/studies`

Query Parameters:
- `patientID` (optional): Filter by patient ID
- `modality` (optional): Filter by modality (CT, MRI, X-RAY, etc.)
- `limit` (default: 50): Number of results
- `offset` (default: 0): Pagination offset

Response:
```json
{
  "total": 150,
  "count": 50,
  "studies": [
    {
      "id": "uuid-123",
      "patientID": "P-001",
      "patientName": "John Doe",
      "studyDescription": "Chest X-Ray",
      "modality": "X-RAY",
      "studyDate": "2024-01-15",
      "createdAt": "2024-01-15T10:30:00Z",
      "createdBy": "radiologist",
      "images": [
        {
          "id": "img-123",
          "instanceNumber": 1,
          "filename": "chest-xray.jpg",
          "size": 2097152,
          "uploadedAt": "2024-01-15T10:35:00Z",
          "uploadedBy": "radiologist",
          "seriesDescription": "PA View",
          "windowCenter": 40,
          "windowWidth": 400
        }
      ],
      "status": "active"
    }
  ]
}
```

Status: `200 OK`

---

### Get Study Details
**GET** `/studies/:id`

Response:
```json
{
  "id": "uuid-123",
  "patientID": "P-001",
  "patientName": "John Doe",
  "studyDescription": "Chest X-Ray",
  "modality": "X-RAY",
  "studyDate": "2024-01-15",
  "createdAt": "2024-01-15T10:30:00Z",
  "createdBy": "radiologist",
  "lastModifiedAt": "2024-01-15T15:00:00Z",
  "lastModifiedBy": "radiologist",
  "images": [...],
  "status": "active"
}
```

Status: `200 OK` or `404 Not Found`

---

### Create Study
**POST** `/studies`

Request:
```json
{
  "patientID": "P-002",
  "patientName": "Jane Smith",
  "studyDescription": "CT Scan - Abdomen",
  "modality": "CT",
  "studyDate": "2024-01-20"
}
```

Response:
```json
{
  "id": "uuid-456",
  "patientID": "P-002",
  "patientName": "Jane Smith",
  "studyDescription": "CT Scan - Abdomen",
  "modality": "CT",
  "studyDate": "2024-01-20",
  "createdAt": "2024-01-20T11:00:00Z",
  "createdBy": "radiologist",
  "images": [],
  "status": "active"
}
```

Status: `201 Created` or `400 Bad Request`

---

### Update Study
**PUT** `/studies/:id`

Required Role: `radiologist`, `admin`

Request:
```json
{
  "studyDescription": "Updated description",
  "status": "reviewed"
}
```

Response:
```json
{
  "id": "uuid-123",
  "patientID": "P-001",
  "patientName": "John Doe",
  "studyDescription": "Updated description",
  "modality": "X-RAY",
  "studyDate": "2024-01-15",
  "status": "reviewed",
  "lastModifiedAt": "2024-01-20T15:30:00Z",
  "lastModifiedBy": "radiologist",
  "images": [...],
  "createdAt": "2024-01-15T10:30:00Z",
  "createdBy": "radiologist"
}
```

Status: `200 OK` or `404 Not Found`

---

### Delete Study
**DELETE** `/studies/:id`

Required Role: `admin`

Response:
```json
{
  "message": "Study deleted"
}
```

Status: `200 OK` or `404 Not Found`

---

## Image Management

### Upload Image
**POST** `/studies/:id/images`

Content-Type: `multipart/form-data`

Form Data:
- `image` (file): The image file to upload
- `seriesDescription` (string, optional): Description of the series
- `windowCenter` (number, optional): Window center value (default: 40)
- `windowWidth` (number, optional): Window width value (default: 400)

Response:
```json
{
  "id": "img-789",
  "instanceNumber": 2,
  "filename": "abdomen-ct-slice-2.dcm",
  "size": 5242880,
  "uploadedAt": "2024-01-20T11:05:00Z",
  "uploadedBy": "radiologist",
  "seriesDescription": "Axial - Slice 2",
  "windowCenter": 50,
  "windowWidth": 350
}
```

Status: `201 Created` or `400 Bad Request`

---

### Get Image
**GET** `/images/:id`

Returns the image file as binary data.

Query Parameters:
- `format` (optional): `jpeg`, `png`, `webp` (default: original format)

Status: `200 OK` or `404 Not Found`

Example with curl:
```bash
curl -H "Authorization: Bearer <token>" \
  http://localhost:8000/api/images/img-789 \
  -o downloaded-image.dcm
```

---

### Get Image Metadata
**GET** `/images/:id/metadata`

Response:
```json
{
  "id": "img-789",
  "instanceNumber": 2,
  "filename": "abdomen-ct-slice-2.dcm",
  "size": 5242880,
  "uploadedAt": "2024-01-20T11:05:00Z",
  "uploadedBy": "radiologist",
  "seriesDescription": "Axial - Slice 2",
  "windowCenter": 50,
  "windowWidth": 350,
  "studyId": "uuid-456",
  "patientName": "Jane Smith",
  "patientID": "P-002"
}
```

Status: `200 OK` or `404 Not Found`

---

## Search & Advanced Filtering

### Advanced Search
**POST** `/search`

Request:
```json
{
  "query": "John Doe",
  "filters": {
    "modality": "CT",
    "dateFrom": "2024-01-01",
    "dateTo": "2024-12-31"
  }
}
```

Query can search: patient name, patient ID, study description

Response:
```json
{
  "total": 15,
  "studies": [
    {
      "id": "uuid-123",
      "patientID": "P-001",
      "patientName": "John Doe",
      "studyDescription": "CT Scan - Head",
      "modality": "CT",
      "studyDate": "2024-01-15",
      "createdAt": "2024-01-15T10:30:00Z",
      "createdBy": "radiologist",
      "images": [...],
      "status": "active"
    }
  ]
}
```

Status: `200 OK` or `400 Bad Request`

---

## Admin Endpoints

### Get Statistics
**GET** `/admin/stats`

Required Role: `admin`

Response:
```json
{
  "totalStudies": 250,
  "totalImages": 5640,
  "totalSize": 1048576000,
  "totalUsers": 12,
  "modalityCount": {
    "CT": 120,
    "MRI": 85,
    "X-RAY": 200,
    "ULTRASOUND": 45
  },
  "storageUsage": "1.00 GB"
}
```

Status: `200 OK`

---

### List Users
**GET** `/admin/users`

Required Role: `admin`

Response:
```json
[
  {
    "id": "1",
    "username": "radiologist",
    "role": "radiologist",
    "email": "radiologist@pacs.local",
    "createdAt": "2024-01-01T00:00:00Z"
  },
  {
    "id": "2",
    "username": "doctor",
    "role": "doctor",
    "email": "doctor@pacs.local",
    "createdAt": "2024-01-01T00:00:00Z"
  }
]
```

Status: `200 OK`

---

### Create User
**POST** `/admin/users`

Required Role: `admin`

Request:
```json
{
  "username": "newdoctor",
  "password": "securepassword",
  "role": "doctor",
  "email": "newdoctor@pacs.local"
}
```

Response:
```json
{
  "id": "uuid-new",
  "username": "newdoctor",
  "role": "doctor",
  "email": "newdoctor@pacs.local"
}
```

Status: `201 Created` or `400 Bad Request`

---

## Error Responses

All error responses follow this format:

```json
{
  "error": "Error message",
  "message": "Detailed error message (optional)"
}
```

### Common Status Codes

| Status | Meaning |
|--------|---------|
| 200 | OK - Request successful |
| 201 | Created - Resource created successfully |
| 400 | Bad Request - Invalid parameters |
| 401 | Unauthorized - Invalid or missing token |
| 403 | Forbidden - Insufficient permissions |
| 404 | Not Found - Resource not found |
| 500 | Internal Server Error - Server error |

---

## Rate Limiting

Rate limits are applied per user:
- **100 requests per minute** for regular operations
- **10 requests per minute** for file uploads
- **1000 requests per hour** for study search

Headers returned with each response:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642425600
```

---

## Example Workflows

### Workflow 1: Upload a New Study

```bash
# 1. Login
TOKEN=$(curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"radiologist","password":"radio123"}' \
  | jq -r '.token')

# 2. Create Study
STUDY_ID=$(curl -X POST http://localhost:8000/api/studies \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"patientID":"P-100","patientName":"Test Patient","modality":"CT"}' \
  | jq -r '.id')

# 3. Upload Image
curl -X POST http://localhost:8000/api/studies/$STUDY_ID/images \
  -H "Authorization: Bearer $TOKEN" \
  -F "image=@./image.jpg" \
  -F "seriesDescription=CT Scan"
```

### Workflow 2: Search and View Study

```bash
# 1. Login
TOKEN=$(curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"doctor","password":"doctor123"}' \
  | jq -r '.token')

# 2. Search
curl -X POST http://localhost:8000/api/search \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query":"Test Patient"}'

# 3. Get Study
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:8000/api/studies/study-id

# 4. Download Image
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:8000/api/images/img-id \
  -o downloaded-image.jpg
```

---

## SDK Examples

### JavaScript/Node.js

```javascript
const PACS = {
  baseUrl: 'http://localhost:8000/api',
  token: null,

  async login(username, password) {
    const res = await fetch(`${this.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    this.token = data.token;
    return data.user;
  },

  async getStudies() {
    return fetch(`${this.baseUrl}/studies`, {
      headers: { 'Authorization': `Bearer ${this.token}` }
    }).then(r => r.json());
  }
};

// Usage
await PACS.login('radiologist', 'radio123');
const studies = await PACS.getStudies();
```

### Python

```python
import requests
import json

class PACS:
    def __init__(self, base_url='http://localhost:8000/api'):
        self.base_url = base_url
        self.token = None

    def login(self, username, password):
        res = requests.post(
            f'{self.base_url}/auth/login',
            json={'username': username, 'password': password}
        )
        self.token = res.json()['token']
        return res.json()['user']

    def get_studies(self):
        headers = {'Authorization': f'Bearer {self.token}'}
        return requests.get(f'{self.base_url}/studies', headers=headers).json()

# Usage
pacs = PACS()
pacs.login('radiologist', 'radio123')
studies = pacs.get_studies()
print(studies)
```

### cURL Examples

```bash
# Login
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"radiologist","password":"radio123"}'

# List studies (save token from login first)
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:8000/api/studies

# Create study
curl -X POST http://localhost:8000/api/studies \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "patientID": "P-001",
    "patientName": "John Doe",
    "modality": "CT",
    "studyDescription": "Head CT"
  }'
```

---

## WebSocket Support (Future)

For real-time updates on study uploads and changes:

```javascript
const ws = new WebSocket('ws://localhost:8000/api/ws?token=YOUR_TOKEN');

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  console.log('Study updated:', message);
  // { type: 'study_updated', study: {...} }
};
```

---

## Versioning

Current API Version: `1.0.0`

Version header: `X-API-Version: 1.0.0`

Future versions will be available at `/api/v2/`, `/api/v3/`, etc., with backwards compatibility maintained.

---

## Support

For API issues or questions:
- Check server logs: `logs/pacs-server.log`
- Review this documentation
- Enable debug mode in .env: `LOG_LEVEL=debug`
- Contact system administrator
