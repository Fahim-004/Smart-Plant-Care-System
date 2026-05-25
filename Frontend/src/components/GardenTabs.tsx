import { Button } from './ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { Heart, MoreVertical, Edit, Trash2 } from 'lucide-react';
import { ScrollArea } from './ui/scroll-area';

export interface Garden {
  id: string;
  name: string;
  plantIds: number[];
}

interface GardenTabsProps {
  activeTab: string;
  onTabChange: (tabId: string) => void;
  gardens: Garden[];
  onRenameGarden: (gardenId: string) => void;
  onDeleteGarden: (gardenId: string) => void;
  totalPlants: number;
  favoritesCount: number;
}

export function GardenTabs({
  activeTab,
  onTabChange,
  gardens,
  onRenameGarden,
  onDeleteGarden,
  totalPlants,
  favoritesCount,
}: GardenTabsProps) {
  return (
    <div className="bg-white border border-green-200 rounded-lg mb-6 overflow-hidden">
      <ScrollArea className="w-full">
        <div className="flex gap-2 p-2 min-w-max">
          {/* All Plants Tab */}
          <Button
            variant={activeTab === 'all' ? 'default' : 'ghost'}
            onClick={() => onTabChange('all')}
            className={
              activeTab === 'all'
                ? 'bg-green-600 text-white hover:bg-green-700 rounded-full px-4 py-2'
                : 'text-green-700 hover:bg-green-50 rounded-full px-4 py-2'
            }
          >
            All Plants ({totalPlants})
          </Button>

          {/* Favorites Tab */}
          <Button
            variant={activeTab === 'favorites' ? 'default' : 'ghost'}
            onClick={() => onTabChange('favorites')}
            className={
              activeTab === 'favorites'
                ? 'bg-green-600 text-white hover:bg-green-700 rounded-full px-4 py-2 flex items-center gap-2'
                : 'text-green-700 hover:bg-green-50 rounded-full px-4 py-2 flex items-center gap-2'
            }
          >
            <Heart className="w-4 h-4" />
            Favourites ({favoritesCount})
          </Button>

          {/* Garden Tabs */}
          {gardens.map((garden) => (
            <div key={garden.id} className="flex items-center gap-1">
              <Button
                variant={activeTab === garden.id ? 'default' : 'ghost'}
                onClick={() => onTabChange(garden.id)}
                className={
                  activeTab === garden.id
                    ? 'bg-green-600 text-white hover:bg-green-700 rounded-full px-4 py-2'
                    : 'text-green-700 hover:bg-green-50 rounded-full px-4 py-2'
                }
              >
                {garden.name} ({garden.plantIds.length})
              </Button>

              {/* Three-dot menu for each garden */}
              <DropdownMenu>
                <DropdownMenuTrigger className="h-8 w-8 rounded-full text-green-700 hover:bg-green-100 inline-flex items-center justify-center">
                  <MoreVertical className="w-4 h-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem
                    onClick={() => onRenameGarden(garden.id)}
                    className="cursor-pointer"
                  >
                    <Edit className="w-4 h-4 mr-2" />
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => onDeleteGarden(garden.id)}
                    className="cursor-pointer text-red-600 focus:text-red-600"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}