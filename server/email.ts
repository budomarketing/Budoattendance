// Email service using Gmail SMTP via nodemailer with Resend fallback
import nodemailer from 'nodemailer';
import { Resend } from 'resend';

interface SmtpConfig {
  smtpEmail: string;
  smtpPassword: string;
}

function createGmailTransport(config: SmtpConfig) {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: config.smtpEmail,
      pass: config.smtpPassword,
    },
  });
}

function getResendClient(): { client: Resend; fromEmail: string } | null {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !fromEmail) return null;
  return { client: new Resend(apiKey), fromEmail };
}

async function sendViaResend(to: string, subject: string, html: string): Promise<boolean> {
  const resend = getResendClient();
  if (!resend) {
    console.error('[email] Resend not configured (missing RESEND_API_KEY or RESEND_FROM_EMAIL)');
    return false;
  }
  try {
    const { data, error } = await resend.client.emails.send({
      from: resend.fromEmail,
      to,
      subject,
      html,
    });
    if (error) {
      console.error(`[email] Resend error for ${to}:`, error);
      return false;
    }
    console.log(`[email] Email sent via Resend to ${to} (id: ${data?.id})`);
    return true;
  } catch (error: any) {
    console.error(`[email] Resend failed for ${to}:`, error?.message || error);
    return false;
  }
}

async function sendEmail(
  config: SmtpConfig | null,
  to: string,
  subject: string,
  html: string
): Promise<boolean> {
  if (config?.smtpEmail && config?.smtpPassword) {
    try {
      const transport = createGmailTransport(config);
      await transport.sendMail({
        from: config.smtpEmail,
        to,
        subject,
        html,
      });
      console.log(`[email] Email sent via SMTP to ${to}`);
      return true;
    } catch (error: any) {
      console.error(`[email] SMTP failed for ${to}:`, error?.message || error);
    }
  }

  console.log(`[email] Trying Resend fallback for ${to}`);
  return sendViaResend(to, subject, html);
}

export async function sendStaffCredentialsEmail(
  toEmail: string,
  firstName: string,
  tempPassword: string,
  loginUrl: string,
  smtpConfig?: SmtpConfig | null
): Promise<boolean> {
  return sendEmail(
    smtpConfig || null,
    toEmail,
    'Your Budo Attendance Account Has Been Created',
    `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #DC2626;">Welcome to Budo Attendance</h1>
        <p>Hello ${firstName},</p>
        <p>Your account has been created. You can now log in using the following credentials:</p>
        <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Email:</strong> ${toEmail}</p>
          <p><strong>Temporary Password:</strong> ${tempPassword}</p>
        </div>
        <p>Please log in at: <a href="${loginUrl}">${loginUrl}</a></p>
        <p style="color: #666; font-size: 14px;">For security, please change your password after your first login.</p>
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;" />
        <p style="color: #999; font-size: 12px;">This is an automated message from Budo Attendance.</p>
      </div>
    `
  );
}

export async function sendSignupNotificationEmail(
  ownerEmail: string,
  firstName: string,
  lastName: string,
  plan: string,
  smtpConfig?: SmtpConfig | null
): Promise<boolean> {
  const signupDate = new Date().toLocaleDateString('en-GB', { 
    day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' 
  });
  const planLabel = plan.charAt(0).toUpperCase() + plan.slice(1);

  return sendEmail(
    smtpConfig || null,
    smtpConfig?.smtpEmail || ownerEmail,
    `New Signup: ${firstName} ${lastName} (${planLabel} Plan)`,
    `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #DC2626;">New School Owner Signup</h1>
        <p>A new school owner has registered on Budo Attendance.</p>
        <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Name:</strong> ${firstName} ${lastName}</p>
          <p><strong>Email:</strong> ${ownerEmail}</p>
          <p><strong>Selected Plan:</strong> ${planLabel}</p>
          <p><strong>Date:</strong> ${signupDate}</p>
        </div>
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;" />
        <p style="color: #999; font-size: 12px;">This is an automated notification from Budo Attendance.</p>
      </div>
    `
  );
}

export async function sendAppInviteEmail(
  toEmail: string,
  firstName: string,
  schoolName: string,
  inviteUrl: string,
  smtpConfig?: SmtpConfig | null
): Promise<boolean> {
  return sendEmail(
    smtpConfig || null,
    toEmail,
    `You've been invited to join ${schoolName}`,
    `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #DC2626;">You're Invited!</h1>
        <p>Hello ${firstName || 'there'},</p>
        <p>You've been invited to join <strong>${schoolName}</strong> on our student app. Accept the invite to view your progress, attendance, timetable and more.</p>
        <div style="margin: 30px 0; text-align: center;">
          <a href="${inviteUrl}" style="background-color: #DC2626; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
            Accept Invite
          </a>
        </div>
        <p style="color: #666; font-size: 14px;">This invite will expire in 7 days.</p>
        <p style="color: #666; font-size: 14px;">If you weren't expecting this invite, you can safely ignore this email.</p>
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;" />
        <p style="color: #999; font-size: 12px;">This is an automated message from ${schoolName}.</p>
      </div>
    `
  );
}

export async function sendAppLinkEmail(
  toEmail: string,
  firstName: string,
  schoolName: string,
  appUrl: string,
  smtpConfig?: SmtpConfig | null
): Promise<boolean> {
  return sendEmail(
    smtpConfig || null,
    toEmail,
    `Your ${schoolName} App Link`,
    `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #DC2626;">Your App Link</h1>
        <p>Hello ${firstName || 'there'},</p>
        <p>Here's your link to access the <strong>${schoolName}</strong> student app. Use it on any device — phone, tablet, or computer.</p>
        <div style="margin: 30px 0; text-align: center;">
          <a href="${appUrl}" style="background-color: #DC2626; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
            Open App
          </a>
        </div>
        <div style="background-color: #f5f5f5; padding: 16px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0 0 8px 0; font-weight: bold; font-size: 14px;">📱 Add to your home screen:</p>
          <p style="margin: 0; font-size: 13px; color: #555;"><strong>iPhone/iPad:</strong> Open the link in Safari, tap the Share button, then "Add to Home Screen"</p>
          <p style="margin: 8px 0 0 0; font-size: 13px; color: #555;"><strong>Android:</strong> Open the link in Chrome, tap the menu (⋮), then "Add to Home Screen"</p>
        </div>
        <p style="color: #666; font-size: 14px;">You can use your existing login credentials to sign in.</p>
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;" />
        <p style="color: #999; font-size: 12px;">This is an automated message from ${schoolName}.</p>
      </div>
    `
  );
}

export async function sendCustomEmail(
  toEmail: string,
  firstName: string | null,
  schoolName: string,
  subject: string,
  message: string,
  smtpConfig?: SmtpConfig | null
): Promise<boolean> {
  const greeting = firstName ? `Hello ${firstName},` : 'Hello,';
  const escapedMessage = message
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
  return sendEmail(
    smtpConfig || null,
    toEmail,
    subject,
    `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #DC2626; margin-bottom: 16px;">${schoolName}</h2>
        <p style="margin-bottom: 16px;">${greeting}</p>
        <div style="font-size: 15px; line-height: 1.6; color: #222;">${escapedMessage}</div>
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;" />
        <p style="color: #999; font-size: 12px;">This message was sent by ${schoolName} via Budo Attendance.</p>
      </div>
    `
  );
}

export async function sendPasswordResetEmail(
  toEmail: string,
  firstName: string | null,
  resetToken: string,
  resetUrl: string,
  smtpConfig?: SmtpConfig | null
): Promise<boolean> {
  const name = firstName || 'there';

  return sendEmail(
    smtpConfig || null,
    toEmail,
    'Reset Your Budo Attendance Password',
    `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #DC2626;">Password Reset Request</h1>
        <p>Hello ${name},</p>
        <p>We received a request to reset your password for your Budo Attendance account.</p>
        <div style="margin: 30px 0; text-align: center;">
          <a href="${resetUrl}" style="background-color: #DC2626; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
            Reset Password
          </a>
        </div>
        <p style="color: #666; font-size: 14px;">This link will expire in 1 hour for security reasons.</p>
        <p style="color: #666; font-size: 14px;">If you didn't request this password reset, you can safely ignore this email. Your password will remain unchanged.</p>
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;" />
        <p style="color: #999; font-size: 12px;">This is an automated message from Budo Attendance.</p>
      </div>
    `
  );
}
