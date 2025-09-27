import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Plus, Minus, Users, Map, Settings, Share2, Trash2, FileText, LogOut, History, Calendar, Moon, Sun } from "lucide-react";
import { Player, Game, Match, User, STANDARD_9_WICKET_LAYOUT, getAvailablePlayerColors, type DbMatch, type InsertMatch, createDefaultBalls, calculatePlayerScore, isPlayerFinished } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import CroquetField from "./CroquetField";
import PlayerCard from "./PlayerCard";
import GameControls from "./GameControls";
import MatchShare from "./MatchShare";
import ColorPicker from "./ColorPicker";

// Migration functions to convert old wicket-based players to new 16-point ball system
const migratePlayerToNewFormat = (player: any): Player => {
  // Check if player already has the new format
  if (player.balls && player.score !== undefined) {
    return player as Player;
  }

  // Convert old format (wicket: 1-9) to new format (balls with positions)
  const oldWicket = player.wicket || 1;
  const isOldFinished = player.isFinished || false;
  
  // Create balls based on old wicket position
  // For simplicity: distribute the old wicket progress across two balls
  const balls = createDefaultBalls();
  const totalScore = isOldFinished ? 16 : Math.min(oldWicket * 2, 16); // Approximate conversion
  
  // Distribute score between two balls
  balls[0].currentPosition = Math.min(totalScore, 8);
  balls[1].currentPosition = Math.max(0, totalScore - 8);
  
  // Mark as pegged out if originally finished
  if (isOldFinished) {
    balls[0].isPeggedOut = true;
    balls[1].isPeggedOut = true;
  }

  // Migrate deadOn from player level to first ball (simplified)
  if (player.deadOn) {
    balls[0].deadOn = player.deadOn;
  }

  return {
    id: player.id,
    name: player.name,
    color: player.color,
    balls,
    score: totalScore,
    isFinished: isOldFinished
  };
};

const migrateMatchToNewFormat = (match: Match): Match => {
  return {
    ...match,
    game: {
      ...match.game,
      players: match.game.players.map(migratePlayerToNewFormat)
    }
  };
};

export default function CroquetGame() {
  // Get user authentication info
  const { user } = useAuth();
  
  // Get theme context
  const { theme, toggleTheme } = useTheme();

  // Query for user's match history (only when authenticated)
  const { data: userMatches, isLoading: isLoadingHistory } = useQuery({
    queryKey: ['/api/users/me/matches'],
    enabled: !!user,
  });

  // Query for all matches (used for main match list)
  const { data: allMatches, isLoading: isLoadingMatches } = useQuery({
    queryKey: ['/api/matches'],
  });

  // Mutations for match operations
  const createMatchMutation = useMutation({
    mutationFn: async (matchData: InsertMatch) => {
      const response = await apiRequest('POST', '/api/matches', matchData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/matches'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users/me/matches'] });
    },
  });

  const updateMatchMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Match> }) => {
      const response = await apiRequest('PUT', `/api/matches/${id}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/matches'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users/me/matches'] });
    },
  });

  // Function to handle logout
  const handleLogout = () => {
    window.location.href = "/api/logout";
  };

  // Use API data for matches, fallback to default if no data
  const matches: Match[] = Array.isArray(allMatches) ? allMatches : [];
  
  // Default match for when no matches exist
  const defaultMatch: Match = {
    id: "default-match",
    isShared: false,
    spectatorCount: 0,
    game: {
      id: "default-game", 
      players: [],
      currentPlayerIndex: 0,
      status: "setup",
      createdAt: new Date(),
      wicketLayout: STANDARD_9_WICKET_LAYOUT
    }
  };

  // Set currentMatchId to first available match or default
  const [currentMatchId, setCurrentMatchId] = useState<string>(() => {
    return matches.length > 0 ? matches[0].id : defaultMatch.id;
  });

  // Selected player for editing (independent of whose turn it is)
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  // Update currentMatchId when matches data loads from API
  useEffect(() => {
    if (Array.isArray(allMatches) && allMatches.length > 0) {
      // If current match ID doesn't exist in loaded matches, switch to first match
      if (!allMatches.find(m => m.id === currentMatchId)) {
        setCurrentMatchId(allMatches[0].id);
      }
    } else if (!isLoadingMatches) {
      // If no matches loaded and not loading, use default
      setCurrentMatchId(defaultMatch.id);
    }
  }, [allMatches, isLoadingMatches, currentMatchId, defaultMatch.id]);

  // Auto-select first player if none selected and players exist
  useEffect(() => {
    const currentMatch = matches.find(m => m.id === currentMatchId) || defaultMatch;
    if (!selectedPlayerId && currentMatch.game.players.length > 0) {
      setSelectedPlayerId(currentMatch.game.players[0].id);
    }
  }, [selectedPlayerId, currentMatchId, matches, defaultMatch]);

  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerColor, setNewPlayerColor] = useState("#3b82f6");
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [newMatchDialogOpen, setNewMatchDialogOpen] = useState(false);
  const [newMatchPlayers, setNewMatchPlayers] = useState<Player[]>([]);

  // Get the currently selected match
  const match = matches.find(m => m.id === currentMatchId) || defaultMatch;
  
  // Loading state
  if (isLoadingMatches) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="text-lg font-medium">Loading matches...</div>
          <div className="text-sm text-muted-foreground mt-2">Please wait while we fetch your data</div>
        </div>
      </div>
    );
  }

  // Safety check - if no match exists, return early
  if (!match) {
    return <div>Loading...</div>;
  }

  // Function to open new match dialog
  const openNewMatchDialog = () => {
    setNewMatchPlayers([]);
    setNewPlayerName("");
    setNewPlayerColor("#3b82f6");
    setNewMatchDialogOpen(true);
  };

  // Function to add player to new match dialog
  const addPlayerToNewMatch = () => {
    if (newPlayerName.trim()) {
      // Check for color conflicts
      const isColorTaken = newMatchPlayers.some(p => p.color === newPlayerColor);
      const availableColors = getAvailablePlayerColors(newMatchPlayers);
      const finalColor = isColorTaken && availableColors.length > 0 ? availableColors[0] : newPlayerColor;
      
      const newPlayer: Player = {
        id: Date.now().toString(),
        name: newPlayerName.trim(),
        color: finalColor,
        wicket: 1,
        isFinished: false,
        deadOn: []
      };
      
      setNewMatchPlayers(prev => [...prev, newPlayer]);
      setNewPlayerName("");
      setNewPlayerColor("#3b82f6");
    }
  };

  // Function to remove player from new match dialog
  const removePlayerFromNewMatch = (playerId: string) => {
    setNewMatchPlayers(prev => prev.filter(p => p.id !== playerId));
  };

  // Function to create the match with players using API
  const createMatchWithPlayers = async () => {
    try {
      const newMatchData: InsertMatch = {
        isShared: false,
        spectatorCount: 0,
        game: {
          id: Date.now().toString(),
          players: [...newMatchPlayers],
          currentPlayerIndex: 0,
          status: "setup",
          createdAt: new Date(),
          wicketLayout: STANDARD_9_WICKET_LAYOUT
        }
      };

      const createdMatch = await createMatchMutation.mutateAsync(newMatchData);
      
      // Set the current match to the new one and close dialog
      setCurrentMatchId(createdMatch.id);
      setNewMatchDialogOpen(false);
      setNewMatchPlayers([]);
    } catch (error) {
      console.error('Failed to create match:', error);
      // Handle error - could show a toast or error message
    }
  };

  // Function to delete a match (temporarily disabled - would need DELETE API endpoint)
  const deleteMatch = (matchId: string) => {
    console.log('Delete match functionality would require DELETE API endpoint:', matchId);
    // TODO: Implement DELETE /api/matches/:id endpoint and mutation
    // For now, match deletion is disabled to maintain data integrity
  };

  // Function to update the current match using API
  const updateCurrentMatch = async (updates: Partial<Match>) => {
    // Check if we're trying to update the default match (which doesn't exist in DB)
    if (currentMatchId === defaultMatch.id) {
      console.error('Cannot update default match - create a new match instead');
      return;
    }

    try {
      await updateMatchMutation.mutateAsync({
        id: currentMatchId,
        updates
      });
      console.log('Match updated successfully:', currentMatchId);
    } catch (error) {
      console.error('Failed to update match:', error);
      // Handle error - could show a toast or error message
    }
  };

  // Function to generate display name for a match
  const getMatchDisplayName = (match: Match) => {
    const createdDate = new Date(match.game.createdAt);
    const dateStr = createdDate.toLocaleDateString(navigator.language, { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
    
    if (match.game.players.length === 0) {
      return `New Match - ${dateStr}`;
    }
    
    const playerNames = match.game.players.map(p => p.name).join(', ');
    return `${playerNames} - ${dateStr}`;
  };

  const addPlayer = () => {
    if (newPlayerName.trim() && match.game.status === "setup") {
      // Check for color conflicts
      const isColorTaken = match.game.players.some(p => p.color === newPlayerColor);
      const availableColors = getAvailablePlayerColors(match.game.players);
      const finalColor = isColorTaken && availableColors.length > 0 ? availableColors[0] : newPlayerColor;
      
      const newPlayer: Player = {
        id: Date.now().toString(),
        name: newPlayerName.trim(),
        color: finalColor,
        balls: createDefaultBalls(),
        score: 0,
        isFinished: false
      };
      
      updateCurrentMatch({
        game: {
          ...match.game,
          players: [...match.game.players, newPlayer]
        }
      });
      setNewPlayerName("");
      setNewPlayerColor("#3b82f6"); // Reset to default color
      console.log(`Added player: ${newPlayerName} with color: ${newPlayerColor}`);
    }
  };

  const removePlayer = (playerId: string) => {
    if (match.game.status === "setup") {
      updateCurrentMatch({
        game: {
          ...match.game,
          players: match.game.players.filter(p => p.id !== playerId),
          currentPlayerIndex: 0
        }
      });
      console.log(`Removed player: ${playerId}`);
    }
  };

  const startGame = () => {
    updateCurrentMatch({
      game: {
        ...match.game,
        status: "playing"
      }
    });
  };

  const resetGame = () => {
    updateCurrentMatch({
      game: {
        ...match.game,
        status: "setup",
        currentPlayerIndex: 0,
        players: match.game.players.map(p => ({
          ...p,
          balls: createDefaultBalls(),
          score: 0,
          isFinished: false
        }))
      }
    });
  };

  const advanceWicket = (playerId: string) => {
    updateCurrentMatch({
      game: {
        ...match.game,
        players: match.game.players.map(p => {
          if (p.id !== playerId || p.score >= 16) return p;
          
          const newScore = p.score + 1;
          const updatedBalls = [...p.balls];
          
          // Advance the first ball that hasn't reached position 8 yet, or the second ball
          if (updatedBalls[0].currentPosition < 8) {
            updatedBalls[0].currentPosition += 1;
          } else if (updatedBalls[1].currentPosition < 8) {
            updatedBalls[1].currentPosition += 1;
          }
          
          // Mark as finished if both balls have reached maximum score
          const isFinished = newScore >= 16;
          if (isFinished) {
            updatedBalls[0].isPeggedOut = true;
            updatedBalls[1].isPeggedOut = true;
          }
          
          return {
            ...p,
            balls: updatedBalls,
            score: newScore,
            isFinished
          };
        })
      }
    });
  };

  const retreatWicket = (playerId: string) => {
    updateCurrentMatch({
      game: {
        ...match.game,
        players: match.game.players.map(p => {
          if (p.id !== playerId || p.score <= 0) return p;
          
          const newScore = p.score - 1;
          const updatedBalls = [...p.balls];
          
          // Retreat the second ball first if it has progress, then first ball
          if (updatedBalls[1].currentPosition > 0) {
            updatedBalls[1].currentPosition -= 1;
          } else if (updatedBalls[0].currentPosition > 0) {
            updatedBalls[0].currentPosition -= 1;
          }
          
          // Player can't be finished if they retreat a score
          updatedBalls[0].isPeggedOut = false;
          updatedBalls[1].isPeggedOut = false;
          
          return {
            ...p,
            balls: updatedBalls,
            score: newScore,
            isFinished: false
          };
        })
      }
    });
  };

  const selectPlayer = (playerId: string) => {
    setSelectedPlayerId(playerId);
  };

  const setPlayerWicket = (playerId: string, scorePosition: number) => {
    updateCurrentMatch({
      game: {
        ...match.game,
        players: match.game.players.map(p => {
          if (p.id !== playerId) return p;
          
          const newScore = Math.min(Math.max(scorePosition, 0), 16);
          const updatedBalls = [...p.balls];
          
          // Distribute the new score across two balls
          updatedBalls[0].currentPosition = Math.min(newScore, 8);
          updatedBalls[1].currentPosition = Math.max(0, newScore - 8);
          
          // Mark as finished and pegged out if score reaches 16
          const isFinished = newScore >= 16;
          if (isFinished) {
            updatedBalls[0].isPeggedOut = true;
            updatedBalls[1].isPeggedOut = true;
          } else {
            updatedBalls[0].isPeggedOut = false;
            updatedBalls[1].isPeggedOut = false;
          }
          
          return {
            ...p,
            balls: updatedBalls,
            score: newScore,
            isFinished
          };
        })
      }
    });
  };

  const nextPlayer = () => {
    updateCurrentMatch({
      game: {
        ...match.game,
        currentPlayerIndex: (match.game.currentPlayerIndex + 1) % match.game.players.length
      }
    });
  };

  const markDead = (playerId: string, targetId: string) => {
    updateCurrentMatch({
      game: {
        ...match.game,
        players: match.game.players.map(p => {
          if (p.id !== playerId) return p;
          
          const updatedBalls = p.balls.map(ball => ({
            ...ball,
            deadOn: ball.deadOn.includes(targetId) ? ball.deadOn : [...ball.deadOn, targetId]
          }));
          
          return {
            ...p,
            balls: updatedBalls
          };
        })
      }
    });
  };

  const removeDead = (playerId: string, targetId: string) => {
    updateCurrentMatch({
      game: {
        ...match.game,
        players: match.game.players.map(p => {
          if (p.id !== playerId) return p;
          
          const updatedBalls = p.balls.map(ball => ({
            ...ball,
            deadOn: ball.deadOn.filter(id => id !== targetId)
          }));
          
          return {
            ...p,
            balls: updatedBalls
          };
        })
      }
    });
  };

  const enableSharing = () => {
    updateCurrentMatch({
      isShared: true,
      shareCode: Math.random().toString(36).substring(2, 8).toUpperCase()
    });
  };

  const disableSharing = () => {
    updateCurrentMatch({
      isShared: false,
      shareCode: undefined,
      spectatorCount: 0
    });
  };

  const currentPlayer = match.game.players[match.game.currentPlayerIndex];
  const selectedPlayer = selectedPlayerId ? match.game.players.find(p => p.id === selectedPlayerId) : null;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-4 max-w-6xl">
        {/* App Header with Profile Button */}
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-croquet-wicket mb-1">
              Croquet Scorer
            </h1>
            <p className="text-muted-foreground">
              9-Wicket Croquet Game Tracker
            </p>
          </div>
          
          {/* Profile Button */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="outline" 
                size="icon"
                className="rounded-full"
                data-testid="button-profile"
              >
                {user ? (
                  <Avatar className="h-8 w-8">
                    <AvatarImage 
                      src={user?.profileImageUrl || ""} 
                      alt={user?.firstName || "User"} 
                    />
                    <AvatarFallback>
                      {user?.firstName?.[0] || user?.email?.[0] || 'U'}
                    </AvatarFallback>
                  </Avatar>
                ) : (
                  <Settings className="h-4 w-4" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {user ? (
                <>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none" data-testid="dropdown-user-name">
                        {user?.firstName || user?.lastName 
                          ? `${user.firstName || ''} ${user.lastName || ''}`.trim()
                          : 'User'
                        }
                      </p>
                      <p className="text-xs leading-none text-muted-foreground" data-testid="dropdown-user-email">
                        {user?.email}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                </>
              ) : null}
              
              <DropdownMenuItem>
                <Settings className="mr-2 h-4 w-4" />
                <span>App Settings</span>
              </DropdownMenuItem>
              
              <DropdownMenuItem>
                <FileText className="mr-2 h-4 w-4" />
                <span>About</span>
              </DropdownMenuItem>
              
              <DropdownMenuItem onClick={toggleTheme} data-testid="theme-toggle">
                {theme === "dark" ? (
                  <Sun className="mr-2 h-4 w-4" />
                ) : (
                  <Moon className="mr-2 h-4 w-4" />
                )}
                <span>Toggle {theme === "dark" ? "Light" : "Dark"} Mode</span>
              </DropdownMenuItem>
              
              {user ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    onClick={handleLogout}
                    data-testid="dropdown-logout"
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </>
              ) : (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => window.location.href = "/api/auth/login"}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sign In</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {/* Match Management */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Matches
              </div>
              <Button
                onClick={openNewMatchDialog}
                size="sm"
                data-testid="button-create-match"
              >
                <Plus className="w-4 h-4 mr-2" />
                New Match
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {matches.map((m) => (
                <div 
                  key={m.id} 
                  className={`flex items-center gap-2 p-2 border rounded-md ${
                    m.id === currentMatchId 
                      ? 'bg-primary/10 border-primary' 
                      : 'hover-elevate cursor-pointer'
                  }`}
                  onClick={() => setCurrentMatchId(m.id)}
                  data-testid={`match-${m.id}`}
                >
                  <div className="flex items-center gap-2 flex-1">
                    <div 
                      className={`w-2 h-2 rounded-full ${
                        m.game.status === 'playing' ? 'bg-green-500' : 
                        m.game.status === 'setup' ? 'bg-yellow-500' : 'bg-gray-500'
                      }`}
                    />
                    <span className="text-sm font-medium">
                      {getMatchDisplayName(m)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      ({m.game.players.length} players)
                    </span>
                  </div>
                  {matches.length > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteMatch(m.id);
                      }}
                      className="h-6 w-6 p-0"
                      data-testid={`button-delete-${m.id}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-2 text-xs text-muted-foreground">
              Current match: <span className="font-medium">{match.id}</span> - 
              Status: <span className="font-medium capitalize">{match.game.status}</span>
              {match.isShared && <span> - Shared</span>}
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="game" className="space-y-6">
          <TabsList className={`grid w-full ${user ? 'grid-cols-5' : 'grid-cols-4'}`}>
            <TabsTrigger value="game" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Game
            </TabsTrigger>
            <TabsTrigger value="field" className="flex items-center gap-2">
              <Map className="w-4 h-4" />
              Field
            </TabsTrigger>
            {user && (
              <TabsTrigger value="history" className="flex items-center gap-2" data-testid="tab-history">
                <History className="w-4 h-4" />
                History
              </TabsTrigger>
            )}
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Settings className="w-4 h-4" />
              Settings
            </TabsTrigger>
            <TabsTrigger value="share" className="flex items-center gap-2">
              <Share2 className="w-4 h-4" />
              Share
            </TabsTrigger>
          </TabsList>

          <TabsContent value="game" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-4">
                {/* Players */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {match.game.players.map((player, index) => (
                    <PlayerCard
                      key={player.id}
                      player={player}
                      isCurrentPlayer={index === match.game.currentPlayerIndex}
                      isSelectedPlayer={selectedPlayerId === player.id}
                      allPlayers={match.game.players}
                      onAdvanceWicket={() => advanceWicket(player.id)}
                      onRetreatWicket={() => retreatWicket(player.id)}
                      onSelectPlayer={() => selectPlayer(player.id)}
                      onMarkDead={(targetId) => markDead(player.id, targetId)}
                      onRemoveDead={(targetId) => removeDead(player.id, targetId)}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <GameControls
                  gameStatus={match.game.status}
                  currentPlayerName={currentPlayer?.name || ""}
                  playerCount={match.game.players.length}
                  spectatorCount={match.spectatorCount}
                  onStartGame={startGame}
                  onResetGame={resetGame}
                  onShareMatch={() => setShareDialogOpen(true)}
                  onNextPlayer={nextPlayer}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="field" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>9-Wicket Croquet Field</CardTitle>
              </CardHeader>
              <CardContent>
                <CroquetField
                  players={match.game.players}
                  wicketLayout={match.game.wicketLayout}
                  onWicketClick={(wicketNumber) => {
                    if (selectedPlayer && match.game.status === "playing" && wicketNumber > selectedPlayer.wicket) {
                      setPlayerWicket(selectedPlayer.id, wicketNumber);
                      console.log(`Advanced ${selectedPlayer.name} to wicket ${wicketNumber}`);
                    }
                  }}
                  isInteractive={match.game.status === "playing"}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="settings" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Current Match Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Match Info */}
                <div className="space-y-2">
                  <div className="text-sm font-medium">Match Information</div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Status:</span>
                      <span className="ml-2 font-medium capitalize">{match.game.status}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Players:</span>
                      <span className="ml-2 font-medium">{match.game.players.length}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Created:</span>
                      <span className="ml-2 font-medium">
                        {new Date(match.game.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Shared:</span>
                      <span className="ml-2 font-medium">{match.isShared ? 'Yes' : 'No'}</span>
                    </div>
                  </div>
                </div>

                {/* Add Player to Current Match (only in setup) */}
                {match.game.status === "setup" && (
                  <div className="space-y-3">
                    <div className="text-sm font-medium">Add Player to This Match</div>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter player name"
                        value={newPlayerName}
                        onChange={(e) => setNewPlayerName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && addPlayer()}
                        className="flex-1"
                        data-testid="input-player-name"
                      />
                      <ColorPicker
                        value={newPlayerColor}
                        onChange={setNewPlayerColor}
                      />
                      <Button 
                        onClick={addPlayer}
                        disabled={!newPlayerName.trim()}
                        data-testid="button-add-player"
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Add players to the current match while it's in setup mode
                    </div>
                  </div>
                )}

                {/* Current Players */}
                <div className="space-y-2">
                  <div className="text-sm font-medium">Players in This Match</div>
                  {match.game.players.length === 0 ? (
                    <div className="text-sm text-muted-foreground p-2 border rounded">
                      No players in this match yet
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {match.game.players.map((player) => (
                        <div key={player.id} className="flex items-center justify-between p-2 border rounded">
                          <div className="flex items-center gap-2">
                            <div
                              className="w-4 h-4 rounded-full border border-input"
                              style={{ backgroundColor: player.color }}
                              data-testid={`player-color-${player.id}`}
                            />
                            <span>{player.name}</span>
                            <span className="text-xs text-muted-foreground">
                              (Wicket {player.wicket})
                            </span>
                          </div>
                          {match.game.status === "setup" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => removePlayer(player.id)}
                              data-testid={`button-remove-${player.id}`}
                            >
                              <Minus className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Authentication Section */}
                <div className="space-y-2 border-t pt-4">
                  <div className="text-sm font-medium">Account</div>
                  {user ? (
                    <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <Avatar className="w-8 h-8">
                          <AvatarImage 
                            src={user.profileImageUrl || ""} 
                            alt={user.firstName || "User"} 
                            style={{ objectFit: 'cover' }}
                          />
                          <AvatarFallback className="text-xs">
                            {user.firstName?.[0] || user.email?.[0] || 'U'}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="text-sm font-medium">
                            {user.firstName || user.lastName 
                              ? `${user.firstName || ''} ${user.lastName || ''}`.trim()
                              : user.email || 'User'
                            }
                          </div>
                          <div className="text-xs text-muted-foreground">Signed in</div>
                        </div>
                      </div>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={handleLogout}
                        data-testid="button-logout-settings"
                      >
                        <LogOut className="w-3 h-3 mr-1" />
                        Sign Out
                      </Button>
                    </div>
                  ) : (
                    <div className="p-3 bg-muted/50 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-medium">Not signed in</div>
                          <div className="text-xs text-muted-foreground">
                            Sign in to save your progress and access additional features
                          </div>
                        </div>
                        <Button 
                          variant="default" 
                          size="sm"
                          onClick={() => window.location.href = "/api/login"}
                          data-testid="button-login-settings"
                        >
                          Sign In
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="share" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Match Sharing</CardTitle>
              </CardHeader>
              <CardContent>
                <Button 
                  onClick={() => setShareDialogOpen(true)}
                  className="w-full"
                  data-testid="button-open-share"
                >
                  <Share2 className="w-4 h-4 mr-2" />
                  Share This Match
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {user && (
            <TabsContent value="history" className="space-y-6" data-testid="content-history">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <History className="w-5 h-5" />
                    Match History
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {isLoadingHistory ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="text-center">
                        <div className="text-sm text-muted-foreground">Loading your match history...</div>
                      </div>
                    </div>
                  ) : Array.isArray(userMatches) && userMatches.length > 0 ? (
                    <div className="space-y-3">
                      {userMatches.map((dbMatch: DbMatch) => {
                        const gameState = dbMatch.gameState as Game;
                        const players = gameState.players;
                        const winner = players.find(p => p.isFinished);
                        const statusColor = dbMatch.status === 'finished' ? 'text-green-600' : 
                                          dbMatch.status === 'playing' ? 'text-blue-600' : 'text-yellow-600';

                        return (
                          <div 
                            key={dbMatch.id} 
                            className="p-4 border rounded-lg hover-elevate cursor-pointer"
                            onClick={() => setCurrentMatchId(dbMatch.id)}
                            data-testid={`history-match-${dbMatch.id}`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <Calendar className="w-4 h-4 text-muted-foreground" />
                                  <span className="text-sm text-muted-foreground">
                                    {dbMatch.createdAt ? new Date(dbMatch.createdAt).toLocaleDateString() : 'Unknown date'} at {dbMatch.createdAt ? new Date(dbMatch.createdAt).toLocaleTimeString() : 'Unknown time'}
                                  </span>
                                  <span className={`text-xs font-medium capitalize ${statusColor}`}>
                                    {dbMatch.status}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="font-medium">Players:</span>
                                  <div className="flex gap-1">
                                    {players.map((player, index) => (
                                      <span 
                                        key={player.id}
                                        className="text-sm"
                                        style={{ color: player.color }}
                                      >
                                        {player.name}{index < players.length - 1 ? ',' : ''}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                                {winner && (
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm text-muted-foreground">Winner:</span>
                                    <span 
                                      className="text-sm font-medium"
                                      style={{ color: winner.color }}
                                    >
                                      {winner.name}
                                    </span>
                                  </div>
                                )}
                              </div>
                              <div className="text-right">
                                <div className="text-xs text-muted-foreground">
                                  {players.length} players
                                </div>
                                {dbMatch.isShared && (
                                  <div className="text-xs text-blue-600">Shared</div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <History className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                      <div className="text-sm text-muted-foreground mb-2">No match history yet</div>
                      <div className="text-xs text-muted-foreground">
                        Play some matches to see your history here
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>

        <MatchShare
          isOpen={shareDialogOpen}
          onClose={() => setShareDialogOpen(false)}
          shareCode={match.shareCode}
          spectatorCount={match.spectatorCount}
          onGenerateShareCode={enableSharing}
          onDisableSharing={disableSharing}
        />

        {/* New Match Setup Dialog */}
        <Dialog open={newMatchDialogOpen} onOpenChange={setNewMatchDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create New Match</DialogTitle>
              <DialogDescription>
                Add players to your new croquet match. You can add more players later.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              {/* Add Player Section */}
              <div className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    placeholder="Enter player name"
                    value={newPlayerName}
                    onChange={(e) => setNewPlayerName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addPlayerToNewMatch()}
                    className="flex-1"
                    data-testid="input-new-match-player-name"
                  />
                  <ColorPicker
                    value={newPlayerColor}
                    onChange={setNewPlayerColor}
                  />
                  <Button 
                    onClick={addPlayerToNewMatch}
                    disabled={!newPlayerName.trim()}
                    data-testid="button-add-new-match-player"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                <div className="text-xs text-muted-foreground">
                  Choose a name and color for each player
                </div>
              </div>

              {/* Player List */}
              {newMatchPlayers.length > 0 && (
                <div className="space-y-2">
                  <div className="text-sm font-medium">Players ({newMatchPlayers.length})</div>
                  <div className="space-y-2">
                    {newMatchPlayers.map((player) => (
                      <div key={player.id} className="flex items-center justify-between p-2 border rounded">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-4 h-4 rounded-full border border-input"
                            style={{ backgroundColor: player.color }}
                            data-testid={`new-match-player-color-${player.id}`}
                          />
                          <span>{player.name}</span>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => removePlayerFromNewMatch(player.id)}
                          data-testid={`button-remove-new-match-${player.id}`}
                        >
                          <Minus className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setNewMatchDialogOpen(false)}
                  className="flex-1"
                  data-testid="button-cancel-new-match"
                >
                  Cancel
                </Button>
                <Button
                  onClick={createMatchWithPlayers}
                  className="flex-1"
                  data-testid="button-create-new-match"
                >
                  Create Match
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}