from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict
import uuid
from datetime import datetime
import random
import string

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI(title="Wavelength Game API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Predefined scale suggestions
SCALE_SUGGESTIONS = [
    {"left": "heiß", "right": "kalt"},
    {"left": "groß", "right": "klein"},
    {"left": "hell", "right": "dunkel"},
    {"left": "schnell", "right": "langsam"},
    {"left": "laut", "right": "leise"},
    {"left": "süß", "right": "bitter"},
    {"left": "weich", "right": "hart"},
    {"left": "neu", "right": "alt"},
    {"left": "teuer", "right": "günstig"},
    {"left": "intelligent", "right": "dumm"},
    {"left": "glücklich", "right": "traurig"},
    {"left": "mutig", "right": "ängstlich"},
    {"left": "realistisch", "right": "fantastisch"},
    {"left": "urban", "right": "ländlich"},
    {"left": "modern", "right": "traditionell"},
    {"left": "kompliziert", "right": "einfach"},
    {"left": "bekannt", "right": "unbekannt"},
    {"left": "gesund", "right": "ungesund"},
    {"left": "formal", "right": "casual"},
    {"left": "künstlich", "right": "natürlich"}
]

# Models
class Player(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    is_gamemaster: bool = False
    is_hint_giver: bool = False
    joined_at: datetime = Field(default_factory=datetime.utcnow)

class PlayerCreate(BaseModel):
    name: str

class Scale(BaseModel):
    left: str
    right: str

class Round(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    round_number: int
    scale: Scale
    target_position: int  # 0-100
    hint: Optional[str] = None
    hint_giver_id: Optional[str] = None
    guesser_id: Optional[str] = None  # NEW: Only one player guesses
    guess: Optional[int] = None  # The single guess (0-100)
    score: Optional[int] = None  # Score for the guesser
    status: str = "waiting_for_hint"  # waiting_for_hint, waiting_for_guess, completed
    created_at: datetime = Field(default_factory=datetime.utcnow)

class GameSession(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    room_code: str
    players: List[Player] = []
    rounds: List[Round] = []
    current_round: Optional[int] = None
    total_scores: Dict[str, int] = {}  # player_id -> total score
    status: str = "waiting"  # waiting, in_progress, finished
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class GameSessionCreate(BaseModel):
    gamemaster_name: str

class JoinGameRequest(BaseModel):
    room_code: str
    player_name: str

class StartRoundRequest(BaseModel):
    room_code: str
    scale_left: str
    scale_right: str

class SubmitHintRequest(BaseModel):
    room_code: str
    hint: str
    player_id: str

class SubmitGuessRequest(BaseModel):
    room_code: str
    guess: int  # 0-100
    player_id: str

def generate_room_code() -> str:
    """Generate a 6-digit room code"""
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))

def calculate_score(guess: int, target: int) -> int:
    """Calculate score based on distance from target"""
    distance = abs(guess - target)
    if distance <= 5:
        return 4  # Excellent
    elif distance <= 10:
        return 3  # Great
    elif distance <= 20:
        return 2  # Good
    elif distance <= 30:
        return 1  # Okay
    else:
        return 0  # Miss

# API Routes

@api_router.get("/")
async def root():
    return {"message": "Wavelength Game API"}

@api_router.get("/scale-suggestions")
async def get_scale_suggestions():
    """Get random scale suggestions"""
    suggestions = random.sample(SCALE_SUGGESTIONS, min(10, len(SCALE_SUGGESTIONS)))
    return {"suggestions": suggestions}

@api_router.post("/game/create")
async def create_game(request: GameSessionCreate):
    """Create a new game session"""
    room_code = generate_room_code()
    
    # Ensure unique room code
    while await db.games.find_one({"room_code": room_code, "status": {"$ne": "finished"}}):
        room_code = generate_room_code()
    
    gamemaster = Player(name=request.gamemaster_name, is_gamemaster=True)
    
    game_session = GameSession(
        room_code=room_code,
        players=[gamemaster],
        total_scores={gamemaster.id: 0}
    )
    
    await db.games.insert_one(game_session.dict())
    
    return {
        "room_code": room_code,
        "gamemaster_id": gamemaster.id,
        "message": "Game created successfully"
    }

@api_router.post("/game/join")
async def join_game(request: JoinGameRequest):
    """Join an existing game session"""
    game = await db.games.find_one({"room_code": request.room_code, "status": {"$ne": "finished"}})
    
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    
    # Check if player name already exists
    existing_names = [player["name"] for player in game["players"]]
    if request.player_name in existing_names:
        raise HTTPException(status_code=400, detail="Player name already taken")
    
    new_player = Player(name=request.player_name)
    
    # Add player to game
    await db.games.update_one(
        {"room_code": request.room_code},
        {
            "$push": {"players": new_player.dict()},
            "$set": {
                f"total_scores.{new_player.id}": 0,
                "updated_at": datetime.utcnow()
            }
        }
    )
    
    return {
        "player_id": new_player.id,
        "message": "Joined game successfully"
    }

@api_router.get("/game/{room_code}")
async def get_game_state(room_code: str):
    """Get current game state"""
    game = await db.games.find_one({"room_code": room_code})
    
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    
    return GameSession(**game)

@api_router.post("/game/start-round")
async def start_round(request: StartRoundRequest):
    """Start a new round"""
    game = await db.games.find_one({"room_code": request.room_code})
    
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    
    if len(game["players"]) < 3:
        raise HTTPException(status_code=400, detail="Need at least 3 players to start (1 gamemaster + 1 hint giver + 1 guesser)")
    
    # Generate random target position
    target_position = random.randint(10, 90)
    
    # Select random hint giver and guesser (not gamemaster, not same person)
    non_gamemaster_players = [p for p in game["players"] if not p["is_gamemaster"]]
    if len(non_gamemaster_players) < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 non-gamemaster players")
    
    # Randomly select hint giver and guesser
    selected_players = random.sample(non_gamemaster_players, 2)
    hint_giver = selected_players[0]
    guesser = selected_players[1]
    
    round_number = len(game["rounds"]) + 1
    
    new_round = Round(
        round_number=round_number,
        scale=Scale(left=request.scale_left, right=request.scale_right),
        target_position=target_position,
        hint_giver_id=hint_giver["id"],
        guesser_id=guesser["id"]
    )
    
    await db.games.update_one(
        {"room_code": request.room_code},
        {
            "$push": {"rounds": new_round.dict()},
            "$set": {
                "current_round": round_number - 1,  # 0-based index
                "status": "in_progress",
                "updated_at": datetime.utcnow()
            }
        }
    )
    
    return {
        "message": "Round started",
        "target_position": target_position,
        "hint_giver_id": hint_giver["id"],
        "hint_giver_name": hint_giver["name"],
        "guesser_id": guesser["id"],
        "guesser_name": guesser["name"]
    }

@api_router.post("/game/submit-hint")
async def submit_hint(request: SubmitHintRequest):
    """Submit hint for current round"""
    game = await db.games.find_one({"room_code": request.room_code})
    
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    
    if game["current_round"] is None:
        raise HTTPException(status_code=400, detail="No active round")
    
    current_round = game["rounds"][game["current_round"]]
    
    if current_round["hint_giver_id"] != request.player_id:
        raise HTTPException(status_code=403, detail="Only hint giver can submit hint")
    
    if current_round["status"] != "waiting_for_hint":
        raise HTTPException(status_code=400, detail="Round is not waiting for hint")
    
    # Update hint and change status to waiting for single guess
    await db.games.update_one(
        {"room_code": request.room_code},
        {
            "$set": {
                f"rounds.{game['current_round']}.hint": request.hint,
                f"rounds.{game['current_round']}.status": "waiting_for_guess",
                "updated_at": datetime.utcnow()
            }
        }
    )
    
    return {"message": "Hint submitted successfully"}

@api_router.post("/game/submit-guess")
async def submit_guess(request: SubmitGuessRequest):
    """Submit guess for current round"""
    if not (0 <= request.guess <= 100):
        raise HTTPException(status_code=400, detail="Guess must be between 0 and 100")
    
    game = await db.games.find_one({"room_code": request.room_code})
    
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    
    if game["current_round"] is None:
        raise HTTPException(status_code=400, detail="No active round")
    
    current_round = game["rounds"][game["current_round"]]
    
    if current_round["hint_giver_id"] == request.player_id:
        raise HTTPException(status_code=403, detail="Hint giver cannot submit guess")
    
    if current_round["status"] != "waiting_for_guesses":
        raise HTTPException(status_code=400, detail="Round is not accepting guesses")
    
    # Calculate score
    target = current_round["target_position"]
    score = calculate_score(request.guess, target)
    
    # Update guess and score
    await db.games.update_one(
        {"room_code": request.room_code},
        {
            "$set": {
                f"rounds.{game['current_round']}.guesses.{request.player_id}": request.guess,
                f"rounds.{game['current_round']}.scores.{request.player_id}": score,
                f"total_scores.{request.player_id}": game["total_scores"].get(request.player_id, 0) + score,
                "updated_at": datetime.utcnow()
            }
        }
    )
    
    # Check if all players have guessed
    updated_game = await db.games.find_one({"room_code": request.room_code})
    current_round_updated = updated_game["rounds"][updated_game["current_round"]]
    
    non_hint_giver_count = len([p for p in updated_game["players"] if p["id"] != current_round_updated["hint_giver_id"]])
    guesses_count = len(current_round_updated["guesses"])
    
    if guesses_count >= non_hint_giver_count:
        # All players have guessed, complete the round
        await db.games.update_one(
            {"room_code": request.room_code},
            {
                "$set": {
                    f"rounds.{updated_game['current_round']}.status": "completed",
                    "updated_at": datetime.utcnow()
                }
            }
        )
    
    return {
        "message": "Guess submitted successfully",
        "score": score,
        "target_position": target
    }

@api_router.get("/game/{room_code}/current-round")
async def get_current_round(room_code: str):
    """Get current round details"""
    game = await db.games.find_one({"room_code": room_code})
    
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    
    if game["current_round"] is None:
        return {"message": "No active round"}
    
    current_round = game["rounds"][game["current_round"]]
    return Round(**current_round)

@api_router.delete("/game/{room_code}")
async def delete_game(room_code: str):
    """Delete/end a game session"""
    result = await db.games.delete_one({"room_code": room_code})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Game not found")
    
    return {"message": "Game deleted successfully"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()