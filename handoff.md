# Project Handoff: Real-Time Collaborative Editor

## Project Overview
A professional-grade, dark-themed IDE for real-time collaborative code editing. It leverages Monaco Editor (the VS Code engine) for the editing experience, Yjs for conflict-free data synchronization, and MongoDB for cloud-ready document persistence.

## Technical Stack
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide React.
- **Backend**: Node.js, Express, Socket.io, Mongoose (MongoDB).
- **Collaboration**: Yjs, `y-monaco` (Monaco binding), `y-protocols/awareness` (for cursors).
- **Persistence**: MongoDB (running in Docker), REST API for file operations.
- **Execution**: Dockerode (isolated containers for Python/JS).

## Current State
- [x] **MongoDB Persistence**: Pivot completed. All files are stored in MongoDB.
- [x] **RESTful API**: Endpoints for creating, listing, fetching, and updating documents.
- [x] **Network Access**: Configured for local network collaboration (Vite `--host` + dynamic hostname).
- [x] **Real-Time Collaboration**: Functional text synchronization and cursor awareness.
- [x] **Docker Execution**: Runs code in isolated containers with resource limits and timeouts.
- [x] **Improved UX**: Robust error handling for file loads and an "Explorer" sidebar synced with the database.

## Directory Structure
```text
collaborative-editor/
├── client/                 # React Frontend (Vite)
│   ├── src/
│   │   ├── components/
│   │   │   ├── Editor.tsx  # Monaco + Yjs + Database Sync
│   │   │   └── ErrorBoundary.tsx
│   │   ├── App.tsx         # Sidebar + Execution + Main Layout
│   │   └── socket.ts       # Dynamic Socket.io connection
│   └── vite.config.ts      # Network host configuration
└── server/                 # Node.js Backend (Express)
    ├── index.js            # REST API + Socket.io + Docker Execution
    ├── .env                # MongoDB connection string
    └── package.json
```

## How to Run

### 1. Prerequisites
*   **Docker Desktop**: Must be running.
*   **Node.js**: v18 or higher.

### 2. Infrastructure (MongoDB)
Start the MongoDB container:
```bash
docker run -d --name mongodb -p 27017:27017 mongo:latest
```

### 3. Unified Startup (Recommended)
You can start both the backend and frontend with a single command from the project root:
```bash
# Windows
.\start.bat
```

### 4. Manual Backend
```bash
cd server
npm install
node index.js
```
*The server listens on port 3001.*

### 5. Manual Frontend
```bash
cd client
npm install
npm run dev -- --host
```
*The client is exposed on your local network (e.g., http://192.168.1.xxx:5174).*

## Next Steps / Future Work
1. **User Authentication**: Add personal profiles and private documents.
2. **Folder Support**: Implement a hierarchical file structure in the database.
3. **Advanced IntelliSense**: Expand Monaco's language service for better cross-file support.

## Important Notes
- **Dynamic Connection**: The frontend uses `window.location.hostname` to connect to the backend. This ensures any device on your same WiFi can join the session automatically.
- **Database ID**: Room IDs in the editor are now mapped directly to MongoDB `_id` values.
- **Auto-Save**: Use `Ctrl+S` or the 'Save' button to persist changes to the database.

## Known Issues
- **Seeded File Execution**: The default `main.py` created during database seeding fails to execute. This is because the seed data lacks a `language` field, causing the server to attempt execution via `node -e` instead of `python3 -c` inside the Python container.
- **Docker Headers**: Docker log stream headers (8 bytes) are stripped manually; more robust stream handling may be needed for very large outputs.

## Supported Languages
| Language | File Extension | Docker Image | Command |
| :--- | :--- | :--- | :--- |
| Python | `.py` | `python:3-slim` | `python3 -c` |
| JavaScript | `.js` | `node:18-alpine` | `node -e` |
| TypeScript | `.ts`, `.tsx` | `node:18-alpine` | `node -e` |
| JSON | `.json` | N/A | Syntax Highlighting only |
| Plaintext | (Other) | N/A | Basic text editing |
