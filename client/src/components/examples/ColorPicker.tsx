import { useState } from 'react';
import ColorPicker from '../ColorPicker';

export default function ColorPickerExample() {
  const [selectedColor, setSelectedColor] = useState("#3b82f6");

  return (
    <div className="space-y-4 p-4">
      <div className="text-sm text-muted-foreground">
        Selected Color: {selectedColor}
      </div>
      <ColorPicker 
        value={selectedColor}
        onChange={setSelectedColor}
      />
    </div>
  );
}