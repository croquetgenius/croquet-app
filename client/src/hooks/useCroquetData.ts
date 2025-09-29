import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Match, GameMode, STANDARD_9_WICKET_LAYOUT } from '@shared/schema';
import { useAuth } from './useAuth';

// API request types
export interface CreateMatchRequest {
  mode: GameMode;
  playerNames: string[];
  teamNames?: string[];
  teamColorPreference?: string;
  fieldType?: "9-wicket" | "6-wicket";
  isShared?: boolean;
  spectatorCount?: number;
}

// Import proper types
import { Player, Ball } from '@shared/schema';

// Normalized data structures for efficient lookups
export interface NormalizedMatchData {
  matches: Match[];
  userMatches: Match[] | undefined;
  defaultMatch: Match;
  currentMatchId: string;
  setCurrentMatchId: (id: string) => void;
  isLoading: boolean;
  // Memoized lookup maps for performance
  matchesById: Record<string, Match>;
  playersById: Record<string, Player>;
  ballsById: Record<string, Ball>;
  playerByBallId: Record<string, Player>;
  currentMatch: Match;
}

export interface CroquetMutations {
  createMatch: (data: CreateMatchRequest) => Promise<any>;
  updateMatch: (id: string, updates: Partial<Match>) => Promise<any>;
  deleteMatch: (id: string) => Promise<any>;
  isCreating: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
}

export function useCroquetData(): NormalizedMatchData & CroquetMutations {
  const { user } = useAuth();

  // Default match for when no matches exist
  const defaultMatch: Match = useMemo(() => ({
    id: "default-match",
    isShared: false,
    spectatorCount: 0,
    game: {
      id: "default-game", 
      mode: "singles",
      fieldType: "9-wicket",
      players: [],
      balls: [],
      turnOrder: [],
      currentBallIndex: 0,
      status: "setup",
      createdAt: new Date(),
      wicketLayout: STANDARD_9_WICKET_LAYOUT
    }
  }), []);

  // Query for user's match history (only when authenticated)
  const { data: userMatches, isLoading: isLoadingHistory } = useQuery({
    queryKey: ['/api/users/me/matches'],
    enabled: !!user,
  });

  // Query for all matches (used for main match list)
  const { data: allMatches, isLoading: isLoadingMatches } = useQuery({
    queryKey: ['/api/matches'],
  });

  // Normalized matches array
  const matches: Match[] = useMemo(() => 
    Array.isArray(allMatches) ? allMatches : [], 
    [allMatches]
  );

  // Current match state
  const [currentMatchId, setCurrentMatchId] = useState<string>(() => {
    return matches.length > 0 ? matches[0].id : defaultMatch.id;
  });

  // Update currentMatchId when matches data loads from API
  useEffect(() => {
    if (Array.isArray(allMatches) && allMatches.length > 0) {
      // If current match ID doesn't exist in loaded matches, switch to first match
      if (!allMatches.find(m => m.id === currentMatchId)) {
        setCurrentMatchId(allMatches[0].id);
      }
    } else if (!isLoadingMatches) {
      // If no matches loaded and not loading, use default
      setCurrentMatchId(defaultMatch.id);
    }
  }, [allMatches, isLoadingMatches, currentMatchId, defaultMatch.id]);

  // Memoized lookup maps for performance optimization
  const matchesById = useMemo(() => {
    const map: Record<string, Match> = {};
    matches.forEach(match => {
      map[match.id] = match;
    });
    map[defaultMatch.id] = defaultMatch;
    return map;
  }, [matches, defaultMatch]);

  const currentMatch = useMemo(() => 
    matchesById[currentMatchId] || defaultMatch,
    [matchesById, currentMatchId, defaultMatch]
  );

  const playersById = useMemo(() => {
    const map: Record<string, Player> = {};
    currentMatch.game.players?.forEach(player => {
      map[player.id] = player;
    });
    return map;
  }, [currentMatch.game.players]);

  const ballsById = useMemo(() => {
    const map: Record<string, Ball> = {};
    currentMatch.game.balls?.forEach(ball => {
      map[ball.id] = ball;
    });
    return map;
  }, [currentMatch.game.balls]);

  // Additional optimized selectors for O(1) lookups
  const playerByBallId = useMemo(() => {
    const map: Record<string, Player> = {};
    currentMatch.game.players?.forEach(player => {
      player.ballIds.forEach(ballId => {
        map[ballId] = player;
      });
    });
    return map;
  }, [currentMatch.game.players]);

  // Mutations for match operations with scoped invalidation
  const createMatchMutation = useMutation({
    mutationFn: async (matchData: CreateMatchRequest) => {
      const response = await apiRequest('POST', '/api/matches', matchData);
      return response.json();
    },
    onSuccess: () => {
      // Scoped invalidation instead of blanket invalidation
      queryClient.invalidateQueries({ queryKey: ['/api/matches'] });
      if (user) {
        queryClient.invalidateQueries({ queryKey: ['/api/users/me/matches'] });
      }
    },
  });

  const updateMatchMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Match> }) => {
      const response = await apiRequest('PUT', `/api/matches/${id}`, updates);
      return response.json();
    },
    onMutate: async ({ id, updates }) => {
      // Cancel outgoing queries to prevent race conditions
      await queryClient.cancelQueries({ queryKey: ['/api/matches'] });
      await queryClient.cancelQueries({ queryKey: ['/api/matches', id] });
      
      // Get current data for rollback
      const previousMatches = queryClient.getQueryData<Match[]>(['/api/matches']);
      const previousCurrentMatch = queryClient.getQueryData<Match>(['/api/matches', id]);
      
      // Optimistically update matches list - instant UI response!
      queryClient.setQueryData<Match[]>(['/api/matches'], (old) =>
        old?.map((match) => (match.id === id ? { ...match, ...updates } : match)) || []
      );
      
      // Optimistically update individual match
      queryClient.setQueryData<Match>(['/api/matches', id], (old) =>
        old ? { ...old, ...updates } : undefined
      );
      
      return { previousMatches, previousCurrentMatch, id };
    },
    onError: (err, { id }, context) => {
      // Rollback optimistic updates on error
      if (context?.previousMatches) {
        queryClient.setQueryData(['/api/matches'], context.previousMatches);
      }
      if (context?.previousCurrentMatch) {
        queryClient.setQueryData(['/api/matches', id], context.previousCurrentMatch);
      }
      console.error('Match update failed, rolled back:', err);
    },
    onSettled: (data, error, { id }) => {
      // Always refetch to ensure consistency after mutation completes
      queryClient.invalidateQueries({ queryKey: ['/api/matches'] });
      if (user) {
        queryClient.invalidateQueries({ queryKey: ['/api/users/me/matches'] });
      }
    },
  });

  const deleteMatchMutation = useMutation({
    mutationFn: async (matchId: string) => {
      const response = await apiRequest('DELETE', `/api/matches/${matchId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/matches'] });
      if (user) {
        queryClient.invalidateQueries({ queryKey: ['/api/users/me/matches'] });
      }
    },
  });

  return {
    // Data
    matches,
    userMatches: Array.isArray(userMatches) ? userMatches : undefined,
    defaultMatch,
    currentMatchId,
    setCurrentMatchId,
    isLoading: isLoadingMatches || isLoadingHistory,
    
    // Optimized lookups
    matchesById,
    playersById,
    ballsById,
    playerByBallId,
    currentMatch,
    
    // Mutations
    createMatch: createMatchMutation.mutateAsync,
    updateMatch: (id: string, updates: Partial<Match>) => 
      updateMatchMutation.mutateAsync({ id, updates }),
    deleteMatch: deleteMatchMutation.mutateAsync,
    isCreating: createMatchMutation.isPending,
    isUpdating: updateMatchMutation.isPending,
    isDeleting: deleteMatchMutation.isPending,
  };
}