import { Repository } from 'typeorm';
import AppDataSource from '../database';
import { Company } from '../entity/Company';
import { CompanyContactLog } from '../entity/CompanyContactLog';
import { Contact } from '../entity/Contact';
import { ContactLogType } from '../entity/enums/ContactLogType';
import { Roles } from '../entity/enums/Roles';
import { User } from '../entity/User';
import { ApiError, HTTPStatus } from '../helpers/error';

export interface ContactLogParams {
  /** Day on which the contact took place (YYYY-MM-DD), not in the future */
  contactDate: string;
  type: ContactLogType;
  notes: string;
  /** Contact person of the company. Leave out if there is none */
  contactId?: number;
}

export interface ContactLogAuthor {
  id: number;
  name: string;
}

export interface ContactLogEntry {
  id: number;
  createdAt: Date;
  updatedAt: Date;
  contactDate: string;
  type: ContactLogType;
  notes: string;
  contactId?: number;
  createdBy: ContactLogAuthor;
}

export default class ContactLogService {
  repo: Repository<CompanyContactLog>;

  constructor() {
    this.repo = AppDataSource.getRepository(CompanyContactLog);
  }

  async getEntries(companyId: number): Promise<ContactLogEntry[]> {
    await this.checkCompanyExists(companyId);
    const entries = await this.repo.find({
      where: { companyId },
      relations: { createdBy: true },
      order: { contactDate: 'DESC', createdAt: 'DESC', id: 'DESC' },
      // Also load the names of authors that have been (soft-)deleted
      withDeleted: true,
    });
    return entries.map((entry) => this.toContactLogEntry(entry));
  }

  /**
   * Get the newest entries with their company, and the total number of entries
   */
  async getNewestEntries(take: number, companyId?: number): Promise<[CompanyContactLog[], number]> {
    return this.repo.findAndCount({
      where: { companyId },
      relations: { createdBy: true, company: true },
      order: { contactDate: 'DESC', createdAt: 'DESC', id: 'DESC' },
      take,
      withDeleted: true,
    });
  }

  async createEntry(companyId: number, params: ContactLogParams, actor: User): Promise<ContactLogEntry> {
    await this.checkCompanyExists(companyId);
    await this.checkContactInCompany(companyId, params.contactId);

    const { id } = await this.repo.save(
      this.repo.create({ ...this.toColumns(params), companyId, createdById: actor.id }),
    );
    return this.toContactLogEntry(await this.findEntry(companyId, id));
  }

  /**
   * Replace all fields of an entry, so leaving out the contact person removes it
   */
  async updateEntry(
    companyId: number,
    entryId: number,
    params: ContactLogParams,
    actor: User,
  ): Promise<ContactLogEntry> {
    this.checkCanEdit(await this.findEntry(companyId, entryId), actor);
    await this.checkContactInCompany(companyId, params.contactId);

    await this.repo.update(entryId, this.toColumns(params));
    return this.toContactLogEntry(await this.findEntry(companyId, entryId));
  }

  async deleteEntry(companyId: number, entryId: number, actor: User): Promise<void> {
    this.checkCanEdit(await this.findEntry(companyId, entryId), actor);
    await this.repo.delete(entryId);
  }

  private async findEntry(companyId: number, entryId: number): Promise<CompanyContactLog> {
    const entry = await this.repo.findOne({
      where: { id: entryId, companyId },
      relations: { createdBy: true },
      withDeleted: true,
    });
    if (entry == null) {
      throw new ApiError(HTTPStatus.NotFound, 'Contact log entry not found');
    }
    return entry;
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

  private checkCanEdit(entry: CompanyContactLog, actor: User): void {
    if (entry.createdById !== actor.id && !actor.hasRole(Roles.ADMIN)) {
      throw new ApiError(HTTPStatus.Forbidden, 'Only the author and admins can change this contact log entry');
    }
  }

  private toColumns(params: ContactLogParams) {
    return {
      contactDate: params.contactDate,
      type: params.type,
      notes: params.notes.trim(),
      contactId: params.contactId ?? null,
    };
  }

  toContactLogEntry(entry: CompanyContactLog): ContactLogEntry {
    return {
      id: entry.id,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
      contactDate: entry.contactDate,
      type: entry.type,
      notes: entry.notes,
      contactId: entry.contactId ?? undefined,
      createdBy: { id: entry.createdBy.id, name: entry.createdBy.fullName() },
    };
  }
}
