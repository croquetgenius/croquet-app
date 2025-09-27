import { Player } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Crown, Target, Skull } from "lucide-react";

interface PlayerCardProps {
  player: Player;
  isCurrentPlayer?: boolean;
  onAdvanceWicket?: () => void;
  onMarkDead?: (targetPlayerId: string) => void;
  onRemoveDead?: (targetPlayerId: string) => void;
  allPlayers?: Player[];
  isSpectatorMode?: boolean;
}

export default function PlayerCard({ 
  player, 
  isCurrentPlayer = false, 
  onAdvanceWicket,
  onMarkDead,
  onRemoveDead,
  allPlayers = [],
  isSpectatorMode = false
}: PlayerCardProps) {
  const handleAdvanceWicket = () => {
    if (onAdvanceWicket) {
      onAdvanceWicket();
      console.log(`Advanced ${player.name} to next wicket`);
    }
  };

  const handleMarkDead = (targetId: string) => {
    if (onMarkDead) {
      onMarkDead(targetId);
      console.log(`Marked ${player.name} as dead on player ${targetId}`);
    }
  };

  const handleRemoveDead = (targetId: string) => {
    if (onRemoveDead) {
      onRemoveDead(targetId);
      console.log(`Removed deadness for ${player.name} on player ${targetId}`);
    }
  };

  return (
    <Card className={`
      ${isCurrentPlayer ? 'ring-2 ring-croquet-active bg-croquet-active/5' : ''}
      ${player.isFinished ? 'bg-croquet-completed/10' : ''}
    `}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            <div
              className="w-5 h-5 rounded-full border-2 border-white shadow-sm"
              style={{ backgroundColor: player.color }}
              title={`${player.name}'s color`}
              data-testid={`player-color-indicator-${player.id}`}
            />
            <h3 className="font-semibold text-lg" data-testid={`player-name-${player.id}`}>
              {player.name}
            </h3>
            {isCurrentPlayer && (
              <Crown className="w-4 h-4 text-croquet-active" data-testid="current-player-indicator" />
            )}
            {player.isFinished && (
              <Badge variant="secondary" className="bg-croquet-completed/20 text-croquet-completed">
                Finished
              </Badge>
            )}
          </div>
        </div>

        <div className="space-y-3">
          {/* Wicket Status */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-croquet-wicket" />
              <span className="text-sm text-muted-foreground">Wicket:</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge 
                variant={player.isFinished ? "secondary" : "default"}
                className={player.isFinished ? "bg-croquet-completed/20 text-croquet-completed" : ""}
                data-testid={`player-wicket-${player.id}`}
              >
                {player.isFinished ? "Complete" : `${player.wicket}/9`}
              </Badge>
              {!isSpectatorMode && isCurrentPlayer && !player.isFinished && (
                <Button 
                  size="sm" 
                  onClick={handleAdvanceWicket}
                  data-testid={`advance-wicket-${player.id}`}
                >
                  Next Wicket
                </Button>
              )}
            </div>
          </div>

          {/* Deadness Status */}
          {player.deadOn && player.deadOn.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Skull className="w-4 h-4 text-croquet-dead" />
                <span className="text-sm text-muted-foreground">Dead on:</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {(player.deadOn || []).map(deadPlayerId => {
                  const deadPlayer = allPlayers.find(p => p.id === deadPlayerId);
                  return deadPlayer ? (
                    <Badge 
                      key={deadPlayerId}
                      variant="destructive"
                      className="text-xs cursor-pointer"
                      onClick={() => !isSpectatorMode && handleRemoveDead(deadPlayerId)}
                      data-testid={`dead-on-${deadPlayerId}`}
                    >
                      {deadPlayer.name}
                      {!isSpectatorMode && " ×"}
                    </Badge>
                  ) : null;
                })}
              </div>
            </div>
          )}

          {/* Deadness Controls */}
          {!isSpectatorMode && isCurrentPlayer && allPlayers.length > 1 && (
            <div className="space-y-2">
              <span className="text-sm text-muted-foreground">Mark dead on:</span>
              <div className="flex flex-wrap gap-1">
                {allPlayers
                  .filter(p => p.id !== player.id && !(player.deadOn || []).includes(p.id))
                  .map(otherPlayer => (
                    <Button
                      key={otherPlayer.id}
                      variant="outline"
                      size="sm"
                      className="text-xs"
                      onClick={() => handleMarkDead(otherPlayer.id)}
                      data-testid={`mark-dead-${otherPlayer.id}`}
                    >
                      {otherPlayer.name}
                    </Button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}