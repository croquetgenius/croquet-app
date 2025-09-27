import { 
  type Match, 
  type Game, 
  type InsertMatch, 
  type InsertGame,
  type User,
  type UpsertUser,
  users,
} from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq } from "drizzle-orm";

// Storage interface for croquet matches, games, and users
export interface IStorage {
  // Match operations
  getMatch(id: string): Promise<Match | undefined>;
  getMatchByShareCode(shareCode: string): Promise<Match | undefined>;
  createMatch(match: InsertMatch): Promise<Match>;
  updateMatch(id: string, match: Partial<Match>): Promise<Match | undefined>;
  getAllMatches(): Promise<Match[]>;
  
  // User operations (IMPORTANT) these user operations are mandatory for Replit Auth.
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
}

export class DatabaseStorage implements IStorage {
  // Match operations - keeping in-memory for now until we add match tables to DB
  private matches: Map<string, Match>;

  constructor() {
    this.matches = new Map();
  }

  async getMatch(id: string): Promise<Match | undefined> {
    return this.matches.get(id);
  }

  async getMatchByShareCode(shareCode: string): Promise<Match | undefined> {
    return Array.from(this.matches.values()).find(
      (match) => match.shareCode === shareCode,
    );
  }

  async createMatch(insertMatch: InsertMatch): Promise<Match> {
    const id = randomUUID();
    const shareCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const match: Match = { 
      ...insertMatch, 
      id,
      shareCode: insertMatch.isShared ? shareCode : undefined
    };
    this.matches.set(id, match);
    return match;
  }

  async updateMatch(id: string, updates: Partial<Match>): Promise<Match | undefined> {
    const existingMatch = this.matches.get(id);
    if (!existingMatch) return undefined;
    
    const updatedMatch = { ...existingMatch, ...updates };
    this.matches.set(id, updatedMatch);
    return updatedMatch;
  }

  async getAllMatches(): Promise<Match[]> {
    return Array.from(this.matches.values());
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
