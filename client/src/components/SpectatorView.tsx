import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Eye, Users, Clock } from "lucide-react";
import { Game } from "@shared/schema";
import CroquetField from "./CroquetField";
import PlayerCard from "./PlayerCard";

interface SpectatorViewProps {
  game: Game;
  shareCode: string;
  spectatorCount: number;
}

export default function SpectatorView({ game, shareCode, spectatorCount }: SpectatorViewProps) {
  // Get current ball from turnOrder and find the player who owns it
  const currentBallId = game.turnOrder[game.currentBallIndex];
  const currentPlayer = game.players.find(player => 
    player.ballIds.includes(currentBallId)
  );

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5" />
                <span>Spectating Match</span>
                <Badge variant="outline" className="font-mono">
                  {shareCode}
                </Badge>
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Users className="w-4 h-4" />
                  {spectatorCount} watching
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  Live
                </div>
              </div>
            </CardTitle>
          </CardHeader>
        </Card>

        {/* Game Status */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Game Status</div>
                <div className="font-semibold capitalize">{game.status}</div>
              </div>
              {game.status === "playing" && currentPlayer && (
                <div>
                  <div className="text-sm text-muted-foreground">Current Turn</div>
                  <div className="font-semibold text-croquet-active">
                    {currentPlayer.name}
                  </div>
                </div>
              )}
              <div>
                <div className="text-sm text-muted-foreground">Players</div>
                <div className="font-semibold">{game.players.length}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Field View */}
        <Card>
          <CardHeader>
            <CardTitle>Field Map</CardTitle>
          </CardHeader>
          <CardContent>
            <CroquetField 
              balls={game.balls}
              players={game.players}
              gameMode={game.mode}
              wicketLayout={game.wicketLayout}
              isInteractive={false}
            />
          </CardContent>
        </Card>

        {/* Players */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {game.players.map((player) => {
            const playerBalls = game.balls.filter(ball => player.ballIds.includes(ball.id));
            return (
              <PlayerCard
                key={player.id}
                player={player}
                playerBalls={playerBalls}
                gameMode={game.mode}
                isCurrentTurn={currentPlayer?.id === player.id}
                currentBallId={currentBallId}
                allBalls={game.balls}
                isSpectatorMode={true}
              />
            );
          })}
        </div>

        {/* Live Updates Notice */}
        <Card className="border-croquet-active/20 bg-croquet-active/5">
          <CardContent className="p-4 text-center">
            <div className="text-sm text-muted-foreground">
              This is a live view of the match. Updates automatically as the game progresses.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}