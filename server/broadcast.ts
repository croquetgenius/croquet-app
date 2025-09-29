import { Response } from 'express';
import { Match } from '@shared/schema';
import { storage } from './storage.js';

interface SpectatorConnection {
  response: Response;
  shareCode: string;
  viewerId: string;
  connectedAt: Date;
}

class MatchBroadcaster {
  // Map of shareCode -> Map of viewerId -> Set of Response objects for active SSE connections
  private connections = new Map<string, Map<string, Set<Response>>>();
  
  // Grace period for viewer removal to handle transient disconnects (viewerId -> timeout)
  private removalTimeouts = new Map<string, NodeJS.Timeout>();
  private readonly RECONNECT_GRACE_PERIOD = 5000; // 5 seconds
  
  /**
   * Register a new spectator connection for SSE updates
   */
  addConnection(shareCode: string, response: Response, viewerId: string): void {
    if (!this.connections.has(shareCode)) {
      this.connections.set(shareCode, new Map());
    }
    
    const shareConnections = this.connections.get(shareCode)!;
    if (!shareConnections.has(viewerId)) {
      shareConnections.set(viewerId, new Set());
    }
    
    // Cancel any pending removal timeout for this viewer (reconnect case)
    const timeoutKey = `${shareCode}:${viewerId}`;
    const existingTimeout = this.removalTimeouts.get(timeoutKey);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
      this.removalTimeouts.delete(timeoutKey);
      console.log(`Viewer reconnected within grace period: ${viewerId} for match ${shareCode}`);
    }
    
    shareConnections.get(viewerId)!.add(response);
    
    // Clean up connection when client disconnects
    response.on('close', () => {
      this.removeConnection(shareCode, response, viewerId);
    });
    
    // Set up error handling
    response.on('error', (error) => {
      console.error(`SSE connection error for share code ${shareCode}:`, error);
      this.removeConnection(shareCode, response, viewerId);
    });
    
    const uniqueSpectators = shareConnections.size;
    const totalConnections = Array.from(shareConnections.values()).reduce((sum, connections) => sum + connections.size, 0);
    console.log(`Spectator connected to match ${shareCode}. Unique spectators: ${uniqueSpectators}, Total connections: ${totalConnections}`);
  }
  
  /**
   * Remove a spectator connection, with grace period for reconnects
   */
  private async removeConnection(shareCode: string, response: Response, viewerId: string): Promise<void> {
    const shareConnections = this.connections.get(shareCode);
    if (!shareConnections) return;
    
    const viewerConnections = shareConnections.get(viewerId);
    if (!viewerConnections) return;
    
    viewerConnections.delete(response);
    
    // If no more connections for this viewer, start grace period before removal
    if (viewerConnections.size === 0) {
      const timeoutKey = `${shareCode}:${viewerId}`;
      
      // Set a timeout to remove the viewer after grace period
      const timeout = setTimeout(async () => {
        await this.performViewerRemoval(shareCode, viewerId);
        this.removalTimeouts.delete(timeoutKey);
      }, this.RECONNECT_GRACE_PERIOD);
      
      this.removalTimeouts.set(timeoutKey, timeout);
      console.log(`Started grace period for viewer ${viewerId} in match ${shareCode}`);
    }
  }
  
  /**
   * Actually remove the viewer and update counts (called after grace period)
   */
  private async performViewerRemoval(shareCode: string, viewerId: string): Promise<void> {
    const shareConnections = this.connections.get(shareCode);
    if (!shareConnections) return;
    
    const viewerConnections = shareConnections.get(viewerId);
    // Double-check that viewer still has no connections
    if (!viewerConnections || viewerConnections.size === 0) {
      shareConnections.delete(viewerId);
      
      // If no more viewers for this share code, clean up the map entry
      if (shareConnections.size === 0) {
        this.connections.delete(shareCode);
      }
      
      // Update spectator count in database (count unique viewers, not connections)
      try {
        const match = await storage.getMatchByShareCode(shareCode);
        if (match && match.isShared) {
          await storage.updateMatch(match.id, {
            spectatorCount: Math.max(0, shareConnections.size)
          });
          
          // Get the updated match and broadcast it to remaining spectators
          const updatedMatch = await storage.getMatchByShareCode(shareCode);
          if (updatedMatch) {
            await this.broadcastMatchUpdate(match.id, updatedMatch);
          }
        }
      } catch (error) {
        console.error(`Failed to update spectator count for share code ${shareCode}:`, error);
      }
      
      const uniqueSpectators = shareConnections.size;
      console.log(`Viewer ${viewerId} permanently removed from match ${shareCode}. Unique spectators: ${uniqueSpectators}`);
    } else {
      console.log(`Viewer ${viewerId} reconnected before removal, keeping in match ${shareCode}`);
    }
  }
  
  /**
   * Broadcast match update to all connected spectators
   */
  async broadcastMatchUpdate(matchId: string, updatedMatch: Match): Promise<void> {
    // Only broadcast if match is shared
    if (!updatedMatch.isShared || !updatedMatch.shareCode) {
      return;
    }
    
    const shareConnections = this.connections.get(updatedMatch.shareCode);
    if (!shareConnections || shareConnections.size === 0) {
      return;
    }
    
    const updateData = JSON.stringify(updatedMatch);
    const sseMessage = `data: ${updateData}\n\n`;
    
    // Send update to all connected spectators
    const deadConnections: Array<{response: Response, viewerId: string}> = [];
    
    for (const [viewerId, viewerConnections] of Array.from(shareConnections.entries())) {
      for (const response of Array.from(viewerConnections)) {
        try {
          if (!response.destroyed) {
            response.write(sseMessage);
          } else {
            deadConnections.push({response, viewerId});
          }
        } catch (error) {
          console.error('Failed to send SSE update:', error);
          deadConnections.push({response, viewerId});
        }
      }
    }
    
    // Clean up dead connections
    for (const {response: deadResponse, viewerId} of deadConnections) {
      await this.removeConnection(updatedMatch.shareCode, deadResponse, viewerId);
    }
    
    const totalConnections = Array.from(shareConnections.values()).reduce((sum, connections) => sum + connections.size, 0);
    console.log(`Broadcasted update for match ${matchId} to ${shareConnections.size} unique spectators (${totalConnections - deadConnections.length} total connections)`);
  }
  
  /**
   * Send initial match state when spectator first connects
   */
  async sendInitialState(shareCode: string, response: Response): Promise<void> {
    try {
      const match = await storage.getMatchByShareCode(shareCode);
      if (!match) {
        response.write(`event: error\ndata: {"error": "Match not found"}\n\n`);
        return;
      }
      
      if (!match.isShared) {
        response.write(`event: error\ndata: {"error": "Match sharing is disabled"}\n\n`);
        return;
      }
      
      // Send initial state
      const initialData = JSON.stringify(match);
      response.write(`data: ${initialData}\n\n`);
      
    } catch (error) {
      console.error(`Failed to send initial state for share code ${shareCode}:`, error);
      response.write(`event: error\ndata: {"error": "Failed to load match"}\n\n`);
    }
  }
  
  /**
   * Update spectator count when new spectator connects
   */
  async updateSpectatorCount(shareCode: string): Promise<void> {
    const shareConnections = this.connections.get(shareCode);
    const spectatorCount = shareConnections ? shareConnections.size : 0;
    
    try {
      const match = await storage.getMatchByShareCode(shareCode);
      if (match && match.isShared) {
        await storage.updateMatch(match.id, {
          spectatorCount
        });
        
        // Get the updated match and broadcast it to all spectators
        const updatedMatch = await storage.getMatchByShareCode(shareCode);
        if (updatedMatch) {
          await this.broadcastMatchUpdate(match.id, updatedMatch);
        }
      }
    } catch (error) {
      console.error(`Failed to update spectator count for share code ${shareCode}:`, error);
    }
  }
  
  /**
   * Get current unique spectator count for a share code
   */
  getConnectionCount(shareCode: string): number {
    const shareConnections = this.connections.get(shareCode);
    return shareConnections ? shareConnections.size : 0;
  }
  
  /**
   * Disconnect all spectators for a share code (e.g., when sharing is disabled)
   */
  async disconnectAllSpectators(shareCode: string): Promise<void> {
    const shareConnections = this.connections.get(shareCode);
    if (!shareConnections) return;
    
    // Cancel any pending removal timeouts for this shareCode
    for (const [timeoutKey, timeout] of Array.from(this.removalTimeouts.entries())) {
      if (timeoutKey.startsWith(`${shareCode}:`)) {
        clearTimeout(timeout);
        this.removalTimeouts.delete(timeoutKey);
      }
    }
    
    // Send disconnect message and close all connections
    for (const [viewerId, viewerConnections] of Array.from(shareConnections.entries())) {
      for (const response of Array.from(viewerConnections)) {
        try {
          if (!response.destroyed) {
            response.write(`event: disconnect\ndata: {"reason": "Sharing disabled"}\n\n`);
            response.end();
          }
        } catch (error) {
          console.error('Failed to send disconnect message:', error);
        }
      }
    }
    
    // Clear all connections for this share code
    this.connections.delete(shareCode);
    console.log(`Disconnected all spectators from match ${shareCode}`);
  }
}

// Singleton instance
export const broadcaster = new MatchBroadcaster();