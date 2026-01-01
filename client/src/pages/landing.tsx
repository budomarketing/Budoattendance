import { Button } from "@/components/ui/button";
import { Swords, Shield, Users, Calendar, BarChart3 } from "lucide-react";

export default function Landing() {
  const features = [
    { icon: Users, title: "Student Management", description: "Track student profiles, belt ranks, and progress" },
    { icon: Calendar, title: "Class Scheduling", description: "Organize classes and manage enrollments" },
    { icon: BarChart3, title: "Attendance Tracking", description: "Monitor attendance and generate reports" },
    { icon: Shield, title: "Multi-School Support", description: "Manage multiple locations from one account" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary rounded-md">
              <Swords className="w-6 h-6 text-primary-foreground" />
            </div>
            <span className="text-xl font-display font-bold tracking-wider uppercase">Budo Attendance</span>
          </div>
          <Button asChild data-testid="button-login">
            <a href="/api/login">Sign In</a>
          </Button>
        </div>
      </header>

      <main>
        <section className="py-20 px-4">
          <div className="container mx-auto text-center max-w-3xl">
            <h1 className="text-4xl md:text-5xl font-display font-bold mb-6 tracking-tight">
              Martial Arts School Management Made Simple
            </h1>
            <p className="text-lg text-muted-foreground mb-8">
              Streamline your dojo operations with comprehensive student tracking, class scheduling, 
              and attendance management. Everything you need in one place.
            </p>
            <Button size="lg" asChild data-testid="button-get-started">
              <a href="/api/login">Get Started</a>
            </Button>
          </div>
        </section>

        <section className="py-16 px-4 bg-muted/30">
          <div className="container mx-auto">
            <h2 className="text-2xl font-display font-bold text-center mb-12">Features</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {features.map((feature) => (
                <div key={feature.title} className="p-6 bg-card rounded-lg border border-border">
                  <feature.icon className="w-10 h-10 text-primary mb-4" />
                  <h3 className="font-semibold mb-2">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">{feature.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="py-8 px-4 border-t border-border">
        <div className="container mx-auto text-center text-sm text-muted-foreground">
          Budo Attendance - Martial Arts School Management System
        </div>
      </footer>
    </div>
  );
}
