import { ArrowLeft, CheckCircle2, BookOpen, Crown, Zap, Gem, Network, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { usePlanFeatures } from "@/hooks/use-plan-features";
import Layout from "@/components/layout";
import { useState } from "react";

interface GuideSection {
  title: string;
  steps: string[];
}

interface PlanGuide {
  name: string;
  slug: string;
  icon: React.ReactNode;
  colour: string;
  headerGradient: string;
  description: string;
  sections: GuideSection[];
}

const planGuides: PlanGuide[] = [
  {
    name: "Starter",
    slug: "starter",
    icon: <Zap className="w-5 h-5" />,
    colour: "text-zinc-300",
    headerGradient: "from-zinc-600 to-zinc-800",
    description: "Attendance Only — the essentials to track attendance, manage students, and run your classes.",
    sections: [
      {
        title: "Getting Started",
        steps: [
          "Head to Settings from the sidebar. Add your school name, contact details, and address.",
          "If you have more than one training location, add them under Locations in the Dashboard section.",
          "Go to Attendance in the sidebar. Create your weekly class schedule by adding class names, days, times, and locations.",
        ],
      },
      {
        title: "Managing Students",
        steps: [
          "Go to Students in the sidebar. Click \"Add Student\" and fill in the student's name, contact details, date of birth, and starting belt.",
          "Click any student's name to see their full profile, including personal details, attendance history, and belt record.",
          "Each student's profile shows their belt progression over time. You can view and edit belt history records to keep an accurate log of promotions.",
        ],
      },
      {
        title: "Taking Attendance",
        steps: [
          "Go to Attendance, select your class, and mark students as present or absent. You can add notes against individual attendance records.",
          "Each class has a unique QR code. Print it or display it at your venue. Students or parents can scan the code on their phone to check in automatically.",
        ],
      },
      {
        title: "Dashboard",
        steps: [
          "Your Dashboard gives you a quick overview of your school — total students, recent attendance, and key stats at a glance.",
        ],
      },
    ],
  },
  {
    name: "Pro",
    slug: "pro",
    icon: <Crown className="w-5 h-5" />,
    colour: "text-blue-300",
    headerGradient: "from-blue-600 to-blue-800",
    description: "Progress & Grading — everything in Starter plus belt progression, grading, gamification, and portals.",
    sections: [
      {
        title: "Belt Progression & Requirements",
        steps: [
          "Go to Settings and define what each belt level requires (e.g., minimum classes attended, techniques learned, time at current grade).",
          "Student profiles now show visual progress bars indicating how close each student is to meeting their next belt requirements.",
          "Go to Reports to generate a list of which students are eligible for their next grading based on your requirements.",
          "Students who meet all requirements are automatically flagged as \"Grading Ready\" on their profile.",
        ],
      },
      {
        title: "Grading System",
        steps: [
          "Go to Grading Sheets and build custom grading templates. Add scoring criteria, section headers, images, and fillable tables.",
          "Go to Grading Sessions and create a new session. Select a template, choose the students being graded, and score each student against the criteria.",
          "The Testing Candidates page shows all students flagged as ready for grading, giving you a quick shortlist for your next grading day.",
          "After a grading session, use Bulk Promotions to promote multiple students to their new belt in one go.",
        ],
      },
      {
        title: "Engagement & Gamification",
        steps: [
          "Go to Star Rankings in the sidebar to see how students rank based on attendance, awards, and engagement.",
          "Go to Badges to create custom badges (e.g., \"100 Classes\", \"Competition Winner\"). Award them from student profiles or in bulk.",
          "Check Pending Rewards to see any awards that need to be physically handed out.",
          "The system alerts you when a student's attendance drops or when regular students miss classes unexpectedly.",
        ],
      },
      {
        title: "Portals",
        steps: [
          "Parents and students can log in to view their own attendance, awards, belt history, and announcements. Set up parent access under Parents in the sidebar.",
          "Instructors get their own login to take attendance, view class rosters, and fill in forms. Manage instructor access under Instructor Portal.",
        ],
      },
      {
        title: "Multi-Programme Tracking",
        steps: [
          "If your school runs multiple programmes (e.g., Kids, Adults, Competition Team), you can track each separately.",
          "Students can be enrolled in multiple programmes with independent progress tracking.",
        ],
      },
    ],
  },
  {
    name: "Elite",
    slug: "elite",
    icon: <Gem className="w-5 h-5" />,
    colour: "text-amber-300",
    headerGradient: "from-amber-600 to-amber-800",
    description: "Full Business Intelligence — everything in Pro plus OOS, finance, prospect management, and deep integrations.",
    sections: [
      {
        title: "Owner Operating System (OOS)",
        steps: [
          "Click Owner Dashboard in the sidebar. This is your command centre for running the business side of your school.",
          "View key performance indicators (KPIs) like student retention rate, average attendance, revenue trends, and growth metrics.",
          "The OOS provides AI-generated insights highlighting what's going well and where attention is needed.",
        ],
      },
      {
        title: "Elite Business Intelligence",
        steps: [
          "Dive deeper into your school's performance with detailed charts and data breakdowns.",
          "Export detailed reports in various formats for your own analysis or accountant.",
          "Automated monthly reports summarise your school's health across attendance, finance, and student progress.",
          "The system flags areas where your coaching or business performance could improve, based on data patterns.",
        ],
      },
      {
        title: "Finance Module",
        steps: [
          "Go to Finance in the sidebar. Log income and expenses manually or set up recurring transaction rules.",
          "Link financial transactions to specific students so you can see who's paying and who isn't.",
          "The system learns to categorise transactions automatically based on your past entries.",
          "See Revenue at Risk — a report highlighting students whose payments have failed or lapsed.",
          "Track finances independently across different training locations.",
          "Connect Stripe, GoCardless, or SumUp to automatically sync payments.",
        ],
      },
      {
        title: "Prospect Management",
        steps: [
          "Go to Prospects in the sidebar. View a Kanban board showing prospective students at different stages.",
          "Book trial sessions for prospects directly from the board.",
          "Connect your GoHighLevel CRM to sync contacts and receive appointment webhook notifications.",
        ],
      },
      {
        title: "Communication & Content",
        steps: [
          "Go to Announcements to create and schedule announcements for students and parents.",
          "Build a training library of materials and assign them to students or instructors.",
          "Share documents with staff through the Vault system.",
        ],
      },
      {
        title: "Custom Forms",
        steps: [
          "Build custom forms with text fields, dropdowns, checkboxes, dates, section headers, images, and fillable tables.",
          "Assign forms to instructors (e.g., incident reports, class feedback). They fill them in via the Instructor Portal.",
          "View and manage all form submissions from one place.",
        ],
      },
      {
        title: "Staff Management",
        steps: [
          "Create assessment templates to evaluate your instructors using rating scales, text responses, and yes/no questions.",
          "Track instructor leave and availability under Staff Leave.",
        ],
      },
      {
        title: "Calendar, Bookings & More",
        steps: [
          "Go to Calendar for a visual view of all classes and events. Supports recurring events and drag-and-drop rescheduling.",
          "Students can book into specific sessions via the Student Portal, with programme-based eligibility and capacity limits.",
          "Set up multiple martial arts styles with independent belt systems if your school teaches more than one art.",
          "Register new students on the spot during a class with Walk-in Registration.",
          "Run a structured Leadership Programme with levels and tasks for senior students.",
          "Generate iCal feeds so instructors and students can add class schedules to their personal calendar apps.",
        ],
      },
    ],
  },
  {
    name: "Network Owner",
    slug: "network_owner",
    icon: <Network className="w-5 h-5" />,
    colour: "text-purple-300",
    headerGradient: "from-purple-600 to-purple-800",
    description: "Multi-School Network Management — everything in Elite plus franchise tools, network dashboard, and compliance tracking.",
    sections: [
      {
        title: "Network Dashboard",
        steps: [
          "Click Network in the sidebar. This gives you a bird's-eye view across all schools in your network.",
          "See aggregated metrics: total students, combined attendance rates, revenue, and growth trends.",
          "Receive notifications about important events across your network (e.g., attendance drops, compliance issues).",
        ],
      },
      {
        title: "Franchise Management",
        steps: [
          "Set up franchise groups to organise your schools by region, brand, or licence type.",
          "Add and manage sub-schools within your network. Each operates independently but data rolls up to your network dashboard.",
          "Customise the look and feel for each school or franchise group with white-label branding.",
        ],
      },
      {
        title: "Compliance & Oversight",
        steps: [
          "Monitor whether each school meets your standards (e.g., instructor qualifications, insurance, safeguarding).",
          "Create and assign tasks to school owners across your network. Track completion from the network dashboard.",
        ],
      },
    ],
  },
];

function GuideSectionCard({ section, defaultOpen }: { section: GuideSection; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Card className="border-border/50">
      <button
        className="w-full text-left"
        onClick={() => setOpen(!open)}
        data-testid={`guide-section-${section.title.toLowerCase().replace(/\s+/g, '-')}`}
      >
        <CardHeader className="py-4 px-5 flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">{section.title}</CardTitle>
          {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </CardHeader>
      </button>
      {open && (
        <CardContent className="pt-0 px-5 pb-4">
          <ol className="space-y-3">
            {section.steps.map((step, i) => (
              <li key={i} className="flex gap-3 text-sm text-muted-foreground">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold mt-0.5">
                  {i + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      )}
    </Card>
  );
}

export default function PlanGuide() {
  const { userPlan } = usePlanFeatures();
  const [viewingPlan, setViewingPlan] = useState<string | null>(null);

  const currentPlanSlug = userPlan || "starter";
  const planOrder = ["starter", "pro", "elite", "network_owner"];
  const currentIndex = planOrder.indexOf(currentPlanSlug);

  const visibleGuides = planGuides.filter((g) => {
    const gIndex = planOrder.indexOf(g.slug);
    return gIndex <= currentIndex;
  });

  const activePlan = viewingPlan || currentPlanSlug;
  const activeGuide = planGuides.find((g) => g.slug === activePlan);

  return (
    <Layout>
      <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-primary" />
              Plan Guide
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Step-by-step instructions for getting the most out of your plan
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {visibleGuides.map((guide) => {
            const isActive = guide.slug === activePlan;
            const isCurrent = guide.slug === currentPlanSlug;
            return (
              <Button
                key={guide.slug}
                variant={isActive ? "default" : "outline"}
                size="sm"
                className="gap-2"
                onClick={() => setViewingPlan(guide.slug)}
                data-testid={`button-plan-tab-${guide.slug}`}
              >
                {guide.icon}
                {guide.name}
                {isCurrent && (
                  <Badge variant="secondary" className="text-xs ml-1 px-1.5 py-0">
                    Your Plan
                  </Badge>
                )}
              </Button>
            );
          })}
        </div>

        {activeGuide && (
          <div className="space-y-4">
            <div className={`rounded-lg bg-gradient-to-r ${activeGuide.headerGradient} p-5`}>
              <div className="flex items-center gap-3 text-white">
                {activeGuide.icon}
                <div>
                  <h2 className="text-lg font-bold">{activeGuide.name} Plan</h2>
                  <p className="text-sm opacity-80">{activeGuide.description}</p>
                </div>
              </div>
            </div>

            {activeGuide.slug !== "starter" && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg px-4 py-3">
                <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
                <span>
                  Includes everything from the{" "}
                  {activeGuide.slug === "pro"
                    ? "Starter"
                    : activeGuide.slug === "elite"
                    ? "Pro"
                    : "Elite"}{" "}
                  plan, plus the features below.
                </span>
              </div>
            )}

            <div className="space-y-3">
              {activeGuide.sections.map((section, i) => (
                <GuideSectionCard key={section.title} section={section} defaultOpen={i === 0} />
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
