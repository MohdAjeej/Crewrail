export interface Channel { channel: string; enabled: boolean; sender: string; retries: number; retryMinutes: number; respectQuietHours: boolean; providerStatus?: string }

export function channelErrors(c: Channel) {
  const whole = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;
  const sender = c.sender.trim();
  return {
    sender: c.enabled && c.channel !== 'IN_APP' && !sender ? 'A sender is required' : c.channel === 'EMAIL' && sender && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(sender) ? 'Enter a valid email address' : undefined,
    retries: whole(c.retries, 0, 10) ? undefined : 'Enter a whole number from 0 to 10',
    retryMinutes: whole(c.retryMinutes, 1, 1440) ? undefined : 'Enter a whole number from 1 to 1440',
  };
}
