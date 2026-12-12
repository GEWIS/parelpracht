import { combineReducers } from 'redux';
import {
  CategorySummary,
  CompanySummary,
  ContactSummary,
  ContractSummary,
  InvoiceSummary,
  ProductSummary,
  UserSummary,
  VATSummary,
} from '../../clients/server.generated';
import { SummaryCollections } from './summaries';
import createSummariesReducer from './summariesReducer';

export const summariesReducer = combineReducers({
  [SummaryCollections.Products]: createSummariesReducer<SummaryCollections.Products, ProductSummary>(
    SummaryCollections.Products,
  ),
  [SummaryCollections.Contacts]: createSummariesReducer<SummaryCollections.Contacts, ContactSummary>(
    SummaryCollections.Contacts,
  ),
  [SummaryCollections.Companies]: createSummariesReducer<SummaryCollections.Companies, CompanySummary>(
    SummaryCollections.Companies,
  ),
  [SummaryCollections.ProductCategories]: createSummariesReducer<SummaryCollections.ProductCategories, CategorySummary>(
    SummaryCollections.ProductCategories,
  ),
  [SummaryCollections.ValueAddedTax]: createSummariesReducer<SummaryCollections.ValueAddedTax, VATSummary>(
    SummaryCollections.ValueAddedTax,
  ),
  [SummaryCollections.Contracts]: createSummariesReducer<SummaryCollections.Contracts, ContractSummary>(
    SummaryCollections.Contracts,
  ),
  [SummaryCollections.Invoices]: createSummariesReducer<SummaryCollections.Invoices, InvoiceSummary>(
    SummaryCollections.Invoices,
  ),
  [SummaryCollections.Users]: createSummariesReducer<SummaryCollections.Users, UserSummary>(SummaryCollections.Users),
});
