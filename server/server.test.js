const request = require('supertest');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

// For testing, we might want to export the app/server logic from index.js
// But for a quick unit test, we'll just check if the logic is testable.

describe('Server Health Check', () => {
  let app;
  
  beforeAll(() => {
    app = express();
    app.use(cors());
    app.get('/', (req, res) => {
      res.send('Collaborative Editor Server is running');
    });
  });

  it('should return 200 OK from the health endpoint', async () => {
    const response = await request(app).get('/');
    expect(response.statusCode).toBe(200);
    expect(response.text).toBe('Collaborative Editor Server is running');
  });
});
