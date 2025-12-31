import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Swords, ArrowRight, Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useEffect } from "react";
import heroBg from "@assets/generated_images/minimalist_martial_arts_dojo_background.png";

export default function Login() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      setLocation("/dashboard");
    }
  }, [isLoading, isAuthenticated, setLocation]);

  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-zinc-900 relative overflow-hidden">
      <div 
        className="absolute inset-0 z-0 opacity-40 bg-cover bg-center"
        style={{ backgroundImage: `url(${heroBg})` }}
      />
      <div className="absolute inset-0 z-10 bg-gradient-to-t from-zinc-900 via-zinc-900/80 to-transparent" />

      <div className="relative z-20 w-full max-w-md px-4 animate-in slide-in-from-bottom-8 duration-700 fade-in">
        <div className="flex justify-center mb-8">
          <div className="p-4 bg-primary rounded-full shadow-2xl ring-4 ring-primary/20">
            <Swords className="w-10 h-10 text-white" />
          </div>
        </div>
        
        <div className="text-center mb-8 space-y-2">
          <h1 className="font-display text-4xl font-bold text-white tracking-wide uppercase">Budo Attendance</h1>
          <p className="text-zinc-400">Enter the dojo. Manage your legacy.</p>
        </div>

        <Card className="border-zinc-800 bg-zinc-900/90 backdrop-blur-xl shadow-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-white text-xl">Welcome</CardTitle>
            <CardDescription className="text-zinc-400">
              Sign in to access your school administration portal
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : (
              <Button 
                onClick={handleLogin}
                className="w-full bg-primary hover:bg-primary/90 text-white h-12 font-medium tracking-wide"
                data-testid="button-login"
              >
                SIGN IN <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            )}
            
            <p className="text-center text-xs text-zinc-500">
              New to Budo Attendance? Signing in will create your account automatically.
            </p>
          </CardContent>
        </Card>
        
        <p className="mt-8 text-center text-xs text-zinc-600">
          &copy; 2025 Budo Attendance Systems. All rights reserved.
        </p>
      </div>
    </div>
  );
}
