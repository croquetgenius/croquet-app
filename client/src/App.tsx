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
import { useEffect, useState } from "react";

function SpectatorViewWrapper({ params }: { params: { shareCode: string } }) {
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'reconnecting' | 'disconnected'>('connecting');
  const [sseError, setSseError] = useState<string | null>(null);

  // Generate or retrieve unique viewer ID for spectator deduplication
  const getViewerId = () => {
    let viewerId = localStorage.getItem('spectator-viewer-id');
    if (!viewerId) {
      viewerId = `viewer-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem('spectator-viewer-id', viewerId);
    }
    return viewerId;
  };

  // Initial fetch using React Query (for first render)
  const { data: match, isLoading, error } = useQuery({
    queryKey: ['/api/spectate', params.shareCode],
    queryFn: () => fetch(`/api/spectate/${params.shareCode}`)
      .then(res => {
        if (!res.ok) {
          throw new Error(res.status === 404 ? 'Match not found' : 'Failed to load match');
        }
        return res.json();
      }) as Promise<Match>,
    // Disable automatic refetching since we'll use SSE for updates
    refetchInterval: false,
    refetchOnWindowFocus: false,
  });

  // Set up SSE connection for real-time updates
  useEffect(() => {
    if (!match) return; // Wait for initial data to load

    let eventSource: EventSource | null = null;
    let retryTimeout: NodeJS.Timeout | null = null;

    const connectSSE = () => {
      try {
        setConnectionStatus('connecting');
        setSseError(null);
        
        const viewerId = getViewerId();
        eventSource = new EventSource(`/api/spectate/${params.shareCode}/stream?viewerId=${encodeURIComponent(viewerId)}`);
        
        eventSource.onopen = () => {
          console.log(`SSE connected to match ${params.shareCode}`);
          setConnectionStatus('connected');
          setSseError(null);
        };

        eventSource.onmessage = (event) => {
          try {
            const updatedMatch = JSON.parse(event.data) as Match;
            console.log(`Received SSE update for match ${params.shareCode}`);
            
            // Update React Query cache with new data
            queryClient.setQueryData(['/api/spectate', params.shareCode], updatedMatch);
          } catch (parseError) {
            console.error('Failed to parse SSE message:', parseError);
          }
        };

        eventSource.addEventListener('connected', (event) => {
          console.log('SSE connection established:', JSON.parse(event.data));
        });

        eventSource.addEventListener('disconnect', (event) => {
          console.log('SSE disconnected by server:', JSON.parse(event.data));
          setConnectionStatus('disconnected');
          setSseError('Match sharing has been disabled');
        });

        eventSource.addEventListener('error', (event) => {
          console.error('SSE error event:', event);
        });

        eventSource.onerror = (event) => {
          console.error('SSE connection error:', event);
          setConnectionStatus('reconnecting');
          
          if (eventSource?.readyState === EventSource.CLOSED) {
            setSseError('Connection lost. Attempting to reconnect...');
            // Retry connection after 3 seconds
            retryTimeout = setTimeout(() => {
              connectSSE();
            }, 3000);
          }
        };

      } catch (error) {
        console.error('Failed to establish SSE connection:', error);
        setConnectionStatus('disconnected');
        setSseError('Failed to connect to live updates');
      }
    };

    // Initial SSE connection
    connectSSE();

    // Cleanup function
    return () => {
      if (retryTimeout) {
        clearTimeout(retryTimeout);
      }
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [match, params.shareCode]);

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
    <div className="relative">
      {/* Connection Status Banner */}
      {(connectionStatus === 'reconnecting' || sseError) && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-yellow-500/90 text-yellow-950 px-4 py-2 text-center text-sm">
          {sseError || 'Reconnecting to live updates...'}
        </div>
      )}
      
      <SpectatorView 
        game={match.game}
        shareCode={params.shareCode}
        spectatorCount={match.spectatorCount}
      />
    </div>
  );
}

function HomeWrapper() {
  return <CroquetGame />;
}

function MatchWrapper({ params }: any) {
  return <CroquetGame initialMatchId={params.matchId} />;
}

function Router() {
  return (
    <Switch>
      {/* Main croquet game - accessible to all */}
      <Route path="/" component={HomeWrapper} />
      
      {/* Specific match game - accessible to all */}
      <Route path="/match/:matchId" component={MatchWrapper} />
      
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
