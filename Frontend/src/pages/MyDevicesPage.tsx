/**
 * My Devices Page - List and manage user's devices
 */
import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import apiClient from '../lib/api';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { 
  Wifi, 
  WifiOff, 
  Link as LinkIcon, 
  Unlink, 
  Trash2, 
  RefreshCw,
  Clock,
  Leaf
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../components/ui/alert-dialog';

interface Device {
  id: number;
  esp_id: string;
  name: string | null;
  status: string;
  last_seen: string | null;
  linked: boolean;
  user_id: number;
  claimed_at: string | null;
  plant: {
    id: number;
    name: string;
    species: string | null;
  } | null;
}

export const MyDevicesPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [unlinkDevice, setUnlinkDevice] = useState<Device | null>(null);
  const [deallocateDevice, setDeallocateDevice] = useState<Device | null>(null);

  const fetchDevices = async () => {
    setIsLoading(true);
    try {
      const response = await apiClient.get('/devices/my');
      setDevices(response.data.devices);
    } catch (error: any) {
      toast.error('Failed to fetch devices');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchDevices();
    }
  }, [isAuthenticated]);

  const handleUnlink = async () => {
    if (!unlinkDevice) return;

    try {
      await apiClient.delete(`/devices/${unlinkDevice.esp_id}`, {
        data: { confirm: true },
      });
      toast.success('Device unlinked successfully');
      setUnlinkDevice(null);
      fetchDevices();
    } catch (error: any) {
      const message = error.response?.data?.error || 'Failed to unlink device';
      toast.error(message);
    }
  };

  const handleDeallocate = async () => {
    if (!deallocateDevice) return;

    try {
      await apiClient.post('/devices/deallocate', {
        esp_id: deallocateDevice.esp_id,
      });
      toast.success('Device deallocated successfully');
      setDeallocateDevice(null);
      fetchDevices();
    } catch (error: any) {
      const message = error.response?.data?.error || 'Failed to deallocate device';
      toast.error(message);
    }
  };

  const formatLastSeen = (lastSeen: string | null) => {
    if (!lastSeen) return 'Never';
    const date = new Date(lastSeen);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  };

  const isDeviceOffline = (lastSeen: string | null) => {
    if (!lastSeen) return true;
    const date = new Date(lastSeen);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    return diffMins > 10; // Offline if last seen > 10 minutes ago
  };

  if (!isAuthenticated) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">Please log in to view your devices.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-green-900">My Devices</h1>
          <p className="text-green-600 mt-1">Manage your Smart Pot devices</p>
        </div>
        <Button onClick={fetchDevices} variant="outline" disabled={isLoading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-12">
          <RefreshCw className="w-8 h-8 mx-auto animate-spin text-green-600" />
          <p className="text-muted-foreground mt-4">Loading devices...</p>
        </div>
      ) : devices.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <WifiOff className="w-16 h-16 mx-auto mb-4 text-green-300" />
            <h3 className="text-xl font-semibold mb-2">No devices found</h3>
            <p className="text-muted-foreground mb-4">
              Get started by adding your first Smart Pot device
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {devices.map((device) => {
            const offline = isDeviceOffline(device.last_seen);
            return (
              <Card key={device.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg font-mono">{device.esp_id}</CardTitle>
                      {device.name && (
                        <CardDescription className="mt-1">{device.name}</CardDescription>
                      )}
                    </div>
                    <Badge
                      variant={offline ? 'destructive' : 'default'}
                      className={offline ? '' : 'bg-green-600'}
                    >
                      {offline ? (
                        <>
                          <WifiOff className="w-3 h-3 mr-1" />
                          Offline
                        </>
                      ) : (
                        <>
                          <Wifi className="w-3 h-3 mr-1" />
                          Online
                        </>
                      )}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="w-4 h-4" />
                      <span>Last seen: {formatLastSeen(device.last_seen)}</span>
                    </div>
                    {device.plant && (
                      <div className="flex items-center gap-2 text-green-700">
                        <Leaf className="w-4 h-4" />
                        <span>
                          Assigned to: <strong>{device.plant.name}</strong>
                        </span>
                      </div>
                    )}
                    {device.claimed_at && (
                      <div className="text-xs text-muted-foreground">
                        Claimed: {new Date(device.claimed_at).toLocaleDateString()}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t">
                    {device.plant ? (
                      <Button
                        onClick={() => setDeallocateDevice(device)}
                        variant="outline"
                        size="sm"
                        className="flex-1"
                      >
                        <Unlink className="w-4 h-4 mr-1" />
                        Deallocate
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        disabled
                      >
                        <LinkIcon className="w-4 h-4 mr-1" />
                        Not Assigned
                      </Button>
                    )}
                    <Button
                      onClick={() => setUnlinkDevice(device)}
                      variant="destructive"
                      size="sm"
                      className="flex-1"
                    >
                      <Trash2 className="w-4 h-4 mr-1" />
                      Unlink
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Unlink Confirmation Dialog */}
      <AlertDialog open={!!unlinkDevice} onOpenChange={() => setUnlinkDevice(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unlink Device</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to unlink device <strong>{unlinkDevice?.esp_id}</strong>?
              {unlinkDevice?.plant && (
                <span className="block mt-2 text-amber-600">
                  This device is currently assigned to a plant. It will be deallocated first.
                </span>
              )}
              This action will revoke the device token and remove it from your account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleUnlink} className="bg-destructive">
              Unlink Device
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Deallocate Confirmation Dialog */}
      <AlertDialog open={!!deallocateDevice} onOpenChange={() => setDeallocateDevice(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deallocate Device</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to deallocate device <strong>{deallocateDevice?.esp_id}</strong> from{' '}
              <strong>{deallocateDevice?.plant?.name}</strong>?
              The device will remain in your account but will no longer be assigned to this plant.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeallocate}>Deallocate</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

