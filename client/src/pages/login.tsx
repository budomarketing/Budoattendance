
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Swords, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import heroBg from "@assets/generated_images/minimalist_martial_arts_dojo_background.png";

export default function Login() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-zinc-900 relative overflow-hidden">
      {/* Background Image with Overlay */}
      <div 
        className="absolute inset-0 z-0 opacity-40 bg-cover bg-center"
        style={{ backgroundImage: `url(${heroBg})` }}
      />
      <div className="absolute inset-0 z-10 bg-gradient-to-t from-zinc-900 via-zinc-900/80 to-transparent" />

      {/* Login Card */}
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
          <CardHeader>
            <CardTitle className="text-white text-xl">Sign In</CardTitle>
            <CardDescription className="text-zinc-400">Access your school administration portal</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-zinc-300">Email Address</Label>
              <Input 
                id="email" 
                type="email" 
                placeholder="sensei@dojo.com" 
                className="bg-zinc-800/50 border-zinc-700 text-white placeholder:text-zinc-600 focus:ring-primary focus:border-primary"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-zinc-300">Password</Label>
                <a href="#" className="text-xs text-primary hover:text-primary/80">Forgot password?</a>
              </div>
              <Input 
                id="password" 
                type="password" 
                placeholder="••••••••" 
                className="bg-zinc-800/50 border-zinc-700 text-white placeholder:text-zinc-600 focus:ring-primary focus:border-primary"
              />
            </div>
          </CardContent>
          <CardFooter>
            <Link href="/dashboard" className="w-full">
              <Button className="w-full bg-primary hover:bg-primary/90 text-white h-11 font-medium tracking-wide">
                ENTER DOJO <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </CardFooter>
        </Card>
        
        <p className="mt-8 text-center text-xs text-zinc-600">
          &copy; 2025 Budo Attendance Systems. All rights reserved.
        </p>
      </div>
    </div>
  );
}
