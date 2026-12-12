import { combineReducers } from 'redux';
import {
  Company,
  Contact,
  Contract,
  Invoice,
  Product,
  ProductCategory,
  ProductInstance,
  User,
  ValueAddedTax,
} from '../../clients/server.generated';
import createSingleReducer from './singleReducer';
import { SingleEntities } from './single';

export const singleEntitiesReducer = combineReducers({
  [SingleEntities.Product]: createSingleReducer<SingleEntities.Product, Product>(SingleEntities.Product),
  [SingleEntities.ProductCategory]: createSingleReducer<SingleEntities.ProductCategory, ProductCategory>(
    SingleEntities.ProductCategory,
  ),
  [SingleEntities.ValueAddedTax]: createSingleReducer<SingleEntities.ValueAddedTax, ValueAddedTax>(
    SingleEntities.ValueAddedTax,
  ),
  [SingleEntities.ProductInstance]: createSingleReducer<SingleEntities.ProductInstance, ProductInstance>(
    SingleEntities.ProductInstance,
  ),
  [SingleEntities.Contact]: createSingleReducer<SingleEntities.Contact, Contact>(SingleEntities.Contact),
  [SingleEntities.Company]: createSingleReducer<SingleEntities.Company, Company>(SingleEntities.Company),
  [SingleEntities.Contract]: createSingleReducer<SingleEntities.Contract, Contract>(SingleEntities.Contract),
  [SingleEntities.Invoice]: createSingleReducer<SingleEntities.Invoice, Invoice>(SingleEntities.Invoice),
  [SingleEntities.User]: createSingleReducer<SingleEntities.User, User>(SingleEntities.User),
});
