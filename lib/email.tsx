import { Resend } from "resend";
import { OTPTemplate } from "@/components/emails/otp-template";
import { ResetPasswordTemplate } from "@/components/emails/reset-password-template";
import { ShipmentExceptionTemplate } from "@/components/emails/shipment-exception-template";
import { CarrierInviteTemplate } from "@/components/emails/carrier-invite-template";
import { OrgInviteTemplate } from "@/components/emails/org-invite-template";
import { TransportQuoteAcceptedTemplate } from "@/components/emails/transport-quote-accepted-template";
import { RfqInviteTemplate } from "@/components/emails/rfq-invite-template";
import { SustainabilityRequestTemplate } from "@/components/emails/sustainability-request-template";
import { DocumentTemplate } from "@/components/emails/document-template";

// Constructed lazily (not at module load) so a missing RESEND_API_KEY only
// breaks the actual send call, not every route that transitively imports
// this file (e.g. all of /api/auth/*, via lib/auth.ts).
function getResendClient() {
  if (!process.env.RESEND_API_KEY) {
    console.warn("WARNING: RESEND_API_KEY is not set. Email sending is disabled.");
    return null;
  }
  return new Resend(process.env.RESEND_API_KEY);
}

export async function sendVerificationEmail(email: string, otp: string) {
  const resend = getResendClient();
  if (!resend) {
    console.warn(`Skipped sending verification email to ${email} (no RESEND_API_KEY). Code: ${otp}`);
    return null;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
      to: email,
      subject: "Your Verification Code",
      react: <OTPTemplate otp={otp} />,
    });

    if (error) {
      console.error("Resend API Error:", error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error("Failed to send verification email:", error);
    throw error;
  }
}

/**
 * Alerts real stakeholders (org users, via their own email) that a shipment
 * has hit an exception condition (customs hold, past ETA). There is no
 * carrier/freight-forwarder contact entity or EDI network in this system —
 * see lib/providers/carrier-provider.ts's mock-provider disclosure — so
 * this notifies the people who can actually act on it internally, not an
 * external carrier. Best-effort: a failed send must never break the
 * shipment status update that triggered it, so this never throws.
 */
export async function sendShipmentExceptionEmail(
  recipients: string[],
  details: {
    shipmentId: string;
    poNumber: string | null;
    status: string;
    reason: string;
    originPort: string;
    destPort: string;
    eta: string | null;
  }
) {
  if (recipients.length === 0) return null;

  const resend = getResendClient();
  if (!resend) {
    console.warn(`Skipped shipment exception email for ${details.shipmentId} (no RESEND_API_KEY).`);
    return null;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
      to: recipients,
      subject: `Shipment exception: ${details.reason}`,
      react: <ShipmentExceptionTemplate {...details} />,
    });

    if (error) {
      console.error("Resend API Error (shipment exception email):", error);
      return null;
    }
    return data;
  } catch (error) {
    console.error("Failed to send shipment exception email:", error);
    return null;
  }
}

/** Best-effort — the caller (inviteCarrierUser) always has the raw invite URL to fall back on if this fails, since Resend delivery isn't guaranteed configured in every environment. */
export async function sendCarrierInviteEmail(email: string, details: { carrierName: string; inviteeName: string; userId: string; token: string }) {
  const resend = getResendClient();
  const url = `${process.env.NEXT_PUBLIC_APP_URL}/auth/carrier-invite?uid=${details.userId}&token=${details.token}`;

  if (!resend) {
    console.warn(`Skipped carrier invite email to ${email} (no RESEND_API_KEY). URL: ${url}`);
    return null;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
      to: email,
      subject: `You've been invited to the carrier portal — ${details.carrierName}`,
      react: <CarrierInviteTemplate carrierName={details.carrierName} inviteeName={details.inviteeName} url={url} />,
    });

    if (error) {
      console.error("Resend API Error (carrier invite email):", error);
      return null;
    }
    return data;
  } catch (error) {
    console.error("Failed to send carrier invite email:", error);
    return null;
  }
}

/** Best-effort — the caller (inviteOrgUser/createOrganization) always has the raw invite URL to fall back on if this fails. */
export async function sendOrgInviteEmail(email: string, details: { orgName: string; inviteeName: string; roleName: string; userId: string; token: string }) {
  const resend = getResendClient();
  const url = `${process.env.NEXT_PUBLIC_APP_URL}/auth/org-invite?uid=${details.userId}&token=${details.token}`;

  if (!resend) {
    console.warn(`Skipped org invite email to ${email} (no RESEND_API_KEY). URL: ${url}`);
    return null;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
      to: email,
      subject: `You've been invited to join ${details.orgName} on Global Supply Chain Cloud`,
      react: <OrgInviteTemplate orgName={details.orgName} inviteeName={details.inviteeName} roleName={details.roleName} url={url} />,
    });

    if (error) {
      console.error("Resend API Error (org invite email):", error);
      return null;
    }
    return data;
  } catch (error) {
    console.error("Failed to send org invite email:", error);
    return null;
  }
}

/**
 * The only way to reach a transporter who quoted through the public,
 * no-login share link — there's no account or in-app notification for
 * them. Best-effort: never throws, since a failed email must not undo the
 * booking that already happened in acceptPublicTransportQuote().
 */
export async function sendTransportQuoteAcceptedEmail(
  email: string,
  details: {
    companyName: string;
    jobNumber: string | null;
    cargoDescription: string;
    originLocation: string;
    destLocation: string;
    price: string;
    currency: string;
  }
) {
  const resend = getResendClient();
  if (!resend) {
    console.warn(`Skipped transport quote accepted email to ${email} (no RESEND_API_KEY).`);
    return null;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
      to: email,
      subject: `Your quote was accepted — ${details.jobNumber ?? "transport job"}`,
      react: <TransportQuoteAcceptedTemplate {...details} />,
    });

    if (error) {
      console.error("Resend API Error (transport quote accepted email):", error);
      return null;
    }
    return data;
  } catch (error) {
    console.error("Failed to send transport quote accepted email:", error);
    return null;
  }
}

/**
 * Sends the RFQ to a supplier contact with the RFQ PDF attached and a link
 * to the public (no-login) quote-submission page — best-effort, same
 * pattern as sendCarrierInviteEmail: a failed send must not undo the RFQ
 * invite that already exists, since the caller (sendRfqToSuppliers in
 * lib/rfqs.ts) always has the invite's public link to fall back on.
 */
export async function sendRfqInviteEmail(
  email: string,
  details: { supplierName: string; orgName: string; rfqTitle: string; dueDate: string | null; url: string; pdfBuffer: Buffer; pdfFileName: string }
) {
  const resend = getResendClient();
  if (!resend) {
    console.warn(`Skipped sending RFQ invite email to ${email} (no RESEND_API_KEY). URL: ${details.url}`);
    return null;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
      to: email,
      subject: `Request for Quotation: ${details.rfqTitle}`,
      react: <RfqInviteTemplate supplierName={details.supplierName} orgName={details.orgName} rfqTitle={details.rfqTitle} dueDate={details.dueDate} url={details.url} />,
      attachments: [{ filename: details.pdfFileName, content: details.pdfBuffer }],
    });

    if (error) {
      console.error("Resend API Error (RFQ invite email):", error);
      return null;
    }
    return data;
  } catch (error) {
    console.error("Failed to send RFQ invite email:", error);
    return null;
  }
}

export async function sendSustainabilityRequestEmail(email: string, details: { supplierName: string; orgName: string; url: string }) {
  const resend = getResendClient();
  if (!resend) {
    console.warn(`Skipped sending sustainability request email to ${email} (no RESEND_API_KEY). URL: ${details.url}`);
    return null;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
      to: email,
      subject: `${details.orgName} is requesting your sustainability information`,
      react: <SustainabilityRequestTemplate supplierName={details.supplierName} orgName={details.orgName} url={details.url} />,
    });

    if (error) {
      console.error("Resend API Error (sustainability request email):", error);
      return null;
    }
    return data;
  } catch (error) {
    console.error("Failed to send sustainability request email:", error);
    return null;
  }
}

export async function sendResetPasswordEmail(email: string, url: string) {
  const resend = getResendClient();
  if (!resend) {
    console.warn(`Skipped sending reset password email to ${email} (no RESEND_API_KEY). URL: ${url}`);
    return null;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
      to: email,
      subject: "Reset your password",
      react: <ResetPasswordTemplate url={url} />,
    });

    if (error) {
      console.error("Resend API Error:", error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error("Failed to send reset password email:", error);
    throw error;
  }
}

/**
 * Emails a business document (PO, invoice, delivery note...) with its PDF
 * attached. Returns a status instead of throwing so the caller can log the
 * outcome either way.
 */
export async function sendDocumentEmail(params: {
  to: string[];
  cc?: string[];
  replyTo?: string | null;
  subject: string;
  heading: string;
  message: string;
  orgName: string;
  senderName: string;
  pdfBuffer: Buffer;
  fileName: string;
}): Promise<{ status: "SENT" | "FAILED" | "NOT_CONFIGURED"; id?: string; error?: string }> {
  const resend = getResendClient();
  if (!resend) return { status: "NOT_CONFIGURED", error: "Email sending isn't configured (RESEND_API_KEY is missing)" };
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
      to: params.to,
      cc: params.cc && params.cc.length ? params.cc : undefined,
      replyTo: params.replyTo || undefined,
      subject: params.subject,
      react: <DocumentTemplate heading={params.heading} message={params.message} orgName={params.orgName} senderName={params.senderName} />,
      attachments: [{ filename: params.fileName, content: params.pdfBuffer }],
    });
    if (error) return { status: "FAILED", error: error.message };
    return { status: "SENT", id: data?.id };
  } catch (error) {
    return { status: "FAILED", error: error instanceof Error ? error.message : "Send failed" };
  }
}
