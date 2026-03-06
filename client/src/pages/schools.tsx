
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Globe, MapPin, Phone, Mail, Users, Plus, Upload, X, MoreVertical, Pencil, Trash, Loader2, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState, useRef } from "react";
import { uploadImageToObjectStorage } from "@/lib/api";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useStore } from "@/lib/store";
import { Location } from "@/lib/mock-data";

export default function Schools() {
  const { locations, addLocation, updateLocation, deleteLocation } = useStore();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Note: We use 'locations' from store instead of local 'schools' state now.
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<Location | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);
  
  // Form State
  const [formData, setFormData] = useState({
    name: "",
    address: "",
    country: "",
    image: "",
    email: "",
    phone: ""
  });
  const [isUploading, setIsUploading] = useState(false);

  const handleOpenDialog = (school?: any) => {
    if (school) {
      setEditingSchool(school);
      setFormData({
        name: school.name,
        address: school.address || "",
        country: school.country || "",
        image: school.logo || "",
        email: school.email || "",
        phone: school.phone || ""
      });
    } else {
      setEditingSchool(null);
      setFormData({
        name: "",
        address: "",
        country: "",
        image: "",
        email: "",
        phone: ""
      });
    }
    setIsDialogOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsUploading(true);
    try {
      const imageUrl = await uploadImageToObjectStorage(file);
      setFormData(prev => ({ ...prev, image: imageUrl }));
      toast({ title: "Image Uploaded", description: "Logo uploaded successfully." });
    } catch (error) {
      toast({ title: "Upload Failed", description: "Could not upload image. Please try again.", variant: "destructive" });
    }
    setIsUploading(false);
  };

  const handleSave = async () => {
    if (!formData.name || !formData.address) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive"
      });
      return;
    }

    try {
      if (editingSchool) {
        await updateLocation({
          ...editingSchool,
          name: formData.name,
          address: formData.address,
          country: formData.country || "USA",
          logo: formData.image || null,
          email: formData.email || null,
          phone: formData.phone || null,
        });
        toast({ title: "Location Updated", description: `${formData.name} has been updated.` });
      } else {
        await addLocation({
          name: formData.name,
          address: formData.address,
          country: formData.country || "USA",
          logo: formData.image || null,
          email: formData.email || null,
          phone: formData.phone || null,
        });
        toast({ title: "Location Added", description: `${formData.name} has been added.` });
      }
      setIsDialogOpen(false);
    } catch (error) {
      console.error("Error saving location:", error);
      toast({
        title: "Save Failed",
        description: "Could not save the location. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleDeleteClick = (id: string, name: string) => {
    setDeleteConfirm({ id, name });
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;
    
    try {
      await deleteLocation(deleteConfirm.id);
      toast({ title: "Location Removed", description: `${deleteConfirm.name} has been removed.` });
    } catch (error) {
      console.error("Error deleting location:", error);
      toast({ 
        title: "Delete Failed", 
        description: "Could not delete the location. It may have associated data.",
        variant: "destructive"
      });
    } finally {
      setDeleteConfirm(null);
    }
  };

  return (
    <Layout>
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">Global Locations</h1>
          </div>
          <p className="text-muted-foreground">Manage your schools across different countries</p>
        </div>
        <Button 
          className="bg-primary hover:bg-primary/90 text-white"
          onClick={() => handleOpenDialog()}
        >
          <Plus className="w-4 h-4 mr-2" />
          Add New Location
        </Button>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingSchool ? "Edit Location" : "Add New Location"}</DialogTitle>
            <DialogDescription>
              {editingSchool ? "Update school details and imagery." : "Add a new branch to your global network."}
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="flex flex-col gap-3">
              <Label>Location Image</Label>
              <div className="relative h-48 w-full rounded-md overflow-hidden border bg-muted group">
                {isUploading ? (
                  <div className="h-full w-full flex flex-col items-center justify-center text-muted-foreground">
                    <Loader2 className="w-8 h-8 mb-2 animate-spin" />
                    <span>Uploading...</span>
                  </div>
                ) : formData.image ? (
                  <>
                    <img src={formData.image} alt="Preview" className="h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-black/40 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
                        <Pencil className="w-4 h-4 mr-2" /> Change Image
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center text-muted-foreground hover:bg-muted/80 cursor-pointer transition-colors" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="w-8 h-8 mb-2" />
                    <span>Click to Upload Image</span>
                  </div>
                )}
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept="image/*"
                  onChange={handleImageUpload}
                />
              </div>
              <p className="text-xs text-muted-foreground">Recommended: 16:9 aspect ratio, max 2MB.</p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="name">School Name</Label>
              <Input 
                id="name" 
                value={formData.name} 
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                placeholder="e.g. New York Dojo" 
              />
            </div>
            
            <div className="grid gap-2">
              <Label htmlFor="location">Location</Label>
              <Input 
                id="location" 
                value={formData.address} 
                onChange={(e) => setFormData({...formData, address: e.target.value})}
                placeholder="e.g. Manhattan, NY" 
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="country">Country</Label>
              <Input 
                id="country" 
                value={formData.country} 
                onChange={(e) => setFormData({...formData, country: e.target.value})}
                placeholder="e.g. USA, Japan, UK" 
                data-testid="input-country"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input 
                id="email" 
                type="email"
                value={formData.email} 
                onChange={(e) => setFormData({...formData, email: e.target.value})}
                placeholder="e.g. contact@newyorkdojo.com" 
                data-testid="input-location-email"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="phone">Phone</Label>
              <Input 
                id="phone" 
                type="tel"
                value={formData.phone} 
                onChange={(e) => setFormData({...formData, phone: e.target.value})}
                placeholder="e.g. +1 (555) 123-4567" 
                data-testid="input-location-phone"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save Location</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in duration-500">
        {locations.map((school: any) => (
          <Card key={school.id} className="overflow-hidden group hover:shadow-lg transition-all duration-300 relative">
            <div className="absolute top-3 right-3 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity z-30">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon" className="h-8 w-8 bg-white/90 hover:bg-white shadow-sm">
                    <MoreVertical className="h-4 w-4 text-black" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => handleOpenDialog(school)}>
                    <Pencil className="mr-2 h-4 w-4" /> Edit Details
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    className="text-destructive focus:text-destructive" 
                    onSelect={(e) => {
                      e.preventDefault();
                      handleDeleteClick(school.id, school.name);
                    }}
                  >
                    <Trash className="mr-2 h-4 w-4" /> Delete Location
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            
            <div className="h-48 overflow-hidden relative">
              <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors z-10" />
              <img 
                src={school.logo || school.image || "https://images.unsplash.com/photo-1544367563-12123d8965cd?q=80&w=2070&auto=format&fit=crop"} 
                alt={school.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <Badge className="absolute top-4 left-4 z-20 bg-white/90 text-black hover:bg-white border-0">
                {school.status || "Active"}
              </Badge>
            </div>
            <CardHeader>
              <CardTitle>{school.name}</CardTitle>
              <CardDescription className="flex items-center gap-1">
                <MapPin className="w-3 h-3" /> {school.address || school.location}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="w-4 h-4" />
                  <span>{school.students || 0} Students</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="w-4 h-4" />
                  <span>{school.manager || "N/A"}</span>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="flex-1" 
                  onClick={() => {
                    if (school.phone) {
                      window.location.href = `tel:${school.phone}`;
                    } else {
                      toast({ title: "No Phone", description: "No phone number set for this location. Edit the location to add one.", variant: "destructive" });
                    }
                  }}
                >
                  <Phone className="w-4 h-4 mr-2" /> Call
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="flex-1" 
                  onClick={() => {
                    if (school.email) {
                      window.location.href = `mailto:${school.email}`;
                    } else {
                      toast({ title: "No Email", description: "No email address set for this location. Edit the location to add one.", variant: "destructive" });
                    }
                  }}
                >
                  <Mail className="w-4 h-4 mr-2" /> Email
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Location</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deleteConfirm?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
