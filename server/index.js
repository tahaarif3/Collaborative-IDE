require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const Y = require('yjs');
const Docker = require('dockerode');
const mongoose = require('mongoose');

const app = express();
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true
}));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const docker = new Docker();

// MongoDB Connection
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/collaborative-editor';
mongoose.connect(MONGO_URI, {
  serverSelectionTimeoutMS: 5000
})
  .then(async () => {
    console.log('--- DATABASE STATUS: Connected to ' + mongoose.connection.name + ' ---');
    
    // Force Seed
    await seed();

    const PORT = process.env.PORT || 3001;
    server.listen(PORT, () => {
      console.log(`SERVER STATUS: Listening on port ${PORT} and connected to MongoDB`);
    });
  })
  .catch(err => console.error('MongoDB connection error:', err));

async function seed() {
  try {
    const db = mongoose.connection.db;
    const collection = db.collection('files');
    
    await collection.deleteMany({});
    const result = await collection.insertMany([
      { name: 'main.py', content: 'print("Success!")', updatedAt: new Date() }
    ]);
    
    console.log('✅ SEED SUCCESS: Inserted ' + result.insertedCount + ' documents into ' + collection.collectionName);
  } catch (err) {
    console.error('❌ SEED ERROR: Failed to seed database:', err);
  }
}

// Middleware to check DB connection
const checkDbConnection = (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database connection not established' });
  }
  next();
};

// File Schema
const fileSchema = new mongoose.Schema({
  name: String,
  language: String,
  content: { type: String, default: '' },
  updatedAt: { type: Date, default: Date.now }
});

const File = mongoose.model('File', fileSchema);

const IMAGE_MAP = {
  python: 'python:3-slim',
  javascript: 'node:18-alpine',
  typescript: 'node:18-alpine'
};

// In-memory storage for active Yjs documents
const yDocs = new Map();

function getYDoc(roomId) {
  if (!yDocs.has(roomId)) {
    yDocs.set(roomId, new Y.Doc());
  }
  return yDocs.get(roomId);
}

app.get('/', (req, res) => {
  res.send('Collaborative Editor Server is running');
});

// REST API for Files
app.get('/api/files', checkDbConnection, async (req, res) => {
  try {
    const files = await File.find({}, 'name language updatedAt');
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/files', checkDbConnection, async (req, res) => {
  try {
    const { name, language } = req.body;
    const file = new File({ name, language: language || 'plaintext' });
    await file.save();
    res.status(201).json(file);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/files/:id', checkDbConnection, async (req, res) => {
  console.log('API Request for file content:', req.params.id);
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid file ID format' });
    }
    
    const file = await File.findById(id);
    if (!file) {
      console.log(`File not found: ${id}`);
      return res.status(404).json({ error: 'File not found' });
    }
    
    console.log('Successfully found and sending content for:', id);
    res.json(file);
  } catch (err) {
    console.error(`Error fetching file ${req.params.id}:`, err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/files/:id', checkDbConnection, async (req, res) => {
  try {
    const { content } = req.body;
    const file = await File.findByIdAndUpdate(
      req.params.id, 
      { content, updatedAt: Date.now() }, 
      { new: true }
    );
    if (!file) return res.status(404).json({ error: 'File not found' });
    res.json(file);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Execute endpoint
app.post('/api/execute', async (req, res) => {
  const { code, language } = req.body;
  const image = IMAGE_MAP[language] || 'python:3-slim';
  
  console.log(`Executing ${language} code in Docker...`);

  try {
    // Create container
    const container = await docker.createContainer({
      Image: image,
      Cmd: language === 'python' ? ['python3', '-c', code] : ['node', '-e', code],
      NetworkDisabled: true,
      HostConfig: {
        Memory: 128 * 1024 * 1024, // 128MB
        CpuPeriod: 100000,
        CpuQuota: 50000, // 50% of one CPU core
      }
    });

    // Start container
    await container.start();

    // Wait for execution with timeout
    const waitPromise = container.wait();
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('timeout')), 5000)
    );

    let timedOut = false;
    try {
      await Promise.race([waitPromise, timeoutPromise]);
    } catch (err) {
      if (err.message === 'timeout') {
        timedOut = true;
        await container.kill().catch(() => {});
      } else {
        throw err;
      }
    }

    // Capture logs
    const logs = await container.logs({ stdout: true, stderr: true });
    
    // Docker log stream format has an 8-byte header for each chunk.
    let output = '';
    let offset = 0;
    while (offset < logs.length) {
      const size = logs.readUInt32BE(offset + 4);
      output += logs.toString('utf8', offset + 8, offset + 8 + size);
      offset += 8 + size;
    }

    // Cleanup
    await container.remove();

    if (timedOut) {
      res.json({
        output: output + '\n[Error: Execution timed out (5s limit)]',
        status: 'timeout'
      });
    } else {
      res.json({
        output: output || 'No output generated.',
        status: 'success'
      });
    }
  } catch (error) {
    console.error('Docker Execution Error:', error);
    res.status(500).json({
      output: `Internal Server Error: ${error.message}`,
      status: 'error'
    });
  }
});

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('request-files', async () => {
    try {
      const files = await File.find({}, 'name language updatedAt');
      socket.emit('files-updated', files.map(f => ({
        id: f._id.toString(),
        name: f.name,
        language: f.language
      })));
    } catch (err) {
      console.error('Error fetching files for socket:', err);
    }
  });

  socket.on('join-room', (roomId) => {
    socket.join(roomId);
    console.log(`User ${socket.id} joined room: ${roomId}`);
    
    // Send current state to the newly joined user
    const doc = getYDoc(roomId);
    const state = Y.encodeStateAsUpdate(doc);
    socket.emit('init', state);
  });

  socket.on('update', (data) => {
    // data: { roomId, update }
    const { roomId, update } = data;
    const doc = getYDoc(roomId);
    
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
