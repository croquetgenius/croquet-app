import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import CroquetGame from "@/components/CroquetGame";
import SpectatorView from "@/components/SpectatorView";
import { Game } from "@shared/schema";

// todo: remove mock functionality
function SpectatorViewWrapper({ params }: { params: { shareCode: string } }) {
  // Mock data for spectator view
  const mockGame: Game = {
    id: "game-1",
    players: [
      {
        id: "1",
        name: "Alice Johnson",
        wicket: 6,
        isFinished: false,
        deadOn: ["2"]
      },
      {
        id: "2", 
        name: "Bob Smith",
        wicket: 4,
        isFinished: false,
        deadOn: []
      },
      {
        id: "3",
        name: "Charlie Brown",
        wicket: 8,
        isFinished: false,
        deadOn: ["1"]
      },
      {
        id: "4",
        name: "Diana Prince",
        wicket: 9,
        isFinished: true,
        deadOn: []
      }
    ],
    currentPlayerIndex: 2,
    status: "playing",
    createdAt: new Date(),
    wicketLayout: [
      { wicket: 1, x: 10, y: 50 },
      { wicket: 2, x: 25, y: 25 },
      { wicket: 3, x: 50, y: 10 },
      { wicket: 4, x: 75, y: 25 },
      { wicket: 5, x: 90, y: 50 },
      { wicket: 6, x: 75, y: 75 },
      { wicket: 7, x: 50, y: 90 },
      { wicket: 8, x: 25, y: 75 },
      { wicket: 9, x: 50, y: 50 }
    ]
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
  return (
    <Switch>
      {/* Main croquet game */}
      <Route path="/" component={CroquetGame} />
      
      {/* Spectator view for shared matches */}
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
