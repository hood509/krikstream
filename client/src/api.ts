const BASE = '/api';
const CLIENT = 'KrikStream Web';
const VERSION = '0.1.0';

export interface Session {
    token: string;
    userId: string;
    userName: string;
}

export const ADMIN_URL: string = import.meta.env.VITE_ADMIN_URL ?? '/web/';

export interface Item {
    Id: string;
    Name: string;
    Type: string;
    CollectionType?: string;
    Overview?: string;
    ProductionYear?: number;
    RunTimeTicks?: number;
    SeriesName?: string;
    SeriesId?: string;
    SeriesPrimaryImageTag?: string;
    ParentIndexNumber?: number;
    IndexNumber?: number;
    ImageTags?: Record<string, string>;
    BackdropImageTags?: string[];
    ParentBackdropItemId?: string;
    ParentBackdropImageTags?: string[];
    UserData?: {
        PlayedPercentage?: number;
        PlaybackPositionTicks?: number;
    };
}

interface AuthResult {
    AccessToken: string;
    User: { Id: string; Name: string; Policy?: { IsAdministrator?: boolean } };
}

export class ApiError extends Error {
    constructor(public status: number, message: string) {
        super(message);
    }
}

function deviceId(): string {
    let id = localStorage.getItem('krikstream.device');
    if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem('krikstream.device', id);
    }
    return id;
}

function authHeader(token?: string): string {
    const champs = [
        `Client="${CLIENT}"`,
        `Device="${navigator.platform || 'Navigateur'}"`,
        `DeviceId="${deviceId()}"`,
        `Version="${VERSION}"`
    ];
    if (token) champs.push(`Token="${token}"`);
    return `MediaBrowser ${champs.join(', ')}`;
}

async function call<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
    let reponse: Response;
    try {
        reponse = await fetch(BASE + path, {
            ...init,
            headers: {
                'Content-Type': 'application/json',
                Authorization: authHeader(token),
                ...init.headers
            }
        });
    } catch {
        throw new ApiError(0, 'Le serveur ne répond pas. Vérifiez votre connexion.');
    }
    if (!reponse.ok) {
        throw new ApiError(reponse.status, `Le serveur a répondu ${reponse.status} sur ${path}`);
    }
    return reponse.status === 204 ? (undefined as T) : reponse.json();
}

export class AdminAccountError extends Error {}

// KrikStream sert aux spectateurs. Un compte administrateur se connecte à l'administration,
// pas ici : sa session est fermée aussitôt sur le serveur.
export async function login(username: string, password: string): Promise<Session> {
    const res = await call<AuthResult>('/Users/AuthenticateByName', {
        method: 'POST',
        body: JSON.stringify({ Username: username, Pw: password })
    });
    const session = { token: res.AccessToken, userId: res.User.Id, userName: res.User.Name };
    if (res.User.Policy?.IsAdministrator) {
        await logout(session).catch(() => undefined);
        throw new AdminAccountError();
    }
    return session;
}

export function logout(session: Session): Promise<void> {
    return call<void>('/Sessions/Logout', { method: 'POST' }, session.token);
}

// Vérifie à chaque ouverture qu'une session gardée n'appartient pas (ou plus) à un administrateur.
export async function isAdminSession(session: Session): Promise<boolean> {
    const moi = await call<AuthResult['User']>('/Users/Me', {}, session.token);
    return Boolean(moi.Policy?.IsAdministrator);
}

const CHAMPS = 'Overview,PrimaryImageAspectRatio,ProductionYear';

export async function libraries(session: Session): Promise<Item[]> {
    const res = await call<{ Items: Item[] }>(`/UserViews?userId=${session.userId}`, {}, session.token);
    return res.Items;
}

export async function resume(session: Session): Promise<Item[]> {
    const q = new URLSearchParams({
        userId: session.userId,
        limit: '12',
        mediaTypes: 'Video',
        fields: CHAMPS,
        enableImageTypes: 'Primary,Backdrop,Thumb'
    });
    const res = await call<{ Items: Item[] }>(`/UserItems/Resume?${q}`, {}, session.token);
    return res.Items;
}

export function latest(session: Session, parentId: string): Promise<Item[]> {
    const q = new URLSearchParams({
        userId: session.userId,
        parentId,
        limit: '16',
        fields: CHAMPS
    });
    return call<Item[]>(`/Items/Latest?${q}`, {}, session.token);
}

type ImageKind = 'Primary' | 'Backdrop' | 'Thumb';

export function imageUrl(itemId: string, kind: ImageKind, tag: string, width: number): string {
    const q = new URLSearchParams({ tag, maxWidth: String(width), quality: '90' });
    return `${BASE}/Items/${itemId}/Images/${kind}?${q}`;
}

// Image large pour le bandeau « reprendre » : fond de l'élément, sinon celui de la série.
export function backdropOf(item: Item, width: number): string | null {
    if (item.BackdropImageTags?.length) {
        return imageUrl(item.Id, 'Backdrop', item.BackdropImageTags[0], width);
    }
    if (item.ParentBackdropItemId && item.ParentBackdropImageTags?.length) {
        return imageUrl(item.ParentBackdropItemId, 'Backdrop', item.ParentBackdropImageTags[0], width);
    }
    if (item.ImageTags?.Thumb) return imageUrl(item.Id, 'Thumb', item.ImageTags.Thumb, width);
    return null;
}

export function posterOf(item: Item, width: number): string | null {
    if (item.ImageTags?.Primary) return imageUrl(item.Id, 'Primary', item.ImageTags.Primary, width);
    if (item.SeriesId && item.SeriesPrimaryImageTag) {
        return imageUrl(item.SeriesId, 'Primary', item.SeriesPrimaryImageTag, width);
    }
    return null;
}
