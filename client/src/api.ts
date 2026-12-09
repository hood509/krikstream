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
    OriginalTitle?: string;
    OfficialRating?: string;
    CommunityRating?: number;
    Genres?: string[];
    Taglines?: string[];
    People?: { Name: string; Role?: string; Type: string }[];
    ChildCount?: number;
    IsFolder?: boolean;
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
        Played?: boolean;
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

export function item(session: Session, id: string): Promise<Item> {
    return call<Item>(`/Items/${id}?userId=${session.userId}`, {}, session.token);
}

export async function seasons(session: Session, seriesId: string): Promise<Item[]> {
    const res = await call<{ Items: Item[] }>(`/Shows/${seriesId}/Seasons?userId=${session.userId}`, {}, session.token);
    return res.Items;
}

export async function episodes(session: Session, seriesId: string, seasonId: string): Promise<Item[]> {
    const q = new URLSearchParams({ userId: session.userId, seasonId, fields: 'Overview' });
    const res = await call<{ Items: Item[] }>(`/Shows/${seriesId}/Episodes?${q}`, {}, session.token);
    return res.Items;
}

// Épisode à regarder ensuite : celui en cours, sinon le premier non vu.
export async function nextUp(session: Session, seriesId: string): Promise<Item | null> {
    const q = new URLSearchParams({ userId: session.userId, seriesId, limit: '1', enableResumable: 'true' });
    const res = await call<{ Items: Item[] }>(`/Shows/NextUp?${q}`, {}, session.token);
    return res.Items[0] ?? null;
}

export interface MediaSource {
    Id: string;
    Container?: string;
    SupportsDirectPlay: boolean;
    SupportsDirectStream: boolean;
    TranscodingUrl?: string;
    TranscodingSubProtocol?: string;
    RunTimeTicks?: number;
    DefaultAudioStreamIndex?: number;
    MediaStreams?: { Type: string; Codec?: string; Index: number; BitRate?: number }[];
}

export type PlayMethod = 'DirectPlay' | 'DirectStream' | 'Transcode';

export interface Lecture {
    url: string;
    hls: boolean;
    methode: PlayMethod;
    // Pour un flux préparé par le serveur : la vidéo et le son sont-ils recopiés tels quels ?
    videoRecopiee: boolean;
    sonRecopie: boolean;
    mediaSourceId: string;
    playSessionId: string;
}

export async function preparerLecture(session: Session, itemId: string, profil: object, debitMax: number): Promise<Lecture> {
    const res = await call<{ MediaSources: MediaSource[]; PlaySessionId: string; ErrorCode?: string }>(
        `/Items/${itemId}/PlaybackInfo?userId=${session.userId}`,
        {
            method: 'POST',
            body: JSON.stringify({
                UserId: session.userId,
                DeviceProfile: profil,
                MaxStreamingBitrate: debitMax,
                // Sous-titres désactivés tant que le lecteur ne propose pas de les choisir :
                // une piste image cochée par défaut forcerait un transcodage.
                SubtitleStreamIndex: -1,
                EnableDirectPlay: true,
                EnableDirectStream: true,
                EnableTranscoding: true,
                AutoOpenLiveStream: true
            })
        },
        session.token
    );
    if (res.ErrorCode) throw new ApiError(0, `Lecture refusée par le serveur (${res.ErrorCode}).`);
    const source = res.MediaSources[0];
    if (!source) throw new ApiError(0, "Le serveur ne propose aucune source lisible pour ce titre.");

    if (source.SupportsDirectPlay) {
        const q = new URLSearchParams({
            static: 'true',
            mediaSourceId: source.Id,
            playSessionId: res.PlaySessionId,
            // Une balise <video> ne peut pas envoyer d'en-tête : le jeton passe dans l'adresse.
            api_key: session.token
        });
        return {
            url: `${BASE}/Videos/${itemId}/stream.${source.Container ?? 'mp4'}?${q}`,
            hls: false,
            methode: 'DirectPlay',
            videoRecopiee: true,
            sonRecopie: true,
            mediaSourceId: source.Id,
            playSessionId: res.PlaySessionId
        };
    }
    if (!source.TranscodingUrl) throw new ApiError(0, 'Ce fichier ne peut être ni lu directement ni transcodé.');
    // Le serveur recopie un flux quand son codec figure dans les codecs de sortie acceptés
    // et qu'aucune limite (débit, résolution, niveau…) ne l'oblige à le recalculer.
    const params = new URLSearchParams(source.TranscodingUrl.split('?')[1] ?? '');
    const raisons = (params.get('TranscodeReasons') ?? '').split(',').filter(Boolean);
    const flux = source.MediaStreams ?? [];
    const video = flux.find(f => f.Type === 'Video');
    const codecVideo = video?.Codec;
    const codecSon = (flux.find(f => f.Type === 'Audio' && f.Index === source.DefaultAudioStreamIndex) ?? flux.find(f => f.Type === 'Audio'))?.Codec;
    const recopiable = (codec: string | undefined, sortie: string | null, prefixe: string) =>
        Boolean(codec && sortie?.split(',').includes(codec)) &&
        !raisons.some(r => (r.startsWith(prefixe) && !r.endsWith('CodecNotSupported')) || r.includes('Bitrate'));
    return {
        url: BASE + source.TranscodingUrl,
        hls: source.TranscodingSubProtocol === 'hls',
        methode: source.SupportsDirectStream ? 'DirectStream' : 'Transcode',
        // Sans débit vidéo connu, le serveur ne peut pas vérifier la limite et recalcule la vidéo.
        videoRecopiee:
            recopiable(codecVideo, params.get('VideoCodec'), 'Video') &&
            !raisons.some(r => r.startsWith('Subtitle')) &&
            (!params.has('VideoBitrate') || Boolean(video?.BitRate)),
        sonRecopie: recopiable(codecSon, params.get('AudioCodec'), 'Audio'),
        mediaSourceId: source.Id,
        playSessionId: res.PlaySessionId
    };
}

type Etape = 'Playing' | 'Playing/Progress' | 'Playing/Stopped';

export function signalerLecture(
    session: Session,
    etape: Etape,
    itemId: string,
    lecture: Lecture,
    positionTicks: number,
    enPause = false
): Promise<void> {
    return call<void>(
        `/Sessions/${etape}`,
        {
            method: 'POST',
            // keepalive : le signal d'arrêt part même si l'onglet se ferme.
            keepalive: etape === 'Playing/Stopped',
            body: JSON.stringify({
                ItemId: itemId,
                MediaSourceId: lecture.mediaSourceId,
                PlaySessionId: lecture.playSessionId,
                PlayMethod: lecture.methode,
                PositionTicks: Math.round(positionTicks),
                IsPaused: enPause,
                CanSeek: true
            })
        },
        session.token
    );
}
