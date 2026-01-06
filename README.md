# 🎧 Serato Analytics

**WakaTime for Serato DJ** - Track your DJ sessions, analyze your mixing habits, and visualize your musical journey.

![Serato Analytics](https://img.shields.io/badge/serato-analytics-purple)
![Node.js](https://img.shields.io/badge/node.js-18+-green)
![License](https://img.shields.io/badge/license-MIT-blue)

## ✨ Features

- **📊 Real-time Session Tracking** - Automatically monitors your Serato sessions as you DJ
- **📈 Beautiful Dashboard** - Visualize your DJ activity with an intuitive web interface
- **🎤 Artist & Genre Analytics** - See your most-played artists and favorite genres
- **⏱️ Time Tracking** - Track total mixing time, session counts, and practice habits
- **📅 Activity Timeline** - Visualize your DJ activity over time
- **🔄 Auto-sync** - Automatically processes new sessions as they're created
- **💾 Data Export** - Export your data to JSON/CSV for further analysis
- **🔌 REST API** - Full API access for custom integrations

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ 
- Serato DJ (Pro or Lite)
- npm or yarn

### Installation

1. **Clone or download this project**

```bash
# If using git
git clone <repository-url>
cd serato-analytics

# Or download and extract the ZIP
```

2. **Install dependencies**

```bash
npm install
```

3. **Scan your existing sessions**

```bash
npm run scan
```

This will parse all your existing Serato session files and populate the database.

4. **Start the server**

```bash
npm start
```

5. **Open the dashboard**

Navigate to `http://localhost:3000` in your browser to see your analytics!

## 📁 Project Structure

```
serato-analytics/
├── server.js              # Main Express server
├── serato-parser.js       # Parses Serato binary files
├── watcher.js             # Monitors for new sessions
├── database.js            # SQLite database manager
├── package.json           # Dependencies
├── scripts/
│   ├── scan-all.js        # One-time scan script
│   └── export-data.js     # Data export utilities
└── public/
    └── index.html         # Analytics dashboard
```

## 🎯 How It Works

### 1. Session Monitoring

Serato stores session history in binary files located at:
- **macOS**: `~/Music/_Serato_/History/`
- **Windows**: `My Music\_Serato_\History\`

The watcher monitors this directory for new session files and automatically processes them.

### 2. Binary Parsing

Session files contain:
- Track metadata (title, artist, album, genre)
- Technical info (BPM, key, bitrate, sample rate)
- Performance data (deck assignment, play times, played status)

The parser decodes these binary files and extracts all relevant information.

### 3. Data Storage

All session data is stored in a local SQLite database with tables for:
- Sessions
- Tracks
- Artist statistics
- Genre statistics

### 4. Analytics & Visualization

The web dashboard provides:
- Overall statistics (total sessions, tracks played, mixing time)
- Top artists and genres
- Activity timeline
- Recent session history

## 🔧 Configuration

### Custom Serato Path

If your Serato folder is in a non-standard location:

```javascript
// In server.js or watcher.js
const watcher = new SeratoWatcher('/path/to/your/_Serato_');
```

### Change Port

```bash
PORT=8080 npm start
```

Or set it in `server.js`:

```javascript
const server = new SeratoAnalyticsServer(8080);
```

## 📊 API Endpoints

All endpoints are available at `http://localhost:3000/api`

### GET `/api/stats`
Get overall statistics

**Response:**
```json
{
  "total_sessions": 42,
  "total_tracks_played": 1250,
  "total_duration": 86400,
  "overall_avg_bpm": 125,
  "unique_artists": 350,
  "unique_genres": 25
}
```

### GET `/api/sessions`
Get all sessions

### GET `/api/sessions/:id`
Get specific session with tracks

### GET `/api/artists/top?limit=10`
Get top artists

### GET `/api/genres/top?limit=10`
Get top genres

### GET `/api/activity?days=30`
Get activity timeline

### POST `/api/scan`
Manually trigger a full rescan

## 💾 Data Export

Export your data for backup or external analysis:

```bash
# Export everything
npm run export

# Export specific format
node scripts/export-data.js json      # JSON format
node scripts/export-data.js sessions  # Sessions CSV
node scripts/export-data.js artists   # Artists CSV
node scripts/export-data.js genres    # Genres CSV
node scripts/export-data.js tracks    # All tracks CSV
```

Exports are saved to the `./exports` directory.

## 🛠️ Development

### Run in development mode with auto-reload

```bash
npm run dev
```

### Rescan all sessions

```bash
npm run scan
```

## 📝 Notes

- **Privacy**: All data stays local on your machine
- **Performance**: Parsing large session files may take a moment
- **Compatibility**: Tested with Serato DJ Pro 3.x
- **Database**: SQLite file is created at `./serato-analytics.db`

## 🐛 Troubleshooting

### "Serato history folder not found"

Make sure:
1. Serato DJ is installed
2. You've run Serato at least once
3. The default path is correct for your OS

You can specify a custom path in the code if needed.

### Sessions not auto-updating

1. Check that the server is running
2. Verify file system permissions for the Serato folder
3. Check the console for watcher errors

### Missing track information

Some fields may be empty if:
- Tracks aren't properly tagged in Serato
- Files are missing metadata
- Binary format parsing encountered issues

## 🎨 Customization

### Dashboard Styling

Edit `public/index.html` to customize:
- Colors and gradients
- Chart styles
- Layout and components
- Font choices

### Add New Metrics

Extend the database schema in `database.js`:

```javascript
// Add new table or column
this.db.exec(`
  ALTER TABLE tracks ADD COLUMN rating INTEGER;
`);
```

Update parser in `serato-parser.js` to extract new fields from session files.

## 🚀 Future Ideas

- [ ] Playlist generation based on mixing history
- [ ] Mix recommendations
- [ ] Social features (compare with friends)
- [ ] Integration with streaming services
- [ ] Machine learning for track suggestions
- [ ] Mobile app
- [ ] Advanced visualizations (heatmaps, network graphs)
- [ ] Export to Spotify/Apple Music playlists

## 📄 License

MIT License - feel free to use this for personal or commercial projects!

## 🙏 Acknowledgments

- Inspired by [WakaTime](https://wakatime.com/)
- Built for the DJ community
- Serato is a trademark of Serato Limited

## 🤝 Contributing

Contributions welcome! Feel free to:
- Report bugs
- Suggest features
- Submit pull requests
- Share your dashboard screenshots

---

**Made with ❤️ for DJs who love data**
