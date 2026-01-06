// serato-parser.js - Parses Serato history session files
const fs = require('fs');
const path = require('path');

class SeratoParser {
  constructor() {
    // Common field identifiers in Serato binary format
    this.FIELDS = {
      OENT: 'entry',      // Track entry
      TTYP: 'type',       // Track type
      PFIL: 'file',       // File path
      TSNG: 'title',      // Song title
      TART: 'artist',     // Artist
      TALB: 'album',      // Album
      TGEN: 'genre',      // Genre
      TLEN: 'length',     // Length
      TBIT: 'bitrate',    // Bitrate
      TSMP: 'samplerate', // Sample rate
      TBPM: 'bpm',        // BPM
      TKEY: 'key',        // Key
      UADD: 'added',      // Date added
      UTKN: 'deck',       // Deck number
      UTME: 'starttime',  // Start time
      UEND: 'endtime',    // End time
      ULOP: 'played'      // Was played
    };
  }

  /**
   * Parse a Serato session file
   * @param {string} filePath - Path to the session file
   * @returns {Object} Parsed session data
   */
  parseSessionFile(filePath) {
    try {
      const buffer = fs.readFileSync(filePath);
      const session = {
        filename: path.basename(filePath),
        sessionDate: this.extractDateFromFilename(path.basename(filePath)),
        tracks: [],
        metadata: {}
      };

      let offset = 0;

      // Skip header (usually "vrsn" + version info)
      if (buffer.slice(0, 4).toString() === 'vrsn') {
        offset = this.skipField(buffer, offset);
      }

      // Parse all entries
      while (offset < buffer.length - 8) {
        const tag = buffer.slice(offset, offset + 4).toString('ascii');

        if (tag === 'oent') {
          const track = this.parseTrackEntry(buffer, offset);
          if (track) {
            session.tracks.push(track);
            offset = track._nextOffset;
          } else {
            break;
          }
        } else {
          offset = this.skipField(buffer, offset);
        }
      }

      return session;
    } catch (error) {
      console.error(`Error parsing ${filePath}:`, error.message);
      return null;
    }
  }

  /**
   * Parse a single track entry
   */
  parseTrackEntry(buffer, startOffset) {
    let offset = startOffset + 4; // Skip 'oent' tag
    const entryLength = buffer.readUInt32BE(offset);
    offset += 4;

    const entryEnd = offset + entryLength;
    const track = {};

    while (offset < entryEnd - 8) {
      const tag = buffer.slice(offset, offset + 4).toString('ascii');
      const length = buffer.readUInt32BE(offset + 4);
      offset += 8;

      if (offset + length > buffer.length) break;

      const value = buffer.slice(offset, offset + length);

      switch (tag) {
        case 'pfil':
        case 'tsng':
        case 'tart':
        case 'talb':
        case 'tgen':
        case 'tkey':
          track[this.FIELDS[tag.toUpperCase()]] = this.decodeString(value);
          break;
        case 'tlen':
        case 'tbit':
        case 'tsmp':
          track[this.FIELDS[tag.toUpperCase()]] = value.readUInt32BE(0);
          break;
        case 'tbpm':
          track[this.FIELDS[tag.toUpperCase()]] = value.readFloatBE(0);
          break;
        case 'uadd':
        case 'utme':
        case 'uend':
          track[this.FIELDS[tag.toUpperCase()]] = this.decodeTimestamp(value);
          break;
        case 'utkn':
          track[this.FIELDS[tag.toUpperCase()]] = value.readUInt8(0);
          break;
        case 'ulop':
          track[this.FIELDS[tag.toUpperCase()]] = value.readUInt8(0) === 1;
          break;
      }

      offset += length;
    }

    track._nextOffset = entryEnd;
    return track;
  }

  /**
   * Skip a field and return next offset
   */
  skipField(buffer, offset) {
    if (offset + 8 > buffer.length) return buffer.length;
    const length = buffer.readUInt32BE(offset + 4);
    return offset + 8 + length;
  }

  /**
   * Decode UTF-16 string (Serato uses UTF-16 BE)
   */
  decodeString(buffer) {
    try {
      return buffer.toString('utf16le').replace(/\0/g, '');
    } catch {
      return buffer.toString('ascii').replace(/\0/g, '');
    }
  }

  /**
   * Decode timestamp from Serato format
   */
  decodeTimestamp(buffer) {
    if (buffer.length === 4) {
      const timestamp = buffer.readUInt32BE(0);
      return new Date(timestamp * 1000);
    }
    return null;
  }

  /**
   * Extract date from filename (format: "2025-01-04.session")
   */
  extractDateFromFilename(filename) {
    const match = filename.match(/(\d{4}-\d{2}-\d{2})/);
    return match ? new Date(match[1]) : null;
  }

  /**
   * Calculate session statistics
   */
  calculateSessionStats(session) {
    if (!session || !session.tracks.length) return null;

    const playedTracks = session.tracks.filter(t => t.played);
    const totalDuration = playedTracks.reduce((sum, t) => sum + (t.length || 0), 0);

    // Get unique artists and genres
    const artists = [...new Set(playedTracks.map(t => t.artist).filter(Boolean))];
    const genres = [...new Set(playedTracks.map(t => t.genre).filter(Boolean))];

    // Calculate BPM range
    const bpms = playedTracks.map(t => t.bpm).filter(Boolean);
    const avgBpm = bpms.length ? bpms.reduce((a, b) => a + b) / bpms.length : 0;

    return {
      totalTracks: session.tracks.length,
      playedTracks: playedTracks.length,
      totalDurationSeconds: totalDuration,
      totalDurationFormatted: this.formatDuration(totalDuration),
      uniqueArtists: artists.length,
      uniqueGenres: genres.length,
      averageBpm: Math.round(avgBpm),
      bpmRange: bpms.length ? {
        min: Math.min(...bpms),
        max: Math.max(...bpms)
      } : null,
      sessionDate: session.sessionDate
    };
  }

  /**
   * Format duration in seconds to readable string
   */
  formatDuration(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h}h ${m}m ${s}s`;
  }
}

module.exports = SeratoParser;