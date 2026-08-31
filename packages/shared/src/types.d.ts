import type { Platform, TrendWindow } from './constants';
/** 抓取适配器产出的原始商品（入库前） */
export interface RawProduct {
    sourceId: string;
    platform: Platform;
    externalId: string;
    title: string;
    url: string;
    imageUrl: string;
    price: number | null;
    currency: string | null;
    country: string;
    category: string;
    rank: number;
    growthPct: number | null;
    window: TrendWindow;
    metrics: Record<string, number | string>;
}
export interface ProductListItem {
    id: number;
    slug: string;
    platform: Platform;
    title: string;
    imageUrl: string;
    price: number | null;
    currency: string | null;
    country: string;
    category: string;
    score: number;
    rank: number | null;
    growthPct: number | null;
    pinned: boolean;
    firstSeenAt: string;
    lastSeenAt: string;
    isNew: boolean;
}
export interface SnapshotPoint {
    capturedAt: string;
    rank: number;
    growthPct: number | null;
    score: number;
}
export interface ProductDetail extends ProductListItem {
    url: string;
    metrics: Record<string, number | string>;
    snapshots: SnapshotPoint[];
    related: ProductListItem[];
}
export interface Paginated<T> {
    items: T[];
    total: number;
    page: number;
    pageSize: number;
    lastSyncAt: string | null;
}
export interface SiteInfo {
    siteName: string;
    domain: string;
    timezone: string;
    languages: string[];
}
