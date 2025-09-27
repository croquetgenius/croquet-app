import CroquetField from '../CroquetField';
import { Player, STANDARD_9_WICKET_LAYOUT } from '@shared/schema';

export default function CroquetFieldExample() {
  // todo: remove mock functionality
  const mockPlayers: Player[] = [
    {
      id: "1",
      name: "Alice",
      color: "#3b82f6",
      wicket: 3,
      isFinished: false,
      deadOn: []
    },
    {
      id: "2", 
      name: "Bob",
      color: "#ef4444",
      wicket: 5,
      isFinished: false,
      deadOn: ["1"]
    },
    {
      id: "3",
      name: "Charlie", 
      color: "#10b981",
      wicket: 9,
      isFinished: true,
      deadOn: []
    }
  ];

  const mockWicketLayout = STANDARD_9_WICKET_LAYOUT;

  return (
    <CroquetField 
      players={mockPlayers}
      wicketLayout={mockWicketLayout}
      onWicketClick={(wicketNumber) => console.log(`Wicket ${wicketNumber} clicked`)}
    />
  );
}