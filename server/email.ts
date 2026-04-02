// Email service using Resend integration
import { Resend } from 'resend';

let connectionSettings: any;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  const url = 'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend';
  console.log('[email] Fetching Resend credentials from:', url);
  console.log('[email] Token type:', xReplitToken.split(' ')[0]);
  
  const res = await fetch(url, {
    headers: {
      'Accept': 'application/json',
      'X-Replit-Token': xReplitToken
    }
  });
  
  const data = await res.json();
  console.log('[email] Connector response status:', res.status);
  console.log('[email] Connector response keys:', JSON.stringify(Object.keys(data)));
  console.log('[email] Items count:', data.items?.length ?? 'no items');
  
  if (res.status !== 200) {
    console.error('[email] Connector error response:', JSON.stringify(data));
  }
  
  if (data.items?.[0]) {
    console.log('[email] First item keys:', JSON.stringify(Object.keys(data.items[0])));
    console.log('[email] Settings keys:', data.items[0].settings ? JSON.stringify(Object.keys(data.items[0].settings)) : 'no settings');
  }
  
  connectionSettings = data.items?.[0];

  if (!connectionSettings || (!connectionSettings.settings?.api_key)) {
    console.error('[email] Resend not connected. connectionSettings:', connectionSettings ? 'exists but no api_key' : 'null/undefined');
    console.error('[email] REPL_IDENTITY set:', !!process.env.REPL_IDENTITY);
    console.error('[email] WEB_REPL_RENEWAL set:', !!process.env.WEB_REPL_RENEWAL);
    console.error('[email] REPLIT_CONNECTORS_HOSTNAME:', hostname);
    throw new Error('Resend not connected');
  }
  return { apiKey: connectionSettings.settings.api_key, fromEmail: connectionSettings.settings.from_email };
}

async function getUncachableResendClient() {
  const { apiKey, fromEmail } = await getCredentials();
  return {
    client: new Resend(apiKey),
    fromEmail: fromEmail
  };
}

export async function sendStaffCredentialsEmail(
  toEmail: string,
  firstName: string,
  tempPassword: string,
  loginUrl: string
): Promise<boolean> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    await client.emails.send({
      from: fromEmail || 'noreply@resend.dev',
      to: toEmail,
      subject: 'Your Budo Attendance Account Has Been Created',
      html: `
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
      `,
    });
    
    return true;
  } catch (error) {
    console.error('Failed to send credentials email:', error);
    return false;
  }
}

export async function sendSignupNotificationEmail(
  ownerEmail: string,
  firstName: string,
  lastName: string,
  plan: string,
): Promise<boolean> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    const signupDate = new Date().toLocaleDateString('en-GB', { 
      day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' 
    });
    const planLabel = plan.charAt(0).toUpperCase() + plan.slice(1);

    await client.emails.send({
      from: fromEmail || 'noreply@resend.dev',
      to: fromEmail || 'noreply@resend.dev',
      subject: `New Signup: ${firstName} ${lastName} (${planLabel} Plan)`,
      html: `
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
      `,
    });

    return true;
  } catch (error) {
    console.error('Failed to send signup notification email:', error);
    return false;
  }
}

export async function sendAppInviteEmail(
  toEmail: string,
  firstName: string,
  schoolName: string,
  inviteUrl: string
): Promise<boolean> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();

    await client.emails.send({
      from: fromEmail || 'noreply@resend.dev',
      to: toEmail,
      subject: `You've been invited to join ${schoolName}`,
      html: `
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
      `,
    });

    return true;
  } catch (error) {
    console.error('Failed to send app invite email:', error);
    return false;
  }
}

export async function sendPasswordResetEmail(
  toEmail: string,
  firstName: string | null,
  resetToken: string,
  resetUrl: string
): Promise<boolean> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const name = firstName || 'there';
    
    await client.emails.send({
      from: fromEmail || 'noreply@resend.dev',
      to: toEmail,
      subject: 'Reset Your Budo Attendance Password',
      html: `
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
      `,
    });
    
    return true;
  } catch (error) {
    console.error('Failed to send password reset email:', error);
    return false;
  }
}
