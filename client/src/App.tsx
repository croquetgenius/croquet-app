import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/hooks/useTheme";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import CroquetGame from "@/components/CroquetGame";
import SpectatorView from "@/components/SpectatorView";
import { Match } from "@shared/schema";

function SpectatorViewWrapper({ params }: { params: { shareCode: string } }) {
  const { data: match, isLoading, error } = useQuery({
    queryKey: ['/api/spectate', params.shareCode],
    queryFn: () => fetch(`/api/spectate/${params.shareCode}`)
      .then(res => {
        if (!res.ok) {
          throw new Error(res.status === 404 ? 'Match not found' : 'Failed to load match');
        }
        return res.json();
      }) as Promise<Match>,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="text-lg font-medium">Loading match...</div>
          <div className="text-sm text-muted-foreground mt-2">Please wait while we fetch the live game data</div>
        </div>
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="text-lg font-medium text-destructive">Match not found</div>
          <div className="text-sm text-muted-foreground mt-2">
            {error instanceof Error ? error.message : 'The shared match could not be found or is no longer available'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <SpectatorView 
      game={match.game}
      shareCode={params.shareCode}
      spectatorCount={match.spectatorCount}
    />
  );
}

function Router() {
  return (
    <Switch>
      {/* Main croquet game - accessible to all */}
      <Route path="/" component={CroquetGame} />
      
      {/* Spectator view for shared matches - accessible to all */}
      <Route path="/spectate/:shareCode" component={SpectatorViewWrapper} />
      
      {/* Landing page (optional, for users who want to sign in) */}
      <Route path="/login" component={Landing} />
      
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
