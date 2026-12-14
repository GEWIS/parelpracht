import { FindOptionsRelations, IsNull, Not, Repository } from 'typeorm';
import AppDataSource from '../database';
import { Company } from '../entity/Company';
import { CompanyContactLog } from '../entity/CompanyContactLog';
import { Contact } from '../entity/Contact';
import { Roles } from '../entity/enums/Roles';
import { FollowUp } from '../entity/FollowUp';
import { User } from '../entity/User';
import { ApiError, HTTPStatus } from '../helpers/error';

export interface FollowUpParams {
  /** Day on which the company should be contacted (YYYY-MM-DD) */
  date: string;
  description: string;
  /** Contact person of the company. Leave out if there is none */
  contactId?: number;
  /** User with the general role. Leave out if nobody is assigned */
  assignedToId?: number;
}

export interface CreateFollowUpParams extends FollowUpParams {
  companyId: number;
  /** Contact log entry of the same company that this follow-up came from */
  contactLogEntryId?: number;
}

export interface FollowUpUser {
  id: number;
  name: string;
}

export interface FollowUpEntry {
  id: number;
  createdAt: Date;
  updatedAt: Date;
  date: string;
  description: string;
  companyId: number;
  contactId?: number;
  contactLogEntryId?: number;
  assignedTo?: FollowUpUser;
  /** Empty while the follow-up is open */
  completedAt?: Date;
  completedBy?: FollowUpUser;
  createdBy: FollowUpUser;
}

const userRelations: FindOptionsRelations<FollowUp> = { assignedTo: true, completedBy: true, createdBy: true };

export default class FollowUpService {
  repo: Repository<FollowUp>;

  constructor() {
    this.repo = AppDataSource.getRepository(FollowUp);
  }

  /**
   * Get all open follow-ups with their company, earliest first
   */
  async getOpen(filters: { companyId?: number; assignedToId?: number }): Promise<FollowUp[]> {
    return this.repo.find({
      where: { ...filters, completedAt: IsNull() },
      relations: { ...userRelations, company: true },
      order: { date: 'ASC', createdAt: 'ASC', id: 'ASC' },
      withDeleted: true,
    });
  }

  /**
   * Get the most recently completed follow-ups with their company, and the total number of completed follow-ups
   */
  async getNewestCompleted(take: number, companyId?: number): Promise<[FollowUp[], number]> {
    return this.repo.findAndCount({
      where: { companyId, completedAt: Not(IsNull()) },
      relations: { ...userRelations, company: true },
      order: { completedAt: 'DESC', id: 'DESC' },
      take,
      withDeleted: true,
    });
  }

  async createFollowUp(params: CreateFollowUpParams, actor: User): Promise<FollowUpEntry> {
    const { companyId, contactLogEntryId } = params;
    await this.checkCompanyExists(companyId);
    await this.checkContactInCompany(companyId, params.contactId);
    await this.checkLogEntryInCompany(companyId, contactLogEntryId);
    await this.checkCanBeAssigned(params.assignedToId);

    const { id } = await this.repo.save(
      this.repo.create({ ...this.toColumns(params), companyId, contactLogEntryId, createdById: actor.id }),
    );
    return this.getEntry(id);
  }

  /**
   * Replace all fields of a follow-up, so leaving out the contact person or assignee removes it
   */
  async updateFollowUp(id: number, params: FollowUpParams, actor: User): Promise<FollowUpEntry> {
    const followUp = await this.findFollowUp(id);
    this.checkCanEdit(followUp, actor);
    await this.checkContactInCompany(followUp.companyId, params.contactId);
    // The current assignee may have lost the general role since, which should not block other changes
    if (params.assignedToId !== followUp.assignedToId) {
      await this.checkCanBeAssigned(params.assignedToId);
    }

    await this.repo.update(id, this.toColumns(params));
    return this.getEntry(id);
  }

  async deleteFollowUp(id: number, actor: User): Promise<void> {
    this.checkCanEdit(await this.findFollowUp(id), actor);
    await this.repo.delete(id);
  }

  /**
   * Complete a follow-up. If it is already completed, the original date and user stay in place
   */
  async completeFollowUp(id: number, actor: User): Promise<FollowUpEntry> {
    await this.repo.update(
      { id, completedAt: IsNull() },
      // Use the clock of the database, as for createdAt. Its time zone can differ from the server,
      // which would put this follow-up in the wrong place between contact log entries of the same day
      { completedAt: () => 'CURRENT_TIMESTAMP(6)', completedById: actor.id },
    );
    return this.getEntry(id);
  }

  async reopenFollowUp(id: number): Promise<FollowUpEntry> {
    await this.repo.update({ id, completedAt: Not(IsNull()) }, { completedAt: null, completedById: null });
    return this.getEntry(id);
  }

  async transferAssignments(fromUser: User, toUser: User): Promise<void> {
    await this.repo.update({ assignedToId: fromUser.id, completedAt: IsNull() }, { assignedToId: toUser.id });
  }

  toFollowUpEntry(followUp: FollowUp): FollowUpEntry {
    return {
      id: followUp.id,
      createdAt: followUp.createdAt,
      updatedAt: followUp.updatedAt,
      date: followUp.date,
      description: followUp.description,
      companyId: followUp.companyId,
      contactId: followUp.contactId ?? undefined,
      contactLogEntryId: followUp.contactLogEntryId ?? undefined,
      assignedTo: this.toFollowUpUser(followUp.assignedTo),
      completedAt: followUp.completedAt ?? undefined,
      completedBy: this.toFollowUpUser(followUp.completedBy),
      createdBy: { id: followUp.createdBy.id, name: followUp.createdBy.fullName() },
    };
  }

  private toFollowUpUser(user: User | null): FollowUpUser | undefined {
    return user ? { id: user.id, name: user.fullName() } : undefined;
  }

  private async findFollowUp(id: number): Promise<FollowUp> {
    const followUp = await this.repo.findOne({ where: { id }, relations: userRelations, withDeleted: true });
    if (followUp == null) {
      throw new ApiError(HTTPStatus.NotFound, 'Follow-up not found');
    }
    return followUp;
  }

  private async getEntry(id: number): Promise<FollowUpEntry> {
    return this.toFollowUpEntry(await this.findFollowUp(id));
  }

  private async checkCompanyExists(companyId: number): Promise<void> {
    if (!(await AppDataSource.getRepository(Company).existsBy({ id: companyId }))) {
      throw new ApiError(HTTPStatus.NotFound, 'Company not found');
    }
  }

  private async checkContactInCompany(companyId: number, contactId?: number): Promise<void> {
    if (contactId === undefined) return;
    if (!(await AppDataSource.getRepository(Contact).existsBy({ id: contactId, companyId }))) {
      throw new ApiError(HTTPStatus.BadRequest, 'Contact does not belong to company');
    }
  }

  private async checkLogEntryInCompany(companyId: number, entryId?: number): Promise<void> {
    if (entryId === undefined) return;
    if (!(await AppDataSource.getRepository(CompanyContactLog).existsBy({ id: entryId, companyId }))) {
      throw new ApiError(HTTPStatus.BadRequest, 'Contact log entry does not belong to company');
    }
  }

  private async checkCanBeAssigned(userId?: number): Promise<void> {
    if (userId === undefined) return;
    if (!(await AppDataSource.getRepository(User).existsBy({ id: userId, roles: { name: Roles.GENERAL } }))) {
      throw new ApiError(HTTPStatus.BadRequest, 'Assignee does not have the "general" role');
    }
  }

  private checkCanEdit(followUp: FollowUp, actor: User): void {
    if (followUp.createdById !== actor.id && !actor.hasRole(Roles.ADMIN)) {
      throw new ApiError(HTTPStatus.Forbidden, 'Only the author and admins can change this follow-up');
    }
  }

  private toColumns(params: FollowUpParams) {
    return {
      date: params.date,
      description: params.description.trim(),
      contactId: params.contactId ?? null,
      assignedToId: params.assignedToId ?? null,
    };
  }
}
