import { Readable } from 'stream';
import { body } from 'express-validator';
import { Company } from '../entity/Company';
import { Invoice } from '../entity/Invoice';
import { Contact } from '../entity/Contact';
import { WrappedApiError } from '../helpers/error';
import CompanyService, {
  CompanyListResponse,
  CompanyParams,
  CompanySummary,
  ETCompanyListResponse,
} from '../services/CompanyService';
import ContactLogService, { ContactLogEntry, ContactLogParams } from '../services/ContactLogService';
import ActivityService, { ActivityParams, FullActivityParams } from '../services/ActivityService';
import BaseActivity from '../entity/activity/BaseActivity';
import { CompanyActivity } from '../entity/activity/CompanyActivity';
import { User } from '../entity/User';
import { validate, validateActivityParams, validateCommentParams, validateFileParams } from '../helpers/validation';
import InvoiceService from '../services/InvoiceService';
import { CompanyStatus } from '../entity/enums/CompanyStatus';
import { ActivityType } from '../entity/enums/ActivityType';
import FileService, { FileParams } from '../services/FileService';
import FileHelper from '../helpers/fileHelper';
import { timeToYearDayTime } from '../helpers/timestamp';
import BaseFile from '../entity/file/BaseFile';
import { CompanyFile } from '../entity/file/CompanyFile';
import StatisticsService, { ContractedProductsAnalysis } from '../services/StatisticsService';
import type { ExpressRequest } from '../types';
import { ListParams } from './ListParams';
import { Body, Tags, Controller, Post, Route, Put, Get, Security, Response, Delete, Request } from 'tsoa';

@Route('company')
@Tags('Company')
export class CompanyController extends Controller {
  private async validateCompanyParams(req: ExpressRequest): Promise<void> {
    await validate(
      [
        body('name').notEmpty().trim(),
        body('comments').trim(),
        body('phoneNumber').optional({ checkFalsy: true }).isMobilePhone('any').trim(),
        body('addressStreet').notEmpty().trim(),
        body('addressPostalCode').notEmpty().trim(),
        body('addressCity').notEmpty().trim(),
        body('addressCountry').trim(),
        body('invoiceAddressStreet').trim(),
        body('invoiceAddressPostalCode').trim(),
        body('invoiceAddressCity').trim(),
        body('invoiceAddressCountry').trim(),
        body('email').optional({ checkFalsy: true }).trim().isEmail(),
        body('vatNumber')
          .optional({ checkFalsy: true })
          .customSanitizer((value: string) => value.replace(/\s/g, '').toUpperCase())
          .isVAT('NL'),
        body('status').optional().isIn(Object.values(CompanyStatus)),
        body('endDate').optional({ checkFalsy: true }).isDate(),
      ],
      req,
    );
  }

  private async validateContactLogParams(req: ExpressRequest): Promise<void> {
    await validate(
      [
        body('contactDate')
          .isDate({ format: 'YYYY-MM-DD', strictMode: true, delimiters: ['-'] })
          .bail()
          .custom((value: string) => value <= timeToYearDayTime(new Date()))
          .withMessage('Contact date cannot be in the future'),
        body('notes').trim().notEmpty(),
      ],
      req,
    );
  }

  /**
   * getAllCompanies() - retrieve multiple companies
   * @param lp List parameters to sort and filter the list
   */
  @Post('table')
  @Security('local', ['FINANCIAL', 'GENERAL', 'ADMIN', 'AUDIT'])
  @Response<WrappedApiError>(401)
  public async getAllCompanies(@Body() lp: ListParams): Promise<CompanyListResponse> {
    return new CompanyService().getAllCompanies(lp);
  }

  /**
   * getCompanySummaries() - retrieve a list of all companies
   * as compact as possible. Used for display of references and options
   */
  @Get('compact')
  @Security('local', ['SIGNEE', 'FINANCIAL', 'GENERAL', 'ADMIN', 'AUDIT'])
  @Response<WrappedApiError>(401)
  public async getCompanySummaries(): Promise<CompanySummary[]> {
    return new CompanyService().getCompanySummaries();
  }

  /**
   * getAllCompaniesExtensive() - retrieve multiple contracts
   * @param lp List parameters to sort and filter the list
   */
  @Post('extensive')
  @Security('local', ['SIGNEE', 'FINANCIAL', 'GENERAL', 'ADMIN', 'AUDIT'])
  @Response<WrappedApiError>(401)
  public async getAllContractsExtensive(@Body() lp: ListParams): Promise<ETCompanyListResponse> {
    return new CompanyService().getAllCompaniesExtensive(lp);
  }

  /**
   * getCompany() - retrieve single company
   * @param id ID of company to retrieve
   */
  @Get('{id}')
  @Security('local', ['FINANCIAL', 'GENERAL', 'ADMIN', 'AUDIT'])
  @Response<WrappedApiError>(401)
  public async getCompany(id: number): Promise<Company> {
    return new CompanyService().getCompany(id);
  }

  /**
   * createCompany() - create company
   * @param params Parameters to create company with
   * @param req Express.js request object
   */
  @Post()
  @Security('local', ['ADMIN'])
  @Response<WrappedApiError>(401)
  public async createCompany(@Body() params: CompanyParams, @Request() req: ExpressRequest): Promise<Company> {
    await this.validateCompanyParams(req);
    return new CompanyService().createCompany(params);
  }

  /**
   * updateCompany() - update company
   * @param id ID of company to update
   * @param params Update subset of parameter of company
   * @param req Express.js request object
   */
  @Put('{id}')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async updateCompany(
    id: number,
    @Body() params: Partial<CompanyParams>,
    @Request() req: ExpressRequest,
  ): Promise<Company> {
    await this.validateCompanyParams(req);
    return new CompanyService({ actor: req.user as User }).updateCompany(id, params);
  }

  /**
   * Delete company
   * @param id ID of the company to delete
   */
  @Delete('{id}')
  @Security('local', ['ADMIN'])
  @Response<WrappedApiError>(401)
  public async deleteCompany(id: number): Promise<void> {
    return new CompanyService().deleteCompany(id);
  }

  /**
   * Upload a logo for a company
   * @param req Express.js request object
   * @param id ID of the user
   */
  @Put('{id}/logo')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async uploadCompanyLogo(@Request() req: ExpressRequest, id: number) {
    await FileService.uploadCompanyLogo(req, id);
  }

  /**
   * Delete a logo for a company
   * @param id Id of the company
   */
  @Delete('{id}/logo')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async deleteCompanyLogo(id: number): Promise<Company> {
    return new CompanyService().deleteCompanyLogo(id);
  }

  /**
   * getUnresolvedInvoices() - retrieve unresolved invoices from company
   * @param id ID of company to retrieve unresolved invoices for
   */
  @Get('{id}/invoices')
  @Security('local', ['FINANCIAL', 'GENERAL', 'ADMIN', 'AUDIT'])
  @Response<WrappedApiError>(401)
  public async getUnresolvedInvoices(id: number): Promise<Invoice[]> {
    return new InvoiceService().getOpenInvoicesByCompany(id);
  }

  /**
   * getContacts() - retrieve contacts from company
   * @param id ID of company to retrieve unresolved invoices for
   */
  @Get('{id}/contacts')
  @Security('local', ['GENERAL', 'ADMIN', 'AUDIT'])
  @Response<WrappedApiError>(401)
  public async getContacts(id: number): Promise<Contact[]> {
    return new CompanyService().getContacts(id);
  }

  @Get('{id}/statistics')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async getCompanyStatistics(id: number): Promise<ContractedProductsAnalysis> {
    return new StatisticsService().getCompanyStatistics(id);
  }

  /**
   * Upload a file to a company
   * @param id Id of the company
   * @param req Express.js request object
   */
  @Post('{id}/file/upload')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async uploadCompanyFile(id: number, @Request() req: ExpressRequest): Promise<CompanyFile> {
    return (await new FileService(CompanyFile, { actor: req.user as User }).uploadFile(req, id)) as CompanyFile;
  }

  /**
   * Get a saved file from a company
   * @param id ID of the company
   * @param fileId ID of the file
   * @return The requested file as download
   */
  @Get('{id}/file/{fileId}')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async getCompanyFile(id: number, fileId: number): Promise<Readable> {
    const file = <CompanyFile>await new FileService(CompanyFile).getFile(id, fileId);

    return FileHelper.putFileInResponse(this, file);
  }

  /**
   * Change the attributes of a file
   * @param id ID of the company
   * @param fileId ID of the file
   * @param params Update subset of the parameters of the file
   * @param req Express.js request object
   */
  @Put('{id}/file/{fileId}')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async updateCompanyFile(
    id: number,
    fileId: number,
    @Body() params: Partial<FileParams>,
    @Request() req: ExpressRequest,
  ): Promise<BaseFile> {
    await validateFileParams(req);
    return new FileService(CompanyFile).updateFile(id, fileId, params);
  }

  /**
   * Delete a file from the system
   * @param id ID of the company
   * @param fileId ID of the file
   */
  @Delete('{id}/file/{fileId}')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async deleteCompanyFile(id: number, fileId: number): Promise<void> {
    return new FileService(CompanyFile).deleteFile(id, fileId, true);
  }

  /**
   * Add a activity comment to this company
   * @param id ID of the company
   * @param params Parameters to create this comment with
   * @param req Express.js request object
   */
  @Post('{id}/comment')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async addCompanyComment(
    id: number,
    @Body() params: ActivityParams,
    @Request() req: ExpressRequest,
  ): Promise<BaseActivity> {
    await validateCommentParams(req);
    const p: FullActivityParams = {
      descriptionDutch: params.description,
      descriptionEnglish: params.description,
      entityId: id,
      type: ActivityType.COMMENT,
    };
    return new ActivityService(new CompanyActivity(), { actor: req.user as User }).createActivity(CompanyActivity, p);
  }

  /**
   * @param id ID of the company
   * @param activityId ID of the comment activity
   * @param params Update subset of parameter of comment activity
   * @param req Express.js request object
   */
  @Put('{id}/activity/{activityId}')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async updateCompanyActivity(
    id: number,
    activityId: number,
    @Body() params: Partial<ActivityParams>,
    @Request() req: ExpressRequest,
  ): Promise<BaseActivity> {
    await validateActivityParams(req);
    const p: Partial<FullActivityParams> = {
      descriptionDutch: params.description,
      descriptionEnglish: params.description,
    };
    return new ActivityService(new CompanyActivity()).updateActivity(id, activityId, p);
  }

  /**
   * @param id ID of the company
   * @param activityId ID of the comment activity
   */
  @Delete('{id}/activity/{activityId}')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async deleteCompanyActivity(id: number, activityId: number): Promise<void> {
    return new ActivityService(new CompanyActivity()).deleteActivity(id, activityId);
  }

  /**
   * getContactLog() - retrieve the contact log of a company, most recent contact first
   * @param id ID of the company
   */
  @Get('{id}/contact-log')
  @Security('local', ['GENERAL', 'ADMIN', 'AUDIT'])
  @Response<WrappedApiError>(401)
  public async getContactLog(id: number): Promise<ContactLogEntry[]> {
    return new ContactLogService().getEntries(id);
  }

  /**
   * Add an entry to the contact log of a company
   * @param id ID of the company
   * @param params Parameters to create this entry with
   * @param req Express.js request object
   */
  @Post('{id}/contact-log')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  public async addContactLogEntry(
    id: number,
    @Body() params: ContactLogParams,
    @Request() req: ExpressRequest,
  ): Promise<ContactLogEntry> {
    await this.validateContactLogParams(req);
    return new ContactLogService().createEntry(id, params, req.user as User);
  }

  /**
   * Change an entry in the contact log. Only the author and admins can do this.
   * @param id ID of the company
   * @param entryId ID of the contact log entry
   * @param params All parameters of the entry. The contact person is removed if it is left out
   * @param req Express.js request object
   */
  @Put('{id}/contact-log/{entryId}')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  @Response<WrappedApiError>(403)
  public async updateContactLogEntry(
    id: number,
    entryId: number,
    @Body() params: ContactLogParams,
    @Request() req: ExpressRequest,
  ): Promise<ContactLogEntry> {
    await this.validateContactLogParams(req);
    return new ContactLogService().updateEntry(id, entryId, params, req.user as User);
  }

  /**
   * Delete an entry from the contact log. Only the author and admins can do this.
   * @param id ID of the company
   * @param entryId ID of the contact log entry
   * @param req Express.js request object
   */
  @Delete('{id}/contact-log/{entryId}')
  @Security('local', ['GENERAL', 'ADMIN'])
  @Response<WrappedApiError>(401)
  @Response<WrappedApiError>(403)
  public async deleteContactLogEntry(id: number, entryId: number, @Request() req: ExpressRequest): Promise<void> {
    return new ContactLogService().deleteEntry(id, entryId, req.user as User);
  }
}
