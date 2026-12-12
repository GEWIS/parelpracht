import { Action } from 'redux';
import { SummaryCollections } from './summaries';

export enum SummariesActionType {
  Fetch = 'Summaries/Fetch',
  Set = 'Summaries/Set',
  Add = 'Summaries/Add',
  Update = 'Summaries/Update',
  Delete = 'Summaries/Delete',
}

type SummariesAction<_A, _S> = Action<string>;

export type SummariesFetchAction<S> = SummariesAction<SummariesActionType.Fetch, S>;
export type SummariesSetAction<S, R> = SummariesAction<SummariesActionType.Set, S> & {
  data: R[];
};

export type SummariesAddAction<S, R> = SummariesAction<SummariesActionType.Add, S> & {
  data: R;
};
export type SummariesUpdateAction<S, R> = SummariesAction<SummariesActionType.Update, S> & {
  data: R;
};
export type SummariesDeleteAction<S> = SummariesAction<SummariesActionType.Delete, S> & {
  id: number;
};

export type SummariesActions<S extends SummaryCollections, R> =
  | SummariesFetchAction<S>
  | SummariesSetAction<S, R>
  | SummariesUpdateAction<S, R>;

export const summariesActionPattern = <S extends SummaryCollections>(
  summaries: S,
  action: SummariesActionType,
): string => {
  return `${action}::${summaries}`;
};

/** Kinda disgusting */
export const summariesExtractAction = (
  joined: string,
): {
  type: SummariesActionType;
  summaries: SummaryCollections;
} => {
  const [type, summaries] = joined.split('::');
  return {
    type: type as SummariesActionType,
    summaries: summaries as SummaryCollections,
  };
};
