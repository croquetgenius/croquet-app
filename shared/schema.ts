import { z } from "zod";
import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";

// ==== Authentication Tables ====
// From Replit Auth integration blueprint

// Session storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// ==== Match History Tables ====

// Matches table - stores match metadata and ownership
export const matches = pgTable("matches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ownerId: varchar("owner_id").references(() => users.id), // Nullable - matches can be created by anonymous users
  gameState: jsonb("game_state").notNull(), // Complete game state serialized as JSON
  status: varchar("status").notNull().default("setup"), // "setup", "playing", "finished"
  isShared: boolean("is_shared").default(false),
  shareCode: varchar("share_code").unique(),
  spectatorCount: integer("spectator_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Match participants - tracks who participated in each match (for history purposes)
export const matchParticipants = pgTable("match_participants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  matchId: varchar("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
  userId: varchar("user_id").references(() => users.id), // Nullable for guest players
  playerName: varchar("player_name").notNull(), // Store player name for history
  playerColor: varchar("player_color").notNull(), // Store player color for display
  createdAt: timestamp("created_at").defaultNow(),
});

// Match results - stores final outcomes when matches finish
export const matchResults = pgTable("match_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  matchId: varchar("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }).unique(),
  winnerId: varchar("winner_id"), // ID of winning participant, can be null for abandoned games
  winnerName: varchar("winner_name"), // Store winner name for display
  totalTurns: integer("total_turns"),
  gameDurationMinutes: integer("game_duration_minutes"),
  finishedAt: timestamp("finished_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Drizzle-Zod schemas for database tables
export const insertDbMatchSchema = createInsertSchema(matches).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});
export const selectDbMatchSchema = createSelectSchema(matches);

export const insertDbMatchParticipantSchema = createInsertSchema(matchParticipants).omit({ 
  id: true, 
  createdAt: true 
});
export const selectDbMatchParticipantSchema = createSelectSchema(matchParticipants);

export const insertDbMatchResultSchema = createInsertSchema(matchResults).omit({ 
  id: true, 
  createdAt: true 
});
export const selectDbMatchResultSchema = createSelectSchema(matchResults);

// Types for database tables
export type DbMatch = typeof matches.$inferSelect;
export type DbMatchInsert = typeof matches.$inferInsert;
export type MatchParticipant = typeof matchParticipants.$inferSelect;
export type MatchParticipantInsert = typeof matchParticipants.$inferInsert;
export type MatchResult = typeof matchResults.$inferSelect;
export type MatchResultInsert = typeof matchResults.$inferInsert;

// ==== Croquet Game Schema ====

// Official 9-wicket croquet layout per USCA standards
// Double diamond stacked vertically with shared vertex at center
// Course: Start → 1 → 2 → 3 → 4 → 5 → 6 → 7 → Top → 7 → 6 → 8 → 4 → 9 → 2 → 1 → Start
const STANDARD_9_WICKET_LAYOUT = [
  // Positioned exactly per user's step-by-step instructions
  { wicket: 1, x: 50, y: 85, type: "wicket" as const }, // 5 units above bottom stake
  { wicket: 2, x: 50, y: 80, type: "wicket" as const }, // 5 units above button 1
  { wicket: 3, x: 65, y: 65, type: "wicket" as const }, // 15 units right and 15 units up from button 2
  { wicket: 4, x: 50, y: 50, type: "wicket" as const }, // 15 units left and 15 units up from button 3 (shared center vertex)
  { wicket: 5, x: 65, y: 35, type: "wicket" as const }, // 15 units right and 15 units up from button 4
  { wicket: 6, x: 50, y: 20, type: "wicket" as const }, // 15 units left and 15 units up from button 5
  { wicket: 7, x: 50, y: 15, type: "wicket" as const }, // 5 units above button 6
  { wicket: 8, x: 35, y: 35, type: "wicket" as const }, // 15 units down and 15 units left from button 6
  { wicket: 9, x: 35, y: 65, type: "wicket" as const }, // 15 units down and 15 units left from button 4
  
  // Stakes at boundary positions
  { wicket: 0, x: 50, y: 90, type: "stake" as const }, // Starting stake (bottom)
  { wicket: 10, x: 50, y: 10, type: "stake" as const }, // Turning stake (top) - 5 units above button 7
];

// Ball state for 16-point croquet scoring
// Each ball progresses through: wickets 1-9 forward, turning stake, wickets 9-1 backward, finishing peg
export const ballSchema = z.object({
  ballId: z.number().min(1).max(2), // Ball 1 or Ball 2
  currentPosition: z.number().min(0).max(16), // Position in 16-point sequence (0 = start, 16 = finished)
  isPeggedOut: z.boolean().default(false), // Has hit the finishing peg
  deadOn: z.array(z.string()).default([]), // Array of player IDs this ball is dead on
});

// Croquet Game Data Model with 16-point scoring
export const playerSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "Player name is required"),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color").default("#3b82f6"), // Player's chosen color (hex code)
  balls: z.array(ballSchema).length(2), // Each player has exactly 2 balls
  score: z.number().min(0).max(16).default(0), // Total score from both balls (0-16 points)
  isFinished: z.boolean().default(false), // Has completed all 16 points with both balls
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
export const insertBallSchema = ballSchema;
export const insertPlayerSchema = playerSchema.omit({ id: true });
export const insertGameSchema = gameSchema.omit({ id: true, createdAt: true });
export const insertMatchSchema = matchSchema.omit({ id: true });

// Utility functions for 16-point croquet scoring
export const createDefaultBalls = (): [z.infer<typeof ballSchema>, z.infer<typeof ballSchema>] => {
  return [
    { ballId: 1, currentPosition: 0, isPeggedOut: false, deadOn: [] },
    { ballId: 2, currentPosition: 0, isPeggedOut: false, deadOn: [] }
  ];
};

export const calculatePlayerScore = (balls: z.infer<typeof ballSchema>[]): number => {
  return balls.reduce((total, ball) => total + ball.currentPosition, 0);
};

export const isPlayerFinished = (balls: z.infer<typeof ballSchema>[]): boolean => {
  return balls.every(ball => ball.isPeggedOut && ball.currentPosition === 16);
};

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
export type Ball = z.infer<typeof ballSchema>;
export type Player = z.infer<typeof playerSchema>;
export type Game = z.infer<typeof gameSchema>;
export type Match = z.infer<typeof matchSchema>;
export type InsertBall = z.infer<typeof insertBallSchema>;
export type InsertPlayer = z.infer<typeof insertPlayerSchema>;
export type InsertGame = z.infer<typeof insertGameSchema>;
export type InsertMatch = z.infer<typeof insertMatchSchema>;
