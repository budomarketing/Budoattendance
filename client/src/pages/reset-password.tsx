import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Loader2, ArrowRight, CheckCircle, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import heroBg from "@assets/generated_images/minimalist_martial_arts_dojo_background.png";

export default function ResetPassword() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isValidating, setIsValidating] = useState(true);
  const [isValid, setIsValid] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tokenParam = params.get("token");
    
    if (!tokenParam) {
      setIsValidating(false);
      setIsValid(false);
      return;
    }
    
    setToken(tokenParam);
    
    fetch(`/api/validate-reset-token?token=${tokenParam}`)
      .then(res => res.json())
      .then(data => {
        setIsValid(data.valid);
        setIsValidating(false);
      })
      .catch(() => {
        setIsValid(false);
        setIsValidating(false);
      });
  }, []);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (password !== confirmPassword) {
      toast({
        title: "Passwords Don't Match",
        description: "Please make sure your passwords match.",
        variant: "destructive",
      });
      return;
    }

    if (password.length < 6) {
      toast({
        title: "Password Too Short",
        description: "Password must be at least 6 characters.",
        variant: "destructive",
      });
      return;
    }

    setIsResetting(true);
    try {
      const response = await fetch('/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });

      const data = await response.json();
      
      if (response.ok) {
        setIsSuccess(true);
        toast({
          title: "Password Reset",
          description: data.message || "Your password has been reset successfully.",
        });
      } else {
        toast({
          title: "Reset Failed",
          description: data.message || "Failed to reset password. The link may have expired.",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to reset password. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsResetting(false);
    }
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
          <div className="p-4 bg-zinc-800 rounded-full shadow-2xl ring-4 ring-primary/20">
            <img src="/assets/logo.png" alt="Budo Attendance Logo" className="w-12 h-12 object-contain" />
          </div>
        </div>
        
        <div className="text-center mb-8 space-y-2">
          <h1 className="font-display text-4xl font-bold text-white tracking-wide uppercase">Reset Password</h1>
          <p className="text-zinc-400">Create a new password for your account</p>
        </div>

        <Card className="border-zinc-800 bg-zinc-900/90 backdrop-blur-xl shadow-2xl">
          {isValidating ? (
            <CardContent className="py-12 text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
              <p className="text-zinc-400 mt-4">Validating reset link...</p>
            </CardContent>
          ) : isSuccess ? (
            <CardContent className="py-12 text-center">
              <CheckCircle className="w-12 h-12 mx-auto text-green-500" />
              <h3 className="text-xl font-semibold text-white mt-4">Password Reset!</h3>
              <p className="text-zinc-400 mt-2">Your password has been successfully reset.</p>
              <Button 
                className="mt-6 bg-primary hover:bg-primary/90"
                onClick={() => setLocation("/login")}
              >
                Go to Login <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </CardContent>
          ) : !isValid ? (
            <CardContent className="py-12 text-center">
              <XCircle className="w-12 h-12 mx-auto text-destructive" />
              <h3 className="text-xl font-semibold text-white mt-4">Invalid Link</h3>
              <p className="text-zinc-400 mt-2">This password reset link is invalid or has expired.</p>
              <Button 
                className="mt-6 bg-primary hover:bg-primary/90"
                onClick={() => setLocation("/login")}
              >
                Back to Login <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </CardContent>
          ) : (
            <form onSubmit={handleResetPassword}>
              <CardHeader>
                <CardTitle className="text-white">Create New Password</CardTitle>
                <CardDescription className="text-zinc-400">
                  Enter your new password below
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-password" className="text-zinc-300">New Password</Label>
                  <Input 
                    id="new-password" 
                    type="password" 
                    placeholder="Min. 6 characters" 
                    className="bg-zinc-800/50 border-zinc-700 text-white placeholder:text-zinc-600"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    data-testid="input-new-password"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-new-password" className="text-zinc-300">Confirm New Password</Label>
                  <Input 
                    id="confirm-new-password" 
                    type="password" 
                    placeholder="Confirm your password" 
                    className="bg-zinc-800/50 border-zinc-700 text-white placeholder:text-zinc-600"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    data-testid="input-confirm-new-password"
                  />
                </div>
              </CardContent>
              <CardFooter>
                <Button 
                  type="submit"
                  className="w-full bg-primary hover:bg-primary/90 text-white h-11 font-medium tracking-wide"
                  disabled={isResetting}
                  data-testid="button-reset-password"
                >
                  {isResetting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Resetting...
                    </>
                  ) : (
                    <>
                      RESET PASSWORD <ArrowRight className="ml-2 w-4 h-4" />
                    </>
                  )}
                </Button>
              </CardFooter>
            </form>
          )}
        </Card>
        
        <p className="mt-8 text-center text-xs text-zinc-600">
          &copy; 2025 Budo Attendance Systems. All rights reserved.
        </p>
      </div>
    </div>
  );
}
