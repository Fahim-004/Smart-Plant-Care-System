import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Button } from './ui/button';
import { Camera } from 'lucide-react';
import type { Plant } from '../App';

interface AddPlantDialogProps {
  open: boolean;
  onClose: () => void;
  onAdd: (plant: Omit<Plant, 'id'>) => void;
}

export function AddPlantDialog({ open, onClose, onAdd }: AddPlantDialogProps) {
  const [newPlant, setNewPlant] = useState({
    name: '',
    species: '',
    image: 'https://images.unsplash.com/photo-1584589167171-541ce45f1eea?w=400&h=400&fit=crop',
  });

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewPlant({ ...newPlant, image: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAdd = () => {
    if (!newPlant.name || !newPlant.species) return;

    const plant: Omit<Plant, 'id'> = {
      name: newPlant.name,
      species: newPlant.species,
      image: newPlant.image,
      currentData: {
        temperature: 24,
        humidity: 60,
        soilMoisture: 40,
        lastUpdated: new Date().toISOString(),
      },
      motorStatus: 'OFF',
      motorMode: 'AUTO',
      nextWatering: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      healthStatus: 'healthy',
      historicalData: [],
      isFavorite: false,
    };

    onAdd(plant);
    setNewPlant({
      name: '',
      species: '',
      image: 'https://images.unsplash.com/photo-1584589167171-541ce45f1eea?w=400&h=400&fit=crop',
    });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md bg-white">
        <DialogHeader>
          <DialogTitle>Add New Plant</DialogTitle>
          <DialogDescription>
            Add a new plant to your collection
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {/* Image Preview */}
          <div className="flex flex-col items-center gap-4">
            <div className="w-32 h-32 rounded-xl overflow-hidden border-2 border-green-200">
              <img
                src={newPlant.image}
                alt="Plant preview"
                className="w-full h-full object-cover"
              />
            </div>
            <Label
              htmlFor="plant-image-upload"
              className="cursor-pointer flex items-center gap-2 px-4 py-2 bg-green-50 hover:bg-green-100 text-green-700 rounded-lg transition-colors"
            >
              <Camera className="w-4 h-4" />
              Upload Image
            </Label>
            <Input
              id="plant-image-upload"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageChange}
            />
          </div>

          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="plant-name">Plant Name</Label>
            <Input
              id="plant-name"
              value={newPlant.name}
              onChange={e => setNewPlant({ ...newPlant, name: e.target.value })}
              placeholder="e.g., My Monstera"
            />
          </div>

          {/* Species */}
          <div className="space-y-2">
            <Label htmlFor="plant-species">Species</Label>
            <Input
              id="plant-species"
              value={newPlant.species}
              onChange={e => setNewPlant({ ...newPlant, species: e.target.value })}
              placeholder="e.g., Monstera deliciosa"
            />
          </div>
        </div>

        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleAdd}
            className="bg-green-600 hover:bg-green-700"
            disabled={!newPlant.name || !newPlant.species}
          >
            Add Plant
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
