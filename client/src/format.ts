import type { Item } from './api';

const TICKS_PAR_MINUTE = 600_000_000;

export function duree(ticks?: number): string {
    if (!ticks) return '';
    const minutes = Math.round(ticks / TICKS_PAR_MINUTE);
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (!h) return `${m} min`;
    return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

export function episode(item: Item): string | null {
    if (item.Type !== 'Episode') return null;
    const s = item.ParentIndexNumber;
    const e = item.IndexNumber;
    if (s == null || e == null) return item.Name;
    return `S${s} · É${e}`;
}

export function titre(item: Item): string {
    return item.Type === 'Episode' && item.SeriesName ? item.SeriesName : item.Name;
}

export function sousTitre(item: Item): string {
    const ep = episode(item);
    if (ep) return `${ep} · ${item.Name}`;
    return [item.ProductionYear, duree(item.RunTimeTicks)].filter(Boolean).join(' · ');
}

export function pourcentageVu(item: Item): number {
    const pct = item.UserData?.PlayedPercentage;
    if (pct) return pct;
    const pos = item.UserData?.PlaybackPositionTicks;
    return pos && item.RunTimeTicks ? (pos / item.RunTimeTicks) * 100 : 0;
}
