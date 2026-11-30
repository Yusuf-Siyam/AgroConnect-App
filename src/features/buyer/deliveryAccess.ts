const TRANSPORTER_CHAT_STATUSES = [
  'paid',
  'shipment_accepted',
  'collected',
  'shipped',
  'delivered',
] as const;

/**
 * A buyer can open a transporter conversation only when a job has an assigned
 * transporter, matching the backend's buyer_transporter authorization.
 */
export function canStartTransporterChat(
  orderStatus: string,
  transporterId: string | null | undefined,
): boolean {
  return Boolean(transporterId) && (TRANSPORTER_CHAT_STATUSES as readonly string[]).includes(orderStatus);
}
