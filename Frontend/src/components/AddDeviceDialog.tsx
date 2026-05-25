import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from './ui/tabs';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { RefreshCw, Wifi, WifiOff, Copy, Check, QrCode, Clock } from 'lucide-react';
import apiClient from '../lib/api';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';

export interface Device {
  id: string;
  status: 'online' | 'offline';
}

export interface PlantTypeOption {
  encodedValue: number;
  name: string;
}

const predefinedPlantTypes: PlantTypeOption[] = [
  { encodedValue: 0, name: 'Aloe Vera' },
  { encodedValue: 1, name: 'Areca Palm' },
  { encodedValue: 2, name: 'Betel Leaf' },
  { encodedValue: 3, name: 'Chinese Evergreen' },
  { encodedValue: 4, name: 'Coleus' },
  { encodedValue: 5, name: 'Curry Leaf' },
  { encodedValue: 6, name: 'Ixora' },
  { encodedValue: 7, name: 'Jasmine' },
  { encodedValue: 8, name: 'Lemongrass' },
  { encodedValue: 9, name: 'Money Plant' },
  { encodedValue: 10, name: 'Peace Lily' },
  { encodedValue: 11, name: 'Rubber Plant' },
  { encodedValue: 12, name: 'Snake Plant' },
  { encodedValue: 13, name: 'Spider Plant' },
  { encodedValue: 14, name: 'Tulsi' },
];

interface AddDeviceDialogProps {
  open: boolean;
  onClose: () => void;
  onAssignDevice: () => void;
  gardens: Array<{ id: string; name: string }>;
}

export function AddDeviceDialog({
  open,
  onClose,
  onAssignDevice,
  gardens,
}: AddDeviceDialogProps) {
  const [activeTab, setActiveTab] = useState<'generate' | 'assign'>('generate');
  const [selectedPlantType, setSelectedPlantType] = useState<string>('');
  const [selectedDevice, setSelectedDevice] = useState<string>('');
  const [selectedGarden, setSelectedGarden] = useState<string>('');
  const [availableDevices, setAvailableDevices] = useState<Device[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  
  // Claim token state
  const [claimToken, setClaimToken] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showQR, setShowQR] = useState(false);

  // Fetch unassigned devices from API
  const fetchUnassignedDevices = async () => {
    setIsScanning(true);
    try {
      const response = await apiClient.get('/devices/unassigned');
      const devices = response.data.devices.map((d: any) => ({
        id: d.esp_id,
        status: d.status === 'online' ? 'online' : 'offline',
      }));
      setAvailableDevices(devices);
    } catch (error: any) {
      toast.error('Failed to fetch devices');
      setAvailableDevices([]);
    } finally {
      setIsScanning(false);
    }
  };

  // Generate claim token
  const generateClaimToken = async () => {
    setIsGenerating(true);
    try {
      const response = await apiClient.post('/devices/generate_claim_token');
      const { claim_token, expires_at } = response.data;
      setClaimToken(claim_token);
      setExpiresAt(new Date(expires_at));
      toast.success('Claim token generated successfully!');
    } catch (error: any) {
      const message = error.response?.data?.error || 'Failed to generate claim token';
      toast.error(message);
    } finally {
      setIsGenerating(false);
    }
  };

  // Copy token to clipboard
  const copyToken = async () => {
    try {
      await navigator.clipboard.writeText(claimToken);
      setCopied(true);
      toast.success('Token copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast.error('Failed to copy token');
    }
  };

  // Countdown timer
  useEffect(() => {
    if (!expiresAt) return;

    const updateTimer = () => {
      const now = new Date().getTime();
      const expiry = expiresAt.getTime();
      const remaining = Math.max(0, Math.floor((expiry - now) / 1000));
      setTimeRemaining(remaining);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [expiresAt]);

  // Format time remaining
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Fetch devices when dialog opens
  useEffect(() => {
    if (open) {
      fetchUnassignedDevices();
      // Reset selections
      setSelectedPlantType('');
      setSelectedDevice('');
      setSelectedGarden('');
      setClaimToken('');
      setExpiresAt(null);
      setShowQR(false);
    }
  }, [open]);

  const handleAssign = async () => {
    if (!selectedPlantType || !selectedDevice || isAssigning) return;

    const plantType = predefinedPlantTypes.find(
      p => p.encodedValue.toString() === selectedPlantType
    );

    if (!plantType) return;

    setIsAssigning(true);
    try {
      const plantPayload: Record<string, any> = {
        name: plantType.name,
        species: plantType.name,
      };

      if (selectedGarden) {
        plantPayload.garden_id = selectedGarden;
      }

      const plantResponse = await apiClient.post('/plants/add', plantPayload);
      const plantId = plantResponse.data?.plant?.id ?? plantResponse.data?.id;

      if (!plantId) {
        throw new Error('Plant creation failed. Please try again.');
      }

      await apiClient.post('/devices/assign', {
        esp_id: selectedDevice,
        plant_id: plantId,
      });

      toast.success('Device assigned successfully!');

      onAssignDevice();

      onClose();
    } catch (error: any) {
      const message = error.response?.data?.error || 'Failed to assign device';
      toast.error(message);
    } finally {
      setIsAssigning(false);
    }
  };

  const isAssignDisabled = !selectedPlantType || !selectedDevice;
  const hasDevices = availableDevices.length > 0;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] bg-white max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-green-900">Add a New Smart Pot</DialogTitle>
          <DialogDescription className="text-green-600">
            Generate a claim token and connect your ESP32 device
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'generate' | 'assign')} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="generate">Generate Token</TabsTrigger>
            <TabsTrigger value="assign">Assign Device</TabsTrigger>
          </TabsList>

          <TabsContent value="generate" className="space-y-4 mt-4">
            {!claimToken ? (
              <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h4 className="font-semibold text-blue-900 mb-2">Instructions</h4>
                  <ol className="list-decimal list-inside space-y-1 text-sm text-blue-800">
                    <li>Click "Generate Claim Token" below</li>
                    <li>Copy the token or scan the QR code</li>
                    <li>Power on your ESP32 device</li>
                    <li>Connect to the "SmartPot_Setup" Wi-Fi network</li>
                    <li>Enter your home Wi-Fi credentials and the claim token</li>
                    <li>Wait for device registration (about 10-30 seconds)</li>
                  </ol>
                </div>
                <Button
                  onClick={generateClaimToken}
                  disabled={isGenerating}
                  className="w-full bg-green-600 hover:bg-green-700"
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    'Generate Claim Token'
                  )}
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-green-900 font-semibold">Claim Token</Label>
                    {timeRemaining > 0 && (
                      <div className="flex items-center gap-1 text-sm text-green-700">
                        <Clock className="w-4 h-4" />
                        <span>Expires in: {formatTime(timeRemaining)}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={claimToken}
                      readOnly
                      className="font-mono text-sm bg-white"
                    />
                    <Button
                      onClick={copyToken}
                      variant="outline"
                      size="icon"
                      className="shrink-0"
                    >
                      {copied ? (
                        <Check className="w-4 h-4 text-green-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={() => setShowQR(!showQR)}
                    variant="outline"
                    className="flex-1"
                  >
                    <QrCode className="w-4 h-4 mr-2" />
                    {showQR ? 'Hide' : 'Show'} QR Code
                  </Button>
                  <Button
                    onClick={generateClaimToken}
                    variant="outline"
                    className="flex-1"
                    disabled={isGenerating}
                  >
                    <RefreshCw className={`w-4 h-4 mr-2 ${isGenerating ? 'animate-spin' : ''}`} />
                    Regenerate
                  </Button>
                </div>

                {showQR && (
                  <div className="flex justify-center p-4 bg-white border rounded-lg">
                    <QRCodeSVG value={claimToken} size={200} />
                  </div>
                )}

                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <p className="text-sm text-amber-800">
                    <strong>Next steps:</strong> Power on your device, connect to "SmartPot_Setup" Wi-Fi,
                    and enter this token in the captive portal.
                  </p>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="assign" className="mt-4">

        {!hasDevices && !isScanning ? (
          // Empty State
          <div className="py-8 text-center">
            <div className="bg-green-50 rounded-lg p-6 mb-4">
              <WifiOff className="w-12 h-12 mx-auto mb-3 text-green-400" />
              <p className="text-green-800 mb-2">
                No new devices found
              </p>
              <p className="text-green-600 text-sm">
                Power on your Smart Pot and connect it to Wi-Fi first
              </p>
            </div>
            <Button
              onClick={fetchUnassignedDevices}
              variant="outline"
              className="border-green-600 text-green-700 hover:bg-green-50"
              disabled={isScanning}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${isScanning ? 'animate-spin' : ''}`} />
              Scan Again
            </Button>
          </div>
        ) : (
          <div className="space-y-4 py-4">
            {/* Plant Type Dropdown */}
            <div className="space-y-2">
              <Label htmlFor="plant-type" className="text-green-900">
                Select a Plant Type <span className="text-red-500">*</span>
              </Label>
              <Select
                value={selectedPlantType}
                onValueChange={setSelectedPlantType}
                disabled={isScanning}
              >
                <SelectTrigger
                  id="plant-type"
                  className="border-green-200 focus:border-green-400"
                >
                  <SelectValue placeholder="Choose plant type..." />
                </SelectTrigger>
                <SelectContent>
                  {predefinedPlantTypes.map(plant => (
                    <SelectItem
                      key={plant.encodedValue}
                      value={plant.encodedValue.toString()}
                    >
                      {plant.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Device Dropdown */}
            <div className="space-y-2">
              <Label htmlFor="device" className="text-green-900">
                Select Available Device <span className="text-red-500">*</span>
              </Label>
              <Select
                value={selectedDevice}
                onValueChange={setSelectedDevice}
                disabled={isScanning}
              >
                <SelectTrigger
                  id="device"
                  className="border-green-200 focus:border-green-400"
                >
                  <SelectValue placeholder="Choose device..." />
                </SelectTrigger>
                <SelectContent>
                  {availableDevices.map(device => (
                    <SelectItem key={device.id} value={device.id}>
                      <div className="flex items-center gap-2">
                        <span className="font-mono">{device.id}</span>
                        <span className="flex items-center gap-1 text-xs">
                          {device.status === 'online' ? (
                            <>
                              <Wifi className="w-3 h-3 text-green-600" />
                              <span className="text-green-600">Online</span>
                            </>
                          ) : (
                            <>
                              <WifiOff className="w-3 h-3 text-gray-400" />
                              <span className="text-gray-500">Offline</span>
                            </>
                          )}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                onClick={fetchUnassignedDevices}
                variant="ghost"
                size="sm"
                className="text-green-600 hover:text-green-700 hover:bg-green-50 -mt-1"
                disabled={isScanning}
              >
                <RefreshCw className={`w-3 h-3 mr-1 ${isScanning ? 'animate-spin' : ''}`} />
                Refresh devices
              </Button>
            </div>

            {/* Garden Dropdown (Optional) */}
            <div className="space-y-2">
              <Label htmlFor="garden" className="text-green-900">
                Add to Garden <span className="text-green-600 text-sm">(optional)</span>
              </Label>
              <Select
                value={selectedGarden}
                onValueChange={setSelectedGarden}
                disabled={isScanning}
              >
                <SelectTrigger
                  id="garden"
                  className="border-green-200 focus:border-green-400"
                >
                  <SelectValue placeholder="Select a garden..." />
                </SelectTrigger>
                <SelectContent>
                  {gardens.map(garden => (
                    <SelectItem key={garden.id} value={garden.id}>
                      {garden.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Hint when disabled */}
            {isAssignDisabled && (
              <p className="text-sm text-amber-600 bg-amber-50 p-3 rounded-md">
                Please select a device before continuing
              </p>
            )}
          </div>
        )}

          </TabsContent>
        </Tabs>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          {activeTab === 'assign' && (
            <Button
              onClick={handleAssign}
              disabled={isAssignDisabled || isScanning || isAssigning}
              className="w-full bg-green-600 hover:bg-green-700 text-white"
            >
              {isAssigning ? 'Assigning...' : 'Assign Device'}
            </Button>
          )}
          <Button
            onClick={onClose}
            variant="outline"
            className="w-full border-green-200 text-green-700 hover:bg-green-50"
            disabled={isScanning}
          >
            {activeTab === 'generate' ? 'Close' : 'Cancel'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}