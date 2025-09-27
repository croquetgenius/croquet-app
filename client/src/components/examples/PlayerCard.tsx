import PlayerCard from '../PlayerCard';
import { Player } from '@shared/schema';

export default function PlayerCardExample() {
  // todo: remove mock functionality
  const mockPlayer: Player = {
    id: "1",
    name: "Alice Johnson",
    wicket: 4,
    isFinished: false,
    deadOn: ["2", "3"]
  };

  const mockAllPlayers: Player[] = [
    mockPlayer,
    {
      id: "2",
      name: "Bob Smith", 
      wicket: 6,
      isFinished: false,
      deadOn: []
    },
    {
      id: "3",
      name: "Charlie Brown",
      wicket: 2,
      isFinished: false,
      deadOn: ["1"]
    }
  ];

  return (
    <PlayerCard 
      player={mockPlayer}
      isCurrentPlayer={true}
      allPlayers={mockAllPlayers}
      onAdvanceWicket={() => console.log('Advance wicket clicked')}
      onMarkDead={(id) => console.log(`Mark dead on ${id}`)}
      onRemoveDead={(id) => console.log(`Remove dead on ${id}`)}
    />
  );
}