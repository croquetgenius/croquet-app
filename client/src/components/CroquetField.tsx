import { memo, useCallback, useState, useRef, useEffect } from "react";
import { Ball, Player, GameMode } from "@shared/schema";
import { ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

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
  onBallPositionUpdate?: (ballId: string, x: number, y: number) => void; // New: for precise positioning
  currentBallId?: string; // Which ball is currently active
  isInteractive?: boolean;
}

interface Transform {
  scale: number;
  translateX: number;
  translateY: number;
}

function CroquetField({ 
  balls, 
  players,
  gameMode,
  wicketLayout, 
  onBallWicketClick, 
  onBallPositionUpdate,
  currentBallId,
  isInteractive = true 
}: CroquetFieldProps) {
  // Zoom and pan state
  const [transform, setTransform] = useState<Transform>({
    scale: 1,
    translateX: 0,
    translateY: 0
  });
  const [isDragging, setIsDragging] = useState(false);
  const [lastTouch, setLastTouch] = useState<{ x: number; y: number } | null>(null);
  const [lastPinchDistance, setLastPinchDistance] = useState<number | null>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<HTMLDivElement>(null);
  
  // Ball selection state for positioning
  const [selectedBallId, setSelectedBallId] = useState<string | null>(null);

  const handleBallWicketClick = useCallback((ballId: string, wicketNumber: number) => {
    if (isInteractive && onBallWicketClick) {
      onBallWicketClick(ballId, wicketNumber);
      const ball = balls.find(b => b.id === ballId);
      console.log(`Moved ball ${ball?.colorName} to wicket ${wicketNumber}`);
    }
  }, [isInteractive, onBallWicketClick, balls]);

  const getBallsAtWicket = useCallback((wicketNumber: number) => {
    return balls.filter(ball => 
      ball.wicket === wicketNumber && 
      !ball.isFinished && 
      (ball.x === undefined || ball.y === undefined) // Only show balls without custom positions at wickets
    );
  }, [balls]);

  // Get balls with custom positions
  const getBallsWithCustomPositions = useCallback(() => {
    return balls.filter(ball => 
      !ball.isFinished && 
      ball.x !== undefined && 
      ball.y !== undefined
    );
  }, [balls]);

  // Ball selection for positioning
  const handleBallSelect = useCallback((ballId: string) => {
    if (isInteractive) {
      setSelectedBallId(ballId === selectedBallId ? null : ballId);
      console.log(`Selected ball ${ballId} for positioning`);
    }
  }, [isInteractive, selectedBallId]);

  // Field click for ball placement
  const handleFieldClick = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    if (!isInteractive || !selectedBallId || !onBallPositionUpdate || !transformRef.current) {
      return;
    }

    // Calculate click position relative to the field
    const rect = transformRef.current.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;

    // Ensure position is within bounds
    const boundedX = Math.max(0, Math.min(100, x));
    const boundedY = Math.max(0, Math.min(100, y));

    onBallPositionUpdate(selectedBallId, boundedX, boundedY);
    setSelectedBallId(null); // Deselect after placement
    
    const ball = balls.find(b => b.id === selectedBallId);
    console.log(`Placed ball ${ball?.colorName} at position (${boundedX.toFixed(1)}%, ${boundedY.toFixed(1)}%)`);
  }, [isInteractive, selectedBallId, onBallPositionUpdate, balls]);

  // Zoom control functions
  const zoomIn = useCallback(() => {
    setTransform(prev => ({
      ...prev,
      scale: Math.min(prev.scale * 1.2, 3)
    }));
  }, []);

  const zoomOut = useCallback(() => {
    setTransform(prev => ({
      ...prev,
      scale: Math.max(prev.scale / 1.2, 0.5)
    }));
  }, []);

  const resetZoom = useCallback(() => {
    setTransform({
      scale: 1,
      translateX: 0,
      translateY: 0
    });
  }, []);

  // Get distance between two touch points
  const getTouchDistance = useCallback((touch1: React.Touch, touch2: React.Touch) => {
    const dx = touch1.clientX - touch2.clientX;
    const dy = touch1.clientY - touch2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }, []);

  // Touch event handlers for pinch zoom and pan
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    
    if (e.touches.length === 1) {
      // Single touch - start pan
      setIsDragging(true);
      setLastTouch({
        x: e.touches[0].clientX,
        y: e.touches[0].clientY
      });
    } else if (e.touches.length === 2) {
      // Two touches - start pinch zoom
      setIsDragging(false);
      setLastPinchDistance(getTouchDistance(e.touches[0], e.touches[1]));
      setLastTouch({
        x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
        y: (e.touches[0].clientY + e.touches[1].clientY) / 2
      });
    }
  }, [getTouchDistance]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    
    if (e.touches.length === 1 && isDragging && lastTouch) {
      // Single touch - pan (adjust for zoom level)
      const deltaX = e.touches[0].clientX - lastTouch.x;
      const deltaY = e.touches[0].clientY - lastTouch.y;
      
      setTransform(prev => ({
        ...prev,
        translateX: prev.translateX + deltaX / prev.scale,
        translateY: prev.translateY + deltaY / prev.scale
      }));
      
      setLastTouch({
        x: e.touches[0].clientX,
        y: e.touches[0].clientY
      });
    } else if (e.touches.length === 2 && lastPinchDistance && lastTouch) {
      // Two touches - pinch zoom
      const currentDistance = getTouchDistance(e.touches[0], e.touches[1]);
      const scaleChange = currentDistance / lastPinchDistance;
      
      setTransform(prev => ({
        ...prev,
        scale: Math.min(Math.max(prev.scale * scaleChange, 0.5), 3)
      }));
      
      setLastPinchDistance(currentDistance);
    }
  }, [isDragging, lastTouch, lastPinchDistance, getTouchDistance]);

  const handleTouchEnd = useCallback(() => {
    setIsDragging(false);
    setLastTouch(null);
    setLastPinchDistance(null);
  }, []);

  // Mouse wheel zoom
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const scaleChange = e.deltaY > 0 ? 0.9 : 1.1;
    
    setTransform(prev => ({
      ...prev,
      scale: Math.min(Math.max(prev.scale * scaleChange, 0.5), 3)
    }));
  }, []);

  // Mouse event handlers for pan
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 0) { // Left mouse button
      setIsDragging(true);
      setLastTouch({
        x: e.clientX,
        y: e.clientY
      });
    }
  }, []);

  // Note: Mouse move handled by global listeners to avoid duplicate events

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setLastTouch(null);
  }, []);

  // Add global mouse events for dragging
  useEffect(() => {
    if (isDragging) {
      const handleGlobalMouseMove = (e: MouseEvent) => {
        if (lastTouch) {
          const deltaX = e.clientX - lastTouch.x;
          const deltaY = e.clientY - lastTouch.y;
          
          setTransform(prev => ({
            ...prev,
            translateX: prev.translateX + deltaX / prev.scale,
            translateY: prev.translateY + deltaY / prev.scale
          }));
          
          setLastTouch({
            x: e.clientX,
            y: e.clientY
          });
        }
      };

      const handleGlobalMouseUp = () => {
        setIsDragging(false);
        setLastTouch(null);
      };

      document.addEventListener('mousemove', handleGlobalMouseMove);
      document.addEventListener('mouseup', handleGlobalMouseUp);

      return () => {
        document.removeEventListener('mousemove', handleGlobalMouseMove);
        document.removeEventListener('mouseup', handleGlobalMouseUp);
      };
    }
  }, [isDragging, lastTouch]);

  return (
    <div className="relative w-full h-[900px] bg-croquet-field/20 border-2 border-croquet-boundary rounded-lg overflow-hidden">
      {/* Zoom Controls */}
      <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
        <Button
          size="icon"
          variant="outline"
          onClick={zoomIn}
          className="bg-white border-2 border-gray-300 shadow-lg hover:bg-gray-50"
          data-testid="zoom-in"
          title="Zoom In"
        >
          <ZoomIn className="h-5 w-5 text-gray-700" />
        </Button>
        <Button
          size="icon"
          variant="outline"
          onClick={zoomOut}
          className="bg-white border-2 border-gray-300 shadow-lg hover:bg-gray-50"
          data-testid="zoom-out"
          title="Zoom Out"
        >
          <ZoomOut className="h-5 w-5 text-gray-700" />
        </Button>
        <Button
          size="icon"
          variant="outline"
          onClick={resetZoom}
          className="bg-white border-2 border-gray-300 shadow-lg hover:bg-gray-50"
          data-testid="zoom-reset"
          title="Reset Zoom"
        >
          <RotateCcw className="h-5 w-5 text-gray-700" />
        </Button>
      </div>
      
      {/* Zoom level indicator */}
      <div className="absolute top-4 left-4 z-10 bg-white/90 backdrop-blur-sm px-2 py-1 rounded text-xs font-medium">
        <div className="absolute -top-6 left-0 bg-purple-200/90 px-1 py-0.5 text-xs font-bold text-black rounded">
          ZOOM INDICATOR
        </div>
        {Math.round(transform.scale * 100)}%
      </div>
      
      {/* Ball selection indicator */}
      {selectedBallId && (
        <div className="absolute top-16 left-4 z-10 bg-blue-500/90 text-white px-2 py-1 rounded text-xs font-medium">
          <div className="absolute -top-6 left-0 bg-green-200/90 px-1 py-0.5 text-xs font-bold text-black rounded">
            BALL SELECTOR
          </div>
          {(() => {
            const selectedBall = balls.find(b => b.id === selectedBallId);
            const player = players.find(p => p.ballIds.includes(selectedBallId));
            return `${selectedBall?.colorName} ball selected - Click field to place`;
          })()}
        </div>
      )}
      
      {/* Zoomable field container */}
      <div
        ref={fieldRef}
        className="relative w-full h-full touch-none select-none"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
      >
        <div className="absolute top-2 right-2 bg-orange-200/90 px-1 py-0.5 text-xs font-bold text-black rounded z-20">
          ZOOM CONTAINER
        </div>
        {/* Boundary wrapper - positions transform content within field boundary */}
        <div 
          className="absolute"
          style={{
            left: '20%',
            top: '-5%',
            width: '60%',
            height: '110%'
          }}
        >
          <div
            ref={transformRef}
            className="relative w-full h-full origin-center transition-transform duration-100"
            style={{
              transform: `translate(${transform.translateX}px, ${transform.translateY}px) scale(${transform.scale})`,
            }}
            onClick={handleFieldClick}
          >
          <div className="absolute top-2 right-2 bg-pink-200/90 px-1 py-0.5 text-xs font-bold text-black rounded z-20">
            TRANSFORM DIV
          </div>
          <div className="relative w-full h-full bg-croquet-field/20 p-4">
            <div className="absolute top-2 left-1/2 transform -translate-x-1/2 bg-cyan-200/90 px-1 py-0.5 text-xs font-bold text-black rounded z-20">
              MAIN FIELD DIV
            </div>
            {/* Field boundary visual border */}
            <div className="absolute inset-0 border border-croquet-boundary/50 rounded-md pointer-events-none">
              <div className="absolute top-2 left-2 bg-white/80 px-2 py-1 text-xs font-bold text-black rounded">
                BOUNDARY WRAPPER
              </div>
            </div>
            
            {/* Out of bounds line - positioned relative to boundary wrapper */}
            <div 
              className="absolute border-2 border-red-500/80 rounded-sm pointer-events-none"
              style={{
                left: '8.33%',  /* (25% - 20%) / 60% * 100% */
                top: '4.55%',   /* (0% - (-5%)) / 110% * 100% */
                width: '83.33%', /* 50% / 60% * 100% */
                height: '90.91%', /* 100% / 110% * 100% */
              }}
              title="Out of bounds area"
              role="img"
              aria-label="Out of bounds boundary"
            >
              <div className="absolute top-2 left-2 bg-white/80 px-2 py-1 text-xs font-bold text-black rounded">
                OUT OF BOUNDS
              </div>
            </div>
            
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
                  <div className="absolute -top-8 -left-4 bg-yellow-200/90 px-1 py-0.5 text-xs font-bold text-black rounded z-10">
                    {item.type === "wicket" ? `W${item.wicket}` : `STAKE${item.wicket}`}
                  </div>
                  {/* Wicket or stake */}
                  {item.type === "wicket" ? (
                    <button
                className={`
                  w-10 h-8 flex items-center justify-center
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
                <svg 
                  width="32" 
                  height="24" 
                  viewBox="0 0 32 24" 
                  className="drop-shadow-sm"
                >
                  {/* Wicket hoop - U-shaped metal frame */}
                  <path
                    d="M 6 20 L 6 8 Q 6 4 10 4 L 22 4 Q 26 4 26 8 L 26 20"
                    stroke="#6b7280"
                    strokeWidth="2.5"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Left post ground marker */}
                  <circle cx="6" cy="20" r="1.5" fill="#4b5563" />
                  {/* Right post ground marker */}
                  <circle cx="26" cy="20" r="1.5" fill="#4b5563" />
                  {/* Metal highlight on top */}
                  <path
                    d="M 8 6 Q 12 2 16 2 Q 20 2 24 6"
                    stroke="#9ca3af"
                    strokeWidth="1"
                    fill="none"
                    strokeLinecap="round"
                  />
                      </svg>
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
                    const isSelectedBall = ball.id === selectedBallId;
                    
                    return (
                      <button
                        key={ball.id}
                        className={`
                          absolute w-4 h-4 rounded-full border-2 shadow-sm cursor-pointer
                          transition-all duration-200
                          ${isSelectedBall ? 'border-blue-500 w-5 h-5' : isCurrentBall ? 'border-croquet-active' : 'border-white'}
                          ${isSelectedBall ? 'ring-2 ring-blue-500/50' : isCurrentBall ? 'ring-2 ring-croquet-active/50' : ''}
                          ${isInteractive ? 'hover:scale-110' : ''}
                        `}
                        style={{
                          backgroundColor: ball.color,
                          left: `${-8 + index * 10}px`,
                          top: `${-20 - index * 8}px`,
                        }}
                        onClick={(e) => {
                          e.stopPropagation(); // Prevent field click
                          handleBallSelect(ball.id);
                        }}
                        disabled={!isInteractive}
                        title={`${ball.colorName} ball${player ? ` (${player.name})` : ''} - Wicket ${ball.wicket}${isSelectedBall ? ' (Selected for positioning)' : ''}`}
                        data-testid={`ball-marker-${ball.id}`}
                      />
                    );
                  })}
                </div>
              );
            })}
            
            {/* Balls with custom positions */}
            {getBallsWithCustomPositions().map((ball) => {
              const player = players.find(p => p.ballIds.includes(ball.id));
              const isCurrentBall = ball.id === currentBallId;
              const isSelectedBall = ball.id === selectedBallId;
              
              return (
                <button
                  key={ball.id}
                  className={`
                    absolute w-4 h-4 rounded-full border-2 shadow-sm cursor-pointer
                    transition-all duration-200 transform -translate-x-1/2 -translate-y-1/2
                    ${isSelectedBall ? 'border-blue-500 w-5 h-5' : isCurrentBall ? 'border-croquet-active' : 'border-white'}
                    ${isSelectedBall ? 'ring-2 ring-blue-500/50' : isCurrentBall ? 'ring-2 ring-croquet-active/50' : ''}
                    ${isInteractive ? 'hover:scale-110' : ''}
                  `}
                  style={{
                    backgroundColor: ball.color,
                    left: `${ball.x}%`,
                    top: `${ball.y}%`,
                  }}
                  onClick={(e) => {
                    e.stopPropagation(); // Prevent field click
                    handleBallSelect(ball.id);
                  }}
                  disabled={!isInteractive}
                  title={`${ball.colorName} ball${player ? ` (${player.name})` : ''} - Wicket ${ball.wicket} - Custom position${isSelectedBall ? ' (Selected for positioning)' : ''}`}
                  data-testid={`ball-positioned-${ball.id}`}
                />
              );
            })}
            
          </div> {/* Close main field div */}
          </div> {/* Close transform div */}
        </div> {/* Close boundary wrapper */}
      </div> {/* Close zoom container */}
    </div> {/* Close root component div */}
  );
}

export default memo(CroquetField);