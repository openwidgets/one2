export const DELIVERY_STATUS_TRANSITIONS = {
  assigned: ["picked_up", "cancelled"],
  picked_up: ["in_transit", "failed", "cancelled"],
  in_transit: ["delivered", "failed"],
  delivered: [],
  failed: ["in_transit", "cancelled"],
  cancelled: [],
} as const;

export type DeliveryStatus = keyof typeof DELIVERY_STATUS_TRANSITIONS;

export const DELIVERY_STATUSES = Object.keys(DELIVERY_STATUS_TRANSITIONS) as DeliveryStatus[];

export function isDeliveryStatus(value: string): value is DeliveryStatus {
  return Object.prototype.hasOwnProperty.call(DELIVERY_STATUS_TRANSITIONS, value);
}

export function canTransitionDeliveryStatus(current: string, next: string): boolean {
  return isDeliveryStatus(current) && isDeliveryStatus(next) &&
    (current === next || DELIVERY_STATUS_TRANSITIONS[current].includes(next as never));
}

export function getAvailableDeliveryStatuses(current: string): string[] {
  if (!isDeliveryStatus(current)) return [];
  return [current, ...DELIVERY_STATUS_TRANSITIONS[current]];
}
