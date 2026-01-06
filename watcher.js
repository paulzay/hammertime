// watcher.js - Monitors Serato history folder for new sessions
const fs = require('fs');
const path = require('path');
const os = require('os');
const chokidar = require('chokidar');
const EventEmitter = require('events');

class SeratoWatcher extends EventEmitter {
  constructor(customPath = null) {
    super();
    this.seratoPath = customPath || this.getDefaultSeratoPath();
    this.historyPath = path.join(this.seratoPath, 'History');
    this.watcher = null;
    this.processedFiles = new Set();
  }

  /**
   * Get default Serato path based on OS
   */
  getDefaultSeratoPath() {
    const platform = os.platform();
    const homeDir = os.homedir();

    if (platform === 'darwin') {
      return path.join(homeDir, 'Music', '_Serato_');
    } else if (platform === 'win32') {
      return path.join(homeDir, 'Music', '_Serato_');
    } else {
      // Linux or other
      return path.join(homeDir, 'Music', '_Serato_');
    }
  }

  /**
   * Check if Serato directory exists
   */
  checkSeratoExists() {
    if (!fs.existsSync(this.historyPath)) {
      throw new Error(
        `Serato history folder not found at: ${this.historyPath}\n` +
        `Please ensure Serato is installed and has been run at least once.`
      );
    }
    return true;
  }

  /**
   * Start watching for new session files
   */
  start() {
    this.checkSeratoExists();

    console.log(`Watching Serato history at: ${this.historyPath}`);

    // Load existing files to avoid reprocessing
    this.loadExistingFiles();

    // Watch for new and changed files
    this.watcher = chokidar.watch(this.historyPath, {
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 2000,
        pollInterval: 100
      }
    });

    this.watcher
      .on('add', filePath => this.handleNewFile(filePath))
      .on('change', filePath => this.handleFileChange(filePath))
      .on('error', error => this.emit('error', error));

    this.emit('started', { path: this.historyPath });
  }

  /**
   * Load existing files to mark as processed
   */
  loadExistingFiles() {
    try {
      const files = fs.readdirSync(this.historyPath);
      files.forEach(file => {
        if (file.endsWith('.session')) {
          this.processedFiles.add(file);
        }
      });
      console.log(`Found ${this.processedFiles.size} existing session files`);
    } catch (error) {
      console.error('Error loading existing files:', error.message);
    }
  }

  /**
   * Handle new file detected
   */
  handleNewFile(filePath) {
    const filename = path.basename(filePath);

    if (!filename.endsWith('.session')) return;

    if (!this.processedFiles.has(filename)) {
      console.log(`New session detected: ${filename}`);
      this.processedFiles.add(filename);
      this.emit('newSession', filePath);
    }
  }

  /**
   * Handle file change (session update)
   */
  handleFileChange(filePath) {
    const filename = path.basename(filePath);

    if (!filename.endsWith('.session')) return;

    console.log(`Session updated: ${filename}`);
    this.emit('sessionUpdate', filePath);
  }

  /**
   * Stop watching
   */
  stop() {
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
      this.emit('stopped');
      console.log('Stopped watching Serato sessions');
    }
  }

  /**
   * Get list of all session files
   */
  getAllSessions() {
    try {
      const files = fs.readdirSync(this.historyPath);
      return files
        .filter(file => file.endsWith('.session'))
        .map(file => path.join(this.historyPath, file))
        .sort();
    } catch (error) {
      console.error('Error reading sessions:', error.message);
      return [];
    }
  }

  /**
   * Get sessions within date range
   */
  getSessionsInRange(startDate, endDate) {
    const allSessions = this.getAllSessions();

    return allSessions.filter(filePath => {
      const filename = path.basename(filePath);
      const match = filename.match(/(\d{4}-\d{2}-\d{2})/);

      if (!match) return false;

      const sessionDate = new Date(match[1]);
      return sessionDate >= startDate && sessionDate <= endDate;
    });
  }
}

module.exports = SeratoWatcher;