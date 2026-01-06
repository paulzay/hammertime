// database.js - SQLite database for storing session data
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

class SessionDatabase {
  constructor(dbPath = './serato-analytics.db') {
    this.dbPath = dbPath;
    this.db = null;
    this.init();
  }

  /**
   * Initialize database and create tables
   */
  init() {
    this.db = new Database(this.dbPath);
    this.db.pragma('journal_mode = WAL');

    this.createTables();
  }

  /**
   * Create database schema
   */
  createTables() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT UNIQUE NOT NULL,
        session_date TEXT NOT NULL,
        total_tracks INTEGER DEFAULT 0,
        played_tracks INTEGER DEFAULT 0,
        total_duration INTEGER DEFAULT 0,
        avg_bpm REAL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS tracks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL,
        title TEXT,
        artist TEXT,
        album TEXT,
        genre TEXT,
        length INTEGER,
        bpm REAL,
        key TEXT,
        bitrate INTEGER,
        samplerate INTEGER,
        deck INTEGER,
        played BOOLEAN DEFAULT 0,
        start_time TEXT,
        end_time TEXT,
        file_path TEXT,
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS artist_stats (
        artist TEXT PRIMARY KEY,
        play_count INTEGER DEFAULT 0,
        total_duration INTEGER DEFAULT 0,
        first_played TEXT,
        last_played TEXT
      );

      CREATE TABLE IF NOT EXISTS genre_stats (
        genre TEXT PRIMARY KEY,
        play_count INTEGER DEFAULT 0,
        total_duration INTEGER DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_tracks_session ON tracks(session_id);
      CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist);
      CREATE INDEX IF NOT EXISTS idx_tracks_genre ON tracks(genre);
      CREATE INDEX IF NOT EXISTS idx_sessions_date ON sessions(session_date);
    `);
  }

  /**
   * Insert or update a session
   */
  saveSession(sessionData) {
    const { filename, sessionDate, tracks, stats } = sessionData;

    try {
      this.db.transaction(() => {
        // Insert or replace session
        const sessionStmt = this.db.prepare(`
          INSERT OR REPLACE INTO sessions 
          (filename, session_date, total_tracks, played_tracks, total_duration, avg_bpm)
          VALUES (?, ?, ?, ?, ?, ?)
        `);

        const result = sessionStmt.run(
          filename,
          sessionDate ? sessionDate.toISOString() : null,
          stats?.totalTracks || 0,
          stats?.playedTracks || 0,
          stats?.totalDurationSeconds || 0,
          stats?.averageBpm || null
        );

        const sessionId = result.lastInsertRowid;

        // Delete existing tracks for this session
        this.db.prepare('DELETE FROM tracks WHERE session_id = ?').run(sessionId);

        // Insert tracks
        const trackStmt = this.db.prepare(`
          INSERT INTO tracks 
          (session_id, title, artist, album, genre, length, bpm, key, bitrate, 
           samplerate, deck, played, start_time, end_time, file_path)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        tracks.forEach(track => {
          trackStmt.run(
            sessionId,
            track.title || null,
            track.artist || null,
            track.album || null,
            track.genre || null,
            track.length || null,
            track.bpm || null,
            track.key || null,
            track.bitrate || null,
            track.samplerate || null,
            track.deck || null,
            track.played ? 1 : 0,
            track.starttime ? track.starttime.toISOString() : null,
            track.endtime ? track.endtime.toISOString() : null,
            track.file || null
          );
        });

        // Update artist and genre stats
        this.updateArtistStats(tracks, sessionDate);
        this.updateGenreStats(tracks);

      })();

      return true;
    } catch (error) {
      console.error('Error saving session:', error);
      return false;
    }
  }

  /**
   * Update artist statistics
   */
  updateArtistStats(tracks, sessionDate) {
    const playedTracks = tracks.filter(t => t.played && t.artist);

    playedTracks.forEach(track => {
      const stmt = this.db.prepare(`
        INSERT INTO artist_stats (artist, play_count, total_duration, first_played, last_played)
        VALUES (?, 1, ?, ?, ?)
        ON CONFLICT(artist) DO UPDATE SET
          play_count = play_count + 1,
          total_duration = total_duration + excluded.total_duration,
          last_played = excluded.last_played
      `);

      stmt.run(
        track.artist,
        track.length || 0,
        sessionDate ? sessionDate.toISOString() : null,
        sessionDate ? sessionDate.toISOString() : null
      );
    });
  }

  /**
   * Update genre statistics
   */
  updateGenreStats(tracks) {
    const playedTracks = tracks.filter(t => t.played && t.genre);

    playedTracks.forEach(track => {
      const stmt = this.db.prepare(`
        INSERT INTO genre_stats (genre, play_count, total_duration)
        VALUES (?, 1, ?)
        ON CONFLICT(genre) DO UPDATE SET
          play_count = play_count + 1,
          total_duration = total_duration + excluded.total_duration
      `);

      stmt.run(track.genre, track.length || 0);
    });
  }

  /**
   * Get all sessions
   */
  getAllSessions() {
    return this.db.prepare(`
      SELECT * FROM sessions 
      ORDER BY session_date DESC
    `).all();
  }

  /**
   * Get session by ID with tracks
   */
  getSession(sessionId) {
    const session = this.db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
    if (!session) return null;

    const tracks = this.db.prepare('SELECT * FROM tracks WHERE session_id = ?').all(sessionId);
    return { ...session, tracks };
  }

  /**
   * Get top artists
   */
  getTopArtists(limit = 10) {
    return this.db.prepare(`
      SELECT artist, play_count, total_duration, first_played, last_played
      FROM artist_stats
      ORDER BY play_count DESC
      LIMIT ?
    `).all(limit);
  }

  /**
   * Get top genres
   */
  getTopGenres(limit = 10) {
    return this.db.prepare(`
      SELECT genre, play_count, total_duration
      FROM genre_stats
      ORDER BY play_count DESC
      LIMIT ?
    `).all(limit);
  }

  /**
   * Get overall statistics
   */
  getOverallStats() {
    const stats = this.db.prepare(`
      SELECT 
        COUNT(*) as total_sessions,
        SUM(played_tracks) as total_tracks_played,
        SUM(total_duration) as total_duration,
        AVG(avg_bpm) as overall_avg_bpm
      FROM sessions
    `).get();

    const artistCount = this.db.prepare('SELECT COUNT(*) as count FROM artist_stats').get();
    const genreCount = this.db.prepare('SELECT COUNT(*) as count FROM genre_stats').get();

    return {
      ...stats,
      unique_artists: artistCount.count,
      unique_genres: genreCount.count
    };
  }

  /**
   * Get activity by date
   */
  getActivityByDate(days = 30) {
    return this.db.prepare(`
      SELECT 
        DATE(session_date) as date,
        COUNT(*) as session_count,
        SUM(played_tracks) as tracks_played,
        SUM(total_duration) as total_duration
      FROM sessions
      WHERE session_date >= date('now', '-' || ? || ' days')
      GROUP BY DATE(session_date)
      ORDER BY date DESC
    `).all(days);
  }

  /**
   * Close database connection
   */
  close() {
    if (this.db) {
      this.db.close();
    }
  }
}

module.exports = SessionDatabase;