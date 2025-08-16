#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Wavelength Game
Tests all API endpoints with various scenarios
"""

import requests
import sys
import json
from datetime import datetime
import time

class WavelengthAPITester:
    def __init__(self, base_url="https://wavelength-game.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.room_code = None
        self.gamemaster_id = None
        self.player_ids = []
        
    def log(self, message):
        """Log test messages with timestamp"""
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}")
        
    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}" if not endpoint.startswith('http') else endpoint
        if headers is None:
            headers = {'Content-Type': 'application/json'}
            
        self.tests_run += 1
        self.log(f"🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)
                
            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"✅ {name} - Status: {response.status_code}")
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                self.log(f"❌ {name} - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    self.log(f"   Error details: {error_detail}")
                except:
                    self.log(f"   Response text: {response.text}")
                return False, {}
                
        except Exception as e:
            self.log(f"❌ {name} - Exception: {str(e)}")
            return False, {}
    
    def test_api_root(self):
        """Test API root endpoint"""
        success, response = self.run_test(
            "API Root",
            "GET", 
            "",
            200
        )
        return success
    
    def test_scale_suggestions(self):
        """Test scale suggestions endpoint"""
        success, response = self.run_test(
            "Scale Suggestions",
            "GET",
            "scale-suggestions", 
            200
        )
        if success and 'suggestions' in response:
            self.log(f"   Got {len(response['suggestions'])} scale suggestions")
            if len(response['suggestions']) > 0:
                example = response['suggestions'][0]
                self.log(f"   Example: {example['left']} ↔ {example['right']}")
        return success
    
    def test_create_game(self, gamemaster_name="TestGamemaster"):
        """Test game creation"""
        success, response = self.run_test(
            "Create Game",
            "POST",
            "game/create",
            200,
            data={"gamemaster_name": gamemaster_name}
        )
        if success:
            self.room_code = response.get('room_code')
            self.gamemaster_id = response.get('gamemaster_id')
            self.log(f"   Room Code: {self.room_code}")
            self.log(f"   Gamemaster ID: {self.gamemaster_id}")
        return success
    
    def test_join_game(self, player_name, room_code=None):
        """Test joining a game"""
        if room_code is None:
            room_code = self.room_code
            
        success, response = self.run_test(
            f"Join Game ({player_name})",
            "POST",
            "game/join",
            200,
            data={
                "room_code": room_code,
                "player_name": player_name
            }
        )
        if success:
            player_id = response.get('player_id')
            self.player_ids.append(player_id)
            self.log(f"   Player ID: {player_id}")
        return success
    
    def test_get_game_state(self, room_code=None):
        """Test fetching game state"""
        if room_code is None:
            room_code = self.room_code
            
        success, response = self.run_test(
            "Get Game State",
            "GET",
            f"game/{room_code}",
            200
        )
        if success:
            self.log(f"   Players: {len(response.get('players', []))}")
            self.log(f"   Status: {response.get('status')}")
            self.log(f"   Rounds: {len(response.get('rounds', []))}")
        return success, response
    
    def test_start_round(self, scale_left="heiß", scale_right="kalt", room_code=None):
        """Test starting a round"""
        if room_code is None:
            room_code = self.room_code
            
        success, response = self.run_test(
            "Start Round",
            "POST",
            "game/start-round",
            200,
            data={
                "room_code": room_code,
                "scale_left": scale_left,
                "scale_right": scale_right
            }
        )
        if success:
            self.log(f"   Target Position: {response.get('target_position')}")
            self.log(f"   Hint Giver: {response.get('hint_giver_name')}")
        return success, response
    
    def test_submit_hint(self, hint, player_id, room_code=None):
        """Test submitting a hint"""
        if room_code is None:
            room_code = self.room_code
            
        success, response = self.run_test(
            "Submit Hint",
            "POST",
            "game/submit-hint",
            200,
            data={
                "room_code": room_code,
                "hint": hint,
                "player_id": player_id
            }
        )
        return success
    
    def test_submit_guess(self, guess, player_id, room_code=None):
        """Test submitting a guess"""
        if room_code is None:
            room_code = self.room_code
            
        success, response = self.run_test(
            "Submit Guess",
            "POST",
            "game/submit-guess",
            200,
            data={
                "room_code": room_code,
                "guess": guess,
                "player_id": player_id
            }
        )
        if success:
            self.log(f"   Score: {response.get('score')}")
            self.log(f"   Target was: {response.get('target_position')}")
        return success, response
    
    def test_invalid_room_code(self):
        """Test with invalid room code"""
        success, response = self.run_test(
            "Invalid Room Code",
            "GET",
            "game/INVALID",
            404
        )
        return success
    
    def test_duplicate_player_name(self):
        """Test joining with duplicate player name"""
        success, response = self.run_test(
            "Duplicate Player Name",
            "POST",
            "game/join",
            400,
            data={
                "room_code": self.room_code,
                "player_name": "TestGamemaster"  # Same as gamemaster
            }
        )
        return success
    
    def test_complete_game_flow(self):
        """Test a complete game flow"""
        self.log("\n🎮 TESTING COMPLETE GAME FLOW")
        self.log("=" * 50)
        
        # 1. Create game
        if not self.test_create_game("GameMaster"):
            return False
            
        # 2. Join players
        players = ["Alice", "Bob", "Charlie"]
        for player in players:
            if not self.test_join_game(player):
                return False
        
        # 3. Get game state
        success, game_data = self.test_get_game_state()
        if not success:
            return False
            
        # 4. Start round
        success, round_data = self.test_start_round("hot", "cold")
        if not success:
            return False
            
        hint_giver_id = round_data.get('hint_giver_id')
        target_position = round_data.get('target_position')
        
        # 5. Submit hint
        if not self.test_submit_hint("Lava", hint_giver_id):
            return False
            
        # 6. Submit guesses from non-hint-giver players
        guesses = [25, 15, 35]  # Different guesses
        guess_count = 0
        for player_id in self.player_ids:
            if player_id != hint_giver_id:
                if not self.test_submit_guess(guesses[guess_count], player_id)[0]:
                    return False
                guess_count += 1
                
        # 7. Check final game state
        success, final_game_data = self.test_get_game_state()
        if success:
            current_round = final_game_data.get('rounds', [{}])[-1]
            self.log(f"   Round Status: {current_round.get('status')}")
            self.log(f"   Guesses: {len(current_round.get('guesses', {}))}")
            
        return True
    
    def test_edge_cases(self):
        """Test various edge cases"""
        self.log("\n🔍 TESTING EDGE CASES")
        self.log("=" * 30)
        
        # Test invalid room codes
        self.test_invalid_room_code()
        
        # Test duplicate names
        if self.room_code:
            self.test_duplicate_player_name()
        
        # Test invalid guess range
        if self.player_ids:
            self.run_test(
                "Invalid Guess (>100)",
                "POST",
                "game/submit-guess",
                400,
                data={
                    "room_code": self.room_code,
                    "guess": 150,
                    "player_id": self.player_ids[0]
                }
            )
            
            self.run_test(
                "Invalid Guess (<0)",
                "POST", 
                "game/submit-guess",
                400,
                data={
                    "room_code": self.room_code,
                    "guess": -10,
                    "player_id": self.player_ids[0]
                }
            )
    
    def run_all_tests(self):
        """Run all tests"""
        self.log("🚀 STARTING WAVELENGTH API TESTS")
        self.log("=" * 50)
        
        # Basic API tests
        self.test_api_root()
        self.test_scale_suggestions()
        
        # Complete game flow
        self.test_complete_game_flow()
        
        # Edge cases
        self.test_edge_cases()
        
        # Print results
        self.log("\n📊 TEST RESULTS")
        self.log("=" * 20)
        self.log(f"Tests Run: {self.tests_run}")
        self.log(f"Tests Passed: {self.tests_passed}")
        self.log(f"Tests Failed: {self.tests_run - self.tests_passed}")
        self.log(f"Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        if self.tests_passed == self.tests_run:
            self.log("🎉 ALL TESTS PASSED!")
            return 0
        else:
            self.log("❌ SOME TESTS FAILED!")
            return 1

def main():
    """Main test runner"""
    tester = WavelengthAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())