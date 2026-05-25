import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Button } from './ui/button';
import { Camera } from 'lucide-react';
import type { Plant } from '../App';

interface EditPlantDialogProps {
  open: boolean;
  plant: Plant | null;
  onClose: () => void;
  onSave: (plantId: number, updates: Partial<Plant>) => void;
}

export function EditPlantDialog({ open, plant, onClose, onSave }: EditPlantDialogProps) {
  const [editedPlant, setEditedPlant] = useState({
    name: '',
    species: '',
    image: '',
  });

  useEffect(() => {
    if (plant) {
      setEditedPlant({
        name: plant.name,
        species: plant.species,
        image: plant.image,
      });
    }
  }, [plant]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditedPlant({ ...editedPlant, image: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    if (!plant) return;
    onSave(plant.id, editedPlant);
    onClose();
  };

  if (!plant) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md bg-white">
        <DialogHeader>
          <DialogTitle>Edit Plant</DialogTitle>
          <DialogDescription>
            Update your plant's information
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {/* Image Preview */}
          <div className="flex flex-col items-center gap-4">
            <div className="w-32 h-32 rounded-xl overflow-hidden border-2 border-green-200">
              <img
                src={editedPlant.image}
                alt="Plant preview"
                className="w-full h-full object-cover"
              />
            </div>
            <Label
              htmlFor="edit-plant-image"
              className="cursor-pointer flex items-center gap-2 px-4 py-2 bg-green-50 hover:bg-green-100 text-green-700 rounded-lg transition-colors"
            >
              <Camera className="w-4 h-4" />
              Change Image
            </Label>
            <Input
              id="edit-plant-image"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageChange}
            />
          </div>

          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="edit-plant-name">Plant Name</Label>
            <Input
              id="edit-plant-name"
              value={editedPlant.name}
              onChange={e => setEditedPlant({ ...editedPlant, name: e.target.value })}
              placeholder="e.g., My Monstera"
            />
          </div>

          {/* Species */}
          <div className="space-y-2">
            <Label htmlFor="edit-plant-species">Species</Label>
            <Input
              id="edit-plant-species"
              value={editedPlant.species}
              onChange={e => setEditedPlant({ ...editedPlant, species: e.target.value })}
              placeholder="e.g., Monstera deliciosa"
            />
          </div>
        </div>

        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            className="bg-green-600 hover:bg-green-700"
            disabled={!editedPlant.name || !editedPlant.species}
          >
            Save Changes
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
