import CroquetField from '../CroquetField';
import { Player } from '@shared/schema';

export default function CroquetFieldExample() {
  // todo: remove mock functionality
  const mockPlayers: Player[] = [
    {
      id: "1",
      name: "Alice",
      wicket: 3,
      isFinished: false,
      deadOn: []
    },
    {
      id: "2", 
      name: "Bob",
      wicket: 5,
      isFinished: false,
      deadOn: ["1"]
    },
    {
      id: "3",
      name: "Charlie", 
      wicket: 9,
      isFinished: true,
      deadOn: []
    }
  ];

  const mockWicketLayout = [
    { wicket: 1, x: 10, y: 50 },
    { wicket: 2, x: 25, y: 25 },
    { wicket: 3, x: 50, y: 10 },
    { wicket: 4, x: 75, y: 25 },
    { wicket: 5, x: 90, y: 50 },
    { wicket: 6, x: 75, y: 75 },
    { wicket: 7, x: 50, y: 90 },
    { wicket: 8, x: 25, y: 75 },
    { wicket: 9, x: 50, y: 50 }
  ];

  return (
    <CroquetField 
      players={mockPlayers}
      wicketLayout={mockWicketLayout}
      onWicketClick={(wicketNumber) => console.log(`Wicket ${wicketNumber} clicked`)}
    />
  );
}