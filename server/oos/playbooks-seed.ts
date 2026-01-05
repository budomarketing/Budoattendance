import { storage } from "../storage";

const SYSTEM_PLAYBOOKS = [
  {
    title: "Retention Rescue Message",
    category: "retention",
    description: "A step-by-step approach to re-engage students who have stopped attending",
    steps: JSON.stringify([
      {
        order: 1,
        title: "Check attendance history",
        description: "Review when they last attended and their overall pattern",
        action: "Open student profile and check attendance records"
      },
      {
        order: 2,
        title: "Send personal message",
        description: "Reach out via phone or text with a caring, non-sales approach",
        action: "Use the template message below, personalized for the student"
      },
      {
        order: 3,
        title: "Offer flexibility",
        description: "If they respond, discuss any barriers and offer solutions",
        action: "Suggest makeup classes, schedule changes, or a trial return"
      },
      {
        order: 4,
        title: "Follow up",
        description: "If no response in 3 days, try one more time",
        action: "Send a brief follow-up or try a different contact method"
      }
    ]),
    suggestedMessages: JSON.stringify([
      {
        title: "Initial Check-In",
        message: "Hi [NAME], we've missed seeing you at class lately! Just wanted to check in and see how you're doing. Is there anything we can help with? No pressure at all - we just care about our students. Looking forward to seeing you when you're ready!"
      },
      {
        title: "Follow-Up",
        message: "Hi [NAME], just a quick note - we're here if you need anything. If your schedule has changed, we're happy to help find a class time that works better. Hope to see you soon!"
      }
    ]),
    isSystemPlaybook: 1,
    isActive: 1,
  },
  {
    title: "Overdue Belt Conversation",
    category: "progression",
    description: "Guide for discussing belt advancement with students who may be ready",
    steps: JSON.stringify([
      {
        order: 1,
        title: "Review student progress",
        description: "Check their attendance consistency, skills development, and time at current belt",
        action: "Open student profile and review belt history"
      },
      {
        order: 2,
        title: "Discuss with instructor",
        description: "Get the instructor's assessment of readiness",
        action: "Brief conversation before or after class"
      },
      {
        order: 3,
        title: "Have the conversation",
        description: "Talk to the student (and parent if applicable) about next steps",
        action: "Use a positive, encouraging approach"
      },
      {
        order: 4,
        title: "Schedule evaluation",
        description: "If ready, set a date for belt testing",
        action: "Book the test and prepare any paperwork"
      }
    ]),
    suggestedMessages: JSON.stringify([
      {
        title: "Progress Discussion",
        message: "Hi [NAME], I wanted to let you know we've noticed your dedication and improvement over the past few months. We think it might be time to discuss your next belt! Would you like to talk about what that would involve?"
      }
    ]),
    isSystemPlaybook: 1,
    isActive: 1,
  },
  {
    title: "Trial Not Converting Call Script",
    category: "conversion",
    description: "Script for following up with trial students who haven't signed up",
    steps: JSON.stringify([
      {
        order: 1,
        title: "Prepare",
        description: "Review their trial experience - which classes, how they seemed to enjoy it",
        action: "Check attendance notes and any feedback"
      },
      {
        order: 2,
        title: "Make the call",
        description: "Call within 48 hours of trial ending, during business hours",
        action: "Keep it conversational, not pushy"
      },
      {
        order: 3,
        title: "Ask open questions",
        description: "Understand their experience and any hesitations",
        action: "Listen more than you talk"
      },
      {
        order: 4,
        title: "Address concerns",
        description: "Offer solutions to any barriers they mention",
        action: "Be prepared with schedule options, payment plans, etc."
      },
      {
        order: 5,
        title: "Next steps",
        description: "If interested, make it easy to sign up. If not, leave the door open",
        action: "Send follow-up email with signup link or invitation to return"
      }
    ]),
    suggestedMessages: JSON.stringify([
      {
        title: "Post-Trial Call Opener",
        message: "Hi [NAME], this is [YOUR NAME] from [SCHOOL]. I'm calling to see how you enjoyed your trial class with us! I noticed [CHILD/YOU] seemed really engaged during the session. How did [THEY/YOU] feel about it afterward?"
      },
      {
        title: "Follow-Up Email",
        message: "Hi [NAME], thank you for trying out our classes! We loved having [STUDENT] with us. If you have any questions or would like to continue, I've attached our schedule and membership options. Feel free to reach out anytime!"
      }
    ]),
    isSystemPlaybook: 1,
    isActive: 1,
  },
  {
    title: "Instructor Support Chat",
    category: "instructor",
    description: "Framework for having supportive conversations with instructors about concerns",
    steps: JSON.stringify([
      {
        order: 1,
        title: "Schedule private time",
        description: "Find a quiet moment before or after classes",
        action: "Don't have this conversation in front of students"
      },
      {
        order: 2,
        title: "Start positively",
        description: "Acknowledge what they do well",
        action: "Be specific about their strengths"
      },
      {
        order: 3,
        title: "Share observations",
        description: "Describe what you've noticed without judgment",
        action: "Use 'I' statements and facts"
      },
      {
        order: 4,
        title: "Listen",
        description: "Ask for their perspective",
        action: "They may have context you don't"
      },
      {
        order: 5,
        title: "Collaborate on solutions",
        description: "Work together on next steps",
        action: "Make it a partnership, not a reprimand"
      }
    ]),
    suggestedMessages: JSON.stringify([
      {
        title: "Opening the Conversation",
        message: "Hey [NAME], do you have a few minutes after class today? Nothing urgent - I just wanted to check in and see how things are going for you. I really appreciate everything you do."
      }
    ]),
    isSystemPlaybook: 1,
    isActive: 1,
  }
];

export async function seedSystemPlaybooks(): Promise<void> {
  const existingPlaybooks = await storage.getSystemPlaybooks();
  
  if (existingPlaybooks.length > 0) {
    console.log(`System playbooks already exist (${existingPlaybooks.length}), skipping seed`);
    return;
  }

  console.log("Seeding system playbooks...");
  
  for (const playbook of SYSTEM_PLAYBOOKS) {
    await storage.createOosPlaybook(null, playbook);
    console.log(`  Created: ${playbook.title}`);
  }
  
  console.log("System playbooks seeded successfully");
}
