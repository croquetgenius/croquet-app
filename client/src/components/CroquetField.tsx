import { memo, useCallback } from "react";
import { Ball, Player, GameMode } from "@shared/schema";

interface WicketPosition {
  wicket: number;
  x: number;
  y: number;
  type: "wicket" | "stake";
}

interface CroquetFieldProps {
  balls: Ball[]; // All balls in the game
  players: Player[]; // Player info for reference
  gameMode: GameMode;
  wicketLayout: WicketPosition[];
  onBallWicketClick?: (ballId: string, wicketNumber: number) => void;
  currentBallId?: string; // Which ball is currently active
  isInteractive?: boolean;
}

function CroquetField({ 
  balls, 
  players,
  gameMode,
  wicketLayout, 
  onBallWicketClick, 
  currentBallId,
  isInteractive = true 
}: CroquetFieldProps) {
  const handleBallWicketClick = useCallback((ballId: string, wicketNumber: number) => {
    if (isInteractive && onBallWicketClick) {
      onBallWicketClick(ballId, wicketNumber);
      const ball = balls.find(b => b.id === ballId);
      console.log(`Moved ball ${ball?.colorName} to wicket ${wicketNumber}`);
    }
  }, [isInteractive, onBallWicketClick, balls]);

  const getBallsAtWicket = useCallback((wicketNumber: number) => {
    return balls.filter(ball => ball.wicket === wicketNumber && !ball.isFinished);
  }, [balls]);

  return (
    <div className="relative w-full h-[900px] bg-croquet-field/20 border-2 border-croquet-boundary rounded-lg p-4">
      {/* Field boundary */}
      <div className="absolute inset-2 border border-croquet-boundary/50 rounded-md" />
      
      {/* Wickets and Stakes */}
      {wicketLayout.map((item) => {
        const ballsAtWicket = item.type === "wicket" ? getBallsAtWicket(item.wicket) : [];
        
        return (
          <div
            key={`${item.type}-${item.wicket}`}
            className="absolute transform -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${item.x}%`,
              top: `${item.y}%`,
            }}
          >
            {/* Wicket or stake */}
            {item.type === "wicket" ? (
              <button
                className={`
                  w-8 h-8 rounded-full border-2 border-croquet-wicket
                  flex items-center justify-center text-xs font-bold
                  bg-white text-croquet-wicket
                  ${isInteractive ? 'hover-elevate active-elevate-2 cursor-pointer' : 'cursor-default'}
                  transition-transform
                `}
                onClick={() => {
                  // For now, advance the current ball if one is selected
                  if (currentBallId) {
                    handleBallWicketClick(currentBallId, item.wicket);
                  }
                }}
                disabled={!isInteractive || !currentBallId}
                data-testid={`wicket-${item.wicket}`}
              >
                {item.wicket}
              </button>
            ) : (
              <div
                className="w-3 h-12 bg-croquet-wicket border border-croquet-boundary rounded-sm"
                title={item.wicket === 0 ? "Starting Stake" : "Turning Stake"}
                data-testid={item.wicket === 0 ? "stake-start" : "stake-turning"}
                role="img"
                aria-label={item.wicket === 0 ? "Starting Stake" : "Turning Stake"}
              />
            )}
            
            {/* Balls at this wicket */}
            {ballsAtWicket.map((ball, index) => {
              const player = players.find(p => p.ballIds.includes(ball.id));
              const isCurrentBall = ball.id === currentBallId;
              
              return (
                <div
                  key={ball.id}
                  className={`
                    absolute w-4 h-4 rounded-full border-2 shadow-sm
                    ${isCurrentBall ? 'border-croquet-active' : 'border-white'}
                    ${isCurrentBall ? 'ring-2 ring-croquet-active/50' : ''}
                  `}
                  style={{
                    backgroundColor: ball.color,
                    left: `${-8 + index * 10}px`,
                    top: `${-20 - index * 8}px`,
                  }}
                  title={`${ball.colorName} ball${player ? ` (${player.name})` : ''} - Wicket ${ball.wicket}`}
                  data-testid={`ball-marker-${ball.id}`}
                />
              );
            })}
          </div>
        );
      })}
      
      {/* Field labels */}
      <div className="absolute top-2 left-2 text-xs text-croquet-boundary font-medium">
        9-Wicket Field ({gameMode === "singles" ? "Singles" : "Doubles"})
      </div>
      
      {/* Finished balls */}
      {balls.filter(ball => ball.isFinished).map((ball, index) => {
        const player = players.find(p => p.ballIds.includes(ball.id));
        return (
          <div
            key={ball.id}
            className="absolute bottom-2 right-2"
            style={{ marginRight: `${index * 18}px` }}
          >
            <div 
              className="w-5 h-5 rounded-full border-2 border-croquet-completed"
              style={{ backgroundColor: ball.color }}
              title={`${ball.colorName} ball${player ? ` (${player.name})` : ''} - Finished!`}
              data-testid={`finished-ball-${ball.id}`}
            />
            <div className="text-xs text-center text-croquet-completed font-medium mt-1">
              {ball.colorName}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default memo(CroquetField);