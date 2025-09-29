import { 
  type Match, 
  type Game, 
  type Ball,
  type Team,
  type Player,
  type GameMode,
  type InsertMatch, 
  type InsertGame,
  type User,
  type UpsertUser,
  type DbMatch,
  type DbMatchInsert,
  type MatchParticipant,
  type MatchParticipantInsert,
  type MatchResult,
  type MatchResultInsert,
  type TeamColorPreference,
  SINGLES_BALL_SETUP,
  DOUBLES_BALL_SETUP,
  STANDARD_9_WICKET_LAYOUT,
  STANDARD_6_WICKET_LAYOUT,
  TEAM_COLOR_PREFERENCES,
  getBallSetupForPreference,
  users,
  matches,
  matchParticipants,
  matchResults,
} from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";

// Storage interface for croquet matches, games, and users
export interface IStorage {
  // Match operations
  getMatch(id: string): Promise<Match | undefined>;
  getMatchByShareCode(shareCode: string): Promise<Match | undefined>;
  createMatch(match: InsertMatch): Promise<Match>;
  updateMatch(id: string, match: Partial<Match>): Promise<Match | undefined>;
  deleteMatch(id: string): Promise<boolean>;
  getAllMatches(): Promise<Match[]>;
  
  // Game mode helpers
  createSinglesGame(playerNames: [string, string], teamColorPreference?: TeamColorPreference, fieldType?: "9-wicket" | "6-wicket"): Game;
  createDoublesGame(playerNames: [string, string, string, string], teamNames?: [string, string], fieldType?: "9-wicket" | "6-wicket"): Game;
  
  // Match history operations
  getUserMatches(userId: string): Promise<Match[]>;
  createMatchParticipants(matchId: string, participants: MatchParticipantInsert[]): Promise<MatchParticipant[]>;
  recordMatchResult(matchId: string, result: MatchResultInsert): Promise<MatchResult>;
  getMatchResult(matchId: string): Promise<MatchResult | undefined>;
  
  // User operations (IMPORTANT) these user operations are mandatory for Replit Auth.
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
}

export class DatabaseStorage implements IStorage {
  
  // Convert database match to in-memory match format
  private dbMatchToMatch(dbMatch: DbMatch): Match {
    return {
      id: dbMatch.id,
      game: dbMatch.gameState as Game,
      isShared: dbMatch.isShared || false,
      shareCode: dbMatch.shareCode || undefined,
      spectatorCount: dbMatch.spectatorCount || 0,
      ownerId: dbMatch.ownerId || undefined,
    };
  }

  // Create a Singles game (2 players, 2 balls each)
  createSinglesGame(playerNames: [string, string], teamColorPreference: TeamColorPreference = TEAM_COLOR_PREFERENCES.STANDARD, fieldType: "9-wicket" | "6-wicket" = "9-wicket"): Game {
    const gameId = randomUUID();
    const playerIds = [randomUUID(), randomUUID()];
    const ballIds = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    
    // Create players
    const players: Player[] = playerNames.map((name, index) => ({
      id: playerIds[index],
      name,
      ballIds: [ballIds[index * 2], ballIds[index * 2 + 1]], // Each player gets 2 balls
    }));
    
    // Get ball setup based on team color preference
    const ballSetup = getBallSetupForPreference(teamColorPreference);
    
    // Create balls using selected color configuration
    const balls: Ball[] = ballSetup.map((ballConfig, index) => ({
      id: ballIds[index],
      playerId: playerIds[Math.floor(index / 2)], // First 2 balls to player 0, next 2 to player 1
      color: ballConfig.color,
      colorName: ballConfig.colorName,
      wicket: 0, // Start at the stake (position 0) with no points
      isFinished: false,
      deadOn: [],
    }));
    
    // Turn order: Blue, Red, Black, Yellow (official croquet order)
    // Find balls by color name to ensure correct sequence regardless of color preference
    const blueBall = balls.find(b => b.colorName === "Blue");
    const redBall = balls.find(b => b.colorName === "Red");
    const blackBall = balls.find(b => b.colorName === "Black");
    const yellowBall = balls.find(b => b.colorName === "Yellow");
    
    const turnOrder = [blueBall!.id, redBall!.id, blackBall!.id, yellowBall!.id];
    
    // Select the appropriate wicket layout based on field type
    const wicketLayout = fieldType === "6-wicket" ? STANDARD_6_WICKET_LAYOUT : STANDARD_9_WICKET_LAYOUT;
    
    const game = {
      id: gameId,
      mode: "singles" as GameMode,
      fieldType,
      players,
      balls,
      teams: undefined, // No teams in singles
      currentBallIndex: 0,
      turnOrder,
      status: "setup" as const,
      createdAt: new Date(),
      wicketLayout
    };
    
    return game;
  }

  // Create a Doubles game (4 players, 1 ball each, 2 teams)
  createDoublesGame(playerNames: [string, string, string, string], teamNames: [string, string] = ["Team A", "Team B"], fieldType: "9-wicket" | "6-wicket" = "9-wicket"): Game {
    const gameId = randomUUID();
    const playerIds = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    const ballIds = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    const teamIds = [randomUUID(), randomUUID()];
    
    // Create teams
    const teams: Team[] = teamNames.map((name, index) => ({
      id: teamIds[index],
      name,
      playerIds: [playerIds[index * 2], playerIds[index * 2 + 1]], // 2 players per team
      ballIds: [ballIds[index * 2], ballIds[index * 2 + 1]], // 2 balls per team
      isFinished: false,
    }));
    
    // Create players with team assignments
    const players: Player[] = playerNames.map((name, index) => ({
      id: playerIds[index],
      name,
      teamId: teamIds[Math.floor(index / 2)], // First 2 players on team 0, next 2 on team 1
      ballIds: [ballIds[index]], // Each player gets 1 ball
    }));
    
    // Create balls using traditional croquet colors
    const balls: Ball[] = DOUBLES_BALL_SETUP.map((ballSetup, index) => ({
      id: ballIds[index],
      playerId: playerIds[index], // Each ball belongs to one player
      color: ballSetup.color,
      colorName: ballSetup.colorName,
      wicket: 0, // Start at the stake (position 0) with no points
      isFinished: false,
      deadOn: [],
    }));
    
    // Turn order: Blue, Red, Black, Yellow (traditional croquet order)
    const turnOrder = ballIds.slice(); // Copy the ballIds in order
    
    // Select the appropriate wicket layout based on field type
    const wicketLayout = fieldType === "6-wicket" ? STANDARD_6_WICKET_LAYOUT : STANDARD_9_WICKET_LAYOUT;
    
    return {
      id: gameId,
      mode: "doubles" as GameMode,
      fieldType,
      players,
      balls,
      teams,
      currentBallIndex: 0,
      turnOrder,
      status: "setup" as const,
      createdAt: new Date(),
      wicketLayout
    };
  }

  async getMatch(id: string): Promise<Match | undefined> {
    const [dbMatch] = await db.select().from(matches).where(eq(matches.id, id));
    return dbMatch ? this.dbMatchToMatch(dbMatch) : undefined;
  }

  async getMatchByShareCode(shareCode: string): Promise<Match | undefined> {
    const [dbMatch] = await db.select().from(matches).where(eq(matches.shareCode, shareCode));
    return dbMatch ? this.dbMatchToMatch(dbMatch) : undefined;
  }

  async createMatch(insertMatch: InsertMatch & { ownerId?: string | null }): Promise<Match> {
    const shareCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    const [dbMatch] = await db.insert(matches).values({
      ownerId: insertMatch.ownerId || null,
      gameState: insertMatch.game as any, // Store game state as JSONB
      status: insertMatch.game.status || 'setup',
      isShared: insertMatch.isShared,
      shareCode: insertMatch.isShared ? shareCode : null,
      spectatorCount: insertMatch.spectatorCount || 0,
    }).returning();

    return this.dbMatchToMatch(dbMatch);
  }

  async updateMatch(id: string, updates: Partial<Match>): Promise<Match | undefined> {
    const existingMatch = await this.getMatch(id);
    if (!existingMatch) return undefined;
    
    const dbUpdates: Partial<DbMatchInsert> = {};
    if (updates.game) {
      dbUpdates.gameState = updates.game as any;
      // Update match status based on game status
      dbUpdates.status = updates.game.status || 'setup';
    }
    if (updates.isShared !== undefined) dbUpdates.isShared = updates.isShared;
    if (updates.shareCode !== undefined) dbUpdates.shareCode = updates.shareCode;
    if (updates.spectatorCount !== undefined) dbUpdates.spectatorCount = updates.spectatorCount;
    
    dbUpdates.updatedAt = new Date();

    const [updatedDbMatch] = await db
      .update(matches)
      .set(dbUpdates)
      .where(eq(matches.id, id))
      .returning();

    return updatedDbMatch ? this.dbMatchToMatch(updatedDbMatch) : undefined;
  }

  async deleteMatch(id: string): Promise<boolean> {
    try {
      // Get the match to check if it's finished
      const [match] = await db.select().from(matches).where(eq(matches.id, id));
      
      if (!match) {
        return false; // Match doesn't exist
      }
      
      if (match.status === 'finished') {
        // Soft delete for finished matches to preserve history
        const result = await db
          .update(matches)
          .set({ isDeleted: true, updatedAt: new Date() })
          .where(eq(matches.id, id));
        
        return (result.rowCount ?? 0) > 0;
      } else {
        // Hard delete for unfinished matches (setup/playing)
        await db.delete(matchParticipants).where(eq(matchParticipants.matchId, id));
        await db.delete(matchResults).where(eq(matchResults.matchId, id));
        
        const result = await db.delete(matches).where(eq(matches.id, id));
        
        return (result.rowCount ?? 0) > 0;
      }
    } catch (error) {
      console.error("Error deleting match:", error);
      return false;
    }
  }

  async getAllMatches(): Promise<Match[]> {
    // Only return non-deleted matches for ongoing games
    const dbMatches = await db
      .select()
      .from(matches)
      .where(eq(matches.isDeleted, false))
      .orderBy(desc(matches.createdAt));
    return dbMatches.map(this.dbMatchToMatch);
  }

  // Match history operations - returns only completed games (including soft-deleted ones)
  async getUserMatches(userId: string): Promise<Match[]> {
    // Get completed matches where user is owner or participant (include soft-deleted for history)
    const ownedMatches = await db
      .select()
      .from(matches)
      .where(and(
        eq(matches.ownerId, userId),
        eq(matches.status, "finished")
        // Note: Don't filter by isDeleted - we want history to include deleted matches
      ))
      .orderBy(desc(matches.createdAt));

    const participatedMatches = await db
      .select()
      .from(matches)
      .innerJoin(matchParticipants, eq(matchParticipants.matchId, matches.id))
      .where(and(
        eq(matchParticipants.userId, userId),
        eq(matches.status, "finished")
        // Note: Don't filter by isDeleted - we want history to include deleted matches
      ))
      .orderBy(desc(matches.createdAt));

    // Combine and deduplicate by match ID
    const allMatches = [...ownedMatches, ...participatedMatches.map(item => item.matches)];
    const uniqueMatches = allMatches.filter((match, index, self) => 
      index === self.findIndex(m => m.id === match.id)
    );

    const sortedMatches = uniqueMatches.sort((a, b) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bTime - aTime;
    });

    // Transform the database matches to frontend format
    return sortedMatches.map(this.dbMatchToMatch.bind(this));
  }

  async createMatchParticipants(matchId: string, participants: MatchParticipantInsert[]): Promise<MatchParticipant[]> {
    const participantData = participants.map(p => ({
      ...p,
      matchId,
    }));

    return await db.insert(matchParticipants).values(participantData).returning();
  }

  async recordMatchResult(matchId: string, result: MatchResultInsert): Promise<MatchResult> {
    const [matchResult] = await db.insert(matchResults).values({
      ...result,
      matchId,
    }).returning();

    return matchResult;
  }

  async getMatchResult(matchId: string): Promise<MatchResult | undefined> {
    const [result] = await db
      .select()
      .from(matchResults)
      .where(eq(matchResults.matchId, matchId));
    
    return result;
  }

  // User operations (IMPORTANT) these user operations are mandatory for Replit Auth.
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }
}

export const storage = new DatabaseStorage();
