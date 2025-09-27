import { Player } from "@shared/schema";

interface WicketPosition {
  wicket: number;
  x: number;
  y: number;
}

interface CroquetFieldProps {
  players: Player[];
  wicketLayout: WicketPosition[];
  onWicketClick?: (wicketNumber: number) => void;
  isInteractive?: boolean;
}

export default function CroquetField({ 
  players, 
  wicketLayout, 
  onWicketClick, 
  isInteractive = true 
}: CroquetFieldProps) {
  const handleWicketClick = (wicketNumber: number) => {
    if (isInteractive && onWicketClick) {
      onWicketClick(wicketNumber);
      console.log(`Wicket ${wicketNumber} clicked`);
    }
  };

  const getPlayerAtWicket = (wicketNumber: number) => {
    return players.filter(player => player.wicket === wicketNumber && !player.isFinished);
  };

  const playerColors = [
    "bg-blue-500", "bg-red-500", "bg-green-500", "bg-yellow-500", 
    "bg-purple-500", "bg-pink-500", "bg-indigo-500", "bg-orange-500"
  ];

  return (
    <div className="relative w-full h-96 bg-croquet-field/20 border-2 border-croquet-boundary rounded-lg p-4">
      {/* Field boundary */}
      <div className="absolute inset-2 border border-croquet-boundary/50 rounded-md" />
      
      {/* Wickets */}
      {wicketLayout.map((wicket) => {
        const playersAtWicket = getPlayerAtWicket(wicket.wicket);
        
        return (
          <div
            key={wicket.wicket}
            className="absolute transform -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${wicket.x}%`,
              top: `${wicket.y}%`,
            }}
          >
            {/* Wicket */}
            <button
              className={`
                w-8 h-8 rounded-full border-2 border-croquet-wicket
                flex items-center justify-center text-xs font-bold
                ${wicket.wicket === 9 ? 'bg-croquet-wicket text-white' : 'bg-white text-croquet-wicket'}
                ${isInteractive ? 'hover-elevate active-elevate-2 cursor-pointer' : 'cursor-default'}
                transition-transform
              `}
              onClick={() => handleWicketClick(wicket.wicket)}
              disabled={!isInteractive}
              data-testid={`wicket-${wicket.wicket}`}
            >
              {wicket.wicket}
            </button>
            
            {/* Players at this wicket */}
            {playersAtWicket.map((player, index) => (
              <div
                key={player.id}
                className={`
                  absolute w-3 h-3 rounded-full border border-white
                  ${playerColors[players.indexOf(player) % playerColors.length]}
                  shadow-sm
                `}
                style={{
                  left: `${-6 + index * 8}px`,
                  top: `${-16 - index * 6}px`,
                }}
                title={`${player.name} - Wicket ${player.wicket}`}
                data-testid={`player-marker-${player.id}`}
              />
            ))}
          </div>
        );
      })}
      
      {/* Field labels */}
      <div className="absolute top-2 left-2 text-xs text-croquet-boundary font-medium">
        9-Wicket Field
      </div>
      
      {/* Finish players */}
      {players.filter(player => player.isFinished).map((player, index) => (
        <div
          key={player.id}
          className="absolute bottom-2 right-2"
          style={{ marginRight: `${index * 16}px` }}
        >
          <div 
            className={`
              w-4 h-4 rounded-full border-2 border-croquet-completed
              ${playerColors[players.indexOf(player) % playerColors.length]}
            `}
            title={`${player.name} - Finished!`}
            data-testid={`finished-player-${player.id}`}
          />
        </div>
      ))}
    </div>
  );
}