import { AuditLogEntry } from "@incorp-inc/commons-package";

// types/events.ts
export interface BaseEvent {
  id: string;
  timestamp?: string;
  type: EventType;
  source?: string;
  correlationId?: string;
}

export enum EventType {
  EMAIL_SEND = "email.send",
  EMAIL_DELIVERED = "email.delivered",
  EMAIL_FAILED = "email.failed",
  AUDIT_TRAIL = "audit.trail",
  USER_ACTION = "user.action",
  SYSTEM_ERROR = "system.error",
  EMAIL_CHUNK = "email.chunk",
}

export enum EmailTemplate {
  OTP_VERIFICATION = "OTP_VERIFICATION",
  DOCUMENT_GENERATION = "DOCUMENT_GENERATION",
  WELCOME = "WELCOME",
  PASSWORD_RESET = "PASSWORD_RESET",
  CUSTOM = "CUSTOM",
}

export interface EmailAttachment {
  name: string;
  contentType: string;
  contentInBase64: string;
}

export interface BaseEmailData {
  to: string[];
  from: string;
  subject?: string; // Made optional since templates can generate subjects
  content?: string; // Made optional since templates can generate content
  templateId?: EmailTemplate;
  templateData?: Record<string, any>;
  attachments?: EmailAttachment[];
  priority?: "high" | "normal" | "low";
  replyTo?: string;
  cc?: string[];
  bcc?: string[];
}

export interface EmailEvent extends BaseEvent {
  type:
    | EventType.EMAIL_SEND
    | EventType.EMAIL_DELIVERED
    | EventType.EMAIL_FAILED
  data: BaseEmailData;
}

export interface AuditTrailEvent extends BaseEvent {
  type: EventType.AUDIT_TRAIL | EventType.USER_ACTION;
  data: AuditLogEntry;
}

export interface SystemErrorEvent extends BaseEvent {
  type: EventType.SYSTEM_ERROR;
  data: {
    error: string;
    stack?: string;
    context: Record<string, any>;
  };
}

export type EventData = EmailEvent | AuditTrailEvent | SystemErrorEvent;
