
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Globe, MapPin, Phone, Mail, Users, Plus, Upload, X, MoreVertical, Pencil, Trash } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";

interface School {
  id: number;
  name: string;
  location: string;
  manager: string;
  students: number;
  status: string;
  image: string;
}

export default function Schools() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [schools, setSchools] = useState<School[]>([
    {
      id: 1,
      name: "Tokyo Central Dojo",
      location: "Tokyo, Japan",
      manager: "Sensei Tanaka",
      students: 142,
      status: "Active",
      image: "https://images.unsplash.com/photo-1544367563-12123d8965cd?q=80&w=2070&auto=format&fit=crop"
    },
    {
      id: 2,
      name: "Los Angeles Dojo",
      location: "California, USA",
      manager: "Sarah Connor",
      students: 89,
      status: "Active",
      image: "https://images.unsplash.com/photo-1599058945522-28d584b6f0ff?q=80&w=2069&auto=format&fit=crop"
    },
    {
      id: 3,
      name: "London Fight Club",
      location: "London, UK",
      manager: "David Smith",
      students: 56,
      status: "Active",
      image: "https://images.unsplash.com/photo-1555597673-b21d5c935865?q=80&w=2072&auto=format&fit=crop"
    },
     {
      id: 4,
      name: "Berlin Martial Arts",
      location: "Berlin, Germany",
      manager: "Hans Gruber",
      students: 34,
      status: "Setup",
      image: "https://images.unsplash.com/photo-1517466787929-bc90951d0974?q=80&w=1986&auto=format&fit=crop"
    }
  ]);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);
  
  // Form State
  const [formData, setFormData] = useState({
    name: "",
    location: "",
    manager: "",
    status: "Active",
    image: ""
  });

  const handleOpenDialog = (school?: School) => {
    if (school) {
      setEditingSchool(school);
      setFormData({
        name: school.name,
        location: school.location,
        manager: school.manager,
        status: school.status,
        image: school.image
      });
    } else {
      setEditingSchool(null);
      setFormData({
        name: "",
        location: "",
        manager: "",
        status: "Active",
        image: "https://images.unsplash.com/photo-1599058945522-28d584b6f0ff?q=80&w=2069&auto=format&fit=crop" // Default image
      });
    }
    setIsDialogOpen(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, image: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    if (!formData.name || !formData.location) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive"
      });
      return;
    }

    if (editingSchool) {
      setSchools(schools.map(s => s.id === editingSchool.id ? { ...s, ...formData } : s));
      toast({ title: "Location Updated", description: `${formData.name} has been updated.` });
    } else {
      const newSchool: School = {
        id: Math.max(...schools.map(s => s.id)) + 1,
        ...formData,
        students: 0
      };
      setSchools([...schools, newSchool]);
      toast({ title: "Location Added", description: `${formData.name} has been added.` });
    }
    setIsDialogOpen(false);
  };

  const handleDelete = (id: number) => {
    setSchools(schools.filter(s => s.id !== id));
    toast({ title: "Location Removed", description: "The location has been removed." });
  };

  return (
    <Layout>
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Global Locations</h1>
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
        <DialogContent className="sm:max-w-[500px]">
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
                {formData.image ? (
                  <>
                    <img src={formData.image} alt="Preview" className="h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
                        <Pencil className="w-4 h-4 mr-2" /> Change Image
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center text-muted-foreground hover:bg-muted/80 cursor-pointer transition-colors" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="w-8 h-8 mb-2" />
                    <span>Upload Image</span>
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
                value={formData.location} 
                onChange={(e) => setFormData({...formData, location: e.target.value})}
                placeholder="e.g. Manhattan, NY" 
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="manager">Manager</Label>
                <Input 
                  id="manager" 
                  value={formData.manager} 
                  onChange={(e) => setFormData({...formData, manager: e.target.value})}
                  placeholder="e.g. Sensei John" 
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="status">Status</Label>
                <select 
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  value={formData.status}
                  onChange={(e) => setFormData({...formData, status: e.target.value})}
                >
                  <option value="Active">Active</option>
                  <option value="Setup">Setup</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save Location</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in duration-500">
        {schools.map((school) => (
          <Card key={school.id} className="overflow-hidden group hover:shadow-lg transition-all duration-300 relative">
            <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity z-30">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon" className="h-8 w-8 bg-white/90 hover:bg-white shadow-sm">
                    <MoreVertical className="h-4 w-4 text-black" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleOpenDialog(school)}>
                    <Pencil className="mr-2 h-4 w-4" /> Edit Details
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => handleDelete(school.id)}>
                    <Trash className="mr-2 h-4 w-4" /> Delete Location
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            
            <div className="h-48 overflow-hidden relative">
              <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors z-10" />
              <img 
                src={school.image} 
                alt={school.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <Badge className="absolute top-4 left-4 z-20 bg-white/90 text-black hover:bg-white border-0">
                {school.status}
              </Badge>
            </div>
            <CardHeader>
              <CardTitle>{school.name}</CardTitle>
              <CardDescription className="flex items-center gap-1">
                <MapPin className="w-3 h-3" /> {school.location}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="w-4 h-4" />
                  <span>{school.students} Students</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="w-4 h-4" />
                  <span>{school.manager}</span>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <Button variant="outline" size="sm" className="flex-1" onClick={() => toast({ title: "Calling...", description: `Dialing ${school.manager}` })}>
                  <Phone className="w-4 h-4 mr-2" /> Contact
                </Button>
                <Button variant="outline" size="sm" className="flex-1" onClick={() => toast({ title: "Email Draft", description: `Drafting email to ${school.name}` })}>
                  <Mail className="w-4 h-4 mr-2" /> Email
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </Layout>
  );
}
