import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Plus, Minus, Users, Map, Settings, Share2, Trash2, FileText, LogOut, History, Calendar, Moon, Sun, UserPlus, Crown } from "lucide-react";
import { Ball, Team, Player, Game, Match, User, GameMode, STANDARD_9_WICKET_LAYOUT, type DbMatch, type InsertMatch } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";

// API request types
interface CreateMatchRequest {
  mode: GameMode;
  playerNames: string[];
  teamNames?: string[];
  isShared?: boolean;
  spectatorCount?: number;
}
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import CroquetField from "./CroquetField";
import PlayerCard from "./PlayerCard";
import GameControls from "./GameControls";
import MatchShare from "./MatchShare";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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
    mutationFn: async (matchData: CreateMatchRequest) => {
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

  const deleteMatchMutation = useMutation({
    mutationFn: async (matchId: string) => {
      const response = await apiRequest('DELETE', `/api/matches/${matchId}`);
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
      mode: "singles",
      players: [],
      balls: [],
      turnOrder: [],
      currentBallIndex: 0,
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
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [newMatchDialogOpen, setNewMatchDialogOpen] = useState(false);
  
  // New match setup state
  const [gameMode, setGameMode] = useState<GameMode>("singles");
  const [singlesPlayers, setSinglesPlayers] = useState<[string, string]>(["", ""]);
  const [doublesPlayers, setDoublesPlayers] = useState<[string, string, string, string]>(["", "", "", ""]);
  const [teamNames, setTeamNames] = useState<[string, string]>(["Team A", "Team B"]);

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
    // Reset all new match state
    setGameMode("singles");
    setSinglesPlayers(["", ""]);
    setDoublesPlayers(["", "", "", ""]);
    setTeamNames(["Team A", "Team B"]);
    setNewPlayerName("");
    setNewMatchDialogOpen(true);
  };

  // Function to handle player name input for singles mode
  const updateSinglesPlayer = (index: 0 | 1, value: string) => {
    setSinglesPlayers(prev => {
      const updated = [...prev] as [string, string];
      updated[index] = value;
      return updated;
    });
  };

  // Function to handle player name input for doubles mode
  const updateDoublesPlayer = (index: 0 | 1 | 2 | 3, value: string) => {
    setDoublesPlayers(prev => {
      const updated = [...prev] as [string, string, string, string];
      updated[index] = value;
      return updated;
    });
  };

  // Function to handle team name input for doubles mode
  const updateTeamName = (index: 0 | 1, value: string) => {
    setTeamNames(prev => {
      const updated = [...prev] as [string, string];
      updated[index] = value;
      return updated;
    });
  };

  // Function to reset new match dialog
  const resetNewMatchDialog = () => {
    setGameMode("singles");
    setSinglesPlayers(["", ""]);
    setDoublesPlayers(["", "", "", ""]);
    setTeamNames(["Team A", "Team B"]);
    setNewPlayerName("");
    setNewMatchDialogOpen(false);
  };

  // Function to create the match with players using API
  const createMatchWithPlayers = async () => {
    try {
      // Validate input based on game mode
      if (gameMode === "singles") {
        const [player1, player2] = singlesPlayers;
        if (!player1.trim() || !player2.trim()) {
          console.error('Both player names are required for Singles mode');
          return;
        }
        
        const newMatchData: CreateMatchRequest = {
          isShared: false,
          spectatorCount: 0,
          mode: gameMode,
          playerNames: [player1.trim(), player2.trim()]
        };
        
        const createdMatch = await createMatchMutation.mutateAsync(newMatchData);
        setCurrentMatchId(createdMatch.id);
        resetNewMatchDialog();
      } else {
        // Doubles mode
        const [player1, player2, player3, player4] = doublesPlayers;
        if (!player1.trim() || !player2.trim() || !player3.trim() || !player4.trim()) {
          console.error('All four player names are required for Doubles mode');
          return;
        }
        
        const newMatchData: CreateMatchRequest = {
          isShared: false,
          spectatorCount: 0,
          mode: gameMode,
          playerNames: [player1.trim(), player2.trim(), player3.trim(), player4.trim()],
          teamNames: [teamNames[0].trim(), teamNames[1].trim()]
        };
        
        const createdMatch = await createMatchMutation.mutateAsync(newMatchData);
        setCurrentMatchId(createdMatch.id);
        resetNewMatchDialog();
      }
    } catch (error) {
      console.error('Failed to create match:', error);
      // Handle error - could show a toast or error message
    }
  };

  // Function to delete a match
  const deleteMatch = async (matchId: string) => {
    try {
      // Don't allow deleting the current match if it's the one being viewed
      if (matchId === currentMatchId) {
        // Switch to default match before deleting
        setCurrentMatchId(defaultMatch.id);
      }
      
      await deleteMatchMutation.mutateAsync(matchId);
      console.log('Match deleted successfully:', matchId);
    } catch (error) {
      console.error('Failed to delete match:', error);
    }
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

  // Note: Individual player addition/removal removed
  // Players are now managed through game mode creation with proper ball assignments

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
        currentBallIndex: 0,
        balls: match.game.balls?.map(ball => ({
          ...ball,
          wicket: 1,
          isFinished: false,
          deadOn: []
        })) || [],
        players: match.game.players.map(p => ({
          ...p,
          wicket: 1,
          isFinished: false,
          deadOn: []
        }))
      }
    });
  };

  // Check winning conditions for the current game mode
  const checkWinningConditions = (updatedGame: typeof match.game) => {
    if (updatedGame.mode === "singles") {
      // In singles mode, a player wins when both their balls complete all wickets
      for (const player of updatedGame.players) {
        const playerBalls = updatedGame.balls?.filter(ball => player.ballIds.includes(ball.id)) || [];
        const allBallsFinished = playerBalls.length === 2 && playerBalls.every(ball => ball.isFinished);
        if (allBallsFinished) {
          return { winnerId: player.id, winnerName: player.name, winnerType: 'player' as const };
        }
      }
    } else if (updatedGame.mode === "doubles") {
      // In doubles mode, a team wins when both players on the team complete their wickets
      if (updatedGame.teams) {
        for (const team of updatedGame.teams) {
          const teamPlayers = updatedGame.players.filter(player => player.teamId === team.id);
          const allTeamPlayersFinished = teamPlayers.length === 2 && teamPlayers.every(player => {
            const playerBalls = updatedGame.balls?.filter(ball => player.ballIds.includes(ball.id)) || [];
            return playerBalls.length === 1 && playerBalls[0].isFinished;
          });
          if (allTeamPlayersFinished) {
            return { winnerId: team.id, winnerName: team.name, winnerType: 'team' as const };
          }
        }
      }
    }
    return null;
  };

  const advanceBallWicket = (ballId: string) => {
    // Block actions if game is finished
    if (match.game.status === "finished") return;
    
    const updatedGame = {
      ...match.game,
      balls: match.game.balls?.map(ball => 
        ball.id === ballId 
          ? { 
              ...ball, 
              wicket: ball.wicket < 9 ? ball.wicket + 1 : ball.wicket,
              isFinished: ball.wicket >= 8 // Mark finished when advancing to wicket 9
            }
          : ball
      ) || []
    };
    
    // Check for winning conditions
    const winner = checkWinningConditions(updatedGame);
    if (winner) {
      updatedGame.status = "finished";
      updatedGame.winnerId = winner.winnerId;
      updatedGame.winnerName = winner.winnerName;
      updatedGame.winnerType = winner.winnerType;
      updatedGame.finishedAt = new Date();
    }
    
    updateCurrentMatch({ game: updatedGame });
  };

  const retreatBallWicket = (ballId: string) => {
    // Block actions if game is finished
    if (match.game.status === "finished") return;
    
    const updatedGame = {
      ...match.game,
      balls: match.game.balls?.map(ball => 
        ball.id === ballId 
          ? { 
              ...ball, 
              wicket: ball.wicket > 1 ? ball.wicket - 1 : ball.wicket,
              isFinished: false // Ball can't be finished if it retreats a wicket
            }
          : ball
      ) || [],
      status: "playing" as const // Reset game status if ball retreats
    };
    
    updateCurrentMatch({ game: updatedGame });
  };

  const selectPlayer = (playerId: string) => {
    setSelectedPlayerId(playerId);
  };

  const setBallWicket = (ballId: string, wicketNumber: number) => {
    // Block actions if game is finished
    if (match.game.status === "finished") return;
    
    const updatedGame = {
      ...match.game,
      balls: match.game.balls?.map(ball => 
        ball.id === ballId 
          ? { 
              ...ball, 
              wicket: wicketNumber,
              isFinished: wicketNumber >= 9
            }
          : ball
      ) || []
    };
    
    // Check for winning conditions
    const winner = checkWinningConditions(updatedGame);
    if (winner) {
      updatedGame.status = "finished";
      updatedGame.winnerId = winner.winnerId;
      updatedGame.winnerName = winner.winnerName;
      updatedGame.winnerType = winner.winnerType;
      updatedGame.finishedAt = new Date();
    }
    
    updateCurrentMatch({ game: updatedGame });
  };

  const nextBall = () => {
    // Block turn advancement if game is finished
    if (match.game.status === "finished") return;
    
    updateCurrentMatch({
      game: {
        ...match.game,
        currentBallIndex: (match.game.currentBallIndex + 1) % match.game.turnOrder.length
      }
    });
  };

  const markBallDead = (ballId: string, targetBallId: string) => {
    // Block actions if game is finished
    if (match.game.status === "finished") return;
    
    updateCurrentMatch({
      game: {
        ...match.game,
        balls: match.game.balls?.map(ball =>
          ball.id === ballId
            ? { ...ball, deadOn: [...ball.deadOn, targetBallId] }
            : ball
        ) || []
      }
    });
  };

  const removeBallDead = (ballId: string, targetBallId: string) => {
    // Block actions if game is finished
    if (match.game.status === "finished") return;
    
    updateCurrentMatch({
      game: {
        ...match.game,
        balls: match.game.balls?.map(ball =>
          ball.id === ballId
            ? { ...ball, deadOn: ball.deadOn.filter(id => id !== targetBallId) }
            : ball
        ) || []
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

  // Ball-based turn logic with null checking
  const currentBallId = match?.game?.turnOrder?.[match.game.currentBallIndex];
  const currentBall = currentBallId ? match.game.balls?.find(ball => ball.id === currentBallId) : undefined;
  const currentBallPlayer = currentBall && match.game.players ? match.game.players.find(player => player.ballIds.includes(currentBall.id)) : undefined;
  const selectedPlayer = selectedPlayerId && match.game.players ? match.game.players.find(p => p.id === selectedPlayerId) : null;

  // Safety check to prevent errors when match is deleted or invalid
  if (!match || !match.game || !match.game.players || !match.game.balls || !match.game.turnOrder) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto p-4 max-w-6xl">
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="text-lg font-medium">Loading croquet game...</div>
              <div className="text-sm text-muted-foreground mt-2">Please wait while we set up your match</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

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
            {/* Winner Banner */}
            {match.game.status === "finished" && match.game.winnerName && (
              <Card className="border-croquet-completed bg-croquet-completed/10">
                <CardContent className="py-6">
                  <div className="text-center space-y-2">
                    <div className="flex items-center justify-center gap-2">
                      <Crown className="w-6 h-6 text-croquet-completed" />
                      <h2 className="text-2xl font-bold text-croquet-completed">Game Complete!</h2>
                      <Crown className="w-6 h-6 text-croquet-completed" />
                    </div>
                    <p className="text-lg">
                      <span className="font-semibold">{match.game.winnerName}</span>
                      {match.game.winnerType === 'team' ? ' team' : ''} wins!
                    </p>
                    {match.game.mode === "singles" && (
                      <p className="text-sm text-muted-foreground">
                        Both balls completed all 9 wickets
                      </p>
                    )}
                    {match.game.mode === "doubles" && (
                      <p className="text-sm text-muted-foreground">
                        Both team members completed all 9 wickets
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-4">
                {/* Players */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {match.game.players.map((player, index) => (
                    <PlayerCard
                      key={player.id}
                      player={player}
                      playerBalls={match.game.balls?.filter(ball => player.ballIds.includes(ball.id)) || []}
                      team={match.game.teams?.find(team => team.id === player.teamId)}
                      gameMode={match.game.mode}
                      isCurrentTurn={currentBallPlayer?.id === player.id}
                      currentBallId={currentBallId}
                      isSelectedPlayer={selectedPlayerId === player.id}
                      allBalls={match.game.balls || []}
                      onAdvanceBallWicket={advanceBallWicket}
                      onRetreatBallWicket={retreatBallWicket}
                      onSelectPlayer={() => selectPlayer(player.id)}
                      onMarkBallDead={markBallDead}
                      onRemoveBallDead={removeBallDead}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <GameControls
                  gameStatus={match.game.status}
                  currentBall={currentBall}
                  currentBallPlayer={currentBallPlayer}
                  gameMode={match.game.mode}
                  playerCount={match.game.players.length}
                  spectatorCount={match.spectatorCount}
                  onStartGame={startGame}
                  onResetGame={resetGame}
                  onShareMatch={() => setShareDialogOpen(true)}
                  onNextBall={nextBall}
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
                  balls={match.game.balls || []}
                  gameMode={match.game.mode}
                  currentBallId={currentBallId}
                  wicketLayout={match.game.wicketLayout}
                  onBallWicketClick={(ballId: string, wicketNumber: number) => {
                    if (currentBall && match.game.status === "playing" && wicketNumber > currentBall.wicket) {
                      setBallWicket(ballId, wicketNumber);
                      console.log(`Advanced ball ${currentBall.colorName} to wicket ${wicketNumber}`);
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

                {/* Note: Player addition now handled through game mode creation */}
                {match.game.status === "setup" && (
                  <div className="p-3 bg-muted rounded-lg text-sm">
                    <div className="font-medium mb-1">Setup Complete</div>
                    <div className="text-muted-foreground text-xs">
                      This match was created with {match.game.mode === "singles" ? "Singles" : "Doubles"} mode. 
                      Players and balls are automatically configured. Use "New Match" to create a different game.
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
                      {match.game.players.map((player) => {
                        const playerBalls = match.game.balls?.filter(ball => player.ballIds.includes(ball.id)) || [];
                        const primaryBall = playerBalls[0]; // Use first ball for display
                        return (
                          <div key={player.id} className="flex items-center justify-between p-2 border rounded">
                            <div className="flex items-center gap-2">
                              <div
                                className="w-4 h-4 rounded-full border border-input"
                                style={{ backgroundColor: primaryBall?.color || "#3b82f6" }}
                                data-testid={`player-color-${player.id}`}
                              />
                              <span>{player.name}</span>
                              <span className="text-xs text-muted-foreground">
                                (Wicket {primaryBall?.wicket || 1})
                              </span>
                            </div>
                          </div>
                        );
                      })}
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
                        const balls = gameState.balls || [];
                        
                        // Find winner by checking if any player has all their balls finished
                        const winner = players.find(player => {
                          const playerBalls = balls.filter(ball => player.ballIds.includes(ball.id));
                          return playerBalls.length > 0 && playerBalls.every(ball => ball.isFinished);
                        });
                        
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
                                    {players.map((player, index) => {
                                      const playerBalls = balls.filter(ball => player.ballIds.includes(ball.id));
                                      const primaryBall = playerBalls[0];
                                      return (
                                        <span 
                                          key={player.id}
                                          className="text-sm"
                                          style={{ color: primaryBall?.color || "#3b82f6" }}
                                        >
                                          {player.name}{index < players.length - 1 ? ',' : ''}
                                        </span>
                                      );
                                    })}
                                  </div>
                                </div>
                                {winner && (
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm text-muted-foreground">Winner:</span>
                                    <span 
                                      className="text-sm font-medium"
                                      style={{ 
                                        color: balls.filter(ball => winner.ballIds.includes(ball.id))[0]?.color || "#3b82f6" 
                                      }}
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
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Create New Match</DialogTitle>
              <DialogDescription>
                Choose your game mode and enter player names for your croquet match.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-6">
              {/* Game Mode Selection */}
              <div className="space-y-3">
                <div className="text-sm font-medium">Game Mode</div>
                <Select value={gameMode} onValueChange={(value: GameMode) => setGameMode(value)}>
                  <SelectTrigger data-testid="select-game-mode">
                    <SelectValue placeholder="Select game mode" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="singles">Singles (2 players, 2 balls each)</SelectItem>
                    <SelectItem value="doubles">Doubles (4 players, 1 ball each, 2 teams)</SelectItem>
                  </SelectContent>
                </Select>
                <div className="text-xs text-muted-foreground">
                  {gameMode === "singles" 
                    ? "Traditional singles play with two players, each controlling two balls (Blue/Red and Black/Yellow)"
                    : "Team play with four players in two teams, each player controlling one ball"
                  }
                </div>
              </div>

              {/* Player Setup for Singles */}
              {gameMode === "singles" && (
                <div className="space-y-3">
                  <div className="text-sm font-medium">Player Names</div>
                  <div className="space-y-2">
                    <Input
                      placeholder="Player 1 name"
                      value={singlesPlayers[0]}
                      onChange={(e) => updateSinglesPlayer(0, e.target.value)}
                      data-testid="input-singles-player-1"
                    />
                    <Input
                      placeholder="Player 2 name"
                      value={singlesPlayers[1]}
                      onChange={(e) => updateSinglesPlayer(1, e.target.value)}
                      data-testid="input-singles-player-2"
                    />
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Each player will control Blue/Red and Black/Yellow balls respectively
                  </div>
                </div>
              )}

              {/* Player Setup for Doubles */}
              {gameMode === "doubles" && (
                <div className="space-y-4">
                  <div className="space-y-3">
                    <div className="text-sm font-medium">Team Names</div>
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        placeholder="Team A name"
                        value={teamNames[0]}
                        onChange={(e) => updateTeamName(0, e.target.value)}
                        data-testid="input-team-1-name"
                      />
                      <Input
                        placeholder="Team B name"
                        value={teamNames[1]}
                        onChange={(e) => updateTeamName(1, e.target.value)}
                        data-testid="input-team-2-name"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="text-sm font-medium">Player Names</div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="text-xs font-medium text-muted-foreground">{teamNames[0]} Players</div>
                        <Input
                          placeholder="Player 1 name"
                          value={doublesPlayers[0]}
                          onChange={(e) => updateDoublesPlayer(0, e.target.value)}
                          data-testid="input-doubles-player-1"
                        />
                        <Input
                          placeholder="Player 2 name"
                          value={doublesPlayers[1]}
                          onChange={(e) => updateDoublesPlayer(1, e.target.value)}
                          data-testid="input-doubles-player-2"
                        />
                      </div>
                      <div className="space-y-2">
                        <div className="text-xs font-medium text-muted-foreground">{teamNames[1]} Players</div>
                        <Input
                          placeholder="Player 3 name"
                          value={doublesPlayers[2]}
                          onChange={(e) => updateDoublesPlayer(2, e.target.value)}
                          data-testid="input-doubles-player-3"
                        />
                        <Input
                          placeholder="Player 4 name"
                          value={doublesPlayers[3]}
                          onChange={(e) => updateDoublesPlayer(3, e.target.value)}
                          data-testid="input-doubles-player-4"
                        />
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Players will control Blue, Red, Black, and Yellow balls respectively
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  onClick={resetNewMatchDialog}
                  className="flex-1"
                  data-testid="button-cancel-new-match"
                >
                  Cancel
                </Button>
                <Button
                  onClick={createMatchWithPlayers}
                  className="flex-1"
                  data-testid="button-create-new-match"
                  disabled={
                    gameMode === "singles" 
                      ? !singlesPlayers[0].trim() || !singlesPlayers[1].trim()
                      : !doublesPlayers.every(name => name.trim())
                  }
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