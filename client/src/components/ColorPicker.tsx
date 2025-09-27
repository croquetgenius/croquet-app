import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Palette } from "lucide-react";

interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  disabled?: boolean;
}

const PRESET_COLORS = [
  "#3b82f6", // Blue
  "#ef4444", // Red  
  "#10b981", // Green
  "#f59e0b", // Yellow
  "#8b5cf6", // Purple
  "#ec4899", // Pink
  "#06b6d4", // Cyan
  "#f97316", // Orange
  "#6b7280", // Gray
  "#84cc16", // Lime
  "#f43f5e", // Rose
  "#6366f1", // Indigo
];

export default function ColorPicker({ value, onChange, disabled = false }: ColorPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [customColor, setCustomColor] = useState(value);

  const handlePresetColor = (color: string) => {
    onChange(color);
    setCustomColor(color);
    setIsOpen(false);
    console.log(`Selected preset color: ${color}`);
  };

  const handleCustomColor = (color: string) => {
    setCustomColor(color);
    onChange(color);
    console.log(`Selected custom color: ${color}`);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled}
          className="w-12 h-8 p-0 border-2"
          style={{ backgroundColor: value }}
          data-testid="color-picker-trigger"
        >
          <span className="sr-only">Pick color</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-4" data-testid="color-picker-content">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4" />
            <span className="text-sm font-medium">Choose Color</span>
          </div>
          
          {/* Preset Colors */}
          <div>
            <div className="text-xs text-muted-foreground mb-2">Preset Colors</div>
            <div className="grid grid-cols-6 gap-2">
              {PRESET_COLORS.map((color) => (
                <button
                  key={color}
                  className={`
                    w-8 h-8 rounded border-2 hover-elevate active-elevate-2
                    ${value === color ? 'ring-2 ring-ring ring-offset-2' : ''}
                  `}
                  style={{ backgroundColor: color }}
                  onClick={() => handlePresetColor(color)}
                  data-testid={`preset-color-${color}`}
                />
              ))}
            </div>
          </div>

          {/* Custom Color */}
          <div>
            <div className="text-xs text-muted-foreground mb-2">Custom Color</div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={customColor}
                onChange={(e) => handleCustomColor(e.target.value)}
                className="w-8 h-8 rounded border border-input cursor-pointer"
                data-testid="custom-color-input"
              />
              <Input
                type="text"
                value={customColor}
                onChange={(e) => handleCustomColor(e.target.value)}
                placeholder="#000000"
                className="flex-1 font-mono text-xs"
                data-testid="custom-color-text"
              />
            </div>
          </div>

          {/* Preview */}
          <div className="flex items-center gap-2">
            <div className="text-xs text-muted-foreground">Preview:</div>
            <div
              className="w-6 h-6 rounded-full border border-input"
              style={{ backgroundColor: value }}
              data-testid="color-preview"
            />
            <div className="text-xs font-mono text-muted-foreground">
              {value}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}