import { Player } from "@shared/schema";

interface WicketPosition {
  wicket: number;
  x: number;
  y: number;
  type: "wicket" | "stake";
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

  return (
    <div className="relative w-full h-[1000px] bg-croquet-field/20 border-2 border-croquet-boundary rounded-lg p-4">
      {/* Field boundary */}
      <div className="absolute inset-2 border border-croquet-boundary/50 rounded-md" />
      
      {/* Wickets and Stakes */}
      {wicketLayout.map((item) => {
        const playersAtWicket = item.type === "wicket" ? getPlayerAtWicket(item.wicket) : [];
        
        return (
          <div
            key={`${item.type}-${item.wicket}`}
            className="absolute transform -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${item.x}%`,
              top: `${item.y}%`,
            }}
          >
            {/* Wicket or stake */}
            {item.type === "wicket" ? (
              <button
                className={`
                  w-8 h-8 rounded-full border-2 border-croquet-wicket
                  flex items-center justify-center text-xs font-bold
                  ${item.wicket === 9 ? 'bg-croquet-wicket text-white' : 'bg-white text-croquet-wicket'}
                  ${isInteractive ? 'hover-elevate active-elevate-2 cursor-pointer' : 'cursor-default'}
                  transition-transform
                `}
                onClick={() => handleWicketClick(item.wicket)}
                disabled={!isInteractive}
                data-testid={`wicket-${item.wicket}`}
              >
                {item.wicket}
              </button>
            ) : (
              <div
                className="w-3 h-12 bg-croquet-wicket border border-croquet-boundary rounded-sm"
                title={item.wicket === 0 ? "Starting Stake" : "Turning Stake"}
                data-testid={`stake-${item.wicket}`}
              />
            )}
            
            {/* Players at this wicket */}
            {playersAtWicket.map((player, index) => (
              <div
                key={player.id}
                className="absolute w-3 h-3 rounded-full border border-white shadow-sm"
                style={{
                  backgroundColor: player.color,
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
      
      {/* Finished players */}
      {players.filter(player => player.isFinished).map((player, index) => (
        <div
          key={player.id}
          className="absolute bottom-2 right-2"
          style={{ marginRight: `${index * 16}px` }}
        >
          <div 
            className="w-4 h-4 rounded-full border-2 border-croquet-completed"
            style={{ backgroundColor: player.color }}
            title={`${player.name} - Finished!`}
            data-testid={`finished-player-${player.id}`}
          />
        </div>
      ))}
    </div>
  );
}