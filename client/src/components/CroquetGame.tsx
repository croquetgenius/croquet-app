import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Plus, Minus, Users, Map, Settings, Share2, Trash2, FileText, LogOut } from "lucide-react";
import { Player, Game, Match, User, STANDARD_9_WICKET_LAYOUT, getAvailablePlayerColors } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import CroquetField from "./CroquetField";
import PlayerCard from "./PlayerCard";
import GameControls from "./GameControls";
import MatchShare from "./MatchShare";
import ColorPicker from "./ColorPicker";

export default function CroquetGame() {
  // Get user authentication info
  const { user } = useAuth();

  // Function to handle logout
  const handleLogout = () => {
    window.location.href = "/api/logout";
  };

  // State for managing multiple matches
  const [matches, setMatches] = useState<Match[]>([
    {
      id: "match-1",
      isShared: false,
      spectatorCount: 0,
      game: {
        id: "game-1", 
        players: [
          {
            id: "1",
            name: "Alice",
            color: "#3b82f6",
            wicket: 3,
            isFinished: false,
            deadOn: []
          },
          {
            id: "2",
            name: "Bob", 
            color: "#ef4444",
            wicket: 5,
            isFinished: false,
            deadOn: ["1"]
          }
        ],
        currentPlayerIndex: 0,
        status: "playing",
        createdAt: new Date(),
        wicketLayout: STANDARD_9_WICKET_LAYOUT
      }
    }
  ]);

  const [currentMatchId, setCurrentMatchId] = useState<string>("match-1");
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerColor, setNewPlayerColor] = useState("#3b82f6");
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [newMatchDialogOpen, setNewMatchDialogOpen] = useState(false);
  const [newMatchPlayers, setNewMatchPlayers] = useState<Player[]>([]);

  // Get the currently selected match
  const match = matches.find(m => m.id === currentMatchId) || matches[0];
  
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

  // Function to create the match with players
  const createMatchWithPlayers = () => {
    // Generate a date-based ID (YYMMDD format)
    const today = new Date();
    const dateStr = today.getFullYear().toString().slice(-2) + 
                   (today.getMonth() + 1).toString().padStart(2, '0') + 
                   today.getDate().toString().padStart(2, '0');
    
    // Use functional update to prevent race conditions
    setMatches(prev => {
      // Count existing matches with today's date to get the next number
      const todayMatches = prev.filter(m => m.id.includes(`match-${dateStr}`));
      const nextNumber = todayMatches.length + 1;
      
      const newMatchId = `match-${dateStr}-${nextNumber}`;
      const newMatch: Match = {
        id: newMatchId,
        isShared: false,
        spectatorCount: 0,
        game: {
          id: `game-${dateStr}-${nextNumber}`,
          players: [...newMatchPlayers],
          currentPlayerIndex: 0,
          status: "setup",
          createdAt: new Date(),
          wicketLayout: STANDARD_9_WICKET_LAYOUT
        }
      };
      
      // Set the current match to the new one and close dialog
      setCurrentMatchId(newMatchId);
      setNewMatchDialogOpen(false);
      setNewMatchPlayers([]);
      return [...prev, newMatch];
    });
  };

  // Function to delete a match
  const deleteMatch = (matchId: string) => {
    if (matches.length === 1) return; // Don't delete the last match
    
    setMatches(prev => prev.filter(m => m.id !== matchId));
    
    // If we deleted the current match, switch to the first remaining match
    if (matchId === currentMatchId) {
      const remainingMatches = matches.filter(m => m.id !== matchId);
      if (remainingMatches.length > 0) {
        setCurrentMatchId(remainingMatches[0].id);
      }
    }
  };

  // Function to update the current match
  const updateCurrentMatch = (updates: Partial<Match>) => {
    setMatches(prev => prev.map(m => 
      m.id === currentMatchId 
        ? { ...m, ...updates }
        : m
    ));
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
        wicket: 1,
        isFinished: false,
        deadOn: []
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
          wicket: 1,
          isFinished: false,
          deadOn: []
        }))
      }
    });
  };

  const advanceWicket = (playerId: string) => {
    updateCurrentMatch({
      game: {
        ...match.game,
        players: match.game.players.map(p => 
          p.id === playerId 
            ? { 
                ...p, 
                wicket: p.wicket < 9 ? p.wicket + 1 : p.wicket,
                isFinished: p.wicket === 9 ? true : p.isFinished
              }
            : p
        )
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
        players: match.game.players.map(p =>
          p.id === playerId
            ? { ...p, deadOn: [...p.deadOn, targetId] }
            : p
        )
      }
    });
  };

  const removeDead = (playerId: string, targetId: string) => {
    updateCurrentMatch({
      game: {
        ...match.game,
        players: match.game.players.map(p =>
          p.id === playerId
            ? { ...p, deadOn: p.deadOn.filter(id => id !== targetId) }
            : p
        )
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

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-4 max-w-6xl">
        {/* User Profile Header - Only show if authenticated */}
        {user && (
          <div className="flex items-center justify-between mb-6 p-4 bg-card rounded-lg border">
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarImage 
                  src={user?.profileImageUrl || ""} 
                  alt={user?.firstName || "User"} 
                  style={{ objectFit: 'cover' }}
                />
                <AvatarFallback>
                  {user?.firstName?.[0] || user?.email?.[0] || 'U'}
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="font-medium" data-testid="user-name-display">
                  {user?.firstName || user?.lastName 
                    ? `${user.firstName || ''} ${user.lastName || ''}`.trim()
                    : user?.email || 'User'
                  }
                </div>
                <div className="text-sm text-muted-foreground" data-testid="user-email-display">
                  {user?.email}
                </div>
              </div>
            </div>
            <Button 
              variant="outline" 
              onClick={handleLogout}
              className="flex items-center gap-2"
              data-testid="button-logout"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </Button>
          </div>
        )}

        <div className="mb-6">
          <h1 className="text-3xl font-bold text-croquet-wicket mb-2">
            Croquet Scorer
          </h1>
          <p className="text-muted-foreground">
            9-Wicket Croquet Game Tracker
          </p>
        </div>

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
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="game" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Game
            </TabsTrigger>
            <TabsTrigger value="field" className="flex items-center gap-2">
              <Map className="w-4 h-4" />
              Field
            </TabsTrigger>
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
                      allPlayers={match.game.players}
                      onAdvanceWicket={() => advanceWicket(player.id)}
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
                    if (currentPlayer && match.game.status === "playing") {
                      console.log(`Wicket ${wicketNumber} clicked for ${currentPlayer.name}`);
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