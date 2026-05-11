# Real-Time Collaborative Editor

A highly performant, real-time collaborative text editor built with React, Node.js, Socket.io, and Yjs. This application allows multiple users to edit the same document concurrently without conflicts, seeing each other's cursors and changes in real-time.

## Features
- **Real-time Collaboration:** Instant updates across all connected clients.
- **Conflict Resolution:** Utilizes Yjs (Conflict-free Replicated Data Types - CRDT) to ensure data consistency without a central locking mechanism.
- **Awareness:** See who else is editing the document and view their cursor positions in real-time.
- **Modern UI:** Built with React for a responsive and intuitive user experience.

## Tech Stack
- **Frontend:** React, TypeScript, Quill (or Prosemirror/Monaco for the editor surface), y-prosemirror/y-quill
- **Backend:** Node.js, Express, Socket.io
- **Data Synchronization:** Yjs, y-websocket (adapted for Socket.io)

## Prerequisites
- Node.js (v18 or higher)
- npm or yarn

## Getting Started

### 1. Clone the repository
```bash
git clone https://github.com/yourusername/collaborative-editor.git
cd collaborative-editor
```

### 2. Backend Setup
```bash
cd server
npm install
npm run dev
```
The server will start on `http://localhost:3001`.

### 3. Frontend Setup
Open a new terminal window:
```bash
cd client
npm install
npm start
```
The React app will launch at `http://localhost:3000`.

## Architecture Overview
The architecture is split into a client-side React application and a server-side Node.js application.
- The **Client** maintains a local Yjs document and binds it to a text editor UI component.
- The **Server** acts as a signaling and broadcasting hub using Socket.io, distributing Yjs update vectors to all connected peers.
- **Yjs** handles all the complex merging logic locally on each client, guaranteeing eventual consistency regardless of network latency.

## Deployment

### Backend
The server is ready for deployment to services like **Render**, **Railway**, or **Heroku**.
- Ensure the `PORT` environment variable is set.
- CORS is currently set to allow all origins (`*`) for development; restrict this in production.

### Frontend
The client can be deployed to **Vercel**, **Netlify**, or **GitHub Pages**.
- Update the socket connection URL in `client/src/components/Editor.tsx` to point to your production server.

## Testing
Run server-side tests using:
```bash
cd server
npm test
```

## CI/CD
A GitHub Action workflow is included in `.github/workflows/ci.yml` that automatically runs tests and builds the client on every push to the `main` branch.
