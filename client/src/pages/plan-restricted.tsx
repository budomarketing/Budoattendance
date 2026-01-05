import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lock, ArrowLeft, Sparkles } from "lucide-react";
import { useLocation } from "wouter";

interface PlanRestrictedProps {
  featureName?: string;
  requiredPlan?: "starter" | "pro" | "elite";
  returnPath?: string;
}

const PLAN_INFO = {
  starter: {
    label: "Starter",
    description: "Attendance Only",
    color: "bg-gray-500",
  },
  pro: {
    label: "Pro",
    description: "Progress & Grading",
    color: "bg-blue-500",
  },
  elite: {
    label: "Elite",
    description: "Retention & Insights",
    color: "bg-purple-500",
  },
};

export default function PlanRestricted({ 
  featureName = "This feature",
  requiredPlan = "pro",
  returnPath = "/"
}: PlanRestrictedProps) {
  const [, setLocation] = useLocation();
  const planInfo = PLAN_INFO[requiredPlan];

  return (
    <Layout>
      <div className="container max-w-2xl mx-auto py-12">
        <Card className="text-center">
          <CardHeader className="pb-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Lock className="h-8 w-8 text-muted-foreground" />
            </div>
            <CardTitle className="text-2xl" data-testid="text-restricted-title">
              Feature Unavailable
            </CardTitle>
            <CardDescription className="text-base">
              {featureName} is not currently available.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="p-4 bg-muted rounded-lg">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Sparkles className="h-4 w-4" />
                <span className="text-sm font-medium">Required Plan</span>
              </div>
              <Badge className={`${planInfo.color} text-white`}>
                {planInfo.label} - {planInfo.description}
              </Badge>
            </div>

            <p className="text-muted-foreground" data-testid="text-restricted-message">
              This feature has been temporarily disabled by your administrator. 
              Please contact support if you believe this is an error.
            </p>

            <Button 
              variant="outline" 
              onClick={() => setLocation(returnPath)}
              data-testid="button-go-back"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Go Back
            </Button>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
