import { combineReducers } from 'redux';
import {
  Company,
  Product,
  Contract,
  Contact,
  Invoice,
  User,
  ProductCategory,
  ETCompany,
  ValueAddedTax,
} from '../../clients/server.generated';
import createTableReducer from './tableReducer';
import { Tables } from './tables';

export const tablesReducer = combineReducers({
  [Tables.Products]: createTableReducer<Tables.Products, Product>(Tables.Products),
  [Tables.Contacts]: createTableReducer<Tables.Contacts, Contact>(Tables.Contacts),
  [Tables.ProductCategories]: createTableReducer<Tables.ProductCategories, ProductCategory>(Tables.ProductCategories),
  [Tables.ValueAddedTax]: createTableReducer<Tables.ValueAddedTax, ValueAddedTax>(Tables.ValueAddedTax),
  [Tables.Companies]: createTableReducer<Tables.Companies, Company>(Tables.Companies),
  [Tables.Contracts]: createTableReducer<Tables.Contracts, Contract>(Tables.Contracts),
  [Tables.ETCompanies]: createTableReducer<Tables.ETCompanies, ETCompany>(Tables.ETCompanies),
  [Tables.Invoices]: createTableReducer<Tables.Invoices, Invoice>(Tables.Invoices),
  [Tables.Users]: createTableReducer<Tables.Users, User>(Tables.Users),
});
