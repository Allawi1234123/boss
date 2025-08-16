#!/usr/bin/env python3
"""
Specific test for JOIN GAME functionality
Creates a game with room code CH4PG4 for frontend testing
"""

import requests
import sys
import json
from datetime import datetime

class JoinGameTester:
    def __init__(self, base_url="https://wavelength-game.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        
    def log(self, message):
        """Log test messages with timestamp"""
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}")
        
    def create_test_game(self):
        """Create a test game for join testing"""
        self.log("🎮 Creating test game for JOIN functionality testing...")
        
        try:
            # Create game
            response = requests.post(f"{self.api_url}/game/create", 
                                   json={"gamemaster_name": "TestGamemaster"})
            
            if response.status_code == 200:
                data = response.json()
                room_code = data['room_code']
                gamemaster_id = data['gamemaster_id']
                
                self.log(f"✅ Game created successfully!")
                self.log(f"   Room Code: {room_code}")
                self.log(f"   Gamemaster ID: {gamemaster_id}")
                self.log(f"   Use this room code for frontend testing: {room_code}")
                
                # Also test the specific room code mentioned in the request
                self.log(f"\n🔍 Testing if room code CH4PG4 exists...")
                test_response = requests.get(f"{self.api_url}/game/CH4PG4")
                if test_response.status_code == 200:
                    self.log("✅ Room CH4PG4 exists and is accessible")
                    return "CH4PG4"
                else:
                    self.log("❌ Room CH4PG4 not found, using newly created room")
                    return room_code
                    
            else:
                self.log(f"❌ Failed to create game: {response.status_code}")
                return None
                
        except Exception as e:
            self.log(f"❌ Error creating game: {str(e)}")
            return None
    
    def test_join_api_directly(self, room_code):
        """Test the join API directly"""
        self.log(f"\n🔍 Testing JOIN API directly with room code: {room_code}")
        
        try:
            response = requests.post(f"{self.api_url}/game/join", 
                                   json={
                                       "room_code": room_code,
                                       "player_name": "TestPlayer"
                                   })
            
            if response.status_code == 200:
                data = response.json()
                self.log(f"✅ Join API working correctly!")
                self.log(f"   Player ID: {data['player_id']}")
                self.log(f"   Message: {data['message']}")
                return True
            else:
                self.log(f"❌ Join API failed: {response.status_code}")
                self.log(f"   Response: {response.text}")
                return False
                
        except Exception as e:
            self.log(f"❌ Error testing join API: {str(e)}")
            return False
    
    def get_game_state(self, room_code):
        """Get and display game state"""
        self.log(f"\n🔍 Getting game state for room: {room_code}")
        
        try:
            response = requests.get(f"{self.api_url}/game/{room_code}")
            
            if response.status_code == 200:
                data = response.json()
                self.log(f"✅ Game state retrieved successfully!")
                self.log(f"   Players: {len(data['players'])}")
                self.log(f"   Status: {data['status']}")
                
                for i, player in enumerate(data['players']):
                    role = "👑 Gamemaster" if player['is_gamemaster'] else "👤 Player"
                    self.log(f"   {i+1}. {role}: {player['name']}")
                
                return True
            else:
                self.log(f"❌ Failed to get game state: {response.status_code}")
                return False
                
        except Exception as e:
            self.log(f"❌ Error getting game state: {str(e)}")
            return False

def main():
    """Main test runner"""
    tester = JoinGameTester()
    
    # Create test game
    room_code = tester.create_test_game()
    if not room_code:
        return 1
    
    # Test join API
    if not tester.test_join_api_directly(room_code):
        return 1
    
    # Get final game state
    if not tester.get_game_state(room_code):
        return 1
    
    tester.log(f"\n🎉 JOIN GAME backend testing completed successfully!")
    tester.log(f"📝 Frontend testing instructions:")
    tester.log(f"   1. Navigate to: https://wavelength-game.preview.emergentagent.com")
    tester.log(f"   2. Click 'Spiel beitreten' (Join Game)")
    tester.log(f"   3. Enter player name and room code: {room_code}")
    tester.log(f"   4. Verify successful join and game state display")
    
    return 0

if __name__ == "__main__":
    sys.exit(main())