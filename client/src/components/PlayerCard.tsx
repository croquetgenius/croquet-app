import { memo, useCallback } from "react";
import { Player, Ball, Team, GameMode } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Crown, Target, Skull, Plus, Minus } from "lucide-react";

interface PlayerCardProps {
  player: Player;
  playerBalls: Ball[]; // All balls for this player
  team?: Team; // Team info for doubles mode
  gameMode: GameMode;
  isCurrentTurn?: boolean; // Is any of this player's balls the current turn
  currentBallId?: string; // Which specific ball is currently active
  isSelectedPlayer?: boolean;
  onAdvanceBallWicket?: (ballId: string) => void;
  onRetreatBallWicket?: (ballId: string) => void;
  onSelectPlayer?: () => void;
  onMarkBallDead?: (ballId: string, targetBallId: string) => void;
  onRemoveBallDead?: (ballId: string, targetBallId: string) => void;
  allBalls?: Ball[]; // All balls in the game for deadness management
  isSpectatorMode?: boolean;
}

function PlayerCard({ 
  player, 
  playerBalls,
  team,
  gameMode,
  isCurrentTurn = false,
  currentBallId,
  isSelectedPlayer = false,
  onAdvanceBallWicket,
  onRetreatBallWicket,
  onSelectPlayer,
  onMarkBallDead,
  onRemoveBallDead,
  allBalls = [],
  isSpectatorMode = false
}: PlayerCardProps) {
  const handleAdvanceBallWicket = useCallback((ballId: string) => {
    if (onAdvanceBallWicket) {
      onAdvanceBallWicket(ballId);
      const ball = playerBalls.find(b => b.id === ballId);
      console.log(`Advanced ball ${ball?.colorName} for ${player.name} to next wicket`);
    }
  }, [onAdvanceBallWicket, playerBalls, player.name]);

  const handleRetreatBallWicket = useCallback((ballId: string) => {
    if (onRetreatBallWicket) {
      onRetreatBallWicket(ballId);
      const ball = playerBalls.find(b => b.id === ballId);
      console.log(`Retreated ball ${ball?.colorName} for ${player.name} to previous wicket`);
    }
  }, [onRetreatBallWicket, playerBalls, player.name]);

  const handleSelectPlayer = useCallback(() => {
    if (onSelectPlayer) {
      onSelectPlayer();
      console.log(`Selected ${player.name} for editing`);
    }
  }, [onSelectPlayer, player.name]);

  const handleMarkBallDead = useCallback((ballId: string, targetBallId: string) => {
    if (onMarkBallDead) {
      onMarkBallDead(ballId, targetBallId);
      const ball = playerBalls.find(b => b.id === ballId);
      const targetBall = allBalls.find(b => b.id === targetBallId);
      console.log(`Marked ball ${ball?.colorName} for ${player.name} as dead on ball ${targetBall?.colorName}`);
    }
  }, [onMarkBallDead, playerBalls, allBalls, player.name]);

  const handleRemoveBallDead = useCallback((ballId: string, targetBallId: string) => {
    if (onRemoveBallDead) {
      onRemoveBallDead(ballId, targetBallId);
      const ball = playerBalls.find(b => b.id === ballId);
      const targetBall = allBalls.find(b => b.id === targetBallId);
      console.log(`Removed deadness for ball ${ball?.colorName} for ${player.name} on ball ${targetBall?.colorName}`);
    }
  }, [onRemoveBallDead, playerBalls, allBalls, player.name]);

  // Helper function to check if player is finished (all balls completed)
  const isPlayerFinished = playerBalls?.every(ball => ball.isFinished) ?? false;

  return (
    <Card 
      className={`
        transition-all cursor-pointer hover-elevate
        ${isCurrentTurn ? 'ring-2 ring-croquet-active bg-croquet-active/5' : ''}
        ${isSelectedPlayer ? 'ring-2 ring-blue-500 bg-blue-50 dark:bg-blue-950/20' : ''}
        ${isPlayerFinished ? 'bg-croquet-completed/10' : ''}
      `}
      onClick={handleSelectPlayer}
      data-testid={`player-card-${player.id}`}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-lg" data-testid={`player-name-${player.id}`}>
              {player.name}
            </h3>
            {isCurrentTurn && (
              <Crown className="w-4 h-4 text-croquet-active" data-testid="current-player-indicator" />
            )}
            {isPlayerFinished && (
              <Badge variant="secondary" className="bg-croquet-completed/20 text-croquet-completed">
                Finished
              </Badge>
            )}
          </div>
        </div>

        {/* Team Information for Doubles Mode */}
        {gameMode === "doubles" && team && (
          <div className="mb-3">
            <Badge variant="outline" className="text-xs" data-testid={`team-info-${player.id}`}>
              {team.name}
            </Badge>
          </div>
        )}

        <div className="space-y-3">
          {/* Ball Status - Multiple balls per player */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-croquet-wicket" />
              <span className="text-sm text-muted-foreground">
                {gameMode === "singles" ? "Balls:" : "Ball:"}
              </span>
            </div>
            {playerBalls?.map((ball) => (
              <div key={ball.id} className="flex items-center justify-between p-2 bg-muted/30 rounded">
                <div className="flex items-center gap-2">
                  <div
                    className="w-4 h-4 rounded-full border-2 border-white shadow-sm"
                    style={{ backgroundColor: ball.color }}
                    title={`${ball.colorName} ball`}
                    data-testid={`ball-color-${ball.id}`}
                  />
                  <span className="text-sm font-medium">{ball.colorName}</span>
                  {currentBallId === ball.id && (
                    <Crown className="w-3 h-3 text-croquet-active" title="Current turn" />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge 
                    variant={ball.isFinished ? "secondary" : "default"}
                    className={ball.isFinished ? "bg-croquet-completed/20 text-croquet-completed" : ""}
                    data-testid={`ball-wicket-${ball.id}`}
                  >
                    {ball.isFinished ? "Complete" : `${ball.wicket}/9`}
                  </Badge>
                  {!isSpectatorMode && isSelectedPlayer && (
                    <div className="flex items-center gap-1">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRetreatBallWicket(ball.id);
                        }}
                        disabled={ball.wicket === 1}
                        data-testid={`retreat-ball-${ball.id}`}
                      >
                        <Minus className="w-3 h-3" />
                      </Button>
                      <Button 
                        size="sm" 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAdvanceBallWicket(ball.id);
                        }}
                        disabled={ball.isFinished}
                        data-testid={`advance-ball-${ball.id}`}
                      >
                        <Plus className="w-3 h-3" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Deadness Status - Ball Level */}
          {playerBalls?.some(ball => ball.deadOn && ball.deadOn.length > 0) && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Skull className="w-4 h-4 text-croquet-dead" />
                <span className="text-sm text-muted-foreground">Ball Deadness:</span>
              </div>
              {playerBalls?.map(ball => {
                if (!ball.deadOn || ball.deadOn.length === 0) return null;
                return (
                  <div key={ball.id} className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <div
                        className="w-3 h-3 rounded-full border border-white"
                        style={{ backgroundColor: ball.color }}
                      />
                      <span>{ball.colorName} dead on:</span>
                    </div>
                    <div className="flex flex-wrap gap-1 ml-5">
                      {ball.deadOn.map(deadBallId => {
                        const deadBall = allBalls.find(b => b.id === deadBallId);
                        return deadBall ? (
                          <Badge 
                            key={deadBallId}
                            variant="destructive"
                            className="text-xs cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              !isSpectatorMode && handleRemoveBallDead(ball.id, deadBallId);
                            }}
                            data-testid={`ball-dead-on-${deadBallId}`}
                          >
                            {deadBall.colorName}
                            {!isSpectatorMode && " ×"}
                          </Badge>
                        ) : null;
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Deadness Controls - Ball Level */}
          {!isSpectatorMode && isSelectedPlayer && allBalls.length > 1 && (
            <div className="space-y-3">
              {playerBalls?.map(ball => {
                const availableTargets = allBalls.filter(b => 
                  b.id !== ball.id && 
                  !(ball.deadOn || []).includes(b.id)
                );
                
                if (availableTargets.length === 0) return null;
                
                return (
                  <div key={ball.id} className="space-y-2">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <div
                        className="w-3 h-3 rounded-full border border-white"
                        style={{ backgroundColor: ball.color }}
                      />
                      <span>Mark {ball.colorName} dead on:</span>
                    </div>
                    <div className="flex flex-wrap gap-1 ml-5">
                      {availableTargets.map(targetBall => (
                        <Button
                          key={targetBall.id}
                          variant="outline"
                          size="sm"
                          className="text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMarkBallDead(ball.id, targetBall.id);
                          }}
                          data-testid={`mark-ball-dead-${ball.id}-${targetBall.id}`}
                        >
                          {targetBall.colorName}
                        </Button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default memo(PlayerCard);