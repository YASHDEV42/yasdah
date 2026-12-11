// Source (private repo): backend/src/modules/campaigns/logic/campaign-status.ts
// What: derives the campaign status a reader sees, without writing it back.
// Why it's interesting: pure function, inclusive end date evaluated in the user's own time zone.

import type { Campaign } from 'src/infrastructure/database/entities/campaign.entity';

export type CampaignStatus = Campaign['status'];

/** `YYYY-MM-DD` of an instant in an IANA zone; an unknown zone reads as UTC. */
function calendarDateIn(now: Date, timeZone: string | undefined): string {
  let zone = timeZone || 'UTC';
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone }).format(now);
  } catch {
    zone = 'UTC';
  }
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/**
 * The status a reader sees, derived on read (nothing is written back).
 * Campaign dates are calendar dates, stored as UTC midnight of the day the
 * owner picked; the end date is inclusive. Once that day is over in the
 * owner's profile time zone the campaign reads as `completed`. `cancelled`
 * is set by hand and always wins.
 */
export function campaignStatusOnRead(
  stored: CampaignStatus,
  endsAt: Date | null | undefined,
  timeZone: string | undefined,
  now: Date,
): CampaignStatus {
  if (stored === 'cancelled' || !endsAt || Number.isNaN(endsAt.getTime()))
    return stored;
  const endDay = endsAt.toISOString().slice(0, 10);
  return calendarDateIn(now, timeZone) > endDay ? 'completed' : stored;
}
