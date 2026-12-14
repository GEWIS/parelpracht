import { WrappedApiError } from '../helpers/error';
import TimelineService, { TimelineItem, TimelinePage } from '../services/TimelineService';
import { Controller, Get, Query, Response, Route, Security, Tags } from 'tsoa';

@Route('timeline')
@Tags('Timeline')
export class TimelineController extends Controller {
  /**
   * Get all open follow-ups, earliest first
   * @param companyId Only return follow-ups of this company
   * @param assignedToId Only return follow-ups assigned to this user
   * @isInt companyId
   * @isInt assignedToId
   */
  @Get('upcoming')
  @Security('local', ['GENERAL', 'ADMIN', 'AUDIT'])
  @Response<WrappedApiError>(401)
  public async getUpcoming(@Query() companyId?: number, @Query() assignedToId?: number): Promise<TimelineItem[]> {
    return new TimelineService().getUpcoming({ companyId, assignedToId });
  }

  /**
   * Get a page of contact log entries and completed follow-ups, newest first
   * @param skip Number of items to skip
   * @param take Number of items to return
   * @param companyId Only return items of this company
   * @isInt skip
   * @minimum skip 0
   * @isInt take
   * @minimum take 1
   * @maximum take 100
   * @isInt companyId
   */
  @Get('past')
  @Security('local', ['GENERAL', 'ADMIN', 'AUDIT'])
  @Response<WrappedApiError>(401)
  public async getPast(
    @Query() skip: number = 0,
    @Query() take: number = 25,
    @Query() companyId?: number,
  ): Promise<TimelinePage> {
    return new TimelineService().getPast(skip, take, companyId);
  }
}
