import { 
  type Match, 
  type Game, 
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
  getAllMatches(): Promise<Match[]>;
  
  // Match history operations
  getUserMatches(userId: string): Promise<DbMatch[]>;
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
    if (updates.game) dbUpdates.gameState = updates.game as any;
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

  async getAllMatches(): Promise<Match[]> {
    const dbMatches = await db.select().from(matches).orderBy(desc(matches.createdAt));
    return dbMatches.map(this.dbMatchToMatch);
  }

  // Match history operations
  async getUserMatches(userId: string): Promise<DbMatch[]> {
    // Get matches where user is owner or participant
    const ownedMatches = await db
      .select()
      .from(matches)
      .where(eq(matches.ownerId, userId))
      .orderBy(desc(matches.createdAt));

    const participatedMatches = await db
      .select()
      .from(matches)
      .innerJoin(matchParticipants, eq(matchParticipants.matchId, matches.id))
      .where(eq(matchParticipants.userId, userId))
      .orderBy(desc(matches.createdAt));

    // Combine and deduplicate by match ID
    const allMatches = [...ownedMatches, ...participatedMatches.map(item => item.matches)];
    const uniqueMatches = allMatches.filter((match, index, self) => 
      index === self.findIndex(m => m.id === match.id)
    );

    return uniqueMatches.sort((a, b) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bTime - aTime;
    });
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
