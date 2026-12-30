export type DRFPage<T> = {
    count: number;
    page_size: number;
    next: string | null;
    previous: string | null;
    results: T[];
};

export function pageCount(data?: DRFPage<unknown>) {
    return data ? Math.max(1, Math.ceil(data.count / data.page_size)) : 1;
}
