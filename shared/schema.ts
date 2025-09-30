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
  isDeleted: boolean("is_deleted").default(false), // Soft delete for persistent history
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

// 6-wicket croquet layout
// Field dimensions: 84 feet wide × 105 feet tall (boundary)
// Visible area: 94 feet wide × 115 feet tall (with 5-foot margins for visibility)
// Center stake with 6 wickets arranged around the perimeter
const STANDARD_6_WICKET_LAYOUT = [
  // Corner wickets - 21 feet from each corner
  { wicket: 1, x: 25, y: 20, type: "wicket" as const }, // Bottom left: 21 from left, 21 from bottom
  { wicket: 2, x: 75, y: 20, type: "wicket" as const }, // Bottom right: 21 from right, 21 from bottom
  { wicket: 3, x: 75, y: 80, type: "wicket" as const }, // Top right: 21 from right, 21 from top
  { wicket: 4, x: 25, y: 80, type: "wicket" as const }, // Top left: 21 from left, 21 from top
  
  // Centered wickets
  { wicket: 5, x: 50, y: 30, type: "wicket" as const }, // Bottom center: 31.5 from bottom, centered horizontally
  { wicket: 6, x: 50, y: 70, type: "wicket" as const }, // Top center: 31.5 from top, centered horizontally
  
  // Center stake
  { wicket: 0, x: 50, y: 50, type: "stake" as const }, // Center stake
];

// Croquet Game Data Model

// Ball entity - tracks individual ball progress through course
export const ballSchema = z.object({
  id: z.string(),
  playerId: z.string(), // Which player controls this ball
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color"), // Ball color (hex code)
  colorName: z.string(), // Display name: "Blue", "Red", "Black", "Yellow"
  wicket: z.number().min(1).max(9), // Current wicket position (1-9 for 9-wicket, 1-6 for 6-wicket)
  isFinished: z.boolean().default(false), // Has completed all wickets
  deadOn: z.array(z.string()).default([]), // Array of ball IDs this ball is dead on
  // Optional precise positioning on field (percentage coordinates)
  x: z.number().min(0).max(100).optional(), // X position on field (0-100%)
  y: z.number().min(0).max(100).optional(), // Y position on field (0-100%)
});

// Team entity for doubles mode
export const teamSchema = z.object({
  id: z.string(),
  name: z.string(), // "Team A", "Team B"
  playerIds: z.array(z.string()).length(2), // Two players per team in doubles
  ballIds: z.array(z.string()).length(2), // Two balls per team in doubles
  isFinished: z.boolean().default(false), // Both balls completed course
});

// Player entity - human participants
export const playerSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "Player name is required"),
  teamId: z.string().optional(), // Only used in doubles mode
  ballIds: z.array(z.string()), // 1 ball in doubles, 2 balls in singles
});

// Game modes
export const gameModeSchema = z.enum(["singles", "doubles"]);

// Field types
export const fieldTypeSchema = z.enum(["9-wicket", "6-wicket"]);

// Base game schema without validation constraints
const baseGameSchema = z.object({
  id: z.string(),
  mode: gameModeSchema, // "singles" or "doubles"
  fieldType: fieldTypeSchema.default("9-wicket"), // "9-wicket" or "6-wicket"
  players: z.array(playerSchema),
  balls: z.array(ballSchema),
  teams: z.array(teamSchema).optional(), // Only used in doubles mode
  currentBallIndex: z.number().min(0), // Which ball's turn it is
  turnOrder: z.array(z.string()), // Ball IDs in turn order
  status: z.enum(["setup", "playing", "finished"]).default("setup"),
  createdAt: z.date().default(() => new Date()),
  wicketLayout: z.array(z.object({
    wicket: z.number(),
    x: z.number(), // Position on field map (percentage)
    y: z.number(), // Position on field map (percentage)
    type: z.enum(["wicket", "stake"]).default("wicket"),
  })).default(STANDARD_9_WICKET_LAYOUT),
  // Field dimensions for proper aspect ratio rendering
  fieldDimensions: z.object({
    width: z.number(), // Total visible width (including margins)
    height: z.number(), // Total visible height (including margins)
    boundaryWidth: z.number(), // Playing area width
    boundaryHeight: z.number(), // Playing area height
  }).default({ width: 100, height: 100, boundaryWidth: 100, boundaryHeight: 100 }),
  // Winner metadata for finished games
  winnerId: z.string().optional(), // ID of winning player or team
  winnerName: z.string().optional(), // Display name of winner
  winnerType: z.enum(["player", "team"]).optional(), // Type of winner
  finishedAt: z.date().optional(), // When the game finished
});

// Game schema with comprehensive validation constraints
export const gameSchema = baseGameSchema.superRefine((game, ctx) => {
  const playerIds = new Set(game.players.map(p => p.id));
  const ballIds = new Set(game.balls.map(b => b.id));
  const teamIds = game.teams ? new Set(game.teams.map(t => t.id)) : new Set();
  
  // Validate mode-specific constraints
  if (game.mode === "singles") {
    // Must have exactly 2 players
    if (game.players.length !== 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Singles mode requires exactly 2 players"
      });
    }
    // Must have exactly 4 balls (2 per player)
    if (game.balls.length !== 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Singles mode requires exactly 4 balls"
      });
    }
    // Each player must have exactly 2 balls
    for (const player of game.players) {
      if (player.ballIds.length !== 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Player ${player.name} must control exactly 2 balls in singles mode`
        });
      }
    }
    // No teams in singles mode
    if (game.teams && game.teams.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Singles mode cannot have teams"
      });
    }
    // Players should not have teamId in singles
    for (const player of game.players) {
      if (player.teamId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Player ${player.name} cannot have teamId in singles mode`
        });
      }
    }
  }
  
  if (game.mode === "doubles") {
    // Must have exactly 4 players
    if (game.players.length !== 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Doubles mode requires exactly 4 players"
      });
    }
    // Must have exactly 4 balls (1 per player)
    if (game.balls.length !== 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Doubles mode requires exactly 4 balls"
      });
    }
    // Must have exactly 2 teams
    if (!game.teams || game.teams.length !== 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Doubles mode requires exactly 2 teams"
      });
    }
    // Each player must have exactly 1 ball and a teamId
    for (const player of game.players) {
      if (player.ballIds.length !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Player ${player.name} must control exactly 1 ball in doubles mode`
        });
      }
      if (!player.teamId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Player ${player.name} must have a teamId in doubles mode`
        });
      }
    }
    // Each team must have exactly 2 players and 2 balls with no duplicates
    if (game.teams) {
      for (const team of game.teams) {
        if (team.playerIds.length !== 2 || team.ballIds.length !== 2) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Team ${team.name} must have exactly 2 players and 2 balls`
          });
        }
        
        // Check for duplicate player IDs in team
        const uniquePlayerIds = new Set(team.playerIds);
        if (uniquePlayerIds.size !== team.playerIds.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Team ${team.name} has duplicate player IDs`
          });
        }
        
        // Check for duplicate ball IDs in team
        const uniqueBallIds = new Set(team.ballIds);
        if (uniqueBallIds.size !== team.ballIds.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Team ${team.name} has duplicate ball IDs`
          });
        }
        
        // Verify team ballIds exactly matches union of team players' ballIds
        const teamPlayerBalls = new Set<string>();
        for (const playerId of team.playerIds) {
          const player = game.players.find(p => p.id === playerId);
          if (player) {
            for (const ballId of player.ballIds) {
              teamPlayerBalls.add(ballId);
            }
          }
        }
        
        // Team ballIds must exactly match what the team's players own
        if (teamPlayerBalls.size !== team.ballIds.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Team ${team.name} ballIds count doesn't match players' balls`
          });
        }
        
        for (const ballId of team.ballIds) {
          if (!teamPlayerBalls.has(ballId)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Team ${team.name} lists ball ${ballId} not owned by team players`
            });
          }
        }
        
        for (const ballId of Array.from(teamPlayerBalls)) {
          if (!team.ballIds.includes(ballId)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Team ${team.name} missing ball ${ballId} owned by team players`
            });
          }
        }
      }
    }
  }
  
  // Validate referential integrity
  // All ball.playerId must reference existing players
  for (const ball of game.balls) {
    if (!playerIds.has(ball.playerId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Ball ${ball.id} references non-existent player ${ball.playerId}`
      });
    }
  }
  
  // All player.ballIds must reference existing balls
  for (const player of game.players) {
    for (const ballId of player.ballIds) {
      if (!ballIds.has(ballId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Player ${player.name} references non-existent ball ${ballId}`
        });
      }
    }
    // If player has teamId, team must exist
    if (player.teamId && !teamIds.has(player.teamId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Player ${player.name} references non-existent team ${player.teamId}`
      });
    }
  }
  
  // Team referential integrity
  if (game.teams) {
    for (const team of game.teams) {
      // All team.playerIds must reference existing players
      for (const playerId of team.playerIds) {
        if (!playerIds.has(playerId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Team ${team.name} references non-existent player ${playerId}`
          });
        }
      }
      // All team.ballIds must reference existing balls
      for (const ballId of team.ballIds) {
        if (!ballIds.has(ballId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Team ${team.name} references non-existent ball ${ballId}`
          });
        }
      }
    }
  }
  
  // Turn order must be a proper permutation of all ball IDs
  const turnOrderSet = new Set(game.turnOrder);
  if (turnOrderSet.size !== game.turnOrder.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Turn order contains duplicate ball IDs"
    });
  }
  
  // Turn order must contain valid ball IDs
  for (const ballId of game.turnOrder) {
    if (!ballIds.has(ballId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Turn order references non-existent ball ${ballId}`
      });
    }
  }
  
  // Turn order must include all balls exactly once
  if (game.turnOrder.length !== game.balls.length || turnOrderSet.size !== ballIds.size) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Turn order must include all balls exactly once"
    });
  }
  
  // Check if turnOrder contains all ballIds (convert Set to Array for iteration)
  for (const ballId of Array.from(ballIds)) {
    if (!turnOrderSet.has(ballId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Ball ${ballId} is missing from turn order`
      });
    }
  }
  
  // Validate ownership consistency: ball.playerId must match player.ballIds
  for (const ball of game.balls) {
    const owningPlayer = game.players.find(p => p.id === ball.playerId);
    if (owningPlayer && !owningPlayer.ballIds.includes(ball.id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Ball ${ball.id} claims owner ${ball.playerId} but player doesn't list this ball`
      });
    }
  }
  
  // Validate reverse ownership: player.ballIds must reference balls that claim them
  for (const player of game.players) {
    for (const ballId of player.ballIds) {
      const ball = game.balls.find(b => b.id === ballId);
      if (ball && ball.playerId !== player.id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Player ${player.name} lists ball ${ballId} but ball claims different owner`
        });
      }
    }
  }
  
  // Validate team cross-consistency in doubles mode
  if (game.mode === "doubles" && game.teams) {
    for (const team of game.teams) {
      // All players in team.playerIds must reference this team
      for (const playerId of team.playerIds) {
        const player = game.players.find(p => p.id === playerId);
        if (player && player.teamId !== team.id) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Team ${team.name} lists player ${playerId} but player references different team`
          });
        }
      }
      
      // All balls in team.ballIds must belong to team members
      for (const ballId of team.ballIds) {
        const ball = game.balls.find(b => b.id === ballId);
        if (ball) {
          const ballOwner = game.players.find(p => p.id === ball.playerId);
          if (!ballOwner || ballOwner.teamId !== team.id) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Team ${team.name} lists ball ${ballId} but ball owner is not on this team`
            });
          }
        }
      }
    }
    
    // Validate reverse team consistency: players with teamId must be listed by that team
    for (const player of game.players) {
      if (player.teamId) {
        const team = game.teams.find(t => t.id === player.teamId);
        if (team && !team.playerIds.includes(player.id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Player ${player.name} references team ${player.teamId} but team doesn't list this player`
          });
        }
      }
    }
  }
  
  // Validate currentBallIndex is within valid bounds
  if (game.currentBallIndex < 0 || game.currentBallIndex >= game.turnOrder.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `currentBallIndex ${game.currentBallIndex} is out of bounds for turnOrder length ${game.turnOrder.length}`
    });
  }
  
  // Ball deadness references must be valid ball IDs
  for (const ball of game.balls) {
    for (const deadBallId of ball.deadOn) {
      if (!ballIds.has(deadBallId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Ball ${ball.id} is dead on non-existent ball ${deadBallId}`
        });
      }
    }
  }
});

export const matchSchema = z.object({
  id: z.string(),
  game: gameSchema,
  isShared: z.boolean().default(false),
  shareCode: z.string().optional(),
  spectatorCount: z.number().default(0),
  ownerId: z.string().nullable().optional(),
});

// Insert schemas
export const insertPlayerSchema = playerSchema.omit({ id: true });
export const insertGameSchema = baseGameSchema.omit({ id: true, createdAt: true });
export const insertMatchSchema = matchSchema.omit({ id: true });

// Export the layout constants for use in components
export { STANDARD_9_WICKET_LAYOUT, STANDARD_6_WICKET_LAYOUT };

// Field configuration presets
export const FIELD_CONFIGS = {
  "9-wicket": {
    layout: STANDARD_9_WICKET_LAYOUT,
    dimensions: {
      width: 84, // Standard 9-wicket court: 84 feet wide
      height: 105, // Standard 9-wicket court: 105 feet long
      boundaryWidth: 84,
      boundaryHeight: 105,
    },
    maxWicket: 9,
  },
  "6-wicket": {
    layout: STANDARD_6_WICKET_LAYOUT,
    dimensions: {
      width: 94, // 84 + 10 feet margin (5 on each side)
      height: 115, // 105 + 10 feet margin (5 on each side)
      boundaryWidth: 84,
      boundaryHeight: 105,
    },
    maxWicket: 6,
  },
} as const;

// Traditional croquet ball colors and their hex values
export const CROQUET_BALL_COLORS = {
  Blue: "#0066cc",
  Red: "#dc2626", 
  Black: "#1f2937",
  Yellow: "#eab308"
} as const;

// Team color preference options for 2-player games
export const TEAM_COLOR_PREFERENCES = {
  STANDARD: "standard", // Player 1: Blue/Black, Player 2: Red/Yellow
  ALTERNATE: "alternate" // Player 1: Red/Yellow, Player 2: Blue/Black
} as const;

export type TeamColorPreference = typeof TEAM_COLOR_PREFERENCES[keyof typeof TEAM_COLOR_PREFERENCES];

// Standard croquet ball configurations
export const SINGLES_BALL_SETUP = [
  { colorName: "Blue", color: CROQUET_BALL_COLORS.Blue },
  { colorName: "Black", color: CROQUET_BALL_COLORS.Black },
  { colorName: "Red", color: CROQUET_BALL_COLORS.Red },
  { colorName: "Yellow", color: CROQUET_BALL_COLORS.Yellow }
] as const;

// Alternate ball setup for team color preference
export const SINGLES_BALL_SETUP_ALTERNATE = [
  { colorName: "Red", color: CROQUET_BALL_COLORS.Red },
  { colorName: "Yellow", color: CROQUET_BALL_COLORS.Yellow },
  { colorName: "Blue", color: CROQUET_BALL_COLORS.Blue },
  { colorName: "Black", color: CROQUET_BALL_COLORS.Black }
] as const;

export const DOUBLES_BALL_SETUP = [
  { colorName: "Blue", color: CROQUET_BALL_COLORS.Blue },
  { colorName: "Red", color: CROQUET_BALL_COLORS.Red },
  { colorName: "Black", color: CROQUET_BALL_COLORS.Black },
  { colorName: "Yellow", color: CROQUET_BALL_COLORS.Yellow }
] as const;

// Legacy utility function for backward compatibility (returns hex strings)
export const getAvailablePlayerColors = (existingPlayers: Player[]): string[] => {
  // For backward compatibility, return traditional colors as hex strings
  const defaultColors = [
    "#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6", 
    "#ec4899", "#06b6d4", "#f97316", "#6b7280", "#84cc16"
  ];
  
  // Filter out colors already used by existing players
  const usedColors = new Set<string>();
  
  for (const player of existingPlayers) {
    // Handle both old and new schema formats
    if ('color' in player && typeof player.color === 'string') {
      // Old schema - player has direct color property
      usedColors.add(player.color);
    }
  }
  
  // Return colors not already in use
  return defaultColors.filter(color => !usedColors.has(color));
};

// Utility function to get available ball colors (not used by existing balls)
export const getAvailableBallColors = (existingBalls: Ball[]): typeof SINGLES_BALL_SETUP[number][] => {
  const usedColors = new Set(existingBalls.map(b => b.color));
  return SINGLES_BALL_SETUP.filter(ballColor => !usedColors.has(ballColor.color));
};

// Utility function to get ball setup based on team color preference
export const getBallSetupForPreference = (preference: TeamColorPreference) => {
  return preference === TEAM_COLOR_PREFERENCES.ALTERNATE 
    ? SINGLES_BALL_SETUP_ALTERNATE 
    : SINGLES_BALL_SETUP;
};

// Types
export type Ball = z.infer<typeof ballSchema>;
export type Team = z.infer<typeof teamSchema>;
export type Player = z.infer<typeof playerSchema>;
export type GameMode = z.infer<typeof gameModeSchema>;
export type FieldType = z.infer<typeof fieldTypeSchema>;
export type Game = z.infer<typeof gameSchema>;
export type Match = z.infer<typeof matchSchema>;
export type InsertPlayer = z.infer<typeof insertPlayerSchema>;
export type InsertGame = z.infer<typeof insertGameSchema>;
export type InsertMatch = z.infer<typeof insertMatchSchema>;
export type WicketPosition = Game['wicketLayout'][number];
export type FieldDimensions = Game['fieldDimensions'];
