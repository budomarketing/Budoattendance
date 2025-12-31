
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { MOCK_BELTS, Belt, MOCK_LOCATIONS, Location } from "@/lib/mock-data";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, MapPin, Edit } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BeltBadge } from "@/components/belt-badge";

export default function Settings() {
  const { toast } = useToast();
  const [belts, setBelts] = useState<Belt[]>(MOCK_BELTS);
  const [locations, setLocations] = useState<Location[]>(MOCK_LOCATIONS);
  
  // Belt State
  const [isAddBeltOpen, setIsAddBeltOpen] = useState(false);
  const [newBeltName, setNewBeltName] = useState("");
  const [newBeltColor, setNewBeltColor] = useState("white");
  const [newBeltStripe, setNewBeltStripe] = useState("none");

  // Location State
  const [isAddLocationOpen, setIsAddLocationOpen] = useState(false);
  const [isEditLocationOpen, setIsEditLocationOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  
  const [locationFormName, setLocationFormName] = useState("");
  const [locationFormAddress, setLocationFormAddress] = useState("");
  const [locationFormCountry, setLocationFormCountry] = useState("");

  const handleSave = (section: string) => {
    toast({
      title: "Settings Saved",
      description: `${section} settings have been updated successfully.`,
    });
  };

  const addBelt = () => {
    if (!newBeltName) return;
    const newBelt: Belt = {
      id: Math.random().toString(36).substr(2, 9),
      name: newBeltName,
      color: newBeltColor,
      stripe: newBeltStripe !== "none" ? newBeltStripe : undefined
    };
    setBelts([...belts, newBelt]);
    setNewBeltName("");
    setNewBeltColor("white");
    setNewBeltStripe("none");
    setIsAddBeltOpen(false);
    toast({
      title: "Belt Added",
      description: `${newBelt.name} has been added to the belt system.`,
    });
  };

  const deleteBelt = (id: string) => {
    setBelts(belts.filter(b => b.id !== id));
    toast({
      title: "Belt Removed",
      description: "The belt rank has been removed from the system.",
    });
  };

  const addLocation = () => {
    if (!locationFormName) return;
    const newLocation: Location = {
      id: Math.random().toString(36).substr(2, 9),
      name: locationFormName,
      address: locationFormAddress,
      country: locationFormCountry
    };
    setLocations([...locations, newLocation]);
    resetLocationForm();
    setIsAddLocationOpen(false);
    toast({
      title: "Location Added",
      description: `${newLocation.name} has been added to your locations.`,
    });
  };

  const editLocation = (location: Location) => {
    setEditingLocation(location);
    setLocationFormName(location.name);
    setLocationFormAddress(location.address || "");
    setLocationFormCountry(location.country || "");
    setIsEditLocationOpen(true);
  };

  const updateLocation = () => {
    if (!editingLocation || !locationFormName) return;
    
    const updatedLocations = locations.map(loc => 
      loc.id === editingLocation.id 
        ? { ...loc, name: locationFormName, address: locationFormAddress, country: locationFormCountry }
        : loc
    );
    
    setLocations(updatedLocations);
    setIsEditLocationOpen(false);
    resetLocationForm();
    toast({
      title: "Location Updated",
      description: `${locationFormName} details have been updated.`,
    });
  };

  const deleteLocation = (id: string) => {
    setLocations(locations.filter(l => l.id !== id));
    toast({
      title: "Location Removed",
      description: "The location has been removed from the system.",
    });
  };

  const resetLocationForm = () => {
    setLocationFormName("");
    setLocationFormAddress("");
    setLocationFormCountry("");
    setEditingLocation(null);
  };

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Configure your application preferences</p>
      </div>

      <Tabs defaultValue="general" className="w-full max-w-4xl">
        <TabsList className="mb-6">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="locations">Locations</TabsTrigger>
          <TabsTrigger value="belts">Belt System</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>School Profile</CardTitle>
              <CardDescription>Update your main dojo information.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="school-name">School Name</Label>
                <Input id="school-name" defaultValue="DojoMaster Academy" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Contact Email</Label>
                <Input id="email" defaultValue="contact@dojomaster.com" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="currency">Default Currency</Label>
                <Select defaultValue="USD">
                  <SelectTrigger id="currency">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD ($)</SelectItem>
                    <SelectItem value="EUR">EUR (€)</SelectItem>
                    <SelectItem value="GBP">GBP (£)</SelectItem>
                    <SelectItem value="JPY">JPY (¥)</SelectItem>
                    <SelectItem value="AUD">AUD ($)</SelectItem>
                    <SelectItem value="CAD">CAD ($)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
            <CardFooter className="border-t bg-muted/50 px-6 py-4">
              <Button onClick={() => handleSave("General")}>Save Changes</Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="locations">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>School Locations</CardTitle>
                <CardDescription>Manage your dojo branches and training locations.</CardDescription>
              </div>
              <Dialog open={isAddLocationOpen} onOpenChange={(open) => {
                setIsAddLocationOpen(open);
                if (!open) resetLocationForm();
              }}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Location
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Location</DialogTitle>
                    <DialogDescription>Enter the details for the new school branch.</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="loc-name">Location Name</Label>
                      <Input 
                        id="loc-name" 
                        placeholder="e.g. Downtown Dojo" 
                        value={locationFormName}
                        onChange={(e) => setLocationFormName(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="loc-address">Address</Label>
                      <Input 
                        id="loc-address" 
                        placeholder="e.g. 123 Main St" 
                        value={locationFormAddress}
                        onChange={(e) => setLocationFormAddress(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="loc-country">Country</Label>
                      <Input 
                        id="loc-country" 
                        placeholder="e.g. USA" 
                        value={locationFormCountry}
                        onChange={(e) => setLocationFormCountry(e.target.value)}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddLocationOpen(false)}>Cancel</Button>
                    <Button onClick={addLocation}>Add Location</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Dialog open={isEditLocationOpen} onOpenChange={(open) => {
                setIsEditLocationOpen(open);
                if (!open) resetLocationForm();
              }}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit Location</DialogTitle>
                    <DialogDescription>Update details for {editingLocation?.name}.</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="edit-loc-name">Location Name</Label>
                      <Input 
                        id="edit-loc-name" 
                        placeholder="e.g. Downtown Dojo" 
                        value={locationFormName}
                        onChange={(e) => setLocationFormName(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="edit-loc-address">Address</Label>
                      <Input 
                        id="edit-loc-address" 
                        placeholder="e.g. 123 Main St" 
                        value={locationFormAddress}
                        onChange={(e) => setLocationFormAddress(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="edit-loc-country">Country</Label>
                      <Input 
                        id="edit-loc-country" 
                        placeholder="e.g. USA" 
                        value={locationFormCountry}
                        onChange={(e) => setLocationFormCountry(e.target.value)}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsEditLocationOpen(false)}>Cancel</Button>
                    <Button onClick={updateLocation}>Update Location</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Address</TableHead>
                    <TableHead>Country</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {locations.map((loc) => (
                    <TableRow key={loc.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-muted-foreground" />
                          {loc.name}
                        </div>
                      </TableCell>
                      <TableCell>{loc.address || "-"}</TableCell>
                      <TableCell>{loc.country || "-"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="text-muted-foreground hover:text-primary"
                            onClick={() => editLocation(loc)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => deleteLocation(loc.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="belts">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Belt Ranking System</CardTitle>
                <CardDescription>Manage available belt ranks and colors.</CardDescription>
              </div>
              <Dialog open={isAddBeltOpen} onOpenChange={setIsAddBeltOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Belt
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Belt Rank</DialogTitle>
                    <DialogDescription>Define a new belt rank and its associated color.</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="belt-name">Rank Name</Label>
                      <Input 
                        id="belt-name" 
                        placeholder="e.g. Purple Belt" 
                        value={newBeltName}
                        onChange={(e) => setNewBeltName(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="belt-color">Main Color</Label>
                        <Select value={newBeltColor} onValueChange={setNewBeltColor}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select color" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="white">White</SelectItem>
                            <SelectItem value="yellow">Yellow</SelectItem>
                            <SelectItem value="orange">Orange</SelectItem>
                            <SelectItem value="green">Green</SelectItem>
                            <SelectItem value="blue">Blue</SelectItem>
                            <SelectItem value="purple">Purple</SelectItem>
                            <SelectItem value="brown">Brown</SelectItem>
                            <SelectItem value="red">Red</SelectItem>
                            <SelectItem value="black">Black</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="belt-stripe">Stripe (Optional)</Label>
                        <Select value={newBeltStripe} onValueChange={setNewBeltStripe}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select stripe" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            <SelectItem value="white">White</SelectItem>
                            <SelectItem value="yellow">Yellow</SelectItem>
                            <SelectItem value="black">Black</SelectItem>
                            <SelectItem value="red">Red</SelectItem>
                            <SelectItem value="blue">Blue</SelectItem>
                            <SelectItem value="green">Green</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddBeltOpen(false)}>Cancel</Button>
                    <Button onClick={addBelt}>Add Rank</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rank Name</TableHead>
                    <TableHead>Color Preview</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {belts.map((belt) => (
                    <TableRow key={belt.id}>
                      <TableCell className="font-medium">{belt.name}</TableCell>
                      <TableCell>
                        <BeltBadge color={belt.color} stripe={belt.stripe} className="capitalize">
                          {belt.color} {belt.stripe ? `+ ${belt.stripe} stripe` : ''}
                        </BeltBadge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => deleteBelt(belt.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notifications</CardTitle>
              <CardDescription>Manage how you receive alerts.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between space-x-2">
                <Label htmlFor="new-student" className="flex flex-col space-y-1">
                  <span>New Student Registration</span>
                  <span className="font-normal text-xs text-muted-foreground">Receive an email when a new student signs up.</span>
                </Label>
                <Switch id="new-student" defaultChecked />
              </div>
              <Separator />
              <div className="flex items-center justify-between space-x-2">
                <Label htmlFor="attendance" className="flex flex-col space-y-1">
                  <span>Attendance Alerts</span>
                  <span className="font-normal text-xs text-muted-foreground">Notify when a class has low attendance.</span>
                </Label>
                <Switch id="attendance" />
              </div>
            </CardContent>
            <CardFooter className="border-t bg-muted/50 px-6 py-4">
              <Button onClick={() => handleSave("Notification")}>Save Preferences</Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <Card>
            <CardHeader>
              <CardTitle>Security</CardTitle>
              <CardDescription>Manage your account security.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="current">Current Password</Label>
                <Input id="current" type="password" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new">New Password</Label>
                <Input id="new" type="password" />
              </div>
              <Button variant="outline" className="w-full">Enable Two-Factor Authentication</Button>
            </CardContent>
            <CardFooter className="border-t bg-muted/50 px-6 py-4">
              <Button onClick={() => handleSave("Security")}>Update Password</Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </Layout>
  );
}
