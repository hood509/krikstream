import { useCallback, useEffect, useState } from 'react';
import { ApiError, backdropOf, latest, libraries, logout, resume, type Item, type Session } from '../api';
import { duree, pourcentageVu, sousTitre, titre } from '../format';
import { Affiche, Vignette } from '../components/Cards';
import logo from '../assets/logo.svg';

interface Props {
    session: Session;
    onSessionEnded: () => void;
}

interface Rayon {
    bibliotheque: Item;
    items: Item[];
}

// L'administration reste dans l'ancienne interface du serveur, à une adresse à part.
const ADMIN = import.meta.env.VITE_ADMIN_URL ?? '/web/';

// Bibliothèques qui ont des « derniers ajouts » à montrer sur l'accueil.
const AVEC_AJOUTS = new Set(['movies', 'tvshows', 'music', 'homevideos', 'musicvideos']);

type Etat = { phase: 'chargement' } | { phase: 'erreur'; message: string } | { phase: 'pret'; reprise: Item[]; rayons: Rayon[] };

export default function Home({ session, onSessionEnded }: Props) {
    const [etat, setEtat] = useState<Etat>({ phase: 'chargement' });

    const charger = useCallback(async () => {
        setEtat({ phase: 'chargement' });
        try {
            const [biblis, reprise] = await Promise.all([libraries(session), resume(session)]);
            const utiles = biblis.filter(b => AVEC_AJOUTS.has(b.CollectionType ?? ''));
            const rayons = await Promise.all(
                utiles.map(async bibliotheque => ({ bibliotheque, items: await latest(session, bibliotheque.Id) }))
            );
            setEtat({ phase: 'pret', reprise, rayons });
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                onSessionEnded();
                return;
            }
            setEtat({ phase: 'erreur', message: err instanceof Error ? err.message : String(err) });
        }
    }, [session, onSessionEnded]);

    useEffect(() => {
        charger();
    }, [charger]);

    async function deconnecter() {
        // La session locale part même si le serveur ne répond pas.
        await logout(session).catch(() => undefined);
        onSessionEnded();
    }

    return (
        <div className="page">
            <header className="entete">
                <img src={logo} alt="KrikStream" className="entete-logo" />
                <nav className="entete-compte" aria-label="Compte">
                    {session.isAdmin && <a href={`${ADMIN}#/dashboard`}>Administration</a>}
                    <span className="entete-nom">{session.userName}</span>
                    <button type="button" className="bouton-discret" onClick={deconnecter}>
                        Se déconnecter
                    </button>
                </nav>
            </header>

            <main className="accueil">
                {etat.phase === 'chargement' && <p className="statut">Chargement de ta bibliothèque…</p>}

                {etat.phase === 'erreur' && (
                    <div className="statut">
                        <p>Impossible de charger l'accueil. {etat.message}</p>
                        <button type="button" className="bouton-principal" onClick={charger}>
                            Réessayer
                        </button>
                    </div>
                )}

                {etat.phase === 'pret' && <Contenu session={session} reprise={etat.reprise} rayons={etat.rayons} />}
            </main>
        </div>
    );
}

function Contenu({ session, reprise, rayons }: { session: Session; reprise: Item[]; rayons: Rayon[] }) {
    const remplis = rayons.filter(r => r.items.length);

    if (!reprise.length && !remplis.length) {
        return (
            <div className="vide">
                <h1>Rien à regarder pour l'instant</h1>
                <p>
                    Aucune bibliothèque ne contient de vidéo ou de musique.
                    {session.isAdmin
                        ? " Ajoute un dossier de médias depuis l'administration, l'analyse démarre aussitôt."
                        : " L'administrateur du serveur doit d'abord ajouter des médias."}
                </p>
                {session.isAdmin && (
                    <a className="bouton-principal" href={`${ADMIN}#/dashboard/libraries`}>
                        Ajouter une bibliothèque
                    </a>
                )}
            </div>
        );
    }

    const [aLaUne, ...suite] = reprise;

    return (
        <>
            {aLaUne ? <Reprise item={aLaUne} /> : <h1 className="titre-cache">Accueil</h1>}

            {suite.length > 0 && (
                <section className="rayon" aria-labelledby="rayon-reprise">
                    <h2 id="rayon-reprise">Aussi en cours</h2>
                    <div className="grille-vignettes">
                        {suite.map(item => (
                            <Vignette key={item.Id} item={item} />
                        ))}
                    </div>
                </section>
            )}

            {remplis.map(({ bibliotheque, items }) => (
                <section key={bibliotheque.Id} className="rayon" aria-labelledby={`rayon-${bibliotheque.Id}`}>
                    <h2 id={`rayon-${bibliotheque.Id}`}>
                        Derniers ajouts <span className="rayon-source">{bibliotheque.Name}</span>
                    </h2>
                    <div className="grille-affiches">
                        {items.map(item => (
                            <Affiche key={item.Id} item={item} carree={bibliotheque.CollectionType === 'music'} />
                        ))}
                    </div>
                </section>
            ))}
        </>
    );
}

function Reprise({ item }: { item: Item }) {
    const fond = backdropOf(item, 1280);
    const vu = item.UserData?.PlaybackPositionTicks ?? 0;
    const reste = item.RunTimeTicks ? item.RunTimeTicks - vu : 0;
    const pct = pourcentageVu(item);

    return (
        <section className="reprise" aria-labelledby="reprise-titre">
            <div className="reprise-image">{fond && <img src={fond} alt="" />}</div>
            <div className="reprise-texte">
                <p className="reprise-surtitre">Tu t'es arrêté à {duree(vu) || 'au début'}</p>
                <h1 id="reprise-titre">{titre(item)}</h1>
                <p className="reprise-infos">{sousTitre(item)}</p>
                {item.Overview && <p className="reprise-resume">{item.Overview}</p>}
                <div className="progression grande" aria-label={`Vu à ${Math.round(pct)} %`}>
                    <span style={{ width: `${pct}%` }} />
                </div>
                {reste > 0 && <p className="reprise-reste">Encore {duree(reste)}</p>}
            </div>
        </section>
    );
}
