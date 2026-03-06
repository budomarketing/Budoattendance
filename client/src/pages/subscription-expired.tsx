import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Mail, LogOut, AlertTriangle, Check, ExternalLink, Loader2, Crown, ArrowLeft } from "lucide-react";

interface PublicPlan {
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
  features: string[];
}

const FEATURE_LABELS: Record<string, string> = {
  "attendance.log": "Attendance Logging",
  "attendance.offline": "Offline Attendance",
  "belt_history.view": "Belt History",
  "belt_history.edit": "Belt Management",
  "dashboard.basic": "Basic Dashboard",
  "dashboard.advanced": "Advanced Dashboard",
  "dashboard.oos": "Owner Operating System",
  "students.manage": "Student Management",
  "students.import": "Student Import",
  "students.export": "Student Export",
  "classes.manage": "Class Management",
  "classes.schedule": "Class Scheduling",
  "classes.enrollments": "Class Enrolments",
  "progression.belts": "Belt Progression",
  "progression.grading": "Grading & Testing",
  "progression.multi_style": "Multi-Style Tracking",
  "insights.retention": "Retention Insights",
  "insights.reports": "Reports & Analytics",
  "insights.kpi": "KPI Dashboard",
  "gamification.awards": "Awards System",
  "gamification.stripes": "Task Stripes",
  "gamification.leaderboard": "Leaderboards",
  "leadership.programmes": "Leadership Programmes",
  "staff.roles": "Staff Roles & Permissions",
  "staff.leave": "Staff Leave Management",
  "training.assignments": "Training Assignments",
  "portals.student": "Student Portal",
  "portals.parent": "Parent Portal",
  "portals.instructor": "Instructor Portal",
  "admin.locations": "Multi-Location Support",
  "admin.integrations": "Integrations",
  "admin.vault": "Document Vault",
  "prospects.view": "Prospects Pipeline",
  "prospects.manage": "Prospects Management",
};

function getFeatureLabel(key: string): string {
  return FEATURE_LABELS[key] || key.replace(/[._]/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

export default function SubscriptionExpiredPage() {
  const { user, logout, isLoggingOut } = useAuth();

  const { data: plans = [], isLoading } = useQuery<PublicPlan[]>({
    queryKey: ["/api/public/plans"],
    queryFn: async () => {
      const res = await fetch("/api/public/plans");
      if (!res.ok) throw new Error("Failed to fetch plans");
      return res.json();
    },
  });

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted">
      <div className="max-w-5xl mx-auto px-4 py-8 sm:py-12">
        <div className="flex items-center gap-3 mb-4">
          <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
        </div>
        <div className="text-center mb-8">
          <div className="mx-auto w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mb-4">
            <Clock className="w-8 h-8 text-orange-600" />
          </div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight" data-testid="text-expired-title">
            Your Trial Has Ended
          </h1>
          <p className="text-muted-foreground mt-2 max-w-md mx-auto">
            Choose a plan below to continue using Budo Attendance. Your data is safe and waiting for you.
          </p>
          {user && (
            <p className="text-sm text-muted-foreground mt-1">
              Signed in as <span className="font-medium">{user.email}</span>
            </p>
          )}
        </div>

        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-8 max-w-lg mx-auto">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-orange-800">
                Your access to Budo Attendance has expired
              </p>
              <p className="text-sm text-orange-700 mt-1">
                Select a plan below to subscribe and regain full access to your school management tools.
              </p>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : plans.length === 0 ? (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>No Plans Available</CardTitle>
              <CardDescription>
                Subscription plans have not been configured yet. Please contact support to get started.
              </CardDescription>
            </CardHeader>
            <CardFooter className="flex flex-col gap-3">
              <Button
                variant="default"
                className="w-full"
                data-testid="button-contact-support"
                onClick={() => window.location.href = "mailto:support@budoattendance.com"}
              >
                <Mail className="w-4 h-4 mr-2" />
                Contact Support
              </Button>
            </CardFooter>
          </Card>
        ) : (
          <div className={`grid gap-6 ${plans.length === 1 ? "max-w-md mx-auto" : plans.length === 2 ? "grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"}`}>
            {plans.map((plan, idx) => {
              const isMiddle = plans.length === 3 && idx === 1;
              const isHighest = idx === plans.length - 1 && plans.length > 1;
              const highlighted = isMiddle || (plans.length === 2 && isHighest);

              return (
                <Card
                  key={plan.id}
                  className={`relative flex flex-col ${highlighted ? "border-primary shadow-lg ring-2 ring-primary/20" : ""}`}
                  data-testid={`card-plan-${plan.slug}`}
                >
                  {highlighted && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge className="bg-primary text-primary-foreground px-3 py-1">
                        <Crown className="w-3 h-3 mr-1" /> Most Popular
                      </Badge>
                    </div>
                  )}
                  <CardHeader className="text-center pb-2">
                    <CardTitle className="text-xl">{plan.name}</CardTitle>
                    {plan.monthlyPrice && (
                      <div className="mt-3">
                        <span className="text-3xl font-bold">£{plan.monthlyPrice}</span>
                        <span className="text-muted-foreground text-sm">/month</span>
                        {plan.annualPrice && (plan.billingPeriod === "both" || plan.billingPeriod === "annual") && (
                          <p className="text-xs text-muted-foreground mt-1">
                            or £{plan.annualPrice}/year (save £{(parseFloat(plan.monthlyPrice) * 12 - parseFloat(plan.annualPrice)).toFixed(2)})
                          </p>
                        )}
                      </div>
                    )}
                    {!plan.monthlyPrice && plan.annualPrice && (
                      <div className="mt-3">
                        <span className="text-3xl font-bold">£{plan.annualPrice}</span>
                        <span className="text-muted-foreground text-sm">/year</span>
                      </div>
                    )}
                    {!plan.monthlyPrice && !plan.annualPrice && (
                      <div className="mt-3">
                        <span className="text-lg font-medium text-muted-foreground">Contact for pricing</span>
                      </div>
                    )}
                    {plan.badgeLabel && (
                      <Badge variant="outline" className="mx-auto mt-2 w-fit">
                        {plan.badgeLabel}
                      </Badge>
                    )}
                    {plan.description && (
                      <CardDescription className="mt-2">{plan.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="flex-1">
                    {plan.features.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-sm font-medium text-muted-foreground mb-3">Includes:</p>
                        <ul className="space-y-2">
                          {plan.features.slice(0, 12).map(f => (
                            <li key={f} className="flex items-start gap-2 text-sm">
                              <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                              <span>{getFeatureLabel(f)}</span>
                            </li>
                          ))}
                          {plan.features.length > 12 && (
                            <li className="text-sm text-muted-foreground pl-6">
                              + {plan.features.length - 12} more features
                            </li>
                          )}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                  <CardFooter className="pt-4">
                    {plan.paymentLink ? (
                      <Button
                        className="w-full"
                        variant={highlighted ? "default" : "outline"}
                        onClick={() => window.open(plan.paymentLink!, "_blank")}
                        data-testid={`button-subscribe-${plan.slug}`}
                      >
                        <ExternalLink className="w-4 h-4 mr-2" />
                        Subscribe to {plan.name}
                      </Button>
                    ) : (
                      <Button
                        className="w-full"
                        variant="outline"
                        onClick={() => window.location.href = "mailto:support@budoattendance.com?subject=Subscribe to " + encodeURIComponent(plan.name)}
                        data-testid={`button-subscribe-${plan.slug}`}
                      >
                        <Mail className="w-4 h-4 mr-2" />
                        Contact to Subscribe
                      </Button>
                    )}
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-8">
          <Button
            variant="ghost"
            onClick={() => window.location.href = "mailto:support@budoattendance.com"}
            data-testid="button-contact-support"
          >
            <Mail className="w-4 h-4 mr-2" />
            Contact Support
          </Button>
          <Button
            variant="ghost"
            onClick={handleLogout}
            disabled={isLoggingOut}
            data-testid="button-logout"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
}
