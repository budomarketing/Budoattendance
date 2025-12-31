import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  Users, 
  Calendar, 
  Settings, 
  LogOut, 
  Menu,
  Swords,
  Globe,
  UserCog,
  ChevronDown
} from "lucide-react";
import { useState, useEffect } from "react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePermissions, NAV_PERMISSIONS } from "@/lib/permissions";
import { usersApi, User } from "@/lib/api";

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const { currentUser, setCurrentUser, hasPermission } = usePermissions();

  useEffect(() => {
    usersApi.getAll().then(setUsers).catch(console.error);
  }, []);

  const allNavigation = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Students", href: "/students", icon: Users },
    { name: "Classes", href: "/classes", icon: Calendar },
    { name: "Schools", href: "/schools", icon: Globe },
    { name: "Staff", href: "/users", icon: UserCog },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  const navigation = allNavigation.filter(item => {
    const permissionKey = NAV_PERMISSIONS[item.href];
    if (!permissionKey) return true;
    return hasPermission(permissionKey);
  });

  const handleUserChange = (userId: string) => {
    const user = users.find(u => u.id === userId);
    if (user) setCurrentUser(user);
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
      <div className="p-6 flex items-center gap-3">
        <div className="p-2 bg-sidebar-primary rounded-md">
          <Swords className="w-6 h-6 text-sidebar-primary-foreground" />
        </div>
        <div>
          <h1 className="text-xl font-display font-bold tracking-wider uppercase">Budo Attendance</h1>
          <p className="text-xs text-sidebar-foreground/60">Global Management</p>
        </div>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-2">
        {navigation.map((item) => {
          const isActive = location === item.href;
          return (
            <Link key={item.name} href={item.href}>
              <div
                className={`flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm border-l-4 border-sidebar-primary"
                    : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                }`}
              >
                <item.icon className={`w-5 h-5 ${isActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                {item.name}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-sidebar-border">
        <div className="mb-4">
          <label className="text-xs text-muted-foreground mb-1 block">Current User</label>
          <Select value={currentUser?.id || ""} onValueChange={handleUserChange}>
            <SelectTrigger className="w-full bg-sidebar-accent/30 border-sidebar-border">
              <SelectValue placeholder="Select user" />
            </SelectTrigger>
            <SelectContent>
              {users.map(user => (
                <SelectItem key={user.id} value={user.id}>
                  {user.firstName} {user.lastName} ({user.role})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {currentUser && (
          <div className="flex items-center gap-3 p-2 rounded-md bg-sidebar-accent/30 mb-4">
            <Avatar className="w-10 h-10 border border-sidebar-border">
              <AvatarFallback>{(currentUser.firstName[0] + currentUser.lastName[0]).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{currentUser.firstName} {currentUser.lastName}</p>
              <p className="text-xs text-muted-foreground truncate">{currentUser.role}</p>
            </div>
          </div>
        )}
        <Link href="/">
          <Button variant="ghost" className="w-full justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
            <LogOut className="w-4 h-4" />
            Sign Out
          </Button>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop Sidebar */}
      <div className="hidden md:block w-64 fixed h-full z-30">
        <SidebarContent />
      </div>

      {/* Mobile Sidebar */}
      <div className="md:hidden fixed top-0 left-0 right-0 p-4 bg-sidebar z-40 flex items-center justify-between border-b border-sidebar-border">
        <div className="flex items-center gap-2">
          <Swords className="w-6 h-6 text-sidebar-primary" />
          <span className="font-display font-bold text-lg text-sidebar-foreground">BUDO ATTENDANCE</span>
        </div>
        <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="text-sidebar-foreground">
              <Menu className="w-6 h-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-64 bg-sidebar border-r border-sidebar-border">
            <SidebarContent />
          </SheetContent>
        </Sheet>
      </div>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 p-6 pt-20 md:pt-6 animate-in fade-in duration-500">
        <div className="max-w-7xl mx-auto space-y-8">
          {children}
        </div>
      </main>
    </div>
  );
}
