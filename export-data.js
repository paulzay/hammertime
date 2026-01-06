// scripts/export-data.js - Export analytics data to JSON/CSV
const fs = require('fs');
const path = require('path');
const SessionDatabase = require('../database');

class DataExporter {
  constructor() {
    this.db = new SessionDatabase();
    this.exportDir = './exports';
  }

  ensureExportDir() {
    if (!fs.existsSync(this.exportDir)) {
      fs.mkdirSync(this.exportDir, { recursive: true });
    }
  }

  /**
   * Export all data to JSON
   */
  exportToJSON() {
    console.log('Exporting data to JSON...');
    this.ensureExportDir();

    const data = {
      exportDate: new Date().toISOString(),
      overallStats: this.db.getOverallStats(),
      sessions: this.db.getAllSessions(),
      topArtists: this.db.getTopArtists(50),
      topGenres: this.db.getTopGenres(50),
      activity: this.db.getActivityByDate(365)
    };

    const filename = `serato-analytics-${Date.now()}.json`;
    const filepath = path.join(this.exportDir, filename);

    fs.writeFileSync(filepath, JSON.stringify(data, null, 2));
    console.log(`✓ Exported to: ${filepath}`);
    return filepath;
  }

  /**
   * Export sessions to CSV
   */
  exportSessionsToCSV() {
    console.log('Exporting sessions to CSV...');
    this.ensureExportDir();

    const sessions = this.db.getAllSessions();

    const csv = [
      'Date,Total Tracks,Played Tracks,Duration (min),Avg BPM',
      ...sessions.map(s => {
        const date = new Date(s.session_date).toLocaleDateString();
        const duration = Math.floor(s.total_duration / 60);
        return `${date},${s.total_tracks},${s.played_tracks},${duration},${Math.round(s.avg_bpm || 0)}`;
      })
    ].join('\n');

    const filename = `sessions-${Date.now()}.csv`;
    const filepath = path.join(this.exportDir, filename);

    fs.writeFileSync(filepath, csv);
    console.log(`✓ Exported to: ${filepath}`);
    return filepath;
  }

  /**
   * Export artist stats to CSV
   */
  exportArtistsToCSV() {
    console.log('Exporting artists to CSV...');
    this.ensureExportDir();

    const artists = this.db.getTopArtists(1000);

    const csv = [
      'Artist,Play Count,Total Duration (min),First Played,Last Played',
      ...artists.map(a => {
        const duration = Math.floor(a.total_duration / 60);
        const firstPlayed = new Date(a.first_played).toLocaleDateString();
        const lastPlayed = new Date(a.last_played).toLocaleDateString();
        return `"${a.artist}",${a.play_count},${duration},${firstPlayed},${lastPlayed}`;
      })
    ].join('\n');

    const filename = `artists-${Date.now()}.csv`;
    const filepath = path.join(this.exportDir, filename);

    fs.writeFileSync(filepath, csv);
    console.log(`✓ Exported to: ${filepath}`);
    return filepath;
  }

  /**
   * Export genre stats to CSV
   */
  exportGenresToCSV() {
    console.log('Exporting genres to CSV...');
    this.ensureExportDir();

    const genres = this.db.getTopGenres(1000);

    const csv = [
      'Genre,Play Count,Total Duration (min)',
      ...genres.map(g => {
        const duration = Math.floor(g.total_duration / 60);
        return `"${g.genre}",${g.play_count},${duration}`;
      })
    ].join('\n');

    const filename = `genres-${Date.now()}.csv`;
    const filepath = path.join(this.exportDir, filename);

    fs.writeFileSync(filepath, csv);
    console.log(`✓ Exported to: ${filepath}`);
    return filepath;
  }

  /**
   * Export all tracks with details
   */
  exportAllTracksToCSV() {
    console.log('Exporting all tracks to CSV...');
    this.ensureExportDir();

    const sessions = this.db.getAllSessions();
    const allTracks = [];

    sessions.forEach(session => {
      const sessionData = this.db.getSession(session.id);
      if (sessionData && sessionData.tracks) {
        sessionData.tracks.forEach(track => {
          allTracks.push({
            sessionDate: new Date(session.session_date).toLocaleDateString(),
            title: track.title,
            artist: track.artist,
            album: track.album,
            genre: track.genre,
            bpm: track.bpm,
            key: track.key,
            duration: Math.floor(track.length / 60),
            played: track.played ? 'Yes' : 'No'
          });
        });
      }
    });

    const csv = [
      'Session Date,Title,Artist,Album,Genre,BPM,Key,Duration (min),Played',
      ...allTracks.map(t =>
        `${t.sessionDate},"${t.title || ''}","${t.artist || ''}","${t.album || ''}","${t.genre || ''}",${t.bpm || ''},${t.key || ''},${t.duration},${t.played}`
      )
    ].join('\n');

    const filename = `all-tracks-${Date.now()}.csv`;
    const filepath = path.join(this.exportDir, filename);

    fs.writeFileSync(filepath, csv);
    console.log(`✓ Exported to: ${filepath}`);
    return filepath;
  }

  /**
   * Export everything
   */
  exportAll() {
    console.log('\n🎧 Serato Analytics - Data Export\n');
    console.log('Exporting all data...\n');

    try {
      this.exportToJSON();
      this.exportSessionsToCSV();
      this.exportArtistsToCSV();
      this.exportGenresToCSV();
      this.exportAllTracksToCSV();

      console.log('\n✅ Export complete! Check the ./exports folder.\n');
    } catch (error) {
      console.error('❌ Export failed:', error.message);
    } finally {
      this.db.close();
    }
  }
}

// Run export if called directly
if (require.main === module) {
  const exporter = new DataExporter();

  const args = process.argv.slice(2);
  const format = args[0] || 'all';

  switch (format.toLowerCase()) {
    case 'json':
      exporter.exportToJSON();
      exporter.db.close();
      break;
    case 'sessions':
      exporter.exportSessionsToCSV();
      exporter.db.close();
      break;
    case 'artists':
      exporter.exportArtistsToCSV();
      exporter.db.close();
      break;
    case 'genres':
      exporter.exportGenresToCSV();
      exporter.db.close();
      break;
    case 'tracks':
      exporter.exportAllTracksToCSV();
      exporter.db.close();
      break;
    default:
      exporter.exportAll();
  }
}

module.exports = DataExporter;