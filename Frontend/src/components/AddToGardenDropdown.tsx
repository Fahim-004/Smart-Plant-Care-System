import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Input } from './ui/input';
import { ScrollArea } from './ui/scroll-area';
import { Plus, Check } from 'lucide-react';
import { toast } from 'sonner';
import type { Garden } from './GardenTabs';

interface AddToGardenDropdownProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gardens: Garden[];
  plantId: number;
  plantName: string;
  onTogglePlantInGarden: (gardenId: string, plantId: number) => void;
  onCreateGarden: (name: string, plantId: number) => void;
  trigger: React.ReactNode;
}

export function AddToGardenDropdown({
  open,
  onOpenChange,
  gardens,
  plantId,
  plantName,
  onTogglePlantInGarden,
  onCreateGarden,
  trigger,
}: AddToGardenDropdownProps) {
  const [newGardenName, setNewGardenName] = useState('');

  const handleCreateGarden = () => {
    if (newGardenName.trim()) {
      onCreateGarden(newGardenName.trim(), plantId);
      toast.success(`Added "${plantName}" to ${newGardenName} garden`);
      setNewGardenName('');
      // Keep dropdown open as per requirement
    }
  };

  const isPlantInGarden = (garden: Garden) => {
    return garden.plantIds.includes(plantId);
  };

  const handleToggle = (garden: Garden) => {
    const wasInGarden = isPlantInGarden(garden);
    onTogglePlantInGarden(garden.id, plantId);
    
    // Show appropriate toast
    if (wasInGarden) {
      toast.success(`Removed "${plantName}" from ${garden.name}`);
    } else {
      toast.success(`Added "${plantName}" to ${garden.name}`);
    }
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        {trigger}
      </PopoverTrigger>
      <PopoverContent 
        className="w-80 p-4 bg-white border-green-200 shadow-lg" 
        align="center"
        side="top"
        sideOffset={8}
      >
        <div className="space-y-4">
          <div>
            <h4 className="text-green-900 mb-3">Add to Garden</h4>
            
            {gardens.length > 0 ? (
              <ScrollArea className="max-h-48">
                <div className="space-y-1">
                  {gardens.map((garden) => {
                    const isSelected = isPlantInGarden(garden);
                    return (
                      <div
                        key={garden.id}
                        className={`flex items-center space-x-3 p-2 rounded-lg cursor-pointer transition-colors ${
                          isSelected ? 'bg-green-50' : 'hover:bg-gray-50'
                        }`}
                        onClick={() => handleToggle(garden)}
                      >
                        <Checkbox
                          id={`garden-${garden.id}`}
                          checked={isSelected}
                          onCheckedChange={() => handleToggle(garden)}
                          className="data-[state=checked]:bg-green-600 data-[state=checked]:border-green-600"
                        />
                        <label
                          htmlFor={`garden-${garden.id}`}
                          className="flex-1 text-green-800 cursor-pointer select-none"
                        >
                          {garden.name}
                          <span className="text-green-600 text-sm ml-2">
                            ({garden.plantIds.length})
                          </span>
                        </label>
                        {isSelected && (
                          <Check className="w-4 h-4 text-green-600" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            ) : (
              <p className="text-green-600 text-sm mb-3">No gardens yet. Create one below!</p>
            )}
          </div>

          {/* Inline Create Garden */}
          <div className="border-t border-green-100 pt-3 space-y-2">
            <p className="text-green-700 text-sm">Create new garden</p>
            <div className="flex gap-2">
              <Input
                placeholder="Garden name"
                value={newGardenName}
                onChange={(e) => setNewGardenName(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    handleCreateGarden();
                  }
                }}
                className="flex-1 border-green-200 focus:border-green-400 text-sm"
              />
              <Button
                onClick={handleCreateGarden}
                disabled={!newGardenName.trim()}
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white px-3"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}