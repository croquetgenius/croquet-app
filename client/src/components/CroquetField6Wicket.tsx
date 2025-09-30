import { memo, useCallback, useState, useRef, useEffect } from "react";
import { Ball, Player, GameMode } from "@shared/schema";
import { ZoomIn, ZoomOut, RotateCcw, Route, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";

interface WicketPosition {
  wicket: number;
  x: number;
  y: number;
  type: "wicket" | "stake";
}

interface CroquetField6WicketProps {
  balls: Ball[];
  players: Player[];
  gameMode: GameMode;
  wicketLayout: WicketPosition[];
  onBallWicketClick?: (ballId: string, wicketNumber: number) => void;
  onBallPositionUpdate?: (ballId: string, x: number, y: number) => void;
  currentBallId?: string;
  isInteractive?: boolean;
}

interface Transform {
  scale: number;
  translateX: number;
  translateY: number;
}

function CroquetField6Wicket({ 
  balls, 
  players,
  gameMode,
  wicketLayout, 
  onBallWicketClick, 
  onBallPositionUpdate,
  currentBallId,
  isInteractive = true 
}: CroquetField6WicketProps) {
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
  
  const isPanningRef = useRef(false);
  const pendingTransformRef = useRef<Transform | null>(null);
  const activeTransformRef = useRef<Transform>({ scale: 1, translateX: 0, translateY: 0 });
  const animationFrameRef = useRef<number | null>(null);
  const cachedBallRadiusRef = useRef<{ x: number; y: number } | null>(null);
  const lastCacheSizeRef = useRef<{ width: number; height: number } | null>(null);
  
  const [selectedBallId, setSelectedBallId] = useState<string | null>(null);
  
  const [dragState, setDragState] = useState<{
    ballId: string;
    isDragging: boolean;
    startPos: { x: number; y: number };
    currentPos: { x: number; y: number };
    previewPos: { x: number; y: number };
    snapTarget: string | null;
  } | null>(null);

  useEffect(() => {
    const isMobile = window.innerWidth <= 768;
    if (isMobile) {
      setTransform({
        scale: 0.8,
        translateX: 0,
        translateY: 0
      });
    }
  }, []);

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
      (ball.x === undefined || ball.y === undefined)
    );
  }, [balls]);

  const getBallsWithCustomPositions = useCallback(() => {
    return balls.filter(ball => 
      !ball.isFinished && 
      ball.x !== undefined && 
      ball.y !== undefined
    );
  }, [balls]);

  const [collisionAnimation, setCollisionAnimation] = useState<{ballIds: [string, string], x: number, y: number} | null>(null);
  
  // Toggle states for ball trails and wicket markers
  const [showTrails, setShowTrails] = useState(false);
  const [showMarkers, setShowMarkers] = useState(false);

  const handleBallSelect = useCallback((ballId: string) => {
    if (isInteractive && !dragState) {
      setSelectedBallId(ballId === selectedBallId ? null : ballId);
      console.log(`Selected ball ${ballId} for positioning`);
    }
  }, [isInteractive, selectedBallId, dragState]);

  const getDynamicBallRadius = useCallback(() => {
    if (!transformRef.current) return { x: 1.8, y: 1.8 };
    
    const fieldWidth = transformRef.current.clientWidth;
    const fieldHeight = transformRef.current.clientHeight;
    
    if (cachedBallRadiusRef.current && lastCacheSizeRef.current &&
        lastCacheSizeRef.current.width === fieldWidth && 
        lastCacheSizeRef.current.height === fieldHeight) {
      return cachedBallRadiusRef.current;
    }
    
    const ballPixelRadius = 8;
    const radiusPercentageX = (ballPixelRadius / fieldWidth) * 100;
    const radiusPercentageY = (ballPixelRadius / fieldHeight) * 100;
    
    const result = { 
      x: radiusPercentageX * 1.1, 
      y: radiusPercentageY * 1.1 
    };
    
    cachedBallRadiusRef.current = result;
    lastCacheSizeRef.current = { width: fieldWidth, height: fieldHeight };
    
    return result;
  }, []);

  useEffect(() => {
    activeTransformRef.current = transform;
  }, [transform]);

  const applyPendingTransform = useCallback(() => {
    if (pendingTransformRef.current && transformRef.current) {
      const { scale, translateX, translateY } = pendingTransformRef.current;
      
      transformRef.current.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
      
      if (isPanningRef.current) {
        transformRef.current.style.transitionDuration = '0ms';
      }
      
      activeTransformRef.current = { ...pendingTransformRef.current };
      
      pendingTransformRef.current = null;
      animationFrameRef.current = null;
    }
  }, []);

  const scheduleTransformUpdate = useCallback((newTransform: Transform) => {
    pendingTransformRef.current = newTransform;
    
    if (animationFrameRef.current === null) {
      animationFrameRef.current = requestAnimationFrame(applyPendingTransform);
    }
  }, [applyPendingTransform]);

  const commitTransform = useCallback(() => {
    setTransform(activeTransformRef.current);
    
    if (transformRef.current) {
      transformRef.current.style.transitionDuration = '';
    }
    
    isPanningRef.current = false;
    
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    
    pendingTransformRef.current = null;
  }, []);

  const checkCollision = useCallback((x1: number, y1: number, x2: number, y2: number) => {
    const dx = x1 - x2;
    const dy = y1 - y2;
    const ballRadius = getDynamicBallRadius();
    
    const normalizedDx = dx / (ballRadius.x * 2.2);
    const normalizedDy = dy / (ballRadius.y * 2.2);
    const ellipticalDistance = Math.sqrt(normalizedDx * normalizedDx + normalizedDy * normalizedDy);
    
    return ellipticalDistance < 1;
  }, [getDynamicBallRadius]);

  const calculateSnapPosition = useCallback((placedX: number, placedY: number, targetX: number, targetY: number) => {
    if (!transformRef.current) return { x: placedX, y: placedY };
    
    const dx = placedX - targetX;
    const dy = placedY - targetY;
    
    if (dx === 0 && dy === 0) {
      const ballRadius = getDynamicBallRadius();
      return { x: targetX + ballRadius.x * 2.0, y: targetY };
    }
    
    const distance = Math.sqrt(dx * dx + dy * dy);
    const directionX = dx / distance;
    const directionY = dy / distance;
    
    const snapPixelDistance = 16;
    
    const fieldWidth = transformRef.current.clientWidth;
    const fieldHeight = transformRef.current.clientHeight;
    const snapPercentageX = (snapPixelDistance / fieldWidth) * 100;
    const snapPercentageY = (snapPixelDistance / fieldHeight) * 100;
    
    const snappedX = targetX + directionX * snapPercentageX;
    const snappedY = targetY + directionY * snapPercentageY;
    
    const boundedX = Math.max(0, Math.min(100, snappedX));
    const boundedY = Math.max(0, Math.min(100, snappedY));
    
    return { x: boundedX, y: boundedY };
  }, [getDynamicBallRadius]);

  const calculateDragPreview = useCallback((mouseX: number, mouseY: number, draggedBallId: string) => {
    if (!transformRef.current) return { x: mouseX, y: mouseY, snapTarget: null };
    
    const rect = transformRef.current.getBoundingClientRect();
    const x = ((mouseX - rect.left) / rect.width) * 100;
    const y = ((mouseY - rect.top) / rect.height) * 100;
    
    const boundedX = Math.max(0, Math.min(100, x));
    const boundedY = Math.max(0, Math.min(100, y));
    
    const allPositionedBalls = getBallsWithCustomPositions().filter(ball => ball.id !== draggedBallId);
    let finalX = boundedX;
    let finalY = boundedY;
    let snapTarget: string | null = null;
    
    for (const existingBall of allPositionedBalls) {
      if (existingBall.x !== undefined && existingBall.y !== undefined) {
        if (checkCollision(boundedX, boundedY, existingBall.x, existingBall.y)) {
          const snapPos = calculateSnapPosition(boundedX, boundedY, existingBall.x, existingBall.y);
          finalX = snapPos.x;
          finalY = snapPos.y;
          snapTarget = existingBall.id;
          break;
        }
      }
    }
    
    return { x: finalX, y: finalY, snapTarget };
  }, [getBallsWithCustomPositions, checkCollision, calculateSnapPosition]);

  const handleBallDragStart = useCallback((e: React.MouseEvent, ballId: string) => {
    if (!isInteractive) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    const ball = balls.find(b => b.id === ballId);
    if (!ball) return;
    
    let startX, startY;
    if (ball.x !== undefined && ball.y !== undefined) {
      startX = ball.x;
      startY = ball.y;
    } else {
      const wicket = wicketLayout.find(w => w.wicket === ball.wicket && w.type === 'wicket');
      if (wicket) {
        startX = wicket.x;
        startY = wicket.y;
      } else {
        startX = 50;
        startY = 50;
      }
    }
    
    const preview = calculateDragPreview(e.clientX, e.clientY, ballId);
    
    setDragState({
      ballId,
      isDragging: true,
      startPos: { x: startX, y: startY },
      currentPos: { x: e.clientX, y: e.clientY },
      previewPos: { x: preview.x, y: preview.y },
      snapTarget: preview.snapTarget
    });
    
    setSelectedBallId(null);
    
    console.log(`Started dragging ${ball.colorName} ball`);
  }, [isInteractive, balls, wicketLayout, calculateDragPreview]);

  const handleBallDragMove = useCallback((e: MouseEvent) => {
    if (!dragState || !dragState.isDragging) return;
    
    const preview = calculateDragPreview(e.clientX, e.clientY, dragState.ballId);
    
    setDragState(prev => prev ? {
      ...prev,
      currentPos: { x: e.clientX, y: e.clientY },
      previewPos: { x: preview.x, y: preview.y },
      snapTarget: preview.snapTarget
    } : null);
  }, [dragState, calculateDragPreview]);

  const handleBallDragEnd = useCallback((e: MouseEvent) => {
    if (!dragState || !dragState.isDragging || !onBallPositionUpdate) {
      setDragState(null);
      return;
    }
    
    const { ballId, previewPos, snapTarget } = dragState;
    const ball = balls.find(b => b.id === ballId);
    
    onBallPositionUpdate(ballId, previewPos.x, previewPos.y);
    
    if (snapTarget) {
      const targetBall = balls.find(b => b.id === snapTarget);
      if (targetBall && targetBall.x !== undefined && targetBall.y !== undefined) {
        setCollisionAnimation({
          ballIds: [ballId, snapTarget],
          x: (previewPos.x + targetBall.x) / 2,
          y: (previewPos.y + targetBall.y) / 2
        });
        
        setTimeout(() => setCollisionAnimation(null), 600);
        
        console.log(`Ball collision! ${ball?.colorName} snapped to position (${previewPos.x.toFixed(1)}%, ${previewPos.y.toFixed(1)}%)`);
      }
    } else {
      console.log(`Placed ball ${ball?.colorName} at position (${previewPos.x.toFixed(1)}%, ${previewPos.y.toFixed(1)}%)`);
    }
    
    setDragState(null);
  }, [dragState, balls, onBallPositionUpdate, setCollisionAnimation]);

  const handleBallTouchStart = useCallback((e: React.TouchEvent, ballId: string) => {
    if (!isInteractive || e.touches.length !== 1) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    const ball = balls.find(b => b.id === ballId);
    if (!ball) return;
    
    const touch = e.touches[0];
    
    let startX, startY;
    if (ball.x !== undefined && ball.y !== undefined) {
      startX = ball.x;
      startY = ball.y;
    } else {
      const wicket = wicketLayout.find(w => w.wicket === ball.wicket && w.type === 'wicket');
      if (wicket) {
        startX = wicket.x;
        startY = wicket.y;
      } else {
        startX = 50;
        startY = 50;
      }
    }
    
    const preview = calculateDragPreview(touch.clientX, touch.clientY, ballId);
    
    setDragState({
      ballId,
      isDragging: true,
      startPos: { x: startX, y: startY },
      currentPos: { x: touch.clientX, y: touch.clientY },
      previewPos: { x: preview.x, y: preview.y },
      snapTarget: preview.snapTarget
    });
    
    setSelectedBallId(null);
    
    console.log(`Started dragging ${ball.colorName} ball (touch)`);
  }, [isInteractive, balls, wicketLayout, calculateDragPreview]);

  const handleBallTouchMove = useCallback((e: TouchEvent) => {
    if (!dragState || !dragState.isDragging || e.touches.length !== 1) return;
    
    e.preventDefault();
    const touch = e.touches[0];
    const preview = calculateDragPreview(touch.clientX, touch.clientY, dragState.ballId);
    
    setDragState(prev => prev ? {
      ...prev,
      currentPos: { x: touch.clientX, y: touch.clientY },
      previewPos: { x: preview.x, y: preview.y },
      snapTarget: preview.snapTarget
    } : null);
  }, [dragState, calculateDragPreview]);

  const handleBallTouchEnd = useCallback((e: TouchEvent) => {
    if (!dragState || !dragState.isDragging || !onBallPositionUpdate) {
      setDragState(null);
      return;
    }
    
    e.preventDefault();
    
    const { ballId, previewPos, snapTarget } = dragState;
    const ball = balls.find(b => b.id === ballId);
    
    onBallPositionUpdate(ballId, previewPos.x, previewPos.y);
    
    if (snapTarget) {
      const targetBall = balls.find(b => b.id === snapTarget);
      if (targetBall && targetBall.x !== undefined && targetBall.y !== undefined) {
        setCollisionAnimation({
          ballIds: [ballId, snapTarget],
          x: (previewPos.x + targetBall.x) / 2,
          y: (previewPos.y + targetBall.y) / 2
        });
        
        setTimeout(() => setCollisionAnimation(null), 600);
        
        console.log(`Ball collision! ${ball?.colorName} snapped to position (${previewPos.x.toFixed(1)}%, ${previewPos.y.toFixed(1)}%) (touch)`);
      }
    } else {
      console.log(`Placed ball ${ball?.colorName} at position (${previewPos.x.toFixed(1)}%, ${previewPos.y.toFixed(1)}%) (touch)`);
    }
    
    setDragState(null);
  }, [dragState, balls, onBallPositionUpdate, setCollisionAnimation]);

  const handleFieldClick = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    if (!isInteractive || !selectedBallId || !onBallPositionUpdate || !transformRef.current) {
      return;
    }

    const rect = transformRef.current.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;

    const boundedX = Math.max(0, Math.min(100, x));
    const boundedY = Math.max(0, Math.min(100, y));

    const allPositionedBalls = getBallsWithCustomPositions().filter(ball => ball.id !== selectedBallId);
    let finalX = boundedX;
    let finalY = boundedY;
    let collisionDetected = false;
    let targetBall: any = null;

    for (const existingBall of allPositionedBalls) {
      if (existingBall.x !== undefined && existingBall.y !== undefined) {
        if (checkCollision(boundedX, boundedY, existingBall.x, existingBall.y)) {
          const snapPos = calculateSnapPosition(boundedX, boundedY, existingBall.x, existingBall.y);
          finalX = snapPos.x;
          finalY = snapPos.y;
          collisionDetected = true;
          targetBall = existingBall;
          break;
        }
      }
    }

    onBallPositionUpdate(selectedBallId, finalX, finalY);

    if (collisionDetected && targetBall) {
      setCollisionAnimation({
        ballIds: [selectedBallId, targetBall.id],
        x: (finalX + targetBall.x!) / 2,
        y: (finalY + targetBall.y!) / 2
      });
      
      setTimeout(() => setCollisionAnimation(null), 600);
    }

    setSelectedBallId(null);
    
    const ball = balls.find(b => b.id === selectedBallId);
    if (collisionDetected) {
      console.log(`Ball collision! ${ball?.colorName} snapped to position (${finalX.toFixed(1)}%, ${finalY.toFixed(1)}%)`);
    } else {
      console.log(`Placed ball ${ball?.colorName} at position (${finalX.toFixed(1)}%, ${finalY.toFixed(1)}%)`);
    }
  }, [isInteractive, selectedBallId, onBallPositionUpdate, balls, getBallsWithCustomPositions, checkCollision, calculateSnapPosition]);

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

  const getTouchDistance = useCallback((touch1: React.Touch, touch2: React.Touch) => {
    const dx = touch1.clientX - touch2.clientX;
    const dy = touch1.clientY - touch2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }, []);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (dragState?.isDragging) return;
    
    if (e.touches.length === 1) {
      isPanningRef.current = true;
      setIsDragging(true);
      setLastTouch({
        x: e.touches[0].clientX,
        y: e.touches[0].clientY
      });
    } else if (e.touches.length === 2) {
      isPanningRef.current = true;
      setIsDragging(false);
      setLastPinchDistance(getTouchDistance(e.touches[0], e.touches[1]));
      setLastTouch({
        x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
        y: (e.touches[0].clientY + e.touches[1].clientY) / 2
      });
    }
  }, [getTouchDistance, dragState]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (dragState?.isDragging) return;
    
    if (e.touches.length === 1 && isDragging && lastTouch) {
      const deltaX = e.touches[0].clientX - lastTouch.x;
      const deltaY = e.touches[0].clientY - lastTouch.y;
      
      const currentTransform = activeTransformRef.current;
      const newTransform = {
        ...currentTransform,
        translateX: currentTransform.translateX + deltaX / currentTransform.scale,
        translateY: currentTransform.translateY + deltaY / currentTransform.scale
      };
      
      scheduleTransformUpdate(newTransform);
      
      setLastTouch({
        x: e.touches[0].clientX,
        y: e.touches[0].clientY
      });
    } else if (e.touches.length === 2 && lastPinchDistance && lastTouch) {
      const currentDistance = getTouchDistance(e.touches[0], e.touches[1]);
      const scaleChange = currentDistance / lastPinchDistance;
      
      const currentTransform = activeTransformRef.current;
      const newTransform = {
        ...currentTransform,
        scale: Math.min(Math.max(currentTransform.scale * scaleChange, 0.5), 3)
      };
      
      scheduleTransformUpdate(newTransform);
      
      setLastPinchDistance(currentDistance);
    }
  }, [isDragging, lastTouch, lastPinchDistance, getTouchDistance, dragState, scheduleTransformUpdate]);

  const handleTouchEnd = useCallback(() => {
    commitTransform();
    setIsDragging(false);
    setLastTouch(null);
    setLastPinchDistance(null);
  }, [commitTransform]);

  useEffect(() => {
    const fieldElement = fieldRef.current;
    if (!fieldElement) return;

    const handleTouchStartNative = (e: TouchEvent) => {
      if (dragState?.isDragging) return;
      e.preventDefault();
    };

    const handleTouchMoveNative = (e: TouchEvent) => {
      if (dragState?.isDragging) return;
      e.preventDefault();
    };

    fieldElement.addEventListener('touchstart', handleTouchStartNative, { passive: false });
    fieldElement.addEventListener('touchmove', handleTouchMoveNative, { passive: false });

    return () => {
      fieldElement.removeEventListener('touchstart', handleTouchStartNative);
      fieldElement.removeEventListener('touchmove', handleTouchMoveNative);
    };
  }, [dragState?.isDragging]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const scaleChange = e.deltaY > 0 ? 0.9 : 1.1;
    
    const currentTransform = activeTransformRef.current;
    const newTransform = {
      ...currentTransform,
      scale: Math.min(Math.max(currentTransform.scale * scaleChange, 0.5), 3)
    };
    
    setTransform(newTransform);
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 0) {
      setIsDragging(true);
      setLastTouch({
        x: e.clientX,
        y: e.clientY
      });
    }
  }, []);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setLastTouch(null);
  }, []);

  useEffect(() => {
    if (isDragging && !dragState) {
      isPanningRef.current = true;
      
      const handleGlobalMouseMove = (e: MouseEvent) => {
        if (lastTouch) {
          const deltaX = e.clientX - lastTouch.x;
          const deltaY = e.clientY - lastTouch.y;
          
          const currentTransform = activeTransformRef.current;
          const newTransform = {
            ...currentTransform,
            translateX: currentTransform.translateX + deltaX / currentTransform.scale,
            translateY: currentTransform.translateY + deltaY / currentTransform.scale
          };
          
          scheduleTransformUpdate(newTransform);
          
          setLastTouch({
            x: e.clientX,
            y: e.clientY
          });
        }
      };

      const handleGlobalMouseUp = () => {
        commitTransform();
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
  }, [isDragging, lastTouch, dragState, scheduleTransformUpdate, commitTransform]);

  useEffect(() => {
    if (dragState?.isDragging) {
      document.addEventListener('mousemove', handleBallDragMove);
      document.addEventListener('mouseup', handleBallDragEnd);

      return () => {
        document.removeEventListener('mousemove', handleBallDragMove);
        document.removeEventListener('mouseup', handleBallDragEnd);
      };
    }
  }, [dragState?.isDragging, handleBallDragMove, handleBallDragEnd]);

  useEffect(() => {
    if (dragState?.isDragging) {
      document.addEventListener('touchmove', handleBallTouchMove, { passive: false });
      document.addEventListener('touchend', handleBallTouchEnd, { passive: false });

      return () => {
        document.removeEventListener('touchmove', handleBallTouchMove);
        document.removeEventListener('touchend', handleBallTouchEnd);
      };
    }
  }, [dragState?.isDragging, handleBallTouchMove, handleBallTouchEnd]);

  return (
    <div className="relative w-full aspect-[84/105] max-w-[600px] max-h-[90vh] mx-auto bg-croquet-field/20 border-2 border-croquet-boundary rounded-lg overflow-hidden">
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
        
        <div className="h-px bg-gray-300 my-1" />
        
        <Button
          size="icon"
          variant="outline"
          onClick={() => setShowTrails(!showTrails)}
          className={`border-2 shadow-lg ${showTrails ? 'bg-blue-100 border-blue-400' : 'bg-white border-gray-300 hover:bg-gray-50'}`}
          data-testid="toggle-trails"
          title="Toggle Ball Trails"
        >
          <Route className={`h-5 w-5 ${showTrails ? 'text-blue-700' : 'text-gray-700'}`} />
        </Button>
        <Button
          size="icon"
          variant="outline"
          onClick={() => setShowMarkers(!showMarkers)}
          className={`border-2 shadow-lg ${showMarkers ? 'bg-green-100 border-green-400' : 'bg-white border-gray-300 hover:bg-gray-50'}`}
          data-testid="toggle-markers"
          title="Toggle Wicket Markers"
        >
          <MapPin className={`h-5 w-5 ${showMarkers ? 'text-green-700' : 'text-gray-700'}`} />
        </Button>
      </div>
      
      <div className="absolute top-4 left-4 z-10 bg-white/90 backdrop-blur-sm px-2 py-1 rounded text-xs font-medium">
        {Math.round(transform.scale * 100)}%
      </div>
      
      {selectedBallId && (
        <div className="absolute top-16 left-4 z-10 bg-blue-500/90 text-white px-2 py-1 rounded text-xs font-medium">
          {(() => {
            const selectedBall = balls.find(b => b.id === selectedBallId);
            const player = players.find(p => p.ballIds.includes(selectedBallId));
            return `${selectedBall?.colorName} ball selected - Click field to place`;
          })()}
        </div>
      )}
      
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
        <div
          ref={transformRef}
          className="relative w-full h-full origin-center"
          style={{
            transform: `translate(${transform.translateX}px, ${transform.translateY}px) scale(${transform.scale})`,
            transitionProperty: 'transform',
            transitionDuration: '100ms',
          }}
          onClick={handleFieldClick}
        >
          <div className="relative w-full h-full">
            <div 
              className="absolute border-4 border-croquet-boundary rounded-md bg-croquet-field/10"
              style={{
                left: '0%',
                top: '0%',
                width: '100%',
                height: '100%'
              }}
              title="84×105 field boundary"
              role="img"
              aria-label="Field boundary (84×105)"
            />

            {showTrails && (
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none z-10"
                style={{ overflow: 'visible' }}
              >
                <defs>
                  {balls.map((ball) => (
                    <linearGradient
                      key={`trail-gradient-${ball.id}`}
                      id={`trail-gradient-${ball.id}`}
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0%" stopColor={ball.color} stopOpacity="0.3" />
                      <stop offset="100%" stopColor={ball.color} stopOpacity="1" />
                    </linearGradient>
                  ))}
                </defs>
                {balls.map((ball) => {
                  if (
                    !ball.isFinished &&
                    ball.positionHistory &&
                    ball.positionHistory.length > 0 &&
                    ball.x !== undefined &&
                    ball.y !== undefined
                  ) {
                    const points = [...ball.positionHistory, { x: ball.x, y: ball.y }];
                    const pathData = points
                      .map((point, index) => {
                        const command = index === 0 ? 'M' : 'L';
                        return `${command} ${point.x} ${point.y}`;
                      })
                      .join(' ');

                    return (
                      <path
                        key={`trail-${ball.id}`}
                        d={pathData}
                        stroke={`url(#trail-gradient-${ball.id})`}
                        strokeWidth="2.5"
                        strokeDasharray="4 3"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    );
                  }
                  return null;
                })}
              </svg>
            )}
      
            {wicketLayout.map((item) => {
              const ballsAtWicket = item.type === "wicket" ? getBallsAtWicket(item.wicket) : [];
              
              const markerBallData = [
                { color: '#3B82F6', name: 'Blue', id: balls[0]?.id },
                { color: '#EF4444', name: 'Red', id: balls[1]?.id },
                { color: '#1F2937', name: 'Black', id: balls[2]?.id },
                { color: '#EAB308', name: 'Yellow', id: balls[3]?.id },
              ];
              
              return (
                <div
                  key={`${item.type}-${item.wicket}`}
                  className="absolute transform -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${item.x}%`,
                    top: `${item.y}%`,
                  }}
                >
                  {showMarkers && item.type === "wicket" && (
                    <div
                      className="absolute flex flex-col gap-1"
                      style={{
                        left: '-20px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                      }}
                    >
                      {markerBallData.map((markerBall, index) => {
                        const ball = balls.find(b => b.id === markerBall.id);
                        if (!ball) return null;

                        const isCleared = ball.wicket > item.wicket;
                        const isTarget = ball.wicket === item.wicket;
                        const isNotCleared = ball.wicket < item.wicket;

                        let circleClasses = 'w-2 h-2 rounded-full cursor-pointer transition-all duration-200';
                        let circleStyle: React.CSSProperties = {
                          backgroundColor: markerBall.color,
                        };

                        if (isNotCleared) {
                          circleClasses += ' opacity-30';
                        } else if (isTarget) {
                          circleClasses += ' wicket-glow-animation';
                          circleStyle.color = markerBall.color;
                        } else if (isCleared) {
                          circleClasses += ' opacity-100';
                        }

                        return (
                          <button
                            key={`${markerBall.name}-${item.wicket}`}
                            className={circleClasses}
                            style={circleStyle}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBallWicketClick(markerBall.id, item.wicket);
                            }}
                            disabled={!isInteractive}
                            data-testid={`wicket-marker-${item.wicket}-${markerBall.name.toLowerCase()}`}
                            title={`${markerBall.name} ball - Wicket ${item.wicket}${isTarget ? ' (Current)' : isCleared ? ' (Cleared)' : ''}`}
                          />
                        );
                      })}
                    </div>
                  )}

                  {item.type === "wicket" ? (
                    <div
                      className="w-10 h-8 flex items-center justify-center"
                      data-testid={`wicket-${item.wicket}`}
                      role="img"
                      aria-label={`Wicket ${item.wicket}`}
                    >
                      <svg 
                        width="32" 
                        height="24" 
                        viewBox="0 0 32 24" 
                        className="drop-shadow-sm"
                      >
                        <path
                          d="M 6 20 L 6 8 Q 6 4 10 4 L 22 4 Q 26 4 26 8 L 26 20"
                          stroke="#6b7280"
                          strokeWidth="2.5"
                          fill="none"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx="6" cy="20" r="1.5" fill="#4b5563" />
                        <circle cx="26" cy="20" r="1.5" fill="#4b5563" />
                        <path
                          d="M 8 6 Q 12 2 16 2 Q 20 2 24 6"
                          stroke="#9ca3af"
                          strokeWidth="1"
                          fill="none"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  ) : (
                    <div
                      className="w-4 h-10 flex items-center justify-center"
                      data-testid={item.wicket === 0 ? "stake-center" : "stake"}
                      role="img"
                      aria-label={item.wicket === 0 ? "Center Stake" : "Stake"}
                    >
                      <svg 
                        width="12" 
                        height="36" 
                        viewBox="0 0 12 36" 
                        className="drop-shadow-sm"
                      >
                        <rect
                          x="3"
                          y="8"
                          width="6"
                          height="26"
                          fill="#8B4513"
                          stroke="#654321"
                          strokeWidth="0.5"
                          rx="1"
                        />
                        <path
                          d="M 3 8 L 6 2 L 9 8 Z"
                          fill="#A0522D"
                          stroke="#654321"
                          strokeWidth="0.5"
                        />
                        <line x1="4" y1="12" x2="8" y2="12" stroke="#654321" strokeWidth="0.3" opacity="0.6"/>
                        <line x1="4" y1="18" x2="8" y2="18" stroke="#654321" strokeWidth="0.3" opacity="0.4"/>
                        <line x1="4" y1="24" x2="8" y2="24" stroke="#654321" strokeWidth="0.3" opacity="0.6"/>
                        <line x1="4" y1="30" x2="8" y2="30" stroke="#654321" strokeWidth="0.3" opacity="0.4"/>
                        <rect
                          x="2.5"
                          y="33"
                          width="7"
                          height="2"
                          fill="#4a5d2a"
                          opacity="0.7"
                          rx="0.5"
                        />
                        <line x1="4" y1="10" x2="4" y2="32" stroke="#D2B48C" strokeWidth="0.8" opacity="0.3"/>
                      </svg>
                    </div>
                  )}
                  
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
                        onMouseDown={(e) => {
                          if (e.button === 0) {
                            handleBallDragStart(e, ball.id);
                          }
                        }}
                        onTouchStart={(e) => {
                          handleBallTouchStart(e, ball.id);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!dragState) {
                            handleBallSelect(ball.id);
                          }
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
                  onMouseDown={(e) => {
                    if (e.button === 0) {
                      handleBallDragStart(e, ball.id);
                    }
                  }}
                  onTouchStart={(e) => {
                    handleBallTouchStart(e, ball.id);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!dragState) {
                      handleBallSelect(ball.id);
                    }
                  }}
                  disabled={!isInteractive}
                  title={`${ball.colorName} ball${player ? ` (${player.name})` : ''} - Wicket ${ball.wicket} - Custom position${isSelectedBall ? ' (Selected for positioning)' : ''}`}
                  data-testid={`ball-positioned-${ball.id}`}
                />
              );
            })}

            {dragState?.isDragging && (
              <>
                {dragState.snapTarget && (() => {
                  const targetBall = balls.find(b => b.id === dragState.snapTarget);
                  if (targetBall && targetBall.x !== undefined && targetBall.y !== undefined) {
                    return (
                      <div
                        className="absolute w-8 h-8 rounded-full border-2 border-yellow-400 border-dashed transform -translate-x-1/2 -translate-y-1/2 animate-pulse pointer-events-none"
                        style={{
                          left: `${targetBall.x}%`,
                          top: `${targetBall.y}%`,
                        }}
                        aria-label="Snap target"
                      />
                    );
                  }
                  return null;
                })()}
                
                <div
                  className="absolute w-4 h-4 rounded-full border-2 border-white border-dashed transform -translate-x-1/2 -translate-y-1/2 opacity-70 pointer-events-none z-20"
                  style={{
                    backgroundColor: (() => {
                      const draggedBall = balls.find(b => b.id === dragState.ballId);
                      return draggedBall?.color || '#666';
                    })(),
                    left: `${dragState.previewPos.x}%`,
                    top: `${dragState.previewPos.y}%`,
                  }}
                  aria-label="Ball preview position"
                />
                
                {dragState.snapTarget && (() => {
                  const targetBall = balls.find(b => b.id === dragState.snapTarget);
                  if (targetBall && targetBall.x !== undefined && targetBall.y !== undefined) {
                    const dx = dragState.previewPos.x - targetBall.x;
                    const dy = dragState.previewPos.y - targetBall.y;
                    const length = Math.sqrt(dx * dx + dy * dy);
                    const angle = Math.atan2(dy, dx) * (180 / Math.PI);
                    const centerX = (dragState.previewPos.x + targetBall.x) / 2;
                    const centerY = (dragState.previewPos.y + targetBall.y) / 2;
                    
                    return (
                      <div
                        className="absolute h-0.5 bg-yellow-400 opacity-60 transform -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                        style={{
                          left: `${centerX}%`,
                          top: `${centerY}%`,
                          width: `${length}%`,
                          transformOrigin: 'center',
                          transform: `translate(-50%, -50%) rotate(${angle}deg)`,
                        }}
                        aria-label="Snap connection"
                      />
                    );
                  }
                  return null;
                })()}
              </>
            )}

            {collisionAnimation && (
              <div
                className="absolute pointer-events-none transform -translate-x-1/2 -translate-y-1/2 z-20"
                style={{
                  left: `${collisionAnimation.x}%`,
                  top: `${collisionAnimation.y}%`,
                }}
              >
                <div className="relative">
                  <div className="absolute inset-0 w-8 h-8 -ml-4 -mt-4 bg-yellow-300 rounded-full animate-ping opacity-75" />
                  <div className="absolute inset-0 w-6 h-6 -ml-3 -mt-3 bg-white rounded-full animate-ping animation-delay-75 opacity-50" />
                  
                  <div className="absolute inset-0 w-12 h-12 -ml-6 -mt-6 border-2 border-orange-400 rounded-full animate-ping animation-delay-150 opacity-60" />
                  
                  <div className="absolute inset-0 w-2 h-2 -ml-1 -mt-1 bg-yellow-400 rounded-full animate-bounce opacity-90" />
                  <div className="absolute inset-0 w-1 h-1 -ml-2 -mt-3 bg-orange-300 rounded-full animate-bounce animation-delay-100 opacity-80" />
                  <div className="absolute inset-0 w-1 h-1 ml-2 -mt-2 bg-yellow-500 rounded-full animate-bounce animation-delay-200 opacity-70" />
                </div>
              </div>
            )}
      
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(CroquetField6Wicket);
