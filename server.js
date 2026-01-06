// server.js - Express API server for analytics dashboard
const express = require('express');
const cors = require('cors');
const path = require('path');
const SeratoParser = require('./serato-parser');
const SeratoWatcher = require('./watcher');
const SessionDatabase = require('./database');

class SeratoAnalyticsServer {
  constructor(port = 3000) {
    this.port = port;
    this.app = express();
    this.parser = new SeratoParser();
    this.watcher = new SeratoWatcher();
    this.db = new SessionDatabase();

    this.setupMiddleware();
    this.setupRoutes();
    this.setupWatcher();
  }

  /**
   * Setup Express middleware
   */
  setupMiddleware() {
    this.app.use(cors());
    this.app.use(express.json());
    this.app.use(express.static('public'));
  }

  /**
   * Setup API routes
   */
  setupRoutes() {
    // Health check
    this.app.get('/api/health', (req, res) => {
      res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });

    // Get all sessions
    this.app.get('/api/sessions', (req, res) => {
      try {
        const sessions = this.db.getAllSessions();
        res.json({ sessions });
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get specific session with tracks
    this.app.get('/api/sessions/:id', (req, res) => {
      try {
        const session = this.db.getSession(req.params.id);
        if (!session) {
          return res.status(404).json({ error: 'Session not found' });
        }
        res.json(session);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get overall statistics
    this.app.get('/api/stats', (req, res) => {
      try {
        const stats = this.db.getOverallStats();
        res.json(stats);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get top artists
    this.app.get('/api/artists/top', (req, res) => {
      try {
        const limit = parseInt(req.query.limit) || 10;
        const artists = this.db.getTopArtists(limit);
        res.json({ artists });
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get top genres
    this.app.get('/api/genres/top', (req, res) => {
      try {
        const limit = parseInt(req.query.limit) || 10;
        const genres = this.db.getTopGenres(limit);
        res.json({ genres });
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get activity timeline
    this.app.get('/api/activity', (req, res) => {
      try {
        const days = parseInt(req.query.days) || 30;
        const activity = this.db.getActivityByDate(days);
        res.json({ activity });
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Manually trigger scan of all sessions
    this.app.post('/api/scan', async (req, res) => {
      try {
        const sessions = this.watcher.getAllSessions();
        let processed = 0;
        let errors = 0;

        for (const sessionFile of sessions) {
          const sessionData = this.parser.parseSessionFile(sessionFile);
          if (sessionData) {
            const stats = this.parser.calculateSessionStats(sessionData);
            const saved = this.db.saveSession({
              filename: sessionData.filename,
              sessionDate: sessionData.sessionDate,
              tracks: sessionData.tracks,
              stats
            });
            if (saved) processed++;
            else errors++;
          } else {
            errors++;
          }
        }

        res.json({
          message: 'Scan complete',
          processed,
          errors,
          total: sessions.length
        });
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get current watching status
    this.app.get('/api/status', (req, res) => {
      res.json({
        watching: this.watcher.watcher !== null,
        historyPath: this.watcher.historyPath
      });
    });
  }

  /**
   * Setup file watcher for new sessions
   */
  setupWatcher() {
    this.watcher.on('newSession', (filePath) => {
      console.log(`Processing new session: ${filePath}`);
      this.processSession(filePath);
    });

    this.watcher.on('sessionUpdate', (filePath) => {
      console.log(`Processing updated session: ${filePath}`);
      this.processSession(filePath);
    });

    this.watcher.on('error', (error) => {
      console.error('Watcher error:', error);
    });
  }

  /**
   * Process and save a session file
   */
  processSession(filePath) {
    try {
      const sessionData = this.parser.parseSessionFile(filePath);
      if (!sessionData) {
        console.error('Failed to parse session');
        return;
      }

      const stats = this.parser.calculateSessionStats(sessionData);

      const saved = this.db.saveSession({
        filename: sessionData.filename,
        sessionDate: sessionData.sessionDate,
        tracks: sessionData.tracks,
        stats
      });

      if (saved) {
        console.log(`Session saved: ${sessionData.filename}`);
      } else {
        console.error('Failed to save session to database');
      }
    } catch (error) {
      console.error('Error processing session:', error);
    }
  }

  /**
   * Start the server and watcher
   */
  start() {
    return new Promise((resolve, reject) => {
      try {
        // Start file watcher
        this.watcher.start();

        // Start Express server
        this.server = this.app.listen(this.port, () => {
          console.log(`\n🎧 Serato Analytics Server running on http://localhost:${this.port}`);
          console.log(`📊 Dashboard: http://localhost:${this.port}`);
          console.log(`🔌 API: http://localhost:${this.port}/api`);
          console.log(`\nWatching for Serato sessions...`);
          resolve();
        });

        this.server.on('error', reject);
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Stop the server and watcher
   */
  stop() {
    return new Promise((resolve) => {
      this.watcher.stop();
      if (this.server) {
        this.server.close(() => {
          this.db.close();
          console.log('Server stopped');
          resolve();
        });
      } else {
        this.db.close();
        resolve();
      }
    });
  }
}

// If run directly, start the server
if (require.main === module) {
  const server = new SeratoAnalyticsServer(process.env.PORT || 3000);

  server.start().catch(error => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });

  // Graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\nShutting down gracefully...');
    await server.stop();
    process.exit(0);
  });
}

module.exports = SeratoAnalyticsServer;