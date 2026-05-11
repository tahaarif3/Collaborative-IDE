const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const Y = require('yjs');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// In-memory storage for documents
// In a real app, you'd use a database or a persistent store.
const docs = new Map();

function getDoc(roomId) {
  if (!docs.has(roomId)) {
    docs.set(roomId, new Y.Doc());
  }
  return docs.get(roomId);
}

app.get('/', (req, res) => {
  res.send('Collaborative Editor Server is running');
});

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join-room', (roomId) => {
    socket.join(roomId);
    console.log(`User ${socket.id} joined room: ${roomId}`);
    
    // Send current state to the newly joined user
    const doc = getDoc(roomId);
    const state = Y.encodeStateAsUpdate(doc);
    socket.emit('init', state);
  });

  socket.on('update', (data) => {
    // data: { roomId, update }
    const { roomId, update } = data;
    const doc = getDoc(roomId);
    
    try {
      // Apply update to server-side doc to keep it in sync
      Y.applyUpdate(doc, new Uint8Array(update));
      
      // Broadcast update to all other users in the room
      socket.to(roomId).emit('update', update);
    } catch (e) {
      console.error('Error applying update:', e);
    }
  });

  socket.on('awareness', (data) => {
    // Awareness updates are just broadcasted to others in the room
    const { roomId, update } = data;
    socket.to(roomId).emit('awareness', update);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
