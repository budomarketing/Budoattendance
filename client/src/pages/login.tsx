import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowRight, Loader2, Check } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import heroBg from "@assets/generated_images/minimalist_martial_arts_dojo_background.png";

interface Plan {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  badgeLabel: string | null;
  badgeColor: string | null;
  sortOrder: number | null;
  paymentLink: string | null;
  monthlyPrice: string | null;
  annualPrice: string | null;
  billingPeriod: string | null;
  displayBenefits: string[];
}

const planColors: Record<string, { border: string; bg: string; text: string; ring: string; gradient: string; icon: string }> = {
  starter: { border: "border-zinc-500", bg: "bg-zinc-500/10", text: "text-zinc-300", ring: "ring-zinc-500", gradient: "from-zinc-600 to-zinc-800", icon: "text-zinc-400" },
  pro: { border: "border-blue-500", bg: "bg-blue-500/10", text: "text-blue-300", ring: "ring-blue-500", gradient: "from-blue-600 to-blue-800", icon: "text-blue-400" },
  elite: { border: "border-purple-500", bg: "bg-purple-500/10", text: "text-purple-300", ring: "ring-purple-500", gradient: "from-purple-600 to-purple-800", icon: "text-purple-400" },
  network_owner: { border: "border-amber-500", bg: "bg-amber-500/10", text: "text-amber-300", ring: "ring-amber-500", gradient: "from-amber-600 to-amber-800", icon: "text-amber-400" },
};

export default function Login() {
  const { login, register, isLoggingIn, isRegistering } = useAuth();
  const { toast } = useToast();
  
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [registerForm, setRegisterForm] = useState({ 
    email: "", 
    password: "", 
    confirmPassword: "",
    firstName: "", 
    lastName: "" 
  });
  const [selectedPlan, setSelectedPlan] = useState("elite");
  const [freeTrial, setFreeTrial] = useState(true);

  // Free trial is only available on the Elite plan
  const trialEligible = selectedPlan === "elite";
  const effectiveFreeTrial = trialEligible && freeTrial;
  const [plans, setPlans] = useState<Plan[]>([]);
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState("");
  const [sendingReset, setSendingReset] = useState(false);

  useEffect(() => {
    fetch("/api/public/plans")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setPlans(data);
        }
      })
      .catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login(loginForm);
      toast({ title: "Welcome back!", description: "You have successfully logged in." });
    } catch (error: any) {
      toast({ 
        title: "Login Failed", 
        description: error.message || "Invalid email or password", 
        variant: "destructive" 
      });
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (registerForm.password !== registerForm.confirmPassword) {
      toast({ 
        title: "Passwords Don't Match", 
        description: "Please make sure your passwords match.", 
        variant: "destructive" 
      });
      return;
    }

    if (registerForm.password.length < 6) {
      toast({ 
        title: "Password Too Short", 
        description: "Password must be at least 6 characters.", 
        variant: "destructive" 
      });
      return;
    }

    try {
      await register({
        email: registerForm.email,
        password: registerForm.password,
        firstName: registerForm.firstName || undefined,
        lastName: registerForm.lastName || undefined,
        plan: selectedPlan,
        freeTrial: effectiveFreeTrial,
      });
      const chosenPlan = plans.find(p => p.slug === selectedPlan);
      if (!effectiveFreeTrial && chosenPlan?.paymentLink) {
        toast({ title: "Account Created!", description: "Redirecting you to complete payment..." });
        setTimeout(() => {
          window.location.href = chosenPlan.paymentLink!;
        }, 1500);
      } else if (effectiveFreeTrial) {
        toast({ title: "Welcome!", description: "Your 14-day Elite free trial has started. Enjoy full access!" });
      } else {
        toast({ title: "Welcome!", description: "Your account has been created successfully." });
      }
    } catch (error: any) {
      toast({ 
        title: "Registration Failed", 
        description: error.message || "Could not create account", 
        variant: "destructive" 
      });
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotPasswordEmail) {
      toast({
        title: "Email Required",
        description: "Please enter your email address",
        variant: "destructive",
      });
      return;
    }

    setSendingReset(true);
    try {
      const response = await fetch('/api/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotPasswordEmail }),
      });

      const data = await response.json();
      
      toast({
        title: "Reset Email Sent",
        description: data.message || "If an account with that email exists, a reset link has been sent.",
      });
      
      setForgotPasswordOpen(false);
      setForgotPasswordEmail("");
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to send reset email. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-zinc-900 relative overflow-hidden">
      <div 
        className="absolute inset-0 z-0 opacity-40 bg-cover bg-center"
        style={{ backgroundImage: `url(${heroBg})` }}
      />
      <div className="absolute inset-0 z-10 bg-gradient-to-t from-zinc-900 via-zinc-900/80 to-transparent" />

      <div className="relative z-20 w-full max-w-2xl px-4 animate-in slide-in-from-bottom-8 duration-700 fade-in">
        <div className="flex justify-center mb-8">
          <div className="p-4 bg-zinc-800 rounded-full shadow-2xl ring-4 ring-primary/20">
            <img src="/assets/logo.png" alt="Budo Attendance Logo" className="w-12 h-12 object-contain" />
          </div>
        </div>
        
        <div className="text-center mb-8 space-y-2">
          <h1 className="font-display text-4xl font-bold text-white tracking-wide uppercase">Budo Attendance</h1>
          <p className="text-zinc-400">Enter the dojo. Manage your legacy.</p>
        </div>

        <Card className="border-zinc-800 bg-zinc-900/90 backdrop-blur-xl shadow-2xl">
          <Tabs defaultValue="register" className="w-full">
            <CardHeader className="pb-2">
              <TabsList className="grid w-full grid-cols-2 bg-zinc-800/50">
                <TabsTrigger value="login" className="data-[state=active]:bg-primary" data-testid="tab-login">Sign In</TabsTrigger>
                <TabsTrigger value="register" className="data-[state=active]:bg-primary" data-testid="tab-register">Create Account</TabsTrigger>
              </TabsList>
            </CardHeader>
            
            <TabsContent value="login" className="mt-0">
              <form onSubmit={handleLogin}>
                <CardContent className="space-y-4">
                  <CardDescription className="text-zinc-400">Access your school administration portal</CardDescription>
                  <div className="space-y-2">
                    <Label htmlFor="login-email" className="text-zinc-300">Email Address</Label>
                    <Input 
                      id="login-email" 
                      type="email" 
                      placeholder="sensei@dojo.com" 
                      className="bg-zinc-800/50 border-zinc-700 text-white placeholder:text-zinc-600 focus:ring-primary focus:border-primary"
                      value={loginForm.email}
                      onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                      required
                      data-testid="input-login-email"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <Label htmlFor="login-password" className="text-zinc-300">Password</Label>
                      <button
                        type="button"
                        onClick={() => setForgotPasswordOpen(true)}
                        className="text-xs text-primary hover:underline"
                        data-testid="link-forgot-password"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <Input 
                      id="login-password" 
                      type="password" 
                      placeholder="••••••••" 
                      className="bg-zinc-800/50 border-zinc-700 text-white placeholder:text-zinc-600 focus:ring-primary focus:border-primary"
                      value={loginForm.password}
                      onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                      required
                      data-testid="input-login-password"
                    />
                  </div>
                </CardContent>
                <CardFooter>
                  <Button 
                    type="submit"
                    className="w-full bg-primary hover:bg-primary/90 text-white h-11 font-medium tracking-wide"
                    disabled={isLoggingIn}
                    data-testid="button-login"
                  >
                    {isLoggingIn ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      <>
                        ENTER DOJO <ArrowRight className="ml-2 w-4 h-4" />
                      </>
                    )}
                  </Button>
                </CardFooter>
              </form>
            </TabsContent>
            
            <TabsContent value="register" className="mt-0">
              <form onSubmit={handleRegister}>
                <CardContent className="space-y-4">
                  <CardDescription className="text-zinc-400">Create your school management account</CardDescription>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="register-firstname" className="text-zinc-300">First Name</Label>
                      <Input 
                        id="register-firstname" 
                        type="text" 
                        placeholder="John" 
                        className="bg-zinc-800/50 border-zinc-700 text-white placeholder:text-zinc-600"
                        value={registerForm.firstName}
                        onChange={(e) => setRegisterForm({ ...registerForm, firstName: e.target.value })}
                        data-testid="input-register-firstname"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="register-lastname" className="text-zinc-300">Last Name</Label>
                      <Input 
                        id="register-lastname" 
                        type="text" 
                        placeholder="Doe" 
                        className="bg-zinc-800/50 border-zinc-700 text-white placeholder:text-zinc-600"
                        value={registerForm.lastName}
                        onChange={(e) => setRegisterForm({ ...registerForm, lastName: e.target.value })}
                        data-testid="input-register-lastname"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="register-email" className="text-zinc-300">Email Address</Label>
                    <Input 
                      id="register-email" 
                      type="email" 
                      placeholder="sensei@dojo.com" 
                      className="bg-zinc-800/50 border-zinc-700 text-white placeholder:text-zinc-600"
                      value={registerForm.email}
                      onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                      required
                      data-testid="input-register-email"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="register-password" className="text-zinc-300">Password</Label>
                    <Input 
                      id="register-password" 
                      type="password" 
                      placeholder="Min. 6 characters" 
                      className="bg-zinc-800/50 border-zinc-700 text-white placeholder:text-zinc-600"
                      value={registerForm.password}
                      onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                      required
                      data-testid="input-register-password"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="register-confirm" className="text-zinc-300">Confirm Password</Label>
                    <Input 
                      id="register-confirm" 
                      type="password" 
                      placeholder="Confirm your password" 
                      className="bg-zinc-800/50 border-zinc-700 text-white placeholder:text-zinc-600"
                      value={registerForm.confirmPassword}
                      onChange={(e) => setRegisterForm({ ...registerForm, confirmPassword: e.target.value })}
                      required
                      data-testid="input-register-confirm"
                    />
                  </div>

                  {plans.length > 0 && (
                    <div className="space-y-3">
                      <Label className="text-zinc-300 text-base font-semibold">Choose Your Plan</Label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {plans.map((plan) => {
                          const colors = planColors[plan.slug] || planColors.starter;
                          const benefits = plan.displayBenefits || [];
                          const isSelected = selectedPlan === plan.slug;
                          return (
                            <button
                              key={plan.id}
                              type="button"
                              onClick={() => setSelectedPlan(plan.slug)}
                              className={`relative text-left rounded-xl border-2 transition-all overflow-hidden ${
                                isSelected 
                                  ? `${colors.border} ring-2 ${colors.ring} shadow-lg` 
                                  : 'border-zinc-700/50 hover:border-zinc-600'
                              }`}
                              data-testid={`plan-select-${plan.slug}`}
                            >
                              <div className={`px-4 py-3 bg-gradient-to-r ${colors.gradient}`}>
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-white text-base">{plan.name}</span>
                                    {plan.badgeLabel && (
                                      <Badge variant="outline" className="text-[10px] h-5 px-2 text-white/80 border-white/30 bg-white/10">
                                        {plan.badgeLabel}
                                      </Badge>
                                    )}
                                  </div>
                                  {isSelected && (
                                    <div className="w-6 h-6 rounded-full flex items-center justify-center bg-white/20 border border-white/40">
                                      <Check className="w-4 h-4 text-white" />
                                    </div>
                                  )}
                                </div>
                                <div className="mt-1">
                                  {plan.monthlyPrice && (
                                    <span className="text-white font-bold text-xl">
                                      £{plan.monthlyPrice}<span className="text-sm font-normal opacity-70">/mo</span>
                                    </span>
                                  )}
                                  {!plan.monthlyPrice && plan.annualPrice && (
                                    <span className="text-white font-bold text-xl">
                                      £{plan.annualPrice}<span className="text-sm font-normal opacity-70">/yr</span>
                                    </span>
                                  )}
                                </div>
                                {plan.annualPrice && plan.monthlyPrice && (plan.billingPeriod === "both" || plan.billingPeriod === "annual") && (
                                  <p className="text-[11px] text-white/60 mt-0.5">
                                    or £{plan.annualPrice}/yr (save £{(parseFloat(plan.monthlyPrice) * 12 - parseFloat(plan.annualPrice)).toFixed(2)})
                                  </p>
                                )}
                              </div>
                              <div className={`px-4 py-3 ${isSelected ? colors.bg : 'bg-zinc-800/50'}`}>
                                {plan.description && (
                                  <p className="text-xs text-zinc-400 mb-2">{plan.description}</p>
                                )}
                                {benefits.length > 0 && (
                                  <ul className="space-y-1">
                                    {benefits.map((b, i) => {
                                      const isHeader = b.endsWith(':') || b.startsWith('Everything in');
                                      return (
                                        <li key={i} className={`flex items-start gap-2 ${isHeader ? 'mt-1' : ''}`}>
                                          {!isHeader && (
                                            <Check className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${isSelected ? colors.icon : 'text-zinc-500'}`} />
                                          )}
                                          <span className={`text-xs leading-relaxed ${
                                            isHeader 
                                              ? `font-semibold ${isSelected ? colors.text : 'text-zinc-400'}` 
                                              : 'text-zinc-400'
                                          }`}>
                                            {b}
                                          </span>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      {trialEligible ? (
                        <div className="flex items-center gap-2 p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5">
                          <Checkbox
                            id="free-trial"
                            data-testid="checkbox-free-trial"
                            checked={freeTrial}
                            onCheckedChange={(checked) => setFreeTrial(checked === true)}
                            className="border-emerald-500 data-[state=checked]:bg-emerald-500 data-[state=checked]:border-emerald-500"
                          />
                          <label htmlFor="free-trial" className="text-sm text-zinc-300 cursor-pointer select-none flex-1">
                            Start with a <span className="font-semibold text-emerald-400">free 14-day Elite trial</span>
                            <span className="block text-[10px] text-zinc-500 mt-0.5">No payment required. Full access to every Elite feature.</span>
                          </label>
                        </div>
                      ) : (
                        <div className="p-3 rounded-lg border border-zinc-700/50 bg-zinc-800/30 text-xs text-zinc-400" data-testid="text-trial-info">
                          The <span className="font-semibold text-emerald-400">14-day free trial</span> is only available on the Elite plan. Select Elite above to try it free.
                        </div>
                      )}
                      <p className="text-[11px] text-zinc-600 text-center">You can change your plan at any time.</p>
                    </div>
                  )}
                </CardContent>
                <CardFooter>
                  <Button 
                    type="submit"
                    className="w-full bg-primary hover:bg-primary/90 text-white h-11 font-medium tracking-wide"
                    disabled={isRegistering}
                    data-testid="button-register"
                  >
                    {isRegistering ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Creating account...
                      </>
                    ) : (
                      <>
                        {effectiveFreeTrial ? "START FREE TRIAL" : "CREATE ACCOUNT"} <ArrowRight className="ml-2 w-4 h-4" />
                      </>
                    )}
                  </Button>
                </CardFooter>
              </form>
            </TabsContent>
          </Tabs>
        </Card>
        
        <p className="mt-8 text-center text-xs text-zinc-600">
          &copy; 2025 Budo Attendance Systems. All rights reserved.
        </p>
      </div>

      <Dialog open={forgotPasswordOpen} onOpenChange={setForgotPasswordOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>
              Enter your email address and we'll send you a link to reset your password.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleForgotPassword}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="forgot-email">Email Address</Label>
                <Input
                  id="forgot-email"
                  type="email"
                  placeholder="sensei@dojo.com"
                  value={forgotPasswordEmail}
                  onChange={(e) => setForgotPasswordEmail(e.target.value)}
                  required
                  data-testid="input-forgot-email"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setForgotPasswordOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={sendingReset} data-testid="button-send-reset">
                {sendingReset ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  "Send Reset Link"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
