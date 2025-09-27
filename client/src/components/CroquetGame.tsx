import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Minus, Users, Map, Settings, Share2 } from "lucide-react";
import { Player, Game, Match, STANDARD_9_WICKET_LAYOUT, getAvailablePlayerColors } from "@shared/schema";
import CroquetField from "./CroquetField";
import PlayerCard from "./PlayerCard";
import GameControls from "./GameControls";
import MatchShare from "./MatchShare";
import ColorPicker from "./ColorPicker";

export default function CroquetGame() {
  // todo: remove mock functionality
  const [match, setMatch] = useState<Match>({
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
  });

  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerColor, setNewPlayerColor] = useState("#3b82f6");
  const [shareDialogOpen, setShareDialogOpen] = useState(false);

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
      
      setMatch(prev => ({
        ...prev,
        game: {
          ...prev.game,
          players: [...prev.game.players, newPlayer]
        }
      }));
      setNewPlayerName("");
      setNewPlayerColor("#3b82f6"); // Reset to default color
      console.log(`Added player: ${newPlayerName} with color: ${newPlayerColor}`);
    }
  };

  const removePlayer = (playerId: string) => {
    if (match.game.status === "setup") {
      setMatch(prev => ({
        ...prev,
        game: {
          ...prev.game,
          players: prev.game.players.filter(p => p.id !== playerId),
          currentPlayerIndex: 0
        }
      }));
      console.log(`Removed player: ${playerId}`);
    }
  };

  const startGame = () => {
    setMatch(prev => ({
      ...prev,
      game: {
        ...prev.game,
        status: "playing"
      }
    }));
  };

  const resetGame = () => {
    setMatch(prev => ({
      ...prev,
      game: {
        ...prev.game,
        status: "setup",
        currentPlayerIndex: 0,
        players: prev.game.players.map(p => ({
          ...p,
          wicket: 1,
          isFinished: false,
          deadOn: []
        }))
      }
    }));
  };

  const advanceWicket = (playerId: string) => {
    setMatch(prev => ({
      ...prev,
      game: {
        ...prev.game,
        players: prev.game.players.map(p => 
          p.id === playerId 
            ? { 
                ...p, 
                wicket: p.wicket < 9 ? p.wicket + 1 : p.wicket,
                isFinished: p.wicket === 9 ? true : p.isFinished
              }
            : p
        )
      }
    }));
  };

  const nextPlayer = () => {
    setMatch(prev => ({
      ...prev,
      game: {
        ...prev.game,
        currentPlayerIndex: (prev.game.currentPlayerIndex + 1) % prev.game.players.length
      }
    }));
  };

  const markDead = (playerId: string, targetId: string) => {
    setMatch(prev => ({
      ...prev,
      game: {
        ...prev.game,
        players: prev.game.players.map(p =>
          p.id === playerId
            ? { ...p, deadOn: [...p.deadOn, targetId] }
            : p
        )
      }
    }));
  };

  const removeDead = (playerId: string, targetId: string) => {
    setMatch(prev => ({
      ...prev,
      game: {
        ...prev.game,
        players: prev.game.players.map(p =>
          p.id === playerId
            ? { ...p, deadOn: p.deadOn.filter(id => id !== targetId) }
            : p
        )
      }
    }));
  };

  const enableSharing = () => {
    setMatch(prev => ({
      ...prev,
      isShared: true,
      shareCode: Math.random().toString(36).substring(2, 8).toUpperCase()
    }));
  };

  const disableSharing = () => {
    setMatch(prev => ({
      ...prev,
      isShared: false,
      shareCode: undefined,
      spectatorCount: 0
    }));
  };

  const currentPlayer = match.game.players[match.game.currentPlayerIndex];

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-4 max-w-6xl">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-croquet-wicket mb-2">
            Croquet Scorer
          </h1>
          <p className="text-muted-foreground">
            9-Wicket Croquet Game Tracker
          </p>
        </div>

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
                <CardTitle>Player Management</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Add Player */}
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Enter player name"
                      value={newPlayerName}
                      onChange={(e) => setNewPlayerName(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addPlayer()}
                      disabled={match.game.status !== "setup"}
                      className="flex-1"
                      data-testid="input-player-name"
                    />
                    <ColorPicker
                      value={newPlayerColor}
                      onChange={setNewPlayerColor}
                      disabled={match.game.status !== "setup"}
                    />
                    <Button 
                      onClick={addPlayer}
                      disabled={!newPlayerName.trim() || match.game.status !== "setup"}
                      data-testid="button-add-player"
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Choose a name and color for the new player
                  </div>
                </div>

                {/* Player List */}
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
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => removePlayer(player.id)}
                        disabled={match.game.status !== "setup"}
                        data-testid={`button-remove-${player.id}`}
                      >
                        <Minus className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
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
      </div>
    </div>
  );
}