import type { Session } from './api';

const CLE = 'krikstream.session';

// « Rester connecté » garde la session dans localStorage ;
// sinon elle disparaît à la fermeture de l'onglet.
export function charger(): Session | null {
    const brut = localStorage.getItem(CLE) ?? sessionStorage.getItem(CLE);
    if (!brut) return null;
    try {
        return JSON.parse(brut) as Session;
    } catch {
        effacer();
        return null;
    }
}

export function enregistrer(session: Session, durable: boolean): void {
    effacer();
    (durable ? localStorage : sessionStorage).setItem(CLE, JSON.stringify(session));
}

export function effacer(): void {
    localStorage.removeItem(CLE);
    sessionStorage.removeItem(CLE);
}
