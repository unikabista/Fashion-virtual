const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// ─── Serve DuckHunt game files ───
app.use('/duckhunt', express.static(path.join(__dirname, 'public', 'duckhunt')));

// ─── In-memory leaderboard ───
// This stores all player scores while the server is running
let leaderboard = [];
let serverStartTime = Date.now();

/**
 * API ENDPOINTS:
 * GET  /api/health         - Check if server is running
 * GET  /api/stats          - See game statistics (total games, top player, etc.)
 * GET  /api/leaderboard    - Get top 10 high scores
 * GET  /api/player/:name   - Search for a specific player's scores
 * POST /api/leaderboard    - Submit a new score
 * DELETE /api/leaderboard  - Clear all scores (admin only)
 */

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'GunHand backend is running!',
    uptime: Math.floor((Date.now() - serverStartTime) / 1000),
    version: '1.0.1'
  });
});

// Server statistics - shows game stats
app.get('/api/stats', (req, res) => {
  const totalGames = leaderboard.length;
  
  // Calculate average score from all games
  const avgScore = totalGames > 0 
    ? Math.round(leaderboard.reduce((sum, e) => sum + e.score, 0) / totalGames)
    : 0;
  
  // Find the highest score ever achieved
  const highestScore = totalGames > 0 
    ? Math.max(...leaderboard.map(e => e.score)) 
    : 0;
  
  // Find top player name
  const topPlayer = totalGames > 0
    ? leaderboard.sort((a, b) => b.score - a.score)[0].name
    : 'None yet';
  
  res.json({
    totalGames,
    avgScore,
    highestScore,
    topPlayer,
    uptime: Math.floor((Date.now() - serverStartTime) / 1000)
  });
});

// Get leaderboard (top 10)
app.get('/api/leaderboard', (req, res) => {
  const top10 = leaderboard
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  res.json({ leaderboard: top10 });
});

// Search for a player by name
app.get('/api/player/:name', (req, res) => {
  const playerName = req.params.name.toLowerCase();
  
  // Find all games by this player
  const playerScores = leaderboard.filter(
    entry => entry.name.toLowerCase().includes(playerName)
  );
  
  if (playerScores.length === 0) {
    return res.status(404).json({ error: 'Player not found' });
  }
  
  // Calculate player's best game
  const bestGame = playerScores.sort((a, b) => b.score - a.score)[0];
  const gamesPlayed = playerScores.length;
  const avgScore = Math.round(
    playerScores.reduce((sum, e) => sum + e.score, 0) / gamesPlayed
  );
  
  res.json({
    playerName: bestGame.name,
    gamesPlayed,
    bestScore: bestGame.score,
    avgScore,
    allScores: playerScores.map(s => ({ score: s.score, date: s.timestamp }))
  });
});

// Submit score - saves player's game results
app.post('/api/leaderboard', (req, res) => {
  const { name, score, hits, misses, accuracy, bestCombo } = req.body;

  // Check if required fields are provided
  if (!name || typeof score !== 'number') {
    return res.status(400).json({ error: 'Name and score are required' });
  }

  // Make sure score is reasonable (between 0 and 999,999)
  if (score < 0 || score > 999999) {
    return res.status(400).json({ error: 'Invalid score range' });
  }

  // Create a new leaderboard entry
  const entry = {
    id: Date.now().toString(),
    name: name.trim().slice(0, 20), // Clean name, max 20 characters
    score,
    hits: hits || 0,
    misses: misses || 0,
    accuracy: accuracy || 0,
    bestCombo: bestCombo || 0,
    timestamp: new Date().toISOString()
  };

  leaderboard.push(entry);
  console.log(`[Leaderboard] New entry: ${name} — ${score} pts`);

  // Calculate player's rank
  const rank = leaderboard.filter(e => e.score >= score).length;
  res.json({ 
    success: true,
    entry, 
    rank,
    message: `Great job! You're rank #${rank}` 
  });
});

// Clear leaderboard (admin endpoint)
app.delete('/api/leaderboard', (req, res) => {
  const previousCount = leaderboard.length;
  leaderboard = [];
  console.log(`[Leaderboard] Cleared ${previousCount} entries`);
  res.json({ message: 'Leaderboard cleared', entriesRemoved: previousCount });
});

// Start the server
app.listen(PORT, () => {
  console.log(`✅ GunHand server running on http://localhost:${PORT}`);
  console.log(`🦆 DuckHunt available at http://localhost:${PORT}/duckhunt/`);
});
