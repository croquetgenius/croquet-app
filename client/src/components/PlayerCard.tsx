import { Player, Ball } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Crown, Target, Skull, Plus, Minus } from "lucide-react";

// Helper functions for new 16-point system
const getPlayerDeadOn = (player: Player): string[] => {
  // Aggregate deadOn arrays from both balls
  const allDeadOn = player.balls.flatMap(ball => ball.deadOn || []);
  return Array.from(new Set(allDeadOn)); // Remove duplicates
};

const canAdvancePlayer = (player: Player): boolean => {
  return player.score < 16 && !player.isFinished;
};

const canRetreatPlayer = (player: Player): boolean => {
  return player.score > 0 && !player.isFinished;
};

interface PlayerCardProps {
  player: Player;
  isCurrentPlayer?: boolean;
  isSelectedPlayer?: boolean;
  onAdvanceWicket?: () => void;
  onRetreatWicket?: () => void;
  onSelectPlayer?: () => void;
  onMarkDead?: (targetPlayerId: string) => void;
  onRemoveDead?: (targetPlayerId: string) => void;
  allPlayers?: Player[];
  isSpectatorMode?: boolean;
}

export default function PlayerCard({ 
  player, 
  isCurrentPlayer = false,
  isSelectedPlayer = false,
  onAdvanceWicket,
  onRetreatWicket,
  onSelectPlayer,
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

  const handleRetreatWicket = () => {
    if (onRetreatWicket) {
      onRetreatWicket();
      console.log(`Retreated ${player.name} to previous wicket`);
    }
  };

  const handleSelectPlayer = () => {
    if (onSelectPlayer) {
      onSelectPlayer();
      console.log(`Selected ${player.name} for editing`);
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
    <Card 
      className={`
        transition-all cursor-pointer hover-elevate
        ${isCurrentPlayer ? 'ring-2 ring-croquet-active bg-croquet-active/5' : ''}
        ${isSelectedPlayer ? 'ring-2 ring-blue-500 bg-blue-50 dark:bg-blue-950/20' : ''}
        ${player.isFinished ? 'bg-croquet-completed/10' : ''}
      `}
      onClick={handleSelectPlayer}
      data-testid={`player-card-${player.id}`}
    >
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
          {/* Score Status (16-point system) */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-croquet-wicket" />
              <span className="text-sm text-muted-foreground">Score:</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge 
                variant={player.isFinished ? "secondary" : "default"}
                className={player.isFinished ? "bg-croquet-completed/20 text-croquet-completed" : ""}
                data-testid={`player-wicket-${player.id}`}
              >
                {player.isFinished ? "Complete" : `${player.score}/16`}
              </Badge>
              {!isSpectatorMode && isSelectedPlayer && (
                <div className="flex items-center gap-1">
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRetreatWicket();
                    }}
                    disabled={!canRetreatPlayer(player)}
                    data-testid={`retreat-wicket-${player.id}`}
                  >
                    <Minus className="w-3 h-3" />
                  </Button>
                  <Button 
                    size="sm" 
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAdvanceWicket();
                    }}
                    disabled={!canAdvancePlayer(player)}
                    data-testid={`advance-wicket-${player.id}`}
                  >
                    <Plus className="w-3 h-3" />
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Deadness Status */}
          {(() => {
            const deadOnPlayers = getPlayerDeadOn(player);
            return deadOnPlayers.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Skull className="w-4 h-4 text-croquet-dead" />
                  <span className="text-sm text-muted-foreground">Dead on:</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {deadOnPlayers.map((deadPlayerId: string) => {
                    const deadPlayer = allPlayers.find(p => p.id === deadPlayerId);
                    return deadPlayer ? (
                      <Badge 
                        key={deadPlayerId}
                        variant="destructive"
                        className="text-xs cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          !isSpectatorMode && handleRemoveDead(deadPlayerId);
                        }}
                        data-testid={`dead-on-${deadPlayerId}`}
                      >
                        {deadPlayer.name}
                        {!isSpectatorMode && " ×"}
                      </Badge>
                    ) : null;
                  })}
                </div>
              </div>
            );
          })()}

          {/* Deadness Controls */}
          {!isSpectatorMode && isSelectedPlayer && allPlayers.length > 1 && (
            <div className="space-y-2">
              <span className="text-sm text-muted-foreground">Mark dead on:</span>
              <div className="flex flex-wrap gap-1">
                {allPlayers
                  .filter(p => p.id !== player.id && !getPlayerDeadOn(player).includes(p.id))
                  .map(otherPlayer => (
                    <Button
                      key={otherPlayer.id}
                      variant="outline"
                      size="sm"
                      className="text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMarkDead(otherPlayer.id);
                      }}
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