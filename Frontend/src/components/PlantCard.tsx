import { Card } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Droplets, Thermometer, Wind, Leaf, Heart } from 'lucide-react';
import type { Plant } from '../App';
import { ImageWithFallback } from './figma/ImageWithFallback';

interface PlantCardProps {
  plant: Plant;
  onClick: () => void;
  onToggleFavorite: (plantId: number) => void;
  weather?: {
    temperature: number;
    humidity: number;
    condition: string;
    cached: boolean;
  } | null;
}

export function PlantCard({ plant, onClick, onToggleFavorite, weather }: PlantCardProps) {
  const getMoistureStatus = (moisture: number) => {
    if (moisture < 30) return { label: 'Low', color: 'bg-amber-100 text-amber-700 border-amber-300' };
    if (moisture < 50) return { label: 'Medium', color: 'bg-blue-100 text-blue-700 border-blue-300' };
    return { label: 'Good', color: 'bg-green-100 text-green-700 border-green-300' };
  };

  const getHealthBadge = (status: string) => {
    if (status === 'needs-water') {
      return <Badge className="bg-amber-100 text-amber-700 border-amber-300">Needs Water</Badge>;
    }
    return <Badge className="bg-green-100 text-green-700 border-green-300">Healthy</Badge>;
  };

  const moistureStatus = getMoistureStatus(plant.currentData.soilMoisture);

  return (
    <Card
      onClick={onClick}
      className="overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-xl hover:scale-105 bg-white border-green-100"
    >
      {/* Plant Image */}
      <div className="relative h-48 overflow-hidden bg-gradient-to-br from-green-100 to-emerald-100">
        <ImageWithFallback
          src={plant.image}
          alt={plant.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute top-3 right-3">
          {getHealthBadge(plant.healthStatus)}
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="absolute top-3 left-3 bg-white/80 hover:bg-white backdrop-blur-sm"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(plant.id);
          }}
        >
          <Heart
            className={`w-5 h-5 ${
              plant.isFavorite
                ? 'fill-red-500 text-red-500'
                : 'text-gray-400'
            }`}
          />
        </Button>
      </div>

      {/* Plant Info */}
      <div className="p-4 md:p-5">
        <div className="mb-4">
          <h3 className="text-green-900 mb-1 truncate">{plant.name}</h3>
          <p className="text-sm text-green-600 italic truncate">{plant.species}</p>
        </div>

        {/* Sensor Data */}
        <div className="space-y-2 md:space-y-3">
          <div className="flex items-center justify-between p-2 bg-green-50 rounded-lg min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-shrink">
              <Thermometer className="w-4 h-4 text-red-500 flex-shrink-0" />
              <span className="text-sm text-green-800 truncate">Temperature</span>
            </div>
            <span className="text-green-900 flex-shrink-0 ml-2">{(weather?.temperature ?? plant.currentData.temperature).toFixed(1)}°C</span>
          </div>

          <div className="flex items-center justify-between p-2 bg-blue-50 rounded-lg min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-shrink">
              <Wind className="w-4 h-4 text-blue-500 flex-shrink-0" />
              <span className="text-sm text-green-800 truncate">Humidity</span>
            </div>
            <span className="text-green-900 flex-shrink-0 ml-2">{weather?.humidity ?? plant.currentData.humidity}%</span>
          </div>

          <div className="flex items-center justify-between p-2 bg-amber-50 rounded-lg min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-shrink">
              <Droplets className="w-4 h-4 text-cyan-500 flex-shrink-0" />
              <span className="text-sm text-green-800 truncate">Soil Moisture</span>
            </div>
            <div className="flex items-center gap-1 md:gap-2 flex-shrink-0 ml-2">
              <span className="text-green-900">{plant.currentData.soilMoisture}%</span>
              <Badge variant="outline" className={`text-xs ${moistureStatus.color}`}>
                {moistureStatus.label}
              </Badge>
            </div>
          </div>
        </div>

        {/* Motor Status */}
        <div className="mt-4 pt-4 border-t border-green-100 flex items-center justify-between min-w-0">
          <div className="flex items-center gap-2 min-w-0 flex-shrink">
            <Leaf className="w-4 h-4 text-green-600 flex-shrink-0" />
            <span className="text-sm text-green-700 truncate">Motor</span>
          </div>
          <div className="flex items-center gap-1 md:gap-2 flex-shrink-0 ml-2">
            <Badge variant="outline" className={plant.motorStatus === 'ON' ? 'bg-green-100 text-green-700 border-green-300' : 'bg-gray-100 text-gray-700 border-gray-300'}>
              {plant.motorStatus}
            </Badge>
            <Badge variant="outline" className="bg-purple-100 text-purple-700 border-purple-300">
              {plant.motorMode}
            </Badge>
          </div>
        </div>
      </div>
    </Card>
  );
}
