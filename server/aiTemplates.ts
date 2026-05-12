// Suggested message + action-type templates per insight type.
// All templates are INTERNAL ONLY — no external messages are sent in this phase.

export type ActionType =
  | "create_task"
  | "send_sms"
  | "send_email"
  | "apply_tag"
  | "move_pipeline"
  | "notify_instructor";

export interface TemplateContext {
  studentName: string;
  parentName: string;
}

export interface InsightTemplate {
  actionType: ActionType;
  suggestedMessage: string;
  internalNote: string;
  taskTitle?: string;
  taskDescription?: string;
  taskPriority?: "low" | "medium" | "high" | "urgent";
}

function fill(template: string, ctx: TemplateContext): string {
  return template
    .replace(/\{\{student_name\}\}/g, ctx.studentName)
    .replace(/\{\{parent_name\}\}/g, ctx.parentName);
}

export function getTemplate(insightType: string, ctx: TemplateContext): InsightTemplate {
  const sn = ctx.studentName;
  switch (insightType) {
    case "missed_class_warning":
      return {
        actionType: "notify_instructor",
        suggestedMessage: fill(
          "Hi {{parent_name}}, we missed seeing {{student_name}} in class recently. They've been making great progress, and we'd love to help keep their momentum going. Is everything okay for this week?",
          ctx,
        ),
        internalNote: `${sn} has missed multiple recent classes. A friendly check-in helps maintain momentum before things slip further.`,
        taskTitle: "Friendly attendance check-in",
        taskDescription: `${sn} has missed 2 classes in the last 14 days. Please check in and encourage them back to class.`,
        taskPriority: "medium",
      };

    case "attendance_risk":
      return {
        actionType: "create_task",
        suggestedMessage: fill(
          "Hi {{parent_name}}, we noticed {{student_name}} hasn't been in for a little while. We don't want them to lose the confidence and progress they've been building. Would you like us to help you choose a good class to restart?",
          ctx,
        ),
        internalNote: `${sn} has not attended for 21+ days — high churn risk. Personal contact required today.`,
        taskTitle: "Urgent student follow-up needed",
        taskDescription: `${sn} has not attended for 21 days. Please contact the parent/student and update the notes.`,
        taskPriority: "urgent",
      };

    case "celebration_moment":
      return {
        actionType: "send_email",
        suggestedMessage: fill(
          "Hi {{parent_name}}, quick positive update — {{student_name}} has been showing great consistency recently. We're really pleased with their effort and attitude in class.",
          ctx,
        ),
        internalNote: `${sn} attended 4 classes in a row — great chance to reinforce positive momentum with a personal note.`,
        taskTitle: "Send celebration message",
        taskDescription: `${sn} has been showing great consistency. Drop a short positive message to the parent.`,
        taskPriority: "low",
      };

    case "grading_ready":
      return {
        actionType: "notify_instructor",
        suggestedMessage: fill(
          "Hi {{parent_name}}, {{student_name}} is showing good progress and may be ready for their next grading review soon. The instructor will check their skills and let you know the next step.",
          ctx,
        ),
        internalNote: `${sn} has met the attendance requirement for their current belt. Instructor should assess skills before booking grading.`,
        taskTitle: "Review grading readiness",
        taskDescription: `${sn} has met attendance requirements for their current belt. Please assess technique and book grading if appropriate.`,
        taskPriority: "medium",
      };

    case "upgrade_opportunity":
      return {
        actionType: "create_task",
        suggestedMessage: fill(
          "Hi {{parent_name}}, {{student_name}} has been doing really well. Their consistency and attitude suggest they may be ready for the next level of training. We'd love to chat with you about the best next step.",
          ctx,
        ),
        internalNote: `${sn} is performing well on a starter/discovery programme — strong upgrade candidate.`,
        taskTitle: "Programme upgrade conversation",
        taskDescription: `${sn} is showing great commitment on their starter programme. Have a conversation about progressing to the next programme tier.`,
        taskPriority: "medium",
      };

    default:
      return {
        actionType: "notify_instructor",
        suggestedMessage: `Hi ${ctx.parentName}, an update regarding ${sn}. Please contact us when convenient.`,
        internalNote: `Review insight for ${sn}.`,
        taskTitle: `Follow up on ${sn}`,
        taskDescription: `Review the AI insight for ${sn} and decide on next steps.`,
        taskPriority: "medium",
      };
  }
}
