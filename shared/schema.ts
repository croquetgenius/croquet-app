import { z } from "zod";

// Croquet Game Data Model
export const playerSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "Player name is required"),
  wicket: z.number().min(1).max(9), // Current wicket position (1-9)
  isFinished: z.boolean().default(false), // Has completed all 9 wickets
  deadOn: z.array(z.string()).default([]), // Array of player IDs this player is dead on
});

export const gameSchema = z.object({
  id: z.string(),
  players: z.array(playerSchema).min(2, "At least 2 players required"),
  currentPlayerIndex: z.number().min(0),
  status: z.enum(["setup", "playing", "finished"]).default("setup"),
  createdAt: z.date().default(() => new Date()),
  wicketLayout: z.array(z.object({
    wicket: z.number(),
    x: z.number(), // Position on field map (percentage)
    y: z.number(), // Position on field map (percentage)
  })).default([
    { wicket: 1, x: 10, y: 50 },
    { wicket: 2, x: 25, y: 25 },
    { wicket: 3, x: 50, y: 10 },
    { wicket: 4, x: 75, y: 25 },
    { wicket: 5, x: 90, y: 50 },
    { wicket: 6, x: 75, y: 75 },
    { wicket: 7, x: 50, y: 90 },
    { wicket: 8, x: 25, y: 75 },
    { wicket: 9, x: 50, y: 50 }, // Center stake
  ]),
});

export const matchSchema = z.object({
  id: z.string(),
  game: gameSchema,
  isShared: z.boolean().default(false),
  shareCode: z.string().optional(),
  spectatorCount: z.number().default(0),
});

// Insert schemas
export const insertPlayerSchema = playerSchema.omit({ id: true });
export const insertGameSchema = gameSchema.omit({ id: true, createdAt: true });
export const insertMatchSchema = matchSchema.omit({ id: true });

// Types
export type Player = z.infer<typeof playerSchema>;
export type Game = z.infer<typeof gameSchema>;
export type Match = z.infer<typeof matchSchema>;
export type InsertPlayer = z.infer<typeof insertPlayerSchema>;
export type InsertGame = z.infer<typeof insertGameSchema>;
export type InsertMatch = z.infer<typeof insertMatchSchema>;
