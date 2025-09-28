import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Play, Pause, RotateCcw, Share2, Users } from "lucide-react";
import { Ball, Player, GameMode } from "@shared/schema";

interface GameControlsProps {
  gameStatus: "setup" | "playing" | "finished";
  currentBall?: Ball; // Current ball in turn
  currentBallPlayer?: Player; // Player who owns the current ball
  gameMode: GameMode;
  playerCount: number;
  spectatorCount?: number;
  onStartGame?: () => void;
  onResetGame?: () => void;
  onShareMatch?: () => void;
  onNextBall?: () => void; // Changed from onNextPlayer
  isSpectatorMode?: boolean;
}

export default function GameControls({
  gameStatus,
  currentBall,
  currentBallPlayer,
  gameMode,
  playerCount,
  spectatorCount = 0,
  onStartGame,
  onResetGame,
  onShareMatch,
  onNextBall,
  isSpectatorMode = false
}: GameControlsProps) {
  const handleStartGame = () => {
    if (onStartGame) {
      onStartGame();
      console.log("Game started");
    }
  };

  const handleResetGame = () => {
    if (onResetGame) {
      onResetGame();
      console.log("Game reset");
    }
  };

  const handleShareMatch = () => {
    if (onShareMatch) {
      onShareMatch();
      console.log("Share match triggered");
    }
  };

  const handleNextBall = () => {
    if (onNextBall) {
      onNextBall();
      console.log(`Next ball turn - was ${currentBall?.colorName}`);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <span>Game Controls</span>
          <div className="flex items-center gap-2">
            {spectatorCount > 0 && (
              <Badge variant="secondary" className="text-xs">
                <Users className="w-3 h-3 mr-1" />
                {spectatorCount} watching
              </Badge>
            )}
            <Badge variant={
              gameStatus === "playing" ? "default" : 
              gameStatus === "finished" ? "secondary" : "outline"
            }>
              {gameStatus === "setup" ? "Setup" : 
               gameStatus === "playing" ? "Playing" : "Finished"}
            </Badge>
          </div>
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Current Player */}
        {gameStatus === "playing" && (
          <div className="p-3 bg-croquet-active/10 border border-croquet-active/20 rounded-md">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Current Turn</div>
                <div className="font-semibold text-croquet-active" data-testid="current-ball-display">
                  {currentBall ? (
                    <div className="flex items-center gap-2">
                      <div
                        className="w-4 h-4 rounded-full border border-white"
                        style={{ backgroundColor: currentBall.color }}
                      />
                      <span>{currentBall.colorName} ball</span>
                      {currentBallPlayer && (
                        <span className="text-sm text-muted-foreground">({currentBallPlayer.name})</span>
                      )}
                    </div>
                  ) : (
                    <span>No ball selected</span>
                  )}
                </div>
              </div>
              {!isSpectatorMode && (
                <Button 
                  variant="outline"
                  size="sm"
                  onClick={handleNextBall}
                  data-testid="button-next-ball"
                >
                  Next Ball
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Game Status Info */}
        <div className="text-sm text-muted-foreground">
          {gameStatus === "setup" && `${playerCount} players ready`}
          {gameStatus === "playing" && "Game in progress"}
          {gameStatus === "finished" && "Game completed"}
        </div>

        {/* Control Buttons */}
        <div className="flex flex-col gap-2">
          {gameStatus === "setup" && !isSpectatorMode && (
            <Button 
              onClick={handleStartGame}
              disabled={playerCount < 2}
              className="w-full"
              data-testid="button-start-game"
            >
              <Play className="w-4 h-4 mr-2" />
              Start Game
            </Button>
          )}

          {!isSpectatorMode && (
            <Button 
              variant="outline"
              onClick={handleResetGame}
              className="w-full"
              data-testid="button-reset-game"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset Game
            </Button>
          )}

          <Button 
            variant="secondary"
            onClick={handleShareMatch}
            className="w-full"
            data-testid="button-share-match"
          >
            <Share2 className="w-4 h-4 mr-2" />
            Share Match
          </Button>
        </div>

        {gameStatus === "finished" && (
          <div className="p-3 bg-croquet-completed/10 border border-croquet-completed/20 rounded-md text-center">
            <div className="text-croquet-completed font-semibold">
              🏆 Game Complete!
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}