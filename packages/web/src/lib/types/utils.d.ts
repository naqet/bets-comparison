import type { Category } from "$lib/server/db/schema/schema";
import type {
  loadBudgets,
  loadCategoriesSummary,
  loadSummaries,
  loadTransactions,
} from "$lib/server/db/utils";

export type StructuredSubcategory = Omit<Category, "categoryId" | "createdAt">;

export type StructuredCategories = Category & {
  subcategories: StructuredSubcategory[];
};

export type SelectCategory = Category & {
  disabled: boolean;
};

export type TransactionListItem = Awaited<
  ReturnType<typeof loadTransactions>
>[number];

export type BudgetEntry = Awaited<ReturnType<typeof loadBudgets>>[number];
export type SummaryEntry = Awaited<ReturnType<typeof loadSummaries>>[number];
export type CategorySummaryEntry = Awaited<
  ReturnType<typeof loadCategoriesSummary>
>[number];
