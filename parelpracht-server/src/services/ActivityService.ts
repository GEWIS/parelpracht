/* eslint-disable */
// TODO this file needs to be refactored with generics to be linted properly
import { Repository } from 'typeorm';
import BaseActivity from '../entity/activity/BaseActivity';
import { ContractActivity } from '../entity/activity/ContractActivity';
import { InvoiceActivity } from '../entity/activity/InvoiceActivity';
import { ProductInstanceActivity } from '../entity/activity/ProductInstanceActivity';
import { ApiError, HTTPStatus } from '../helpers/error';
import { User } from '../entity/User';
import { Contract } from '../entity/Contract';
import { ProductInstance } from '../entity/ProductInstance';
import { ActivityType } from '../entity/enums/ActivityType';
import { ContractStatus } from '../entity/enums/ContractStatus';
import { InvoiceStatus } from '../entity/enums/InvoiceStatus';
import { ProductInstanceStatus } from '../entity/enums/ProductActivityStatus';
import { sendInvoiceEmails } from '../helpers/mailBuilder';
import { appendProductActivityDescription, createAddProductActivityDescription } from '../helpers/activity';
import { Language } from '../entity/enums/Language';
import AppDataSource from '../database';
import { Roles } from '../entity/enums/Roles';
import ContractService from './ContractService';
import ProductInstanceService from './ProductInstanceService';

export interface ActivityParams {
  description: string;
}

export interface FullActivityParams {
  entityId: number;
  type: ActivityType;
  subType?: any;
  descriptionEnglish: string;
  descriptionDutch: string;
}

export interface ContractStatusParams extends ActivityParams {
  subType: ContractStatus;
}

export interface InvoiceStatusParams extends ActivityParams {
  subType: InvoiceStatus;
}

export interface ProductInstanceStatusParams extends ActivityParams {
  subType: ProductInstanceStatus;
}

export default class ActivityService<T extends BaseActivity> {
  repo: Repository<BaseActivity>;

  /** Child class of BaseActivity */
  EntityActivity: T;

  /** Represents the logged in user, performing an operation */
  actor?: User;

  constructor(EntityActivity: T, options?: { actor?: User }) {
    this.EntityActivity = EntityActivity;
    this.repo = AppDataSource.getRepository(EntityActivity.constructor.name);
    this.actor = options?.actor;
  }

  /**
   * Validate the activity object: does it belong to the requested entity and is it not null
   * @param activity Activity object
   * @param entityId ID of an entity (e.g. contract, invoice, company, etc)
   */
  validateActivity(activity: T, entityId: number): any {
    if (activity === undefined) {
      throw new ApiError(HTTPStatus.NotFound, 'Activity not found');
    }

    if (activity?.getRelatedEntityId() !== entityId)
      throw new ApiError(HTTPStatus.BadRequest, 'Activity does not belong to the related entity');

    return activity;
  }

  async getActivity(id: number, relations: string[] = []): Promise<T> {
    const activity = await this.repo.findOne({ where: { id }, relations });
    if (activity == null) {
      throw new ApiError(HTTPStatus.NotFound, `An activity with ID ${id} cannot be found`);
    }
    return activity as T;
  }

  /**
   * Get an array of Status-enums belonging to the given entity
   * @param entity Object containing the Many-To-One column to search on, e.g. { contractId: 1 }
   */
  async getStatuses(entity: object): Promise<Array<any>> {
    // @ts-ignore
    const activities = await this.repo.find({
      select: ['subType'] as any,
      where: {
        ...entity,
        type: ActivityType.STATUS,
      },
    });

    // @ts-ignore
    return activities.map((activity) => activity.subType);
  }

  private getLastStatus(activities: BaseActivity[]): any {
    const [last] = activities
      .filter((a) => a.type === ActivityType.STATUS)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);
    // @ts-ignore
    return last?.subType;
  }

  private canEndContract(contract: Contract): { cancelled: boolean; finished: boolean } {
    const statuses: ProductInstanceStatus[] = contract.products.map((p) => this.getLastStatus(p.activities));

    return {
      cancelled: statuses.every((s) => s === ProductInstanceStatus.CANCELLED),
      finished: statuses.every((s) => s === ProductInstanceStatus.DELIVERED || s === ProductInstanceStatus.CANCELLED),
    };
  }

  /**
   * Check whether all products that are not cancelled are on an invoice that is paid or irrecoverable.
   */
  private isContractSettled(contract: Contract): boolean {
    return contract.products
      .filter((p) => this.getLastStatus(p.activities) !== ProductInstanceStatus.CANCELLED)
      .every(
        (p) =>
          p.invoice != null &&
          [InvoiceStatus.PAID, InvoiceStatus.IRRECOVERABLE].includes(this.getLastStatus(p.invoice.activities)),
      );
  }

  /**
   * Cancel a contract if all its products are cancelled. Finish a confirmed contract if all its
   * products are delivered or cancelled, and the delivered products have been paid.
   * @param contractId ID of the contract
   */
  async endContractIfPossible(contractId: number): Promise<boolean> {
    return AppDataSource.transaction(async (manager) => {
      const lockedContract = await manager.findOne(Contract, {
        where: { id: contractId },
        lock: { mode: 'pessimistic_write' },
      });
      if (lockedContract == null) return false;

      const contract = await manager.findOneOrFail(Contract, {
        where: { id: contractId },
        relations: ['activities', 'products', 'products.activities', 'products.invoice', 'products.invoice.activities'],
      });
      if (contract.products.length === 0) return false;

      const statuses = contract.activities.filter((a) => a.type === ActivityType.STATUS).map((a) => a.subType);
      if (statuses.includes(ContractStatus.FINISHED) || statuses.includes(ContractStatus.CANCELLED)) return false;

      const canEndContract = this.canEndContract(contract);

      let subType: ContractStatus;
      if (canEndContract.cancelled) {
        subType = ContractStatus.CANCELLED;
      } else if (
        canEndContract.finished &&
        statuses.includes(ContractStatus.CONFIRMED) &&
        this.isContractSettled(contract)
      ) {
        subType = ContractStatus.FINISHED;
      } else {
        return false;
      }

      await manager.save(
        manager.create(ContractActivity, {
          contractId,
          type: ActivityType.STATUS,
          subType,
          descriptionDutch: '',
          descriptionEnglish: '',
          // Scheduled jobs and the database validator have no actor
          createdBy: { id: this.actor?.id ?? contract.createdById },
        }),
      );
      lockedContract.updatedAt = new Date();
      await manager.save(lockedContract);
      return true;
    });
  }

  /**
   * End the contracts affected by a new status, if possible
   */
  private async endRelatedContracts(activity: BaseActivity): Promise<void> {
    if (activity.type !== ActivityType.STATUS) return;

    let contractIds: number[] = [];
    if (activity instanceof ProductInstanceActivity) {
      contractIds = [(await new ProductInstanceService().getProduct(activity.productInstanceId)).contractId];
    } else if (activity instanceof ContractActivity && activity.subType === ContractStatus.CONFIRMED) {
      contractIds = [activity.contractId];
    } else if (
      activity instanceof InvoiceActivity &&
      (activity.subType === InvoiceStatus.PAID || activity.subType === InvoiceStatus.IRRECOVERABLE)
    ) {
      const products = await AppDataSource.getRepository(ProductInstance).findBy({ invoiceId: activity.invoiceId });
      contractIds = products.map((p) => p.contractId);
    }

    for (const contractId of new Set(contractIds)) {
      await this.endContractIfPossible(contractId);
    }
  }

  /**
   * Validate the status of the new activity
   * @param act Activity to be created
   * @param statusParam Simple object with an entity ID and a value, used to query the data
   */
  private async validateNewStatus(act: BaseActivity, statusParam: object): Promise<void> {
    if (act.type !== ActivityType.STATUS) return;
    let activity;
    let statuses;

    switch (act.constructor.name) {
      case 'ContractActivity':
        activity = <ContractActivity>act;

        const contract = await new ContractService().getContract(activity.contractId);

        const canEndContract = this.canEndContract(contract);

        statuses = await this.getStatuses({ contractId: activity.contractId });

        if (!canEndContract.cancelled && activity.subType === ContractStatus.CANCELLED) {
          throw new ApiError(HTTPStatus.BadRequest, 'Cannot cancel contract, because not all products are cancelled');
        }
        if (canEndContract.cancelled && activity.subType === ContractStatus.FINISHED) {
          throw new ApiError(
            HTTPStatus.BadRequest,
            'Cannot finish contract, because all products are cancelled. Cancel the contract instead',
          );
        }
        if (!canEndContract.finished && activity.subType === ContractStatus.FINISHED) {
          throw new ApiError(
            HTTPStatus.BadRequest,
            'Cannot finish contract, because not all products are either finished or cancelled',
          );
        }
        if (statuses.includes(ContractStatus.FINISHED) || statuses.includes(ContractStatus.CANCELLED)) {
          throw new ApiError(
            HTTPStatus.BadRequest,
            'Cannot change the status of this contract, because the contract is already finished or cancelled',
          );
        }
        if (
          statuses.includes(ContractStatus.CONFIRMED) &&
          activity.subType !== ContractStatus.FINISHED &&
          activity.subType !== ContractStatus.CANCELLED
        ) {
          throw new ApiError(HTTPStatus.BadRequest, 'Contract is already confirmed by both parties');
        }
        if (statuses.includes(ContractStatus.SENT) && activity.subType === ContractStatus.PROPOSED) {
          throw new ApiError(HTTPStatus.BadRequest, 'Contract is already sent');
        }

        break;
      case 'InvoiceActivity':
        activity = <InvoiceActivity>act;
        if (activity.subType === InvoiceStatus.SENT) {
          sendInvoiceEmails(activity.invoiceId).then(() => {});
        }

        statuses = await this.getStatuses({ invoiceId: activity.invoiceId });
        if (
          statuses.includes(InvoiceStatus.CANCELLED) ||
          statuses.includes(InvoiceStatus.PAID) ||
          statuses.includes(InvoiceStatus.IRRECOVERABLE)
        ) {
          throw new ApiError(
            HTTPStatus.BadRequest,
            'Cannot change the status of this invoice, because it is already paid, cancelled or irrecoverable.',
          );
        }
        if (activity.subType === InvoiceStatus.PROPOSED && statuses.includes(InvoiceStatus.SENT)) {
          throw new ApiError(
            HTTPStatus.BadRequest,
            'Cannot change the status of this invoice to "Proposed", because it is already sent.',
          );
        }
        if (
          (activity.subType === InvoiceStatus.PAID || activity.subType === InvoiceStatus.IRRECOVERABLE) &&
          (!this.actor || !this.actor.hasRole([Roles.ADMIN, Roles.FINANCIAL]))
        ) {
          throw new ApiError(
            HTTPStatus.Unauthorized,
            "You don't have permission to do this. Only financials can mark an invoice paid or irrecoverable.",
          );
        }

        break;
      case 'ProductInstanceActivity':
        activity = <ProductInstanceActivity>act;

        break;
      default:
        return;
    }

    // If the activity is a status, verify that it's unique for this entity
    if ((await this.getStatuses(statusParam)).includes(activity.subType)) {
      throw new ApiError(HTTPStatus.BadRequest, `Given entity already has or had status ${activity.subType}`);
    }
  }

  // private activityFactory(newable: new() => T): T {
  //   return new newable();
  // }
  // async activityFactory(C: { new(): T }): T {
  //   return new C();
  // }

  /**
   * Create an activity object with a lot of validation
   * @param C
   * @param params Parameters to create an activity with
   */

  async createActivity(C: { new (): T }, params: FullActivityParams): Promise<T> {
    // @ts-ignore
    let activity = new C();
    activity.setRelatedEntityId(params.entityId);
    activity.descriptionDutch = params.descriptionDutch;
    activity.descriptionEnglish = params.descriptionEnglish;
    activity.type = params.type;
    activity.createdBy = this.actor!;
    activity.setSubType(params.subType);

    let statusParam = {};

    switch (activity.constructor.name) {
      case 'ContractActivity':
        statusParam = { contractId: params.entityId };
        break;
      case 'InvoiceActivity':
        statusParam = { invoiceId: params.entityId };
        break;
      case 'ProductInstanceActivity':
        statusParam = { productInstanceId: params.entityId };
        break;
      default:
        break;
    }

    await this.validateNewStatus(activity, statusParam);

    // Save the activity to the database
    activity = await this.repo.save(activity);

    let ac;
    switch (activity.constructor.name) {
      case 'CompanyActivity':
        ac = await this.getActivity(activity.id, ['company']);
        break;
      case 'ProductActivity':
        ac = await this.getActivity(activity.id, ['product']);
        break;
      case 'ContractActivity':
        ac = await this.getActivity(activity.id, ['contract']);
        break;
      case 'InvoiceActivity':
        ac = await this.getActivity(activity.id, ['invoice']);
        break;
      case 'ProductInstanceActivity':
        ac = await this.getActivity(activity.id, ['productInstance', 'productInstance.contract']);
        break;
      default:
        throw new TypeError(`Type ${activity.constructor.name} is not a valid entity activity`);
    }

    await ac.getRelatedEntity().setUpdatedAtToNow();

    await this.endRelatedContracts(activity);

    return activity;
  }

  /**
   * Add a product to the activities of this contract, either
   * by creating a new activity or updating the most recent one.
   * @param productName Name of the product
   * @param contractId ID of the contract
   */
  async createProductActivity(productName: string, contractId: number) {
    if (this.repo.target !== 'ContractActivity') {
      throw new Error('Can only create a ProductActivity for contracts');
    }

    const previousActivity = await this.repo.findOne({
      where: {
        contractId,
        createdById: this.actor?.id,
      } as any,
      order: {
        updatedAt: 'DESC',
      },
    });

    // When there exists a previous activity...
    if (
      previousActivity != null &&
      // And this activity is a PRODUCT activity...
      previousActivity.type === ActivityType.ADDPRODUCT &&
      // And this activity has been updated no more than 5 minutes ago...
      previousActivity.updatedAt > new Date(Date.now() - 1000 * 60 * 5)
    ) {
      // Update this activity with an updated description
      await this.updateActivity(contractId, previousActivity.id, {
        descriptionDutch: appendProductActivityDescription(
          [productName],
          previousActivity.descriptionDutch,
          Language.DUTCH,
        ),
        descriptionEnglish: appendProductActivityDescription(
          [productName],
          previousActivity.descriptionEnglish,
          Language.ENGLISH,
        ),
      });
    } else {
      // Add a new Product activity
      // @ts-ignore
      await this.createActivity(ContractActivity, {
        descriptionDutch: createAddProductActivityDescription([productName], Language.DUTCH),
        descriptionEnglish: createAddProductActivityDescription([productName], Language.ENGLISH),
        entityId: contractId,
        type: ActivityType.ADDPRODUCT,
      });
    }
  }

  /**
   * Update an activity object
   * @param entityId ID of the related entity
   * @param activityId ID of the activity
   * @param params Subset of update parameters
   */
  async updateActivity(entityId: number, activityId: number, params: Partial<FullActivityParams>): Promise<T> {
    let activity = (await this.repo.findOneBy({ id: activityId })) as T;
    if (activity == null) throw new ApiError(HTTPStatus.NotFound);
    activity = this.validateActivity(activity, entityId);
    const p = {
      descriptionDutch: params.descriptionDutch,
      descriptionEnglish: params.descriptionEnglish,
    };

    await this.repo.update(activity.id, p);
    activity = (await this.repo.findOneBy({ id: activityId })) as T;
    return activity;
  }

  /**
   * Delete an activity object
   * @param entityId ID of the related entity
   * @param activityId ID of the activity
   */
  async deleteActivity(entityId: number, activityId: number): Promise<void> {
    if (this.repo.target === 'InvoiceActivity') {
      throw new ApiError(HTTPStatus.BadRequest, 'Cannot delete activities from invoices');
    }

    let activity = (await this.repo.findOneBy({ id: activityId })) as T;
    if (activity == null) throw new ApiError(HTTPStatus.NotFound);
    activity = this.validateActivity(activity, entityId);

    if (activity === undefined) {
      return;
    }
    // @ts-ignore
    if (
      activity.type === ActivityType.STATUS &&
      // @ts-ignore
      (activity.subType === ContractStatus.CREATED ||
        // @ts-ignore
        activity.subType === InvoiceStatus.CREATED ||
        // @ts-ignore
        activity.subType === ProductInstanceStatus.NOTDELIVERED)
    ) {
      throw new ApiError(HTTPStatus.BadRequest, 'Cannot delete the initial (created) status of an entity');
    }

    await this.repo.delete(activity.id);

    if (activity instanceof ProductInstanceActivity) {
      await this.endRelatedContracts(activity);
    }
  }
}
