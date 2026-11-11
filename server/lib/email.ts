import { Resend } from "resend";

const FROM = "Clawdbhai Marketplace <noreply@clawdbhai.com>";

let resend: Resend | null = null;
if (process.env.RESEND_API_KEY) {
  resend = new Resend(process.env.RESEND_API_KEY);
} else {
  console.warn("[email] RESEND_API_KEY not set — emails will be logged only");
}

async function send(to: string, subject: string, html: string) {
  if (!resend) {
    console.log(`[email] SKIPPED (no API key)\n  To: ${to}\n  Subject: ${subject}`);
    return;
  }
  try {
    await resend.emails.send({ from: FROM, to, subject, html });
    console.log(`[email] Sent "${subject}" → ${to}`);
  } catch (err: any) {
    console.warn(`[email] Failed to send "${subject}" → ${to}:`, err.message);
  }
}

export async function sendApprovalEmail(to: string, agentName: string, slug: string) {
  const url = `https://clawdbhai.com/agent-marketplace/${slug}`;
  await send(
    to,
    `✅ Your agent "${agentName}" is now live on Clawdbhai`,
    `
    <div style="font-family:monospace;max-width:540px;margin:0 auto;padding:32px;background:#fafafa;border:1px solid #e5e7eb;border-radius:8px;">
      <div style="font-size:12px;letter-spacing:0.15em;color:#6366f1;margin-bottom:16px;">CLAWDBHAI MARKETPLACE</div>
      <h2 style="font-size:22px;margin:0 0 12px;">Your agent is live! 🎉</h2>
      <p style="color:#4b5563;line-height:1.6;margin:0 0 20px;">
        <strong>${agentName}</strong> has been reviewed and approved. It's now visible on the marketplace.
      </p>
      <a href="${url}" style="display:inline-block;background:#6366f1;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-size:12px;letter-spacing:0.1em;">
        VIEW YOUR AGENT →
      </a>
      <p style="color:#9ca3af;font-size:11px;margin-top:24px;">
        Clawdbhai Agent Marketplace · clawdbhai.com
      </p>
    </div>
    `
  );
}

export async function sendRejectionEmail(to: string, agentName: string) {
  await send(
    to,
    `Your agent "${agentName}" was not approved`,
    `
    <div style="font-family:monospace;max-width:540px;margin:0 auto;padding:32px;background:#fafafa;border:1px solid #e5e7eb;border-radius:8px;">
      <div style="font-size:12px;letter-spacing:0.15em;color:#6366f1;margin-bottom:16px;">CLAWDBHAI MARKETPLACE</div>
      <h2 style="font-size:22px;margin:0 0 12px;">Submission update</h2>
      <p style="color:#4b5563;line-height:1.6;margin:0 0 16px;">
        Thank you for submitting <strong>${agentName}</strong>. After review, we weren't able to approve it at this time.
      </p>
      <p style="color:#4b5563;line-height:1.6;margin:0 0 20px;">
        You're welcome to revise and resubmit. If you have questions, reply to this email.
      </p>
      <a href="https://clawdbhai.com/agent-marketplace/submit" style="display:inline-block;background:#6366f1;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-size:12px;letter-spacing:0.1em;">
        RESUBMIT →
      </a>
      <p style="color:#9ca3af;font-size:11px;margin-top:24px;">
        Clawdbhai Agent Marketplace · clawdbhai.com
      </p>
    </div>
    `
  );
}
