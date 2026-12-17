export type SortOrder = "asc" | "desc";

export type Nullable<T> = T | null;

export interface PaginationParams {
	page?: number;
	limit?: number;
}

export interface PaginatedResult<T> {
	data: T[];
	total: number;
	page: number;
	limit: number;
	totalPages: number;
}

export type ActionResult<T = void> =
	| { success: true; data: T }
	| { success: false; error: string };
