import { useEffect, useState } from 'react';

export type Route = { page: 'accueil' } | { page: 'titre'; id: string } | { page: 'lecture'; id: string; depuisDebut: boolean };

function lire(): Route {
    const [chemin, requete = ''] = location.hash.replace(/^#/, '').split('?');
    const [, page, id] = chemin.split('/');
    if (page === 'titre' && id) return { page: 'titre', id };
    if (page === 'lecture' && id) return { page: 'lecture', id, depuisDebut: new URLSearchParams(requete).has('debut') };
    return { page: 'accueil' };
}

export function useRoute(): Route {
    const [route, setRoute] = useState(lire);
    useEffect(() => {
        const suivre = () => {
            setRoute(lire());
            window.scrollTo(0, 0);
        };
        window.addEventListener('hashchange', suivre);
        return () => window.removeEventListener('hashchange', suivre);
    }, []);
    return route;
}

export const lien = {
    accueil: '#/',
    titre: (id: string) => `#/titre/${id}`,
    lecture: (id: string, depuisDebut = false) => `#/lecture/${id}${depuisDebut ? '?debut' : ''}`
};
