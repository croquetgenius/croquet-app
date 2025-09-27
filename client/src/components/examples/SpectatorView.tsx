import SpectatorView from '../SpectatorView';
import { Game } from '@shared/schema';

export default function SpectatorViewExample() {
  // todo: remove mock functionality
  const mockGame: Game = {
    id: "game-1",
    players: [
      {
        id: "1",
        name: "Alice Johnson",
        wicket: 5,
        isFinished: false,
        deadOn: ["2"]
      },
      {
        id: "2", 
        name: "Bob Smith",
        wicket: 3,
        isFinished: false,
        deadOn: []
      },
      {
        id: "3",
        name: "Charlie Brown",
        wicket: 7,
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
    currentPlayerIndex: 1,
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
      shareCode="ABC123"
      spectatorCount={8}
    />
  );
}