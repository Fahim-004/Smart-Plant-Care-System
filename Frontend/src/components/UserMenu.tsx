import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Avatar, AvatarFallback } from './ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Button } from './ui/button';
import { User, Settings, LogOut } from 'lucide-react';

interface UserMenuProps {
  user: {
    name: string;
    email: string;
  };
}

export function UserMenu({ user }: UserMenuProps) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editedUser, setEditedUser] = useState(user);
  const { logout, updateUserProfile } = useAuth();

  const handleSave = async () => {
    await updateUserProfile({
      username: editedUser.name,
      email: editedUser.email,
    });
    setIsEditOpen(false);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="relative rounded-full focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2">
            <Avatar className="w-10 h-10 cursor-pointer border-2 border-green-200 hover:border-green-400 transition-colors">
              <AvatarFallback className="bg-gradient-to-br from-green-500 to-emerald-600 text-white">
                <User className="w-5 h-5 text-white" />
              </AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 bg-white">
          <DropdownMenuLabel>
            <div className="flex flex-col gap-1">
              <p className="text-sm text-green-900">{user.name}</p>
              <p className="text-xs text-green-600">{user.email}</p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setIsEditOpen(true)} className="cursor-pointer">
            <Settings className="w-4 h-4 mr-2" />
            Account Settings
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="cursor-pointer text-red-600 focus:text-red-600" asChild>
            <button type="button" onClick={logout} className="flex items-center w-full">
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </button>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Edit Account Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Account Settings</DialogTitle>
            <DialogDescription>
              Update your account information
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Avatar */}
            <div className="flex flex-col items-center gap-4">
              <Avatar className="w-24 h-24 border-4 border-green-200">
                <AvatarFallback>
                  <User className="w-12 h-12 text-gray-500" />
                </AvatarFallback>
              </Avatar>
            </div>

            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={editedUser.name}
                onChange={e => setEditedUser({ ...editedUser, name: e.target.value })}
                placeholder="Your name"
              />
            </div>

            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={editedUser.email}
                onChange={e => setEditedUser({ ...editedUser, email: e.target.value })}
                placeholder="your@email.com"
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setIsEditOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} className="bg-green-600 hover:bg-green-700">
              Save Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
