import { z } from "zod";

// Official 9-wicket croquet layout per USCA standards
// Double diamond pattern with stakes at opposite ends
// Course: Start stake → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → Turning stake → 9 → 8 → 7 → 6 → 5 → 4 → 3 → 2 → 1 → Start stake
const STANDARD_9_WICKET_LAYOUT = [
  // First diamond (wickets 1-4) - Bottom half
  { wicket: 1, x: 15, y: 75, type: "wicket" as const }, // Bottom left of first diamond
  { wicket: 2, x: 30, y: 60, type: "wicket" as const }, // Left side moving up
  { wicket: 3, x: 20, y: 40, type: "wicket" as const }, // Top left of first diamond
  { wicket: 4, x: 35, y: 25, type: "wicket" as const }, // Top center-left
  
  // Second diamond (wickets 5-8) - Top half
  { wicket: 5, x: 65, y: 25, type: "wicket" as const }, // Top center-right
  { wicket: 6, x: 80, y: 40, type: "wicket" as const }, // Top right of second diamond
  { wicket: 7, x: 70, y: 60, type: "wicket" as const }, // Right side moving down
  { wicket: 8, x: 85, y: 75, type: "wicket" as const }, // Bottom right of second diamond
  
  // Center wicket (turning point between diamonds)
  { wicket: 9, x: 50, y: 50, type: "wicket" as const }, // Center of field
  
  // Stakes at opposite ends (proper USCA layout)
  { wicket: 0, x: 50, y: 90, type: "stake" as const }, // Starting stake (bottom center)
  { wicket: 10, x: 50, y: 10, type: "stake" as const }, // Turning stake (top center)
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
