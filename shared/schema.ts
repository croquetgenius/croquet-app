import { z } from "zod";

// Official 9-wicket croquet layout per USCA standards
// Double diamond pattern - True square diamonds with equal offsets from stakes
// Course: Start stake → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → Turning stake → 9 → 8 → 7 → 6 → 5 → 4 → 3 → 2 → 1 → Start stake
const STANDARD_9_WICKET_LAYOUT = [
  // Bottom diamond (wickets 1-4) - true diamond centered on starting stake at (50,90)
  { wicket: 1, x: 40, y: 90, type: "wicket" as const }, // Left vertex (10 units west)
  { wicket: 2, x: 50, y: 80, type: "wicket" as const }, // Top vertex (10 units north)
  { wicket: 3, x: 60, y: 90, type: "wicket" as const }, // Right vertex (10 units east)  
  { wicket: 4, x: 50, y: 100, type: "wicket" as const }, // Bottom vertex (10 units south)
  
  // Top diamond (wickets 5-8) - true diamond centered on turning stake at (50,10)
  { wicket: 5, x: 40, y: 10, type: "wicket" as const }, // Left vertex (10 units west)
  { wicket: 6, x: 50, y: 20, type: "wicket" as const }, // Bottom vertex (10 units south)
  { wicket: 7, x: 60, y: 10, type: "wicket" as const }, // Right vertex (10 units east)
  { wicket: 8, x: 50, y: 0, type: "wicket" as const }, // Top vertex (10 units north)
  
  // Center wicket (overlap point between both diamonds)
  { wicket: 9, x: 50, y: 50, type: "wicket" as const }, // Center where diamonds overlap
  
  // Stakes at official boundary positions
  { wicket: 0, x: 50, y: 90, type: "stake" as const }, // Starting stake (bottom boundary)
  { wicket: 10, x: 50, y: 10, type: "stake" as const }, // Turning stake (top boundary)
];

// Croquet Game Data Model
export const playerSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "Player name is required"),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color").default("#3b82f6"), // Player's chosen color (hex code)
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
    type: z.enum(["wicket", "stake"]).default("wicket"),
  })).default(STANDARD_9_WICKET_LAYOUT),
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

// Export the layout constant for use in components
export { STANDARD_9_WICKET_LAYOUT };

// Utility function to get available colors (not used by existing players)
export const getAvailablePlayerColors = (existingPlayers: Player[]): string[] => {
  const usedColors = new Set(existingPlayers.map(p => p.color));
  const defaultColors = [
    "#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6", 
    "#ec4899", "#06b6d4", "#f97316", "#6b7280", "#84cc16"
  ];
  return defaultColors.filter(color => !usedColors.has(color));
};

// Types
export type Player = z.infer<typeof playerSchema>;
export type Game = z.infer<typeof gameSchema>;
export type Match = z.infer<typeof matchSchema>;
export type InsertPlayer = z.infer<typeof insertPlayerSchema>;
export type InsertGame = z.infer<typeof insertGameSchema>;
export type InsertMatch = z.infer<typeof insertMatchSchema>;
