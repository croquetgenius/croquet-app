import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import { ThemeProvider } from "@/hooks/useTheme";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import CroquetGame from "@/components/CroquetGame";
import SpectatorView from "@/components/SpectatorView";
import { Game, STANDARD_9_WICKET_LAYOUT } from "@shared/schema";

// todo: remove mock functionality
function SpectatorViewWrapper({ params }: { params: { shareCode: string } }) {
  // Mock data for spectator view
  const mockGame: Game = {
    id: "game-1",
    mode: "doubles",
    players: [
      { id: "1", name: "Alice Johnson", ballIds: ["ball-1"] },
      { id: "2", name: "Bob Smith", ballIds: ["ball-2"] },
      { id: "3", name: "Charlie Brown", ballIds: ["ball-3"] },
      { id: "4", name: "Diana Prince", ballIds: ["ball-4"] }
    ],
    balls: [
      { id: "ball-1", playerId: "1", color: "#3b82f6", colorName: "Blue", wicket: 6, isFinished: false, deadOn: ["ball-2"] },
      { id: "ball-2", playerId: "2", color: "#ef4444", colorName: "Red", wicket: 4, isFinished: false, deadOn: [] },
      { id: "ball-3", playerId: "3", color: "#10b981", colorName: "Black", wicket: 8, isFinished: false, deadOn: ["ball-1"] },
      { id: "ball-4", playerId: "4", color: "#f59e0b", colorName: "Yellow", wicket: 9, isFinished: true, deadOn: [] }
    ],
    currentBallIndex: 2,
    turnOrder: ["ball-1", "ball-2", "ball-3", "ball-4"],
    status: "playing",
    createdAt: new Date(),
    wicketLayout: STANDARD_9_WICKET_LAYOUT
  };

  return (
    <SpectatorView 
      game={mockGame}
      shareCode={params.shareCode}
      spectatorCount={5}
    />
  );
}

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <Switch>
      {isLoading || !isAuthenticated ? (
        <Route path="/" component={Landing} />
      ) : (
        <>
          <Route path="/" component={CroquetGame} />
        </>
      )}
      
      {/* Spectator view for shared matches - accessible to all */}
      <Route path="/spectate/:shareCode" component={SpectatorViewWrapper} />
      
      {/* Fallback to 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
