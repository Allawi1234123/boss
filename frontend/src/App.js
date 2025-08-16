import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Main App Component
function App() {
  const [gameState, setGameState] = useState('menu'); // menu, create, join, gamemaster, player
  const [roomCode, setRoomCode] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [playerId, setPlayerId] = useState('');
  const [gameData, setGameData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Auto-refresh game state
  useEffect(() => {
    if (roomCode && (gameState === 'gamemaster' || gameState === 'player')) {
      const interval = setInterval(fetchGameState, 3000);
      return () => clearInterval(interval);
    }
  }, [roomCode, gameState]);

  const fetchGameState = async () => {
    if (!roomCode) {
      console.log('No room code available for fetching game state');
      return;
    }
    
    try {
      console.log('Fetching game state for room:', roomCode);
      const response = await axios.get(`${API}/game/${roomCode}`);
      console.log('Game state response:', response.data);
      setGameData(response.data);
    } catch (err) {
      console.error('Error fetching game state:', err);
      if (err.response?.status === 404) {
        setError('Spiel nicht gefunden');
      }
    }
  };

  const handleCreateGame = async () => {
    if (!playerName.trim()) {
      setError('Bitte geben Sie Ihren Namen ein');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      console.log('Creating game for:', playerName);
      
      const response = await axios.post(`${API}/game/create`, {
        gamemaster_name: playerName
      });
      
      console.log('Create game response:', response.data);
      
      setRoomCode(response.data.room_code);
      setPlayerId(response.data.gamemaster_id);
      setGameState('gamemaster');
      
      // Fetch initial game state immediately
      setTimeout(() => {
        fetchGameState();
      }, 100);
    } catch (err) {
      console.error('Create game error:', err);
      setError('Fehler beim Erstellen des Spiels');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinGame = async () => {
    if (!playerName.trim() || !roomCode.trim()) {
      setError('Bitte geben Sie Name und Raumcode ein');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      console.log('Attempting to join game:', { room_code: roomCode.toUpperCase(), player_name: playerName });
      
      const response = await axios.post(`${API}/game/join`, {
        room_code: roomCode.toUpperCase(),
        player_name: playerName
      });
      
      console.log('Join response:', response.data);
      
      setPlayerId(response.data.player_id);
      setRoomCode(roomCode.toUpperCase());
      setGameState('player');
      
      // Fetch initial game state immediately
      fetchGameState();
    } catch (err) {
      console.error('Join game error:', err);
      setError(err.response?.data?.detail || 'Fehler beim Beitreten');
    } finally {
      setLoading(false);
    }
  };

  const resetGame = () => {
    setGameState('menu');
    setRoomCode('');
    setPlayerName('');
    setPlayerId('');
    setGameData(null);
    setError('');
  };

  if (gameState === 'menu') {
    return <MainMenu 
      onCreateGame={() => setGameState('create')}
      onJoinGame={() => setGameState('join')}
    />;
  }

  if (gameState === 'create') {
    return <CreateGame 
      playerName={playerName}
      setPlayerName={setPlayerName}
      onCreateGame={handleCreateGame}
      onBack={() => setGameState('menu')}
      loading={loading}
      error={error}
    />;
  }

  if (gameState === 'join') {
    return <JoinGame 
      playerName={playerName}
      setPlayerName={setPlayerName}
      roomCode={roomCode}
      setRoomCode={setRoomCode}
      onJoinGame={handleJoinGame}
      onBack={() => setGameState('menu')}
      loading={loading}
      error={error}
    />;
  }

  if (gameState === 'gamemaster') {
    return <GamemasterView 
      roomCode={roomCode}
      playerId={playerId}
      gameData={gameData}
      onReset={resetGame}
      fetchGameState={fetchGameState}
    />;
  }

  if (gameState === 'player') {
    return <PlayerView 
      roomCode={roomCode}
      playerId={playerId}
      playerName={playerName}
      gameData={gameData}
      onReset={resetGame}
    />;
  }

  return null;
}

// Component: Main Menu
const MainMenu = ({ onCreateGame, onJoinGame }) => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-900 to-pink-900 flex items-center justify-center p-4">
      <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 text-center max-w-md w-full border border-white/20 shadow-2xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-4">🌊 Wavelength</h1>
          <p className="text-white/80 text-lg">Das ultimative Partyspiel für Telepathie</p>
        </div>
        
        <div className="space-y-4">
          <button 
            onClick={onCreateGame}
            className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-bold py-4 px-6 rounded-2xl transition-all duration-200 transform hover:scale-105 shadow-lg"
          >
            🎮 Neues Spiel erstellen
          </button>
          
          <button 
            onClick={onJoinGame}
            className="w-full bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 text-white font-bold py-4 px-6 rounded-2xl transition-all duration-200 transform hover:scale-105 shadow-lg"
          >
            🚪 Spiel beitreten
          </button>
        </div>
      </div>
    </div>
  );
};

// Component: Create Game
const CreateGame = ({ playerName, setPlayerName, onCreateGame, onBack, loading, error }) => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-green-900 via-emerald-900 to-teal-900 flex items-center justify-center p-4">
      <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 max-w-md w-full border border-white/20 shadow-2xl">
        <h2 className="text-3xl font-bold text-white mb-6 text-center">🎮 Neues Spiel</h2>
        
        <div className="space-y-6">
          <div>
            <label className="block text-white/90 text-sm font-semibold mb-2">
              Ihr Name (Spielleiter):
            </label>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-white/20 text-white placeholder-white/60 border border-white/30 focus:border-white/60 focus:outline-none focus:ring-2 focus:ring-white/20"
              placeholder="Geben Sie Ihren Namen ein..."
              disabled={loading}
            />
          </div>

          {error && (
            <div className="bg-red-500/20 border border-red-500/50 rounded-xl p-3 text-red-200 text-sm">
              {error}
            </div>
          )}

          <div className="flex space-x-3">
            <button
              onClick={onBack}
              disabled={loading}
              className="flex-1 bg-white/20 hover:bg-white/30 text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 disabled:opacity-50"
            >
              ← Zurück
            </button>
            
            <button
              onClick={onCreateGame}
              disabled={loading}
              className="flex-1 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-bold py-3 px-6 rounded-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? '⏳ Erstelle...' : '✨ Erstellen'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Component: Join Game
const JoinGame = ({ playerName, setPlayerName, roomCode, setRoomCode, onJoinGame, onBack, loading, error }) => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-cyan-900 to-teal-900 flex items-center justify-center p-4">
      <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 max-w-md w-full border border-white/20 shadow-2xl">
        <h2 className="text-3xl font-bold text-white mb-6 text-center">🚪 Spiel beitreten</h2>
        
        <div className="space-y-6">
          <div>
            <label className="block text-white/90 text-sm font-semibold mb-2">
              Ihr Name:
            </label>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-white/20 text-white placeholder-white/60 border border-white/30 focus:border-white/60 focus:outline-none focus:ring-2 focus:ring-white/20"
              placeholder="Ihr Name..."
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-white/90 text-sm font-semibold mb-2">
              Raumcode:
            </label>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              className="w-full px-4 py-3 rounded-xl bg-white/20 text-white placeholder-white/60 border border-white/30 focus:border-white/60 focus:outline-none focus:ring-2 focus:ring-white/20 text-center text-xl font-mono tracking-widest"
              placeholder="ABC123"
              maxLength={6}
              disabled={loading}
            />
          </div>

          {error && (
            <div className="bg-red-500/20 border border-red-500/50 rounded-xl p-3 text-red-200 text-sm">
              {error}
            </div>
          )}

          <div className="flex space-x-3">
            <button
              onClick={onBack}
              disabled={loading}
              className="flex-1 bg-white/20 hover:bg-white/30 text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 disabled:opacity-50"
            >
              ← Zurück
            </button>
            
            <button
              onClick={onJoinGame}
              disabled={loading}
              className="flex-1 bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 text-white font-bold py-3 px-6 rounded-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? '⏳ Beitritt...' : '🚪 Beitreten'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Component: Gamemaster View
const GamemasterView = ({ roomCode, playerId, gameData, onReset, fetchGameState }) => {
  const [scaleLeft, setScaleLeft] = useState('');
  const [scaleRight, setScaleRight] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchSuggestions();
  }, []);

  const fetchSuggestions = async () => {
    try {
      const response = await axios.get(`${API}/scale-suggestions`);
      setSuggestions(response.data.suggestions);
      
      // Set default values from first suggestion
      if (response.data.suggestions.length > 0) {
        const first = response.data.suggestions[0];
        setScaleLeft(first.left);
        setScaleRight(first.right);
      }
    } catch (err) {
      console.error('Error fetching suggestions:', err);
    }
  };

  const startNewRound = async () => {
    if (!scaleLeft.trim() || !scaleRight.trim()) {
      alert('Bitte füllen Sie beide Skala-Enden aus');
      return;
    }

    setLoading(true);
    try {
      await axios.post(`${API}/game/start-round`, {
        room_code: roomCode,
        scale_left: scaleLeft,
        scale_right: scaleRight
      });
      
      await fetchGameState();
    } catch (err) {
      alert(err.response?.data?.detail || 'Fehler beim Starten der Runde');
    } finally {
      setLoading(false);
    }
  };

  if (!gameData) {
    return <div className="min-h-screen bg-gray-900 flex items-center justify-center text-white text-xl">Lade Spiel...</div>;
  }

  const currentRound = gameData.current_round !== null ? gameData.rounds[gameData.current_round] : null;
  const isRoundActive = currentRound && currentRound.status !== 'completed';

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-pink-900 to-red-900 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 mb-6 border border-white/20">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-white">🎮 Spielleiter Dashboard</h1>
              <p className="text-white/80">Raumcode: <span className="font-mono text-xl bg-white/20 px-3 py-1 rounded-lg">{roomCode}</span></p>
            </div>
            <button
              onClick={onReset}
              className="bg-red-500/20 hover:bg-red-500/30 text-red-200 px-4 py-2 rounded-xl transition-all"
            >
              🏠 Beenden
            </button>
          </div>
        </div>

        {/* Players */}
        <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 mb-6 border border-white/20">
          <h2 className="text-xl font-bold text-white mb-4">👥 Spieler ({gameData.players.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {gameData.players.map((player) => (
              <div key={player.id} className="bg-white/10 rounded-xl p-3 flex justify-between items-center">
                <span className="text-white font-semibold">
                  {player.is_gamemaster ? '👑 ' : '👤 '}{player.name}
                </span>
                <span className="text-white/80 bg-white/20 px-2 py-1 rounded-lg text-sm">
                  {gameData.total_scores[player.id] || 0} Punkte
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Round Setup */}
        {!isRoundActive && (
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 mb-6 border border-white/20">
            <h2 className="text-xl font-bold text-white mb-4">🎯 Neue Runde starten</h2>
            
            <div className="grid md:grid-cols-2 gap-6 mb-6">
              <div>
                <label className="block text-white/90 text-sm font-semibold mb-2">Links (0)</label>
                <input
                  type="text"
                  value={scaleLeft}
                  onChange={(e) => setScaleLeft(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white/20 text-white placeholder-white/60 border border-white/30 focus:border-white/60 focus:outline-none"
                  placeholder="z.B. heiß"
                />
              </div>
              
              <div>
                <label className="block text-white/90 text-sm font-semibold mb-2">Rechts (100)</label>
                <input
                  type="text"
                  value={scaleRight}
                  onChange={(e) => setScaleRight(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white/20 text-white placeholder-white/60 border border-white/30 focus:border-white/60 focus:outline-none"
                  placeholder="z.B. kalt"
                />
              </div>
            </div>

            <div className="mb-6">
              <h3 className="text-white/90 text-sm font-semibold mb-3">💡 Vorschläge (klicken zum Verwenden):</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {suggestions.slice(0, 6).map((suggestion, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      setScaleLeft(suggestion.left);
                      setScaleRight(suggestion.right);
                    }}
                    className="bg-white/10 hover:bg-white/20 text-white p-2 rounded-lg text-sm transition-all"
                  >
                    {suggestion.left} ↔ {suggestion.right}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={startNewRound}
              disabled={loading || gameData.players.length < 3}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-bold py-4 px-6 rounded-2xl transition-all disabled:opacity-50"
            >
              {loading ? '⏳ Starte Runde...' : '🚀 Runde starten'}
            </button>
            
            {gameData.players.length < 3 && (
              <p className="text-red-200 text-sm text-center mt-2">Mindestens 3 Spieler benötigt (Spielleiter + Hinweisgeber + Rater)</p>
            )}
          </div>
        )}

        {/* Current Round */}
        {currentRound && (
          <RoundDisplay
            round={currentRound}
            gameData={gameData}
            isGamemaster={true}
          />
        )}
      </div>
    </div>
  );
};

// Component: Player View
const PlayerView = ({ roomCode, playerId, playerName, gameData, onReset }) => {
  const [guess, setGuess] = useState(50);
  const [hint, setHint] = useState('');
  const [loading, setLoading] = useState(false);

  if (!gameData) {
    return <div className="min-h-screen bg-gray-900 flex items-center justify-center text-white text-xl">Lade Spiel...</div>;
  }

  const currentRound = gameData.current_round !== null ? gameData.rounds[gameData.current_round] : null;
  const isHintGiver = currentRound && currentRound.hint_giver_id === playerId;
  const isGuesser = currentRound && currentRound.guesser_id === playerId;
  const hasSubmittedGuess = currentRound && currentRound.guess !== null;
  const hasSubmittedHint = currentRound && currentRound.hint;

  const submitHint = async () => {
    if (!hint.trim()) {
      alert('Bitte geben Sie einen Hinweis ein');
      return;
    }

    setLoading(true);
    try {
      await axios.post(`${API}/game/submit-hint`, {
        room_code: roomCode,
        hint: hint,
        player_id: playerId
      });
      
      setHint('');
    } catch (err) {
      alert(err.response?.data?.detail || 'Fehler beim Senden des Hinweises');
    } finally {
      setLoading(false);
    }
  };

  const submitGuess = async () => {
    setLoading(true);
    try {
      await axios.post(`${API}/game/submit-guess`, {
        room_code: roomCode,
        guess: guess,
        player_id: playerId
      });
    } catch (err) {
      alert(err.response?.data?.detail || 'Fehler beim Senden der Schätzung');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-blue-900 to-cyan-900 p-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 mb-6 border border-white/20">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-white">👤 {playerName}</h1>
              <p className="text-white/80">Raum: <span className="font-mono">{roomCode}</span></p>
            </div>
            <button
              onClick={onReset}
              className="bg-red-500/20 hover:bg-red-500/30 text-red-200 px-4 py-2 rounded-xl transition-all"
            >
              🏠 Verlassen
            </button>
          </div>
        </div>

        {/* Waiting for Round */}
        {!currentRound && (
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 text-center border border-white/20">
            <div className="text-6xl mb-4">⏳</div>
            <h2 className="text-2xl font-bold text-white mb-2">Warten auf nächste Runde</h2>
            <p className="text-white/80">Der Spielleiter bereitet die nächste Runde vor...</p>
          </div>
        )}

        {/* Hint Input (for hint giver) */}
        {currentRound && isHintGiver && !hasSubmittedHint && (
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 mb-6 border border-white/20">
            <h2 className="text-xl font-bold text-white mb-4">🎯 Sie sind der Hinweisgeber!</h2>
            <div className="bg-gradient-to-r from-yellow-500/20 to-orange-500/20 rounded-xl p-4 mb-4 border border-yellow-500/30">
              <p className="text-white text-center text-lg">
                <span className="font-bold">{currentRound.scale.left}</span>
                <span className="mx-4 text-white/60">←</span>
                <span className="bg-white/20 px-3 py-1 rounded-lg font-mono">{currentRound.target_position}</span>
                <span className="mx-4 text-white/60">→</span>
                <span className="font-bold">{currentRound.scale.right}</span>
              </p>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-white/90 text-sm font-semibold mb-2">
                  Ihr Hinweis:
                </label>
                <input
                  type="text"
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white/20 text-white placeholder-white/60 border border-white/30 focus:border-white/60 focus:outline-none"
                  placeholder="Geben Sie einen Hinweis..."
                  disabled={loading}
                />
              </div>
              
              <button
                onClick={submitHint}
                disabled={loading}
                className="w-full bg-gradient-to-r from-yellow-500 to-orange-600 hover:from-yellow-600 hover:to-orange-700 text-white font-bold py-3 px-6 rounded-xl transition-all disabled:opacity-50"
              >
                {loading ? '⏳ Sende...' : '💡 Hinweis senden'}
              </button>
            </div>
          </div>
        )}

        {/* Waiting for Hint */}
        {currentRound && !isHintGiver && !isGuesser && currentRound.status === 'waiting_for_hint' && (
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 text-center border border-white/20">
            <div className="text-6xl mb-4">👀</div>
            <h2 className="text-xl font-bold text-white mb-2">Zuschauer</h2>
            <p className="text-white/80">
              {gameData.players.find(p => p.id === currentRound.hint_giver_id)?.name} überlegt sich einen Hinweis...
            </p>
            <p className="text-white/60 text-sm mt-2">Sie schauen bei dieser Runde zu.</p>
          </div>
        )}

        {/* Waiting for Hint (if you're the guesser) */}
        {currentRound && !isHintGiver && isGuesser && currentRound.status === 'waiting_for_hint' && (
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 text-center border border-white/20">
            <div className="text-6xl mb-4">🎯</div>
            <h2 className="text-xl font-bold text-white mb-2">Sie sind der Rater!</h2>
            <p className="text-white/80">
              {gameData.players.find(p => p.id === currentRound.hint_giver_id)?.name} überlegt sich einen Hinweis für Sie...
            </p>
            <p className="text-yellow-300 font-semibold mt-2">Gleich sind Sie dran mit Raten!</p>
          </div>
        )}

        {/* Guess Input (only for the designated guesser) */}
        {currentRound && isGuesser && currentRound.status === 'waiting_for_guess' && !hasSubmittedGuess && (
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 mb-6 border border-white/20">
            <h2 className="text-xl font-bold text-white mb-4">🤔 Ihre Schätzung</h2>
            
            <div className="bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-xl p-4 mb-4 border border-purple-500/30">
              <p className="text-white text-center text-lg mb-2">
                <span className="font-bold">{currentRound.scale.left}</span>
                <span className="mx-8 text-white/60">↔</span>
                <span className="font-bold">{currentRound.scale.right}</span>
              </p>
              <p className="text-center text-white/90">
                Hinweis: <span className="font-bold text-yellow-300">"{currentRound.hint}"</span>
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-white/90 text-sm font-semibold mb-2">
                  Position (0-100): <span className="font-mono text-lg">{guess}</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={guess}
                  onChange={(e) => setGuess(parseInt(e.target.value))}
                  className="w-full h-3 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
                  disabled={loading}
                />
                <div className="flex justify-between text-white/60 text-sm mt-1">
                  <span>{currentRound.scale.left}</span>
                  <span>{currentRound.scale.right}</span>
                </div>
              </div>
              
              <button
                onClick={submitGuess}
                disabled={loading}
                className="w-full bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 text-white font-bold py-3 px-6 rounded-xl transition-all disabled:opacity-50"
              >
                {loading ? '⏳ Sende...' : `🎯 ${guess} schätzen`}
              </button>
            </div>
          </div>
        )}

        {/* Waiting for Guesser (if you're not the guesser but round is active) */}
        {currentRound && !isHintGiver && !isGuesser && currentRound.status === 'waiting_for_guess' && (
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 text-center border border-white/20">
            <div className="text-6xl mb-4">👀</div>
            <h2 className="text-xl font-bold text-white mb-2">Zuschauer</h2>
            <div className="bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-xl p-4 mb-4 border border-purple-500/30">
              <p className="text-white text-center text-lg mb-2">
                <span className="font-bold">{currentRound.scale.left}</span>
                <span className="mx-8 text-white/60">↔</span>
                <span className="font-bold">{currentRound.scale.right}</span>
              </p>
              <p className="text-center text-white/90">
                Hinweis: <span className="font-bold text-yellow-300">"{currentRound.hint}"</span>
              </p>
            </div>
            <p className="text-white/80">
              <span className="font-bold text-blue-300">{gameData.players.find(p => p.id === currentRound.guesser_id)?.name}</span> überlegt sich die Antwort...
            </p>
            <p className="text-white/60 text-sm mt-2">Sie schauen bei dieser Runde zu.</p>
          </div>
        )}

        {/* Current Round Display */}
        {currentRound && (hasSubmittedGuess || isHintGiver || currentRound.status === 'completed') && (
          <RoundDisplay
            round={currentRound}
            gameData={gameData}
            isGamemaster={false}
            playerId={playerId}
          />
        )}

        {/* Scoreboard */}
        <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/20">
          <h2 className="text-xl font-bold text-white mb-4">🏆 Punktestand</h2>
          <div className="space-y-2">
            {gameData.players
              .sort((a, b) => (gameData.total_scores[b.id] || 0) - (gameData.total_scores[a.id] || 0))
              .map((player, index) => (
                <div key={player.id} className="flex justify-between items-center bg-white/10 rounded-xl p-3">
                  <span className="text-white font-semibold">
                    {index === 0 ? '🥇 ' : index === 1 ? '🥈 ' : index === 2 ? '🥉 ' : ''}
                    {player.is_gamemaster ? '👑 ' : ''}
                    {player.name}
                  </span>
                  <span className="text-white/80 bg-white/20 px-3 py-1 rounded-lg font-mono">
                    {gameData.total_scores[player.id] || 0}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// Component: Round Display
const RoundDisplay = ({ round, gameData, isGamemaster, playerId }) => {
  const hasGuess = round.guess !== null && round.guess !== undefined;
  const guesserPlayer = gameData.players.find(p => p.id === round.guesser_id);
  const hintGiverPlayer = gameData.players.find(p => p.id === round.hint_giver_id);

  return (
    <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/20">
      <h2 className="text-xl font-bold text-white mb-4">
        🎯 Runde {round.round_number} 
        {round.status === 'completed' ? ' - Abgeschlossen' : ''}
      </h2>

      {/* Player Roles */}
      <div className="grid md:grid-cols-2 gap-3 mb-4">
        <div className="bg-yellow-500/20 rounded-xl p-3 border border-yellow-500/30">
          <p className="text-yellow-200 text-sm font-semibold">💡 Hinweisgeber</p>
          <p className="text-white font-bold">{hintGiverPlayer?.name}</p>
        </div>
        <div className="bg-blue-500/20 rounded-xl p-3 border border-blue-500/30">
          <p className="text-blue-200 text-sm font-semibold">🎯 Rater</p>
          <p className="text-white font-bold">{guesserPlayer?.name}</p>
        </div>
      </div>

      {/* Scale Display */}
      <div className="bg-gradient-to-r from-blue-500/20 to-purple-500/20 rounded-xl p-4 mb-4 border border-blue-500/30">
        <div className="text-center text-white">
          <div className="flex justify-between items-center mb-2">
            <span className="font-bold text-lg">{round.scale.left}</span>
            <span className="text-white/60">0 ←→ 100</span>
            <span className="font-bold text-lg">{round.scale.right}</span>
          </div>
          
          {round.hint && (
            <div className="bg-white/20 rounded-lg p-2 mb-2">
              <span className="text-yellow-300 font-semibold">Hinweis: "{round.hint}"</span>
            </div>
          )}

          {/* Target Position (only for gamemaster or completed rounds) */}
          {(isGamemaster || round.status === 'completed') && (
            <div className="relative bg-white/10 rounded-lg p-2 mt-2">
              <div className="flex justify-between text-sm text-white/80 mb-1">
                <span>0</span>
                <span>50</span>
                <span>100</span>
              </div>
              <div className="relative h-4 bg-white/20 rounded">
                <div 
                  className="absolute top-0 w-1 h-full bg-red-500 rounded transform -translate-x-0.5"
                  style={{ left: `${round.target_position}%` }}
                />
                {/* Show guess position if available */}
                {hasGuess && (
                  <div 
                    className="absolute top-0 w-1 h-full bg-blue-500 rounded transform -translate-x-0.5"
                    style={{ left: `${round.guess}%` }}
                  />
                )}
              </div>
              <div className="flex justify-between items-center mt-1 text-sm">
                <span>🎯 Ziel: <span className="font-mono font-bold">{round.target_position}</span></span>
                {hasGuess && (
                  <span>🎲 Schätzung: <span className="font-mono font-bold">{round.guess}</span></span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Guess Results */}
      {hasGuess && (
        <div className="space-y-2">
          <h3 className="text-white font-semibold">📊 Ergebnis:</h3>
          <div className="bg-white/10 rounded-xl p-3 flex justify-between items-center">
            <span className="text-white">
              {guesserPlayer?.name} schätzte <span className="font-mono font-bold">{round.guess}</span>
            </span>
            <div className="flex items-center space-x-3">
              {(isGamemaster || round.status === 'completed') && (
                <span className="text-white/70 text-sm">
                  Distanz: {Math.abs(round.guess - round.target_position)}
                </span>
              )}
              <span className="bg-white/20 px-2 py-1 rounded-lg text-white font-bold">
                {round.score || 0} Punkte
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Status */}
      {round.status === 'waiting_for_guess' && !hasGuess && (
        <div className="mt-4 p-3 bg-yellow-500/20 border border-yellow-500/30 rounded-xl">
          <p className="text-yellow-200 text-center">
            ⏳ {guesserPlayer?.name} überlegt sich die Antwort...
          </p>
        </div>
      )}

      {round.status === 'completed' && (
        <div className="mt-4 p-3 bg-green-500/20 border border-green-500/30 rounded-xl">
          <p className="text-green-200 text-center">
            ✅ Runde abgeschlossen! Der Spielleiter kann die nächste Runde starten.
          </p>
        </div>
      )}
    </div>
  );
};

export default App;