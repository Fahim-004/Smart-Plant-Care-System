import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Card } from './ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Separator } from './ui/separator';
import {
  Droplets,
  Thermometer,
  Wind,
  Power,
  Settings,
  Calendar,
  TrendingUp,
  Activity,
  Leaf,
  AlertCircle,
  Edit,
  Trash2,
  Plus,
  Loader2,
} from 'lucide-react';
import type { Plant } from '../App';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { AddToGardenDropdown } from './AddToGardenDropdown';
import type { Garden } from './GardenTabs';
import { useState, useEffect } from 'react';
import apiClient from '../lib/api';
import { toast } from 'sonner';

interface PlantDetailProps {
  plant: Plant;
  open: boolean;
  onClose: () => void;
  onMotorToggle: (plantId: number) => void;
  onModeToggle: (plantId: number) => void;
  onEdit: (plant: Plant) => void;
  onDelete: (plantId: number) => void;
  gardens: Garden[];
  onTogglePlantInGarden: (gardenId: string, plantId: number) => void;
  onCreateGarden: (name: string) => void;
  weather?: {
    temperature: number;
    humidity: number;
    condition: string;
    cached: boolean;
  } | null;
}

export function PlantDetail({ 
  plant, 
  open, 
  onClose, 
  onMotorToggle, 
  onModeToggle, 
  onEdit, 
  onDelete,
  gardens,
  onTogglePlantInGarden,
  onCreateGarden,
  weather,
}: PlantDetailProps) {
  const [isGardenDropdownOpen, setIsGardenDropdownOpen] = useState(false);
  const [mlPredictions, setMlPredictions] = useState<any>(null);
  const [isLoadingPredictions, setIsLoadingPredictions] = useState(false);
  const [historicalData, setHistoricalData] = useState<Array<{
    timestamp: string;
    temperature: number;
    humidity: number;
    soilMoisture: number;
  }>>(plant.historicalData || []);

  // Fetch ML predictions when plant detail opens
  useEffect(() => {
    if (open && plant.currentData && plant.name) {
      fetchMLPredictions();
      if (plant.esp_id) {
        fetchTelemetryHistory();
      }
    }
  }, [open, plant.id]);

  const fetchMLPredictions = async () => {
    if (!plant.currentData || !plant.name) return;
    
    setIsLoadingPredictions(true);
    try {
      const response = await apiClient.post('/data/predict', {
        plant_name: plant.name,
        temperature: plant.currentData.temperature,
        soil_moisture: plant.currentData.soilMoisture,
        humidity: plant.currentData.humidity,
      });
      setMlPredictions(response.data.predictions);
    } catch (error: any) {
      console.error('Failed to fetch ML predictions:', error);
      // Don't show error toast, just fail silently
    } finally {
      setIsLoadingPredictions(false);
    }
  };

  const fetchTelemetryHistory = async () => {
    if (!plant.esp_id) return;
    
    try {
      const response = await apiClient.get(`/data/${plant.esp_id}?limit=24`);
      const readings = response.data.readings || [];
      const formatted = readings.map((r: any) => ({
        timestamp: r.timestamp,
        temperature: r.temperature || 0,
        humidity: r.humidity || 0,
        soilMoisture: r.soil_moisture || 0,
      }));
      setHistoricalData(formatted);
    } catch (error: any) {
      console.error('Failed to fetch telemetry history:', error);
    }
  };

  // Calculate how many gardens this plant belongs to
  const gardenCount = gardens.filter(garden => garden.plantIds.includes(plant.id)).length;

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatTime = (dateString: string) => {
    if (!dateString) return '--';
  
    // Force-interpret backend timestamp as UTC
    const utcDate = new Date(dateString + 'Z');
  
    return utcDate.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    });
  };
  
  
  const getDaysUntilWatering = () => {
    const now = new Date();
    const nextWater = new Date(plant.nextWatering);
    const diff = nextWater.getTime() - now.getTime();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return days;
  };

  const chartData = historicalData.map(data => ({
    time: formatTime(data.timestamp),
    Temperature: parseFloat(data.temperature.toFixed(1)),
    Humidity: data.humidity.toFixed(0),
    'Soil Moisture': data.soilMoisture.toFixed(0),
  }));

  const daysUntilWatering = getDaysUntilWatering();

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-gradient-to-br from-white to-green-50 p-4 md:p-6">
        <DialogHeader>
          <div className="flex flex-col sm:flex-row items-start gap-4">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden border-2 border-green-200 shadow-lg flex-shrink-0">
              <ImageWithFallback
                src={plant.image}
                alt={plant.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-green-900 truncate">{plant.name}</DialogTitle>
              <DialogDescription className="text-green-600 italic mt-1 truncate">
                {plant.species}
              </DialogDescription>
              <div className="flex flex-wrap gap-2 mt-3">
                <Badge className={plant.healthStatus === 'healthy' ? 'bg-green-100 text-green-700 border-green-300' : 'bg-amber-100 text-amber-700 border-amber-300'}>
                  {plant.healthStatus === 'healthy' ? 'Healthy' : 'Needs Water'}
                </Badge>
                <Badge variant="outline" className="text-green-700 text-xs sm:text-sm">
                  Last updated: {formatTime(plant.currentData.lastUpdated)}
                </Badge>
              </div>
              {plant.esp_id && (
                <p className="text-xs text-green-600 mt-2 font-mono">
                  Device ID: {plant.esp_id}
                </p>
              )}
            </div>
            <div className="flex gap-2 self-start">
              <Button
                variant="outline"
                size="icon"
                onClick={() => onEdit(plant)}
                className="hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300 flex-shrink-0"
              >
                <Edit className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  if (confirm('Are you sure you want to delete this plant?')) {
                    onDelete(plant.id);
                    onClose();
                  }
                }}
                className="hover:bg-red-50 hover:text-red-600 hover:border-red-300 flex-shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </DialogHeader>

        <Separator className="my-4" />

        {/* Current Readings */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4 mb-6">
          <Card className="p-3 md:p-4 bg-gradient-to-br from-red-50 to-orange-50 border-red-100">
            <div className="flex items-center gap-2 mb-2">
              <Thermometer className="w-4 h-4 md:w-5 md:h-5 text-red-500 flex-shrink-0" />
              <span className="text-sm text-red-900">Temperature</span>
            </div>
            <div className="text-red-900">{(weather?.temperature ?? plant.currentData.temperature).toFixed(1)}°C</div>
          </Card>

          <Card className="p-3 md:p-4 bg-gradient-to-br from-blue-50 to-cyan-50 border-blue-100">
            <div className="flex items-center gap-2 mb-2">
              <Wind className="w-4 h-4 md:w-5 md:h-5 text-blue-500 flex-shrink-0" />
              <span className="text-sm text-blue-900">Humidity</span>
            </div>
            <div className="text-blue-900">{weather?.humidity ?? plant.currentData.humidity}%</div>
          </Card>

          <Card className="p-3 md:p-4 bg-gradient-to-br from-cyan-50 to-teal-50 border-cyan-100">
            <div className="flex items-center gap-2 mb-2">
              <Droplets className="w-4 h-4 md:w-5 md:h-5 text-cyan-500 flex-shrink-0" />
              <span className="text-sm text-cyan-900">Soil Moisture</span>
            </div>
            <div className="text-cyan-900">{plant.currentData.soilMoisture}%</div>
          </Card>
        </div>

        {/* ML Prediction - Care Requirements */}
        <Card className="p-4 md:p-5 mb-6 bg-gradient-to-r from-purple-50 to-pink-50 border-purple-200">
          <div className="flex items-start gap-3 md:gap-4">
            <div className="bg-purple-100 p-2 md:p-3 rounded-lg flex-shrink-0">
              <Calendar className="w-5 h-5 md:w-6 md:h-6 text-purple-600" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h3 className="text-purple-900">AI Care Predictions</h3>
                <Badge className="bg-purple-100 text-purple-700 border-purple-300 text-xs">
                  ML Model
                </Badge>
              </div>
              {isLoadingPredictions ? (
                <div className="flex items-center gap-2 text-purple-700">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Loading predictions...</span>
                </div>
              ) : mlPredictions ? (
                <div className="space-y-2 text-sm md:text-base">
                  <div className="bg-white p-3 rounded-lg border border-purple-200">
                    <p className="text-purple-900 font-semibold mb-1">Watering Needs:</p>
                    <p className="text-purple-700">{mlPredictions['Watering Needs']}</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-purple-200">
                    <p className="text-purple-900 font-semibold mb-1">Soil Type:</p>
                    <p className="text-purple-700">{mlPredictions['Soil Type']}</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-purple-200">
                    <p className="text-purple-900 font-semibold mb-1">Soil Moisture Requirement:</p>
                    <p className="text-purple-700">{mlPredictions['Soil Moisture Requirement']}</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-purple-200">
                    <p className="text-purple-900 font-semibold mb-1">Humidity Requirement:</p>
                    <p className="text-purple-700">{mlPredictions['Humidity Requirement']}</p>
                  </div>
                </div>
              ) : (
                <p className="text-purple-700 text-sm">
                  Predictions unavailable. Ensure device is connected and sending telemetry.
                </p>
              )}
            </div>
          </div>
        </Card>

        {/* Motor Controls */}
        <Card className="p-4 md:p-5 mb-6 bg-gradient-to-r from-green-50 to-emerald-50 border-green-200">
          <div className="flex items-center gap-2 md:gap-3 mb-4">
            <Leaf className="w-4 h-4 md:w-5 md:h-5 text-green-600 flex-shrink-0" />
            <h3 className="text-green-900">Motor Controls</h3>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
            {/* Power Control */}
            <div className="space-y-2">
              <label className="text-sm text-green-700">Power</label>
              <Button
                onClick={() => onMotorToggle(plant.id)}
                disabled={plant.motorMode === 'AUTO'}
                className={`w-full ${
                  plant.motorStatus === 'ON'
                    ? 'bg-green-600 hover:bg-green-700 text-white'
                    : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                <Power className="w-4 h-4 mr-2" />
                {plant.motorStatus === 'ON' ? 'Turn OFF' : 'Turn ON'}
              </Button>
              <p className="text-xs text-green-600">
                Current status: <span className={plant.motorStatus === 'ON' ? 'text-green-700' : 'text-gray-600'}>{plant.motorStatus}</span>
              </p>
              {plant.motorMode === 'AUTO' && (
                <p className="text-xs text-amber-600">
                  Switch to MANUAL mode to control
                </p>
              )}
            </div>

            {/* Mode Control */}
            <div className="space-y-2">
              <label className="text-sm text-green-700">Mode</label>
              <Button
                onClick={() => onModeToggle(plant.id)}
                variant="outline"
                className={`w-full ${
                  plant.motorMode === 'AUTO'
                    ? 'bg-purple-100 hover:bg-purple-200 text-purple-700 border-purple-300'
                    : 'bg-blue-100 hover:bg-blue-200 text-blue-700 border-blue-300'
                }`}
              >
                <Settings className="w-4 h-4 mr-2" />
                Switch to {plant.motorMode === 'AUTO' ? 'MANUAL' : 'AUTO'}
              </Button>
              <p className="text-xs text-green-600">
                Current mode: <span className={plant.motorMode === 'AUTO' ? 'text-purple-700' : 'text-blue-700'}>{plant.motorMode}</span>
              </p>
            </div>
          </div>

          <div className="mt-4 p-3 bg-white rounded-lg border border-green-200">
            <p className="text-sm text-green-700">
              <strong>AUTO mode:</strong> Motor activates automatically based on soil moisture and ML predictions.
              <br />
              <strong>MANUAL mode:</strong> You have full control of the motor operation.
            </p>
          </div>
        </Card>

        {/* Charts */}
        <Tabs defaultValue="combined" className="w-full">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 bg-green-100 gap-1">
            <TabsTrigger value="combined" className="data-[state=active]:bg-white data-[state=active]:text-green-900 text-xs sm:text-sm">
              <Activity className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
              <span className="hidden sm:inline">All Data</span>
              <span className="sm:hidden ml-1">All</span>
            </TabsTrigger>
            <TabsTrigger value="temperature" className="data-[state=active]:bg-white data-[state=active]:text-green-900 text-xs sm:text-sm">
              <Thermometer className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
              <span className="hidden sm:inline">Temperature</span>
              <span className="sm:hidden ml-1">Temp</span>
            </TabsTrigger>
            <TabsTrigger value="humidity" className="data-[state=active]:bg-white data-[state=active]:text-green-900 text-xs sm:text-sm">
              <Wind className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
              <span className="hidden sm:inline">Humidity</span>
              <span className="sm:hidden ml-1">Humid</span>
            </TabsTrigger>
            <TabsTrigger value="moisture" className="data-[state=active]:bg-white data-[state=active]:text-green-900 text-xs sm:text-sm">
              <Droplets className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
              <span className="hidden sm:inline">Soil Moisture</span>
              <span className="sm:hidden ml-1">Soil</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="combined" className="mt-4">
            <Card className="p-3 md:p-4">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 md:w-5 md:h-5 text-green-600 flex-shrink-0" />
                <h3 className="text-green-900 text-sm md:text-base">24-Hour Overview</h3>
              </div>
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                  <XAxis dataKey="time" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #22c55e',
                      borderRadius: '8px',
                      fontSize: '12px'
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="Temperature" stroke="#ef4444" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="Humidity" stroke="#3b82f6" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="Soil Moisture" stroke="#06b6d4" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          </TabsContent>

          <TabsContent value="temperature" className="mt-4">
            <Card className="p-3 md:p-4">
              <div className="flex items-center gap-2 mb-4">
                <Thermometer className="w-4 h-4 md:w-5 md:h-5 text-red-600 flex-shrink-0" />
                <h3 className="text-green-900 text-sm md:text-base">Temperature Trend</h3>
              </div>
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                  <XAxis dataKey="time" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #ef4444',
                      borderRadius: '8px',
                      fontSize: '12px'
                    }}
                  />
                  <Area type="monotone" dataKey="Temperature" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorTemp)" />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
          </TabsContent>

          <TabsContent value="humidity" className="mt-4">
            <Card className="p-3 md:p-4">
              <div className="flex items-center gap-2 mb-4">
                <Wind className="w-4 h-4 md:w-5 md:h-5 text-blue-600 flex-shrink-0" />
                <h3 className="text-green-900 text-sm md:text-base">Humidity Trend</h3>
              </div>
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorHumidity" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                  <XAxis dataKey="time" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #3b82f6',
                      borderRadius: '8px',
                      fontSize: '12px'
                    }}
                  />
                  <Area type="monotone" dataKey="Humidity" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorHumidity)" />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
          </TabsContent>

          <TabsContent value="moisture" className="mt-4">
            <Card className="p-3 md:p-4">
              <div className="flex items-center gap-2 mb-4">
                <Droplets className="w-4 h-4 md:w-5 md:h-5 text-cyan-600 flex-shrink-0" />
                <h3 className="text-green-900 text-sm md:text-base">Soil Moisture Trend</h3>
              </div>
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorMoisture" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                  <XAxis dataKey="time" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #06b6d4',
                      borderRadius: '8px',
                      fontSize: '12px'
                    }}
                  />
                  <Area type="monotone" dataKey="Soil Moisture" stroke="#06b6d4" strokeWidth={2} fillOpacity={1} fill="url(#colorMoisture)" />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Add to Garden Button */}
        <div className="mt-6 flex justify-center">
          <AddToGardenDropdown
            open={isGardenDropdownOpen}
            onOpenChange={setIsGardenDropdownOpen}
            gardens={gardens}
            plantId={plant.id}
            plantName={plant.name}
            onTogglePlantInGarden={onTogglePlantInGarden}
            onCreateGarden={onCreateGarden}
            trigger={
              <div className="relative">
                <Button 
                  className={`bg-green-600 hover:bg-green-700 text-white rounded-full px-8 py-6 shadow-lg transition-all ${
                    isGardenDropdownOpen ? 'ring-2 ring-green-400 ring-offset-2' : ''
                  }`}
                >
                  <Plus className="w-5 h-5 mr-2" />
                  Add to Garden
                </Button>
                {gardenCount > 0 && (
                  <div className="absolute -top-1 -right-1 bg-green-600 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center border-2 border-white shadow-md">
                    +{gardenCount}
                  </div>
                )}
              </div>
            }
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}