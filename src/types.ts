/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Category = 'Food' | 'Transport' | 'Shopping' | 'Utilities' | 'Entertainment' | 'Health' | 'Other';
export type PaymentMethod = 'Cash' | 'Card' | 'Transfer' | 'Other';

export interface Expense {
  id?: string;
  _id?: string;
  date: string;
  description: string;
  category: Category;
  amount: number;
  paymentMethod: PaymentMethod;
}

export const CATEGORIES: Category[] = ['Food', 'Transport', 'Shopping', 'Utilities', 'Entertainment', 'Health', 'Other'];
export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Card', 'Transfer', 'Other'];
