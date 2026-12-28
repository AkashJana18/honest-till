import { encodeQuote } from "../chain/quote";
import type { Quote } from "../chain/till";

const page = (path: string) => `${location.origin}${location.pathname}#/${path}`;

export const payLink = (tillId: string, quote: Quote) =>
  page(`pay/${tillId}?${encodeQuote(quote)}`);
export const cashierLink = (tillId: string) => page(`cashier/${tillId}`);
export const hireLink = (tillId: string, cashier: string) =>
  page(`owner/${tillId}?hire=${cashier}`);
