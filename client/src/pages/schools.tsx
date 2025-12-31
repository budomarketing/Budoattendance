
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Globe, MapPin, Phone, Mail, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Schools() {
  const { toast } = useToast();
  
  const schools = [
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
  ];

  return (
    <Layout>
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Global Locations</h1>
          <p className="text-muted-foreground">Manage your schools across different countries</p>
        </div>
        <Button 
          className="bg-primary hover:bg-primary/90 text-white"
          onClick={() => toast({ title: "New Location", description: "This feature is coming in the next update." })}
        >
          <Globe className="w-4 h-4 mr-2" />
          Add New Location
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in duration-500">
        {schools.map((school) => (
          <Card key={school.id} className="overflow-hidden group hover:shadow-lg transition-all duration-300">
            <div className="h-48 overflow-hidden relative">
              <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors z-10" />
              <img 
                src={school.image} 
                alt={school.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <Badge className="absolute top-4 right-4 z-20 bg-white/90 text-black hover:bg-white border-0">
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
