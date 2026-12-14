import { body } from 'express-validator';
import { User } from '../entity/User';
import { WrappedApiError } from '../helpers/error';
import { validate } from '../helpers/validation';
import FollowUpService, { CreateFollowUpParams, FollowUpEntry, FollowUpParams } from '../services/FollowUpService';
import type { ExpressRequest } from '../types';
import { Body, Controller, Delete, Post, Put, Request, Response, Route, Security, Tags } from 'tsoa';

@Route('follow-up')
@Tags('FollowUp')
export class FollowUpController extends Controller {
  private async validateFollowUpParams(req: ExpressRequest): Promise<void> {
    await validate(
      [
        body('date').isDate({ format: 'YYYY-MM-DD', strictMode: true, delimiters: ['-'] }),
        body('description').trim().notEmpty(),
      ],
      req,
    );
  }

  /**
   * Add a follow-up for a company
   * @param params Parameters to create this follow-up with
   * @param req Express.js request object
   */
  @Post()
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async createFollowUp(
    @Body() params: CreateFollowUpParams,
    @Request() req: ExpressRequest,
  ): Promise<FollowUpEntry> {
    await this.validateFollowUpParams(req);
    return new FollowUpService().createFollowUp(params, req.user as User);
  }

  /**
   * Change a follow-up. Only the author and admins can do this.
   * @param id ID of the follow-up
   * @param params All parameters of the follow-up. The contact person and assignee are removed if they are left out
   * @param req Express.js request object
   */
  @Put('{id}')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  @Response<WrappedApiError>(403)
  public async updateFollowUp(
    id: number,
    @Body() params: FollowUpParams,
    @Request() req: ExpressRequest,
  ): Promise<FollowUpEntry> {
    await this.validateFollowUpParams(req);
    return new FollowUpService().updateFollowUp(id, params, req.user as User);
  }

  /**
   * Delete a follow-up. Only the author and admins can do this.
   * @param id ID of the follow-up
   * @param req Express.js request object
   */
  @Delete('{id}')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  @Response<WrappedApiError>(403)
  public async deleteFollowUp(id: number, @Request() req: ExpressRequest): Promise<void> {
    return new FollowUpService().deleteFollowUp(id, req.user as User);
  }

  /**
   * Complete a follow-up. If it is already completed, the original date and user stay in place.
   * @param id ID of the follow-up
   * @param req Express.js request object
   */
  @Post('{id}/complete')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async completeFollowUp(id: number, @Request() req: ExpressRequest): Promise<FollowUpEntry> {
    return new FollowUpService().completeFollowUp(id, req.user as User);
  }

  /**
   * Reopen a completed follow-up
   * @param id ID of the follow-up
   */
  @Post('{id}/reopen')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async reopenFollowUp(id: number): Promise<FollowUpEntry> {
    return new FollowUpService().reopenFollowUp(id);
  }
}
