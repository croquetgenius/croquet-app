import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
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
    players: [
      {
        id: "1",
        name: "Alice Johnson",
        color: "#3b82f6",
        wicket: 6,
        isFinished: false,
        deadOn: ["2"]
      },
      {
        id: "2", 
        name: "Bob Smith",
        color: "#ef4444",
        wicket: 4,
        isFinished: false,
        deadOn: []
      },
      {
        id: "3",
        name: "Charlie Brown",
        color: "#10b981",
        wicket: 8,
        isFinished: false,
        deadOn: ["1"]
      },
      {
        id: "4",
        name: "Diana Prince",
        color: "#f59e0b",
        wicket: 9,
        isFinished: true,
        deadOn: []
      }
    ],
    currentPlayerIndex: 2,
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
  // From Replit Auth integration blueprint
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <Switch>
      {isLoading || !isAuthenticated ? (
        <Route path="/" component={Landing} />
      ) : (
        <>
          {/* Main croquet game - authenticated users only */}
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
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
