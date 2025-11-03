import type { Category } from "$lib/server/db/schema/schema";
import type { TransactionListItem } from "$lib/types/utils";
import { writable } from "svelte/store";

export const showAddTransactionModal = writable(false);
export const showCreateAccountModal = writable(false);
export const showCreateBudgetModal = writable(false);
export const editTransactionData = writable<TransactionListItem | null>(null);
export const mainCategoryData = writable<Partial<Category> | undefined>(
  undefined,
);
export const subCategoryData = writable<Partial<Category> | undefined>(
  undefined,
);
