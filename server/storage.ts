import { type Match, type Game, type InsertMatch, type InsertGame } from "@shared/schema";
import { randomUUID } from "crypto";

// Storage interface for croquet matches and games
export interface IStorage {
  getMatch(id: string): Promise<Match | undefined>;
  getMatchByShareCode(shareCode: string): Promise<Match | undefined>;
  createMatch(match: InsertMatch): Promise<Match>;
  updateMatch(id: string, match: Partial<Match>): Promise<Match | undefined>;
  getAllMatches(): Promise<Match[]>;
}

export class MemStorage implements IStorage {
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
}

export const storage = new MemStorage();
