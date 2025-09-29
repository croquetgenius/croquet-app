import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertDbMatchResultSchema, TEAM_COLOR_PREFERENCES } from "@shared/schema";
import { ZodError } from "zod";
import { z } from "zod";
import { broadcaster } from "./broadcast.js";

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware - From Replit Auth integration blueprint
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Match history routes (authenticated)
  app.get('/api/users/me/matches', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const matches = await storage.getUserMatches(userId);
      res.json(matches);
    } catch (error) {
      console.error("Error fetching user matches:", error);
      res.status(500).json({ message: "Failed to fetch match history" });
    }
  });

  app.get('/api/matches/:id/result', async (req, res) => {
    try {
      const result = await storage.getMatchResult(req.params.id);
      if (!result) {
        return res.status(404).json({ message: "Match result not found" });
      }
      res.json(result);
    } catch (error) {
      console.error("Error fetching match result:", error);
      res.status(500).json({ message: "Failed to fetch match result" });
    }
  });

  app.post('/api/matches/:id/result', async (req: any, res) => {
    try {
      const matchId = req.params.id;
      
      // Verify the match exists
      const match = await storage.getMatch(matchId);
      if (!match) {
        return res.status(404).json({ message: "Match not found" });
      }

      // Check if result already exists
      const existingResult = await storage.getMatchResult(matchId);
      if (existingResult) {
        return res.status(409).json({ 
          message: "Match result already exists" 
        });
      }

      // Validate the request body
      const validatedData = insertDbMatchResultSchema.parse(req.body);
      
      // Record the match result
      const result = await storage.recordMatchResult(matchId, validatedData);
      res.status(201).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ 
          message: "Invalid request data", 
          errors: error.errors 
        });
      }
      console.error("Error recording match result:", error);
      res.status(500).json({ message: "Failed to record match result" });
    }
  });

  // Croquet game routes (accessible to all users)
  app.get("/api/matches", async (req, res) => {
    try {
      const matches = await storage.getAllMatches();
      res.json(matches);
    } catch (error) {
      console.error("Error fetching matches:", error);
      res.status(500).json({ message: "Failed to fetch matches" });
    }
  });

  app.get("/api/matches/:id", async (req, res) => {
    try {
      const match = await storage.getMatch(req.params.id);
      if (!match) {
        return res.status(404).json({ message: "Match not found" });
      }
      res.json(match);
    } catch (error) {
      console.error("Error fetching match:", error);
      res.status(500).json({ message: "Failed to fetch match" });
    }
  });

  // Spectator endpoint - fetch match by share code
  app.get("/api/spectate/:shareCode", async (req, res) => {
    try {
      const { shareCode } = req.params;
      const match = await storage.getMatchByShareCode(shareCode);
      
      if (!match) {
        return res.status(404).json({ message: "Shared match not found" });
      }
      
      if (!match.isShared) {
        return res.status(403).json({ message: "Match sharing is disabled" });
      }
      
      res.json(match);
    } catch (error) {
      console.error("Error fetching shared match:", error);
      res.status(500).json({ message: "Failed to fetch shared match" });
    }
  });

  // SSE stream endpoint for real-time spectator updates
  app.get("/api/spectate/:shareCode/stream", async (req, res) => {
    const { shareCode } = req.params;
    
    try {
      // Verify match exists and is shared
      const match = await storage.getMatchByShareCode(shareCode);
      
      if (!match) {
        return res.status(404).json({ message: "Shared match not found" });
      }
      
      if (!match.isShared) {
        return res.status(403).json({ message: "Match sharing is disabled" });
      }
      
      // Set SSE headers
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Origin': req.headers.origin || 'http://localhost:5000',
        'Access-Control-Allow-Headers': 'Cache-Control'
      });
      
      // Send initial connection event
      res.write(`event: connected\ndata: {"message": "Connected to match ${shareCode}"}\n\n`);
      
      // Send initial match state
      await broadcaster.sendInitialState(shareCode, res);
      
      // Get viewer ID for unique spectator tracking (from query parameter or fallback)
      const viewerId = req.query.viewerId as string || `anonymous-${Date.now()}-${Math.random()}`;
      console.log(`SSE connection for share code ${shareCode}: viewerId = ${viewerId}`);
      
      // Register this connection for future updates
      broadcaster.addConnection(shareCode, res, viewerId);
      
      // Update spectator count
      await broadcaster.updateSpectatorCount(shareCode);
      
    } catch (error) {
      console.error(`Error setting up SSE for share code ${shareCode}:`, error);
      res.status(500).json({ message: "Failed to establish live connection" });
    }
  });

  app.post("/api/matches", async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub || null; // Optional - can be null for anonymous users
      const { mode, playerNames, teamNames, teamColorPreference, fieldType = "9-wicket", isShared = false, spectatorCount = 0 } = req.body;
      
      // Validate request based on game mode
      if (!mode || !Array.isArray(playerNames)) {
        return res.status(400).json({ message: "mode and playerNames are required" });
      }
      
      // Validate team color preference if provided
      if (teamColorPreference && !Object.values(TEAM_COLOR_PREFERENCES).includes(teamColorPreference)) {
        return res.status(400).json({ 
          message: `Invalid teamColorPreference. Must be one of: ${Object.values(TEAM_COLOR_PREFERENCES).join(", ")}` 
        });
      }
      
      // Validate field type if provided
      if (fieldType && !["9-wicket", "6-wicket"].includes(fieldType)) {
        return res.status(400).json({ 
          message: `Invalid fieldType. Must be one of: 9-wicket, 6-wicket` 
        });
      }
      
      let game;
      if (mode === "singles") {
        if (playerNames.length !== 2) {
          return res.status(400).json({ message: "Singles mode requires exactly 2 player names" });
        }
        game = storage.createSinglesGame([playerNames[0], playerNames[1]], teamColorPreference, fieldType);
      } else if (mode === "doubles") {
        if (playerNames.length !== 4) {
          return res.status(400).json({ message: "Doubles mode requires exactly 4 player names" });
        }
        const finalTeamNames = teamNames && teamNames.length === 2 ? teamNames : ["Team A", "Team B"];
        game = storage.createDoublesGame([playerNames[0], playerNames[1], playerNames[2], playerNames[3]], finalTeamNames, fieldType);
      } else {
        return res.status(400).json({ message: "Invalid game mode. Must be 'singles' or 'doubles'" });
      }
      
      // Create the match with the generated game
      const match = await storage.createMatch({
        game,
        isShared,
        spectatorCount,
        ownerId: userId, // Associate match with authenticated user
      });

      // Create participant records for all players in the match
      if (match.game.players && match.game.players.length > 0) {
        const participants = match.game.players.map((player, index) => {
          // In the new schema, players don't have colors - balls do
          // Use the first ball's color as the player's display color
          const playerBall = match.game.balls.find(ball => ball.playerId === player.id);
          const playerColor = playerBall ? playerBall.color : "#3b82f6"; // Default blue
          
          return {
            matchId: match.id,
            // Associate authenticated user with their first player entry
            userId: userId && index === 0 ? userId : null, 
            playerName: player.name,
            playerColor: playerColor,
          };
        });
        
        await storage.createMatchParticipants(match.id, participants);
      }

      res.status(201).json(match);
    } catch (error) {
      console.error("Error creating match:", error);
      res.status(500).json({ message: "Failed to create match" });
    }
  });

  app.delete("/api/matches/:id", async (req: any, res) => {
    try {
      const matchId = req.params.id;
      
      // Check if match exists first
      const match = await storage.getMatch(matchId);
      if (!match) {
        return res.status(404).json({ message: "Match not found" });
      }
      
      const deleted = await storage.deleteMatch(matchId);
      if (deleted) {
        res.status(200).json({ message: "Match deleted successfully" });
      } else {
        res.status(500).json({ message: "Failed to delete match" });
      }
    } catch (error) {
      console.error("Error deleting match:", error);
      res.status(500).json({ message: "Failed to delete match" });
    }
  });

  app.put("/api/matches/:id", async (req: any, res) => {
    try {
      const matchId = req.params.id;
      const updates = req.body;
      
      const updatedMatch = await storage.updateMatch(matchId, updates);
      if (!updatedMatch) {
        return res.status(404).json({ message: "Match not found" });
      }

      // Handle sharing status changes and broadcast updates
      try {
        // If sharing was disabled, disconnect all spectators
        if (updates.isShared === false && updatedMatch.shareCode) {
          await broadcaster.disconnectAllSpectators(updatedMatch.shareCode);
        } else {
          // Broadcast update to connected spectators (if match is shared)
          await broadcaster.broadcastMatchUpdate(matchId, updatedMatch);
        }
      } catch (broadcastError) {
        // Don't fail the request if broadcasting fails
        console.error("Failed to broadcast match update:", broadcastError);
      }

      res.json(updatedMatch);
    } catch (error) {
      console.error("Error updating match:", error);
      res.status(500).json({ message: "Failed to update match" });
    }
  });

  // Additional protected routes can be added here
  // Example protected route:
  // app.get("/api/protected", isAuthenticated, async (req, res) => {
  //   const userId = req.user?.claims?.sub;
  //   // Do something with the user id
  // });

  const httpServer = createServer(app);
  return httpServer;
}
