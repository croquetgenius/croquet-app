import { useState } from 'react';
import MatchShare from '../MatchShare';
import { Button } from '@/components/ui/button';

export default function MatchShareExample() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="space-y-4">
      <Button onClick={() => setIsOpen(true)}>
        Open Share Dialog
      </Button>
      <MatchShare 
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        shareCode="ABC123"
        spectatorCount={7}
        onGenerateShareCode={() => console.log('Generate share code')}
        onDisableSharing={() => console.log('Disable sharing')}
      />
    </div>
  );
}