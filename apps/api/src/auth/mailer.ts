/**
 * Pluggable MailDeliveryAdapter for recovery and email verification (PLAN_MAESTRO §8 & §9).
 * Never invents third-party SMTP credentials; production requires wiring an approved provider.
 */

export interface OutgoingMailMessage {
  readonly kind: 'password_reset' | 'email_verify';
  readonly toEmail: string;
  readonly username: string;
  readonly token: string;
  readonly expiresAtIso: string;
}

export interface MailDeliveryAdapter {
  readonly mode: 'memory-test' | 'unconfigured';
  send(message: OutgoingMailMessage): Promise<void>;
}

export interface MemoryMailAdapter extends MailDeliveryAdapter {
  readonly mode: 'memory-test';
  readonly messages: OutgoingMailMessage[];
  clear(): void;
}

export function createMemoryMailAdapter(): MemoryMailAdapter {
  const messages: OutgoingMailMessage[] = [];
  return {
    mode: 'memory-test',
    messages,
    async send(message: OutgoingMailMessage): Promise<void> {
      messages.push(message);
    },
    clear(): void {
      messages.length = 0;
    },
  };
}

export function createUnconfiguredMailAdapter(): MailDeliveryAdapter {
  return {
    mode: 'unconfigured',
    async send(_message: OutgoingMailMessage): Promise<void> {
      // Intentionally does not log raw tokens or invent external SMTP endpoints.
      // Approved transactional mail provider will be configured during Linode staging (E14).
    },
  };
}
