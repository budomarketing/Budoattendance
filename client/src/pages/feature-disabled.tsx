import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldOff, ArrowLeft } from "lucide-react";
import Layout from "@/components/layout";

interface FeatureDisabledProps {
  featureName?: string;
}

export default function FeatureDisabled({ featureName = "This feature" }: FeatureDisabledProps) {
  return (
    <Layout>
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md w-full text-center">
          <CardHeader>
            <div className="mx-auto w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
              <ShieldOff className="w-8 h-8 text-muted-foreground" />
            </div>
            <CardTitle data-testid="text-feature-disabled-title">Feature Disabled</CardTitle>
            <CardDescription data-testid="text-feature-disabled-description">
              {featureName} is not available for your school.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-6">
              Please contact your school administrator if you believe this feature should be enabled.
            </p>
            <Link href="/dashboard">
              <Button variant="outline" className="gap-2" data-testid="button-back-to-dashboard">
                <ArrowLeft className="w-4 h-4" />
                Back to Dashboard
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
