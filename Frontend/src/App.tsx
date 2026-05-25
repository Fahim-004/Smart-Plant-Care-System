import React, { useState, useMemo, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { PlantCard } from './components/PlantCard';
import { PlantDetail } from './components/PlantDetail';
import { UserMenu } from './components/UserMenu';
import { AddDeviceDialog } from './components/AddDeviceDialog';
import type { PlantTypeOption } from './components/AddDeviceDialog';
import { EditPlantDialog } from './components/EditPlantDialog';
import { GardenTabs } from './components/GardenTabs';
import { CreateGardenDialog } from './components/CreateGardenDialog';
import { RenameGardenDialog } from './components/RenameGardenDialog';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { MyDevicesPage } from './pages/MyDevicesPage';
import type { Garden } from './components/GardenTabs';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from './components/ui/tabs';
import { Toaster } from './components/ui/sonner';
import { Leaf, Plus, Search, Heart } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from './contexts/AuthContext';
import apiClient from './lib/api';
import { sendDeviceCommand, setDeviceMode } from './lib/api';

// Mock data - in production, this would come from your ESP32 backend
const mockPlants = [
  {
    id: 1,
    name: 'Monstera Deliciosa',
    species: 'Monstera deliciosa',
    image: 'https://images.unsplash.com/photo-1614594975525-e45190c55d0b?w=400&h=400&fit=crop',
    currentData: {
      temperature: 24.5,
      humidity: 65,
      soilMoisture: 42,
      lastUpdated: new Date().toISOString(),
    },
    motorStatus: 'OFF' as const,
    motorMode: 'AUTO' as const,
    nextWatering: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    healthStatus: 'healthy' as const,
    historicalData: generateHistoricalData(),
    isFavorite: true,
    esp_id: undefined, // Existing mock plants have no device linked
  },
  {
    id: 2,
    name: 'Snake Plant',
    species: 'Sansevieria trifasciata',
    image: 'https://images.unsplash.com/photo-1593482892540-73c6e536b1b1?w=400&h=400&fit=crop',
    currentData: {
      temperature: 23.8,
      humidity: 55,
      soilMoisture: 28,
      lastUpdated: new Date().toISOString(),
    },
    motorStatus: 'OFF' as const,
    motorMode: 'MANUAL' as const,
    nextWatering: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    healthStatus: 'healthy' as const,
    historicalData: generateHistoricalData(),
    isFavorite: false,
    esp_id: undefined,
  },
  {
    id: 3,
    name: 'Pothos',
    species: 'Epipremnum aureum',
    image: 'https://images.unsplash.com/photo-1592150621744-aca64f48394a?w=400&h=400&fit=crop',
    currentData: {
      temperature: 25.2,
      humidity: 68,
      soilMoisture: 18,
      lastUpdated: new Date().toISOString(),
    },
    motorStatus: 'OFF' as const,
    motorMode: 'AUTO' as const,
    nextWatering: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString(),
    healthStatus: 'needs-water' as const,
    historicalData: generateHistoricalData(),
    isFavorite: false,
    esp_id: undefined,
  },
  {
    id: 4,
    name: 'Peace Lily',
    species: 'Spathiphyllum',
    image: 'https://images.unsplash.com/photo-1593691509543-c55fb32d8de5?w=400&h=400&fit=crop',
    currentData: {
      temperature: 24.1,
      humidity: 72,
      soilMoisture: 55,
      lastUpdated: new Date().toISOString(),
    },
    motorStatus: 'OFF' as const,
    motorMode: 'AUTO' as const,
    nextWatering: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    healthStatus: 'healthy' as const,
    historicalData: generateHistoricalData(),
    isFavorite: true,
    esp_id: undefined,
  },
  {
    id: 5,
    name: 'Fiddle Leaf Fig',
    species: 'Ficus lyrata',
    image: 'https://images.unsplash.com/photo-1509937528035-ad76254b0356?w=400&h=400&fit=crop',
    currentData: {
      temperature: 26.3,
      humidity: 58,
      soilMoisture: 35,
      lastUpdated: new Date().toISOString(),
    },
    motorStatus: 'OFF' as const,
    motorMode: 'AUTO' as const,
    nextWatering: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    healthStatus: 'healthy' as const,
    historicalData: generateHistoricalData(),
    isFavorite: false,
    esp_id: undefined,
  },
  {
    id: 6,
    name: 'Spider Plant',
    species: 'Chlorophytum comosum',
    image: 'https://images.unsplash.com/photo-1572688484235-c4ed71c6c146?w=400&h=400&fit=crop',
    currentData: {
      temperature: 22.9,
      humidity: 61,
      soilMoisture: 45,
      lastUpdated: new Date().toISOString(),
    },
    motorStatus: 'OFF' as const,
    motorMode: 'AUTO' as const,
    nextWatering: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    healthStatus: 'healthy' as const,
    historicalData: generateHistoricalData(),
    isFavorite: false,
    esp_id: undefined,
  },
];

function generateHistoricalData() {
  const data = [];
  const now = Date.now();
  
  for (let i = 23; i >= 0; i--) {
    const timestamp = new Date(now - i * 60 * 60 * 1000);
    data.push({
      timestamp: timestamp.toISOString(),
      temperature: 20 + Math.random() * 8,
      humidity: 50 + Math.random() * 30,
      soilMoisture: 20 + Math.random() * 50,
    });
  }
  
  return data;
}

// Plant type matching backend response
export interface Plant {
  id: number;
  name: string;
  species: string | null;
  garden_id: number;
  device_id: number | null;
  user_id: number;
  thresholds: any;
  created_at: string;
  device?: {
    id: number;
    esp_id: string;
    status: string;
    last_seen: string | null;
  } | null;
  latest_telemetry?: {
    temperature: number;
    humidity: number;
    soil_moisture: number;
    timestamp: string;
  } | null;
  // Frontend-only fields
  image?: string;
  currentData?: {
    temperature: number;
    humidity: number;
    soilMoisture: number;
    lastUpdated: string;
  };
  motorStatus?: 'ON' | 'OFF';
  motorMode?: 'AUTO' | 'MANUAL';
  nextWatering?: string;
  healthStatus?: 'healthy' | 'needs-water';
  historicalData?: Array<{
    timestamp: string;
    temperature: number;
    humidity: number;
    soilMoisture: number;
  }>;
  isFavorite?: boolean;
  esp_id?: string;
}

export default function App() {
  const { isAuthenticated, user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  const [plants, setPlants] = useState<Plant[]>([]);
  const [selectedPlant, setSelectedPlant] = useState<Plant | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<string>('all');
  const [editingPlant, setEditingPlant] = useState<Plant | null>(null);
  const [gardens, setGardens] = useState<Garden[]>([]);
  const [isCreateGardenOpen, setIsCreateGardenOpen] = useState(false);
  const [renamingGarden, setRenamingGarden] = useState<{ id: string; name: string } | null>(null);
  const [isAddDeviceDialogOpen, setIsAddDeviceDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [weather, setWeather] = useState<{ temperature: number; humidity: number; condition: string; cached: boolean } | null>(null);

  // Fetch plants and gardens from API
  useEffect(() => {
    if (isAuthenticated && !authLoading) {
      fetchPlants();
      fetchGardens();
    }
  }, [isAuthenticated, authLoading]);

  const fetchPlants = async () => {
    try {
      const response = await apiClient.get('/plants/assigned');
      const plantsData = response.data.plants.map((p: any) => {
        const latest = p.latest_telemetry;
        const imageSeed = p.id ?? p.device_id ?? 0;

        const currentData = latest
          ? {
              temperature: latest.temperature ?? 0,
              humidity: latest.humidity ?? 0,
              soilMoisture: latest.soil_moisture ?? 0,
              lastUpdated: latest.timestamp,
            }
          : {
              // TODO: In a later step, teach the UI to handle truly missing telemetry
              // instead of relying on neutral numeric defaults.
              temperature: 0,
              humidity: 0,
              soilMoisture: 0,
              lastUpdated: '',
            };

        return {
          ...p,
          // Deterministic image per plant/device to avoid visual churn across refreshes
          image: `https://images.unsplash.com/photo-${imageSeed}?w=400&h=400&fit=crop&q=80`,
          currentData,
          motorStatus: latest?.motor_on === true ? 'ON' as const : 'OFF' as const,
          motorMode: (p.device?.motor_mode || 'AUTO') as 'AUTO' | 'MANUAL',
          // Preserve field without fabricating a schedule; to be supplied by backend when available
          nextWatering: null,
          healthStatus: (latest?.soil_moisture ?? 0) < 30 ? 'needs-water' as const : 'healthy' as const,
          isFavorite: false,
          esp_id: p.device?.esp_id,
        };
      });
      setPlants(plantsData);
      if (response.data.weather) {
        setWeather(response.data.weather);
      }
    } catch (error: any) {
      toast.error('Failed to fetch plants');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchGardens = async () => {
    try {
      // Note: Backend doesn't have a direct gardens endpoint yet
      // For now, we'll extract gardens from plants
      // In a real implementation, you'd have a /api/plants/gardens endpoint
      const response = await apiClient.get('/plants/assigned');
      const plantsData = response.data.plants;
      const gardenMap = new Map<number, { id: number; name: string; plantIds: number[] }>();
      
      // This is a workaround - ideally backend would have a gardens list endpoint
      // For now, we'll create gardens from plant data
      plantsData.forEach((plant: any) => {
        if (plant.garden_id) {
          if (!gardenMap.has(plant.garden_id)) {
            gardenMap.set(plant.garden_id, {
              id: plant.garden_id,
              name: `Garden ${plant.garden_id}`, // Would need garden name from backend
              plantIds: [],
            });
          }
          gardenMap.get(plant.garden_id)!.plantIds.push(plant.id);
        }
      });
      
      setGardens(Array.from(gardenMap.values()).map(g => ({
        id: g.id.toString(),
        name: g.name,
        plantIds: g.plantIds,
      })));
    } catch (error: any) {
      console.error('Failed to fetch gardens:', error);
    }
  };

  // Filter plants based on search and active tab
  const filteredPlants = useMemo(() => {
    let result = plants;

    // Filter by favorites
    if (activeTab === 'favorites') {
      result = result.filter(plant => plant.isFavorite);
    } else if (activeTab !== 'all') {
      // Filter by garden
      const garden = gardens.find(g => g.id === activeTab);
      if (garden) {
        result = result.filter(plant => garden.plantIds.includes(plant.id));
      }
    }

    // Filter by search query
    if (searchQuery) {
      result = result.filter(plant =>
        plant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        plant.species.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    return result;
  }, [plants, searchQuery, activeTab, gardens]);

  const handleMotorToggle = (plantId: number) => {
    const plant = plants.find(p => p.id === plantId);
    
    // Don't allow toggle if in AUTO mode
    if (plant?.motorMode === 'AUTO') {
      toast.error('Cannot control motor in AUTO mode', {
        description: 'Switch to MANUAL mode first',
      });
      return;
    }

    const newStatus = plant?.motorStatus === 'ON' ? 'OFF' : 'ON';
    const oldStatus = plant?.motorStatus;

    setPlants(prevPlants =>
      prevPlants.map(plant =>
        plant.id === plantId
          ? { ...plant, motorStatus: newStatus }
          : plant
      )
    );
    
    // Update selected plant if it's currently open
    if (selectedPlant?.id === plantId) {
      setSelectedPlant(prev => 
        prev ? { ...prev, motorStatus: newStatus } : null
      );
    }

    if (plant?.esp_id) {
      sendDeviceCommand(plant.esp_id, newStatus === 'ON' ? 'WATER_ON' : 'WATER_OFF')
        .then(() => {
          toast.success(`Motor turned ${newStatus}`);
        })
        .catch((error: any) => {
          // Revert UI on failure
          setPlants(prevPlants =>
            prevPlants.map(p =>
              p.id === plantId ? { ...p, motorStatus: oldStatus } : p
            )
          );
          if (selectedPlant?.id === plantId) {
            setSelectedPlant(prev => 
              prev ? { ...prev, motorStatus: oldStatus } : null
            );
          }
          const message = error.response?.data?.error || 'Failed to control motor';
          toast.error(message);
        });
    } else {
      toast.error('Device not linked');
    }
  };

  const handleModeToggle = (plantId: number) => {
    const plant = plants.find(p => p.id === plantId);
    if (!plant?.esp_id) {
      toast.error('Device not linked');
      return;
    }

    const newMode = plant?.motorMode === 'AUTO' ? 'MANUAL' : 'AUTO';
    const oldMode = plant?.motorMode;

    setDeviceMode(plant.esp_id, newMode)
      .then(() => {
        setPlants(prevPlants =>
          prevPlants.map(p =>
            p.id === plantId ? { ...p, motorMode: newMode } : p
          )
        );
        
        if (selectedPlant?.id === plantId) {
          setSelectedPlant(prev => 
            prev ? { ...prev, motorMode: newMode } : null
          );
        }

        toast.success(`Motor mode set to ${newMode}`);
      })
      .catch((error: any) => {
        const message = error.response?.data?.error || 'Failed to set motor mode';
        toast.error(message);
      });
  };

  const handleToggleFavorite = (plantId: number) => {
    setPlants(prevPlants =>
      prevPlants.map(plant =>
        plant.id === plantId
          ? { ...plant, isFavorite: !plant.isFavorite }
          : plant
      )
    );

    const plant = plants.find(p => p.id === plantId);
    if (plant) {
      toast.success(
        plant.isFavorite ? 'Removed from favorites' : 'Added to favorites'
      );
    }
  };

  const handleAddPlant = (newPlant: Omit<Plant, 'id'>) => {
    const maxId = Math.max(...plants.map(p => p.id), 0);
    const plantWithId = { ...newPlant, id: maxId + 1, historicalData: generateHistoricalData() };
    setPlants([...plants, plantWithId]);
    toast.success('Plant added successfully!');
  };

  const handleEditPlant = (plantId: number, updates: Partial<Plant>) => {
    setPlants(prevPlants =>
      prevPlants.map(plant =>
        plant.id === plantId ? { ...plant, ...updates } : plant
      )
    );

    // Update selected plant if it's currently open
    if (selectedPlant?.id === plantId) {
      setSelectedPlant(prev => (prev ? { ...prev, ...updates } : null));
    }

    toast.success('Plant updated successfully!');
  };

  const handleDeletePlant = async (plantId: number) => {
    try {
      await apiClient.delete(`/plants/${plantId}`);

      setPlants(prevPlants => prevPlants.filter(plant => plant.id !== plantId));

      if (selectedPlant?.id === plantId) {
        setSelectedPlant(null);
      }

      toast.success('Plant deleted successfully!');
    } catch (error: any) {
      const message = error?.response?.data?.error || 'Failed to delete plant';
      toast.error(message);
    }
  };

  // Protected Route Component
  const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
    if (authLoading) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <Leaf className="w-12 h-12 mx-auto mb-4 text-green-600 animate-pulse" />
            <p className="text-green-600">Loading...</p>
          </div>
        </div>
      );
    }
    if (!isAuthenticated) {
      return <Navigate to="/login" state={{ from: location }} replace />;
    }
    return <>{children}</>;
  };

  const favoriteCount = plants.filter(p => p.isFavorite).length;

  // Garden handlers
  const handleCreateGarden = (name: string, plantId?: number) => {
    const newGarden: Garden = {
      id: `garden-${Date.now()}`,
      name,
      plantIds: plantId ? [plantId] : [],
    };
    setGardens([...gardens, newGarden]);
    if (plantId) {
      // Garden creation from dropdown already shows toast in AddToGardenDropdown
    } else {
      toast.success(`Garden "${name}" created!`);
    }
  };

  const handleRenameGarden = (gardenId: string, newName: string) => {
    setGardens(gardens.map(g => g.id === gardenId ? { ...g, name: newName } : g));
    toast.success('Garden renamed successfully!');
  };

  const handleDeleteGarden = (gardenId: string) => {
    const garden = gardens.find(g => g.id === gardenId);
    if (confirm(`Are you sure you want to delete "${garden?.name}" garden?`)) {
      setGardens(gardens.filter(g => g.id !== gardenId));
      if (activeTab === gardenId) {
        setActiveTab('all');
      }
      toast.success('Garden deleted successfully!');
    }
  };

  const handleTogglePlantInGarden = (gardenId: string, plantId: number) => {
    setGardens(gardens.map(garden => {
      if (garden.id === gardenId) {
        const isInGarden = garden.plantIds.includes(plantId);
        const plant = plants.find(p => p.id === plantId);
        
        if (isInGarden) {
          toast.success(`Removed "${plant?.name}" from ${garden.name}`);
          return { ...garden, plantIds: garden.plantIds.filter(id => id !== plantId) };
        } else {
          toast.success(`Added "${plant?.name}" to ${garden.name}`);
          return { ...garden, plantIds: [...garden.plantIds, plantId] };
        }
      }
      return garden;
    }));
  };

  // Handler for device assignment from dialog
  const handleAssignDevice = async (_data: {
    plantType: PlantTypeOption;
    deviceId: string;
    gardenId?: string;
  }) => {
    await fetchPlants();
  };

  // If not authenticated, show login/register pages
  if (!isAuthenticated && !authLoading) {
    return (
      <>
        <Toaster position="top-right" />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </>
    );
  }

  // Main dashboard (protected)
  return (
    <>
      <Toaster position="top-right" />
      <Routes>
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/register" element={<Navigate to="/" replace />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-10 shadow-sm">
        <div className="container mx-auto px-4 py-4 md:py-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2 md:gap-3">
              <div className="bg-gradient-to-br from-green-500 to-emerald-600 p-2 md:p-3 rounded-xl shadow-lg flex-shrink-0">
                <Leaf className="w-6 h-6 md:w-8 md:h-8 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-green-900 truncate">Smart Plant Care</h1>
                <p className="text-green-600 text-sm mt-1 hidden sm:block">Monitor and manage your plants with ESP32 sensors</p>
              </div>
            </div>

            <div className="flex items-center gap-2 md:gap-4">
              {/* Search Bar */}
              <div className="relative flex-1 md:flex-initial md:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-green-600" />
                <Input
                  type="text"
                  placeholder="Search plants..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 border-green-200 focus:border-green-400"
                />
              </div>

              {/* Weather Display */}
              {weather && (
                <div className="text-sm text-green-700 flex-shrink-0 hidden sm:flex items-center gap-2">
                  <span>{weather.temperature}°C</span>
                  <span>•</span>
                  <span>{weather.humidity}%</span>
                  <span>•</span>
                  <span>{weather.condition}</span>
                </div>
              )}

              {/* Create Garden Button */}
              <Button
                onClick={() => setIsCreateGardenOpen(true)}
                variant="outline"
                className="border-green-600 text-green-700 hover:bg-green-50 flex-shrink-0 hidden sm:flex"
              >
                <Plus className="w-4 h-4 mr-2" />
                Create Garden
              </Button>

              {/* My Devices Button */}
              <Button 
                onClick={() => navigate('/devices')}
                variant="outline"
                className="border-green-600 text-green-700 hover:bg-green-50 flex-shrink-0 hidden sm:flex"
              >
                My Devices
              </Button>

              {/* Add Device Button */}
              <Button 
                onClick={() => setIsAddDeviceDialogOpen(true)}
                className="bg-green-600 hover:bg-green-700 text-white rounded-full shadow-lg transition-all duration-200 hover:shadow-xl"
              >
                <Plus className="w-5 h-5 mr-2" />
                Add Device
              </Button>

              {/* User Menu */}
              <UserMenu 
                user={{
                  name: user?.username || 'User',
                  email: user?.email || '',
                }} 
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Garden Tabs */}
        <GardenTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          gardens={gardens}
          onRenameGarden={(gardenId) => {
            const garden = gardens.find(g => g.id === gardenId);
            if (garden) {
              setRenamingGarden({ id: gardenId, name: garden.name });
            }
          }}
          onDeleteGarden={handleDeleteGarden}
          totalPlants={plants.length}
          favoritesCount={favoriteCount}
        />

        {searchQuery && (
          <p className="text-green-600 text-sm mb-4">
            Found {filteredPlants.length} plant{filteredPlants.length !== 1 ? 's' : ''}
          </p>
        )}

        {/* Plants Grid */}
        {filteredPlants.length === 0 ? (
          <div className="text-center py-16">
            <div className="bg-white rounded-xl p-8 max-w-md mx-auto border-2 border-dashed border-green-200">
              {activeTab === 'favorites' ? (
                <>
                  <Heart className="w-16 h-16 mx-auto mb-4 text-green-300" />
                  <h3 className="text-green-800 mb-2">No favorite plants yet</h3>
                  <p className="text-green-600">Click the heart icon on any plant to add it to favorites</p>
                </>
              ) : activeTab !== 'all' ? (
                <>
                  <Leaf className="w-16 h-16 mx-auto mb-4 text-green-300" />
                  <h3 className="text-green-800 mb-2">No plants in this garden</h3>
                  <p className="text-green-600">Add plants to this garden from the plant detail page</p>
                </>
              ) : searchQuery ? (
                <>
                  <Search className="w-16 h-16 mx-auto mb-4 text-green-300" />
                  <h3 className="text-green-800 mb-2">No plants found</h3>
                  <p className="text-green-600">Try adjusting your search query</p>
                </>
              ) : (
                <>
                  <Leaf className="w-16 h-16 mx-auto mb-4 text-green-300" />
                  <h3 className="text-green-800 mb-2">No plants yet</h3>
                  <p className="text-green-600 mb-4">Start by adding your first plant from the Add Plant button above</p>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPlants.map(plant => (
              <PlantCard
                key={plant.id}
                plant={plant}
                onClick={() => setSelectedPlant(plant)}
                onToggleFavorite={handleToggleFavorite}
                weather={weather}
              />
            ))}
          </div>
        )}
      </main>

      {/* Plant Detail Dialog */}
      {selectedPlant && (
        <PlantDetail
          plant={selectedPlant}
          open={!!selectedPlant}
          onClose={() => setSelectedPlant(null)}
          onMotorToggle={handleMotorToggle}
          onModeToggle={handleModeToggle}
          onEdit={(plant) => {
            setEditingPlant(plant);
            setSelectedPlant(null);
          }}
          onDelete={handleDeletePlant}
          gardens={gardens}
          onTogglePlantInGarden={handleTogglePlantInGarden}
          onCreateGarden={handleCreateGarden}
          weather={weather}
        />
      )}

      {/* Edit Plant Dialog */}
      <EditPlantDialog
        open={!!editingPlant}
        plant={editingPlant}
        onClose={() => setEditingPlant(null)}
        onSave={handleEditPlant}
      />

      {/* Create Garden Dialog */}
      <CreateGardenDialog
        open={isCreateGardenOpen}
        onClose={() => setIsCreateGardenOpen(false)}
        onCreateGarden={handleCreateGarden}
      />

      {/* Rename Garden Dialog */}
      <RenameGardenDialog
        open={!!renamingGarden}
        onClose={() => setRenamingGarden(null)}
        onRename={handleRenameGarden}
        gardenId={renamingGarden?.id || ''}
        currentName={renamingGarden?.name || ''}
      />

      {/* Add Device Dialog */}
      <AddDeviceDialog
        open={isAddDeviceDialogOpen}
        onClose={() => setIsAddDeviceDialogOpen(false)}
        onAssignDevice={handleAssignDevice}
        gardens={gardens}
      />
              </div>
            </ProtectedRoute>
          }
        />
        <Route
          path="/devices"
          element={
            <ProtectedRoute>
              <MyDevicesPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}