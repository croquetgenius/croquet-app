import { Response } from 'express';
import { Match } from '@shared/schema';
import { storage } from './storage.js';

interface SpectatorConnection {
  response: Response;
  shareCode: string;
  connectedAt: Date;
}

class MatchBroadcaster {
  // Map of shareCode -> Set of Response objects for active SSE connections
  private connections = new Map<string, Set<Response>>();
  
  /**
   * Register a new spectator connection for SSE updates
   */
  addConnection(shareCode: string, response: Response): void {
    if (!this.connections.has(shareCode)) {
      this.connections.set(shareCode, new Set());
    }
    
    this.connections.get(shareCode)!.add(response);
    
    // Clean up connection when client disconnects
    response.on('close', () => {
      this.removeConnection(shareCode, response);
    });
    
    // Set up error handling
    response.on('error', (error) => {
      console.error(`SSE connection error for share code ${shareCode}:`, error);
      this.removeConnection(shareCode, response);
    });
    
    console.log(`Spectator connected to match ${shareCode}. Active connections: ${this.connections.get(shareCode)!.size}`);
  }
  
  /**
   * Remove a spectator connection and decrement spectator count
   */
  private async removeConnection(shareCode: string, response: Response): Promise<void> {
    const connections = this.connections.get(shareCode);
    if (!connections) return;
    
    connections.delete(response);
    
    // If no more connections for this share code, clean up the map entry
    if (connections.size === 0) {
      this.connections.delete(shareCode);
    }
    
    // Update spectator count in database
    try {
      const match = await storage.getMatchByShareCode(shareCode);
      if (match && match.isShared) {
        await storage.updateMatch(match.id, {
          spectatorCount: Math.max(0, connections.size)
        });
      }
    } catch (error) {
      console.error(`Failed to update spectator count for share code ${shareCode}:`, error);
    }
    
    console.log(`Spectator disconnected from match ${shareCode}. Active connections: ${connections.size}`);
  }
  
  /**
   * Broadcast match update to all connected spectators
   */
  async broadcastMatchUpdate(matchId: string, updatedMatch: Match): Promise<void> {
    // Only broadcast if match is shared
    if (!updatedMatch.isShared || !updatedMatch.shareCode) {
      return;
    }
    
    const connections = this.connections.get(updatedMatch.shareCode);
    if (!connections || connections.size === 0) {
      return;
    }
    
    const updateData = JSON.stringify(updatedMatch);
    const sseMessage = `data: ${updateData}\n\n`;
    
    // Send update to all connected spectators
    const deadConnections: Response[] = [];
    
    for (const response of Array.from(connections)) {
      try {
        if (!response.destroyed) {
          response.write(sseMessage);
        } else {
          deadConnections.push(response);
        }
      } catch (error) {
        console.error('Failed to send SSE update:', error);
        deadConnections.push(response);
      }
    }
    
    // Clean up dead connections
    for (const deadResponse of deadConnections) {
      await this.removeConnection(updatedMatch.shareCode, deadResponse);
    }
    
    console.log(`Broadcasted update for match ${matchId} to ${connections.size - deadConnections.length} spectators`);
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
    const connections = this.connections.get(shareCode);
    const spectatorCount = connections ? connections.size : 0;
    
    try {
      const match = await storage.getMatchByShareCode(shareCode);
      if (match && match.isShared) {
        await storage.updateMatch(match.id, {
          spectatorCount
        });
      }
    } catch (error) {
      console.error(`Failed to update spectator count for share code ${shareCode}:`, error);
    }
  }
  
  /**
   * Get current connection count for a share code
   */
  getConnectionCount(shareCode: string): number {
    const connections = this.connections.get(shareCode);
    return connections ? connections.size : 0;
  }
  
  /**
   * Disconnect all spectators for a share code (e.g., when sharing is disabled)
   */
  async disconnectAllSpectators(shareCode: string): Promise<void> {
    const connections = this.connections.get(shareCode);
    if (!connections) return;
    
    // Send disconnect message and close all connections
    for (const response of Array.from(connections)) {
      try {
        if (!response.destroyed) {
          response.write(`event: disconnect\ndata: {"reason": "Sharing disabled"}\n\n`);
          response.end();
        }
      } catch (error) {
        console.error('Failed to send disconnect message:', error);
      }
    }
    
    // Clear all connections for this share code
    this.connections.delete(shareCode);
    console.log(`Disconnected all spectators from match ${shareCode}`);
  }
}

// Singleton instance
export const broadcaster = new MatchBroadcaster();