import { CompanyContactLog } from '../entity/CompanyContactLog';
import { TimelineItemKind } from '../entity/enums/TimelineItemKind';
import { FollowUp } from '../entity/FollowUp';
import { timeToYearDayTime } from '../helpers/timestamp';
import ContactLogService, { ContactLogEntry } from './ContactLogService';
import FollowUpService, { FollowUpEntry } from './FollowUpService';

export interface TimelineCompany {
  id: number;
  name: string;
}

export interface TimelineItem {
  kind: TimelineItemKind;
  /** Day on which the item is shown in the timeline (YYYY-MM-DD) */
  date: string;
  company: TimelineCompany;
  /** Only present if the kind is FOLLOW_UP */
  followUp?: FollowUpEntry;
  /** Only present if the kind is CONTACT_LOG */
  contactLogEntry?: ContactLogEntry;
}

export interface TimelinePage {
  list: TimelineItem[];
  /** Total number of items, over all pages */
  count: number;
}

interface PastItem {
  item: TimelineItem;
  /** Orders items on the same day */
  time: Date;
}

/** Returns the first `take` items of one kind, newest first, and the total number of items of that kind */
type PastItemSource = (take: number, companyId?: number) => Promise<[PastItem[], number]>;

export default class TimelineService {
  private readonly pastItemSources: PastItemSource[] = [
    (take, companyId) => this.getPastContactLogEntries(take, companyId),
    (take, companyId) => this.getCompletedFollowUps(take, companyId),
  ];

  /**
   * Get all open follow-ups, earliest first
   */
  async getUpcoming(filters: { companyId?: number; assignedToId?: number }): Promise<TimelineItem[]> {
    const followUps = await new FollowUpService().getOpen(filters);
    return followUps.map((followUp) => this.followUpToItem(followUp, followUp.date));
  }

  /**
   * Get a page of everything that has happened, newest first
   */
  async getPast(skip: number, take: number, companyId?: number): Promise<TimelinePage> {
    // The page can consist of a single kind, so every kind has to provide enough items to fill it
    const results = await Promise.all(this.pastItemSources.map((source) => source(skip + take, companyId)));

    return {
      list: results
        .flatMap(([items]) => items)
        .sort((a, b) => b.item.date.localeCompare(a.item.date) || b.time.getTime() - a.time.getTime())
        .slice(skip, skip + take)
        .map(({ item }) => item),
      count: results.reduce((total, [, count]) => total + count, 0),
    };
  }

  private async getPastContactLogEntries(take: number, companyId?: number): Promise<[PastItem[], number]> {
    const [entries, count] = await new ContactLogService().getNewestEntries(take, companyId);
    return [entries.map((entry) => ({ item: this.contactLogEntryToItem(entry), time: entry.createdAt })), count];
  }

  private async getCompletedFollowUps(take: number, companyId?: number): Promise<[PastItem[], number]> {
    const [followUps, count] = await new FollowUpService().getNewestCompleted(take, companyId);
    return [
      followUps.map((followUp) => {
        const completedAt = followUp.completedAt!;
        return { item: this.followUpToItem(followUp, timeToYearDayTime(completedAt)), time: completedAt };
      }),
      count,
    ];
  }

  private followUpToItem(followUp: FollowUp, date: string): TimelineItem {
    return {
      kind: TimelineItemKind.FOLLOW_UP,
      date,
      company: { id: followUp.company.id, name: followUp.company.name },
      followUp: new FollowUpService().toFollowUpEntry(followUp),
    };
  }

  private contactLogEntryToItem(entry: CompanyContactLog): TimelineItem {
    return {
      kind: TimelineItemKind.CONTACT_LOG,
      date: entry.contactDate,
      company: { id: entry.company.id, name: entry.company.name },
      contactLogEntry: new ContactLogService().toContactLogEntry(entry),
    };
  }
}
