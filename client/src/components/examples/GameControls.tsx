import GameControls from '../GameControls';

export default function GameControlsExample() {
  return (
    <GameControls 
      gameStatus="playing"
      currentPlayerName="Alice Johnson"
      playerCount={4}
      spectatorCount={3}
      onStartGame={() => console.log('Start game clicked')}
      onResetGame={() => console.log('Reset game clicked')}
      onShareMatch={() => console.log('Share match clicked')}
      onNextPlayer={() => console.log('Next player clicked')}
    />
  );
}