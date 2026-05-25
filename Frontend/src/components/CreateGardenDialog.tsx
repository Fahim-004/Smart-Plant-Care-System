import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

interface CreateGardenDialogProps {
  open: boolean;
  onClose: () => void;
  onCreateGarden: (name: string) => void;
}

export function CreateGardenDialog({ open, onClose, onCreateGarden }: CreateGardenDialogProps) {
  const [gardenName, setGardenName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (gardenName.trim()) {
      onCreateGarden(gardenName.trim());
      setGardenName('');
      onClose();
    }
  };

  const handleClose = () => {
    setGardenName('');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md bg-gradient-to-br from-white to-green-50">
        <DialogHeader>
          <DialogTitle className="text-green-900">Create New Garden</DialogTitle>
          <DialogDescription className="text-green-600">Enter the name of your new garden.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="garden-name" className="text-green-800">
                Garden Name
              </Label>
              <Input
                id="garden-name"
                placeholder="e.g., Indoor, Outdoor, Medicinal"
                value={gardenName}
                onChange={(e) => setGardenName(e.target.value)}
                className="border-green-200 focus:border-green-400"
                autoFocus
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              className="border-green-200 text-green-700 hover:bg-green-50"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!gardenName.trim()}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              Create
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}