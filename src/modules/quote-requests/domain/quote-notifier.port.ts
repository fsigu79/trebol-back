import type { QuoteRequest } from './quote-request.js';

/** Tells the team about a new request (by email). Never throws: a failed notice doesn't fail the submit. */
export interface QuoteNotifier {
  notifyNew(request: QuoteRequest): Promise<void>;
}

export const QUOTE_NOTIFIER = Symbol('QUOTE_NOTIFIER');
