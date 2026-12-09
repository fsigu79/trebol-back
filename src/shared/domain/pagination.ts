export interface PageQuery {
  page: number;
  limit: number;
  search?: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
