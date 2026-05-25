import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { ScrollArea } from './ui/scroll-area';
import { Button } from './ui/button';
import { Plus } from 'lucide-react';

export interface PredefinedPlant {
  encodedValue: number;
  name: string;
  emoji: string;
}

const predefinedPlants: PredefinedPlant[] = [
  { encodedValue: 0, name: 'Aloe Vera', emoji: '🌵' },
  { encodedValue: 1, name: 'Areca Palm', emoji: '🌴' },
  { encodedValue: 2, name: 'Betel Leaf', emoji: '🍃' },
  { encodedValue: 3, name: 'Chinese Evergreen', emoji: '🌿' },
  { encodedValue: 4, name: 'Coleus', emoji: '🍂' },
  { encodedValue: 5, name: 'Curry Leaf', emoji: '🌿' },
  { encodedValue: 6, name: 'Ixora', emoji: '🌺' },
  { encodedValue: 7, name: 'Jasmine', emoji: '🌼' },
  { encodedValue: 8, name: 'Lemongrass', emoji: '🍋' },
  { encodedValue: 9, name: 'Money Plant', emoji: '💵' },
  { encodedValue: 10, name: 'Peace Lily', emoji: '🌸' },
  { encodedValue: 11, name: 'Rubber Plant', emoji: '🌳' },
  { encodedValue: 12, name: 'Snake Plant', emoji: '🌱' },
  { encodedValue: 13, name: 'Spider Plant', emoji: '🍃' },
  { encodedValue: 14, name: 'Tulsi', emoji: '🌿' },
];

interface AddPlantPopoverProps {
  onSelectPlant: (plant: { id: number; name: string }) => void;
}

export function AddPlantPopover({ onSelectPlant }: AddPlantPopoverProps) {
  const [open, setOpen] = useState(false);

  const handleSelectPlant = (plant: PredefinedPlant) => {
    onSelectPlant({ id: plant.encodedValue, name: plant.name });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button 
          className="bg-green-600 hover:bg-green-700 text-white rounded-full shadow-lg transition-all duration-200 hover:shadow-xl"
        >
          <Plus className="w-5 h-5 mr-2" />
          Add Plant
        </Button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-80 p-0 bg-white border-green-200 shadow-xl rounded-lg" 
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <div className="p-3 border-b border-green-100">
          <h4 className="text-green-900">Select a Plant</h4>
          <p className="text-green-600 text-sm mt-1">Choose from available plants</p>
        </div>
        
        <ScrollArea className="h-[400px]">
          <div className="p-2">
            {predefinedPlants.map((plant) => (
              <button
                key={plant.encodedValue}
                onClick={() => handleSelectPlant(plant)}
                className="w-full text-left p-3 rounded-md hover:bg-green-50 transition-all duration-200 group flex items-center gap-3"
              >
                <span className="text-2xl flex-shrink-0 group-hover:scale-110 transition-transform duration-200">
                  {plant.emoji}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-green-900 group-hover:text-green-700 transition-colors">
                    {plant.name}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}