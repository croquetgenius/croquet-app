import SpectatorView from '../SpectatorView';
import { Game, STANDARD_9_WICKET_LAYOUT } from '@shared/schema';

export default function SpectatorViewExample() {
  // todo: remove mock functionality
  const mockGame: Game = {
    id: "game-1",
    players: [
      {
        id: "1",
        name: "Alice Johnson",
        color: "#3b82f6",
        wicket: 5,
        isFinished: false,
        deadOn: ["2"]
      },
      {
        id: "2", 
        name: "Bob Smith",
        color: "#ef4444",
        wicket: 3,
        isFinished: false,
        deadOn: []
      },
      {
        id: "3",
        name: "Charlie Brown",
        color: "#10b981",
        wicket: 7,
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
    currentPlayerIndex: 1,
    status: "playing",
    createdAt: new Date(),
    wicketLayout: STANDARD_9_WICKET_LAYOUT
  };

  return (
    <SpectatorView 
      game={mockGame}
      shareCode="ABC123"
      spectatorCount={8}
    />
  );
}