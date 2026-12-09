import { useCallback, useEffect, useState } from 'react';
import { ApiError, backdropOf, episodes, imageUrl, item as chargerItem, nextUp, posterOf, seasons, type Item, type Session } from '../api';
import { duree, episode as libelleEpisode, pourcentageVu } from '../format';
import { lien } from '../route';

interface Props {
    session: Session;
    itemId: string;
    onSessionEnded: () => void;
}

type Etat = { phase: 'chargement' } | { phase: 'erreur'; message: string } | { phase: 'pret'; item: Item };

export default function Fiche({ session, itemId, onSessionEnded }: Props) {
    const [etat, setEtat] = useState<Etat>({ phase: 'chargement' });

    const charger = useCallback(async () => {
        setEtat({ phase: 'chargement' });
        try {
            setEtat({ phase: 'pret', item: await chargerItem(session, itemId) });
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) return onSessionEnded();
            const message = err instanceof ApiError && err.status === 404 ? "Ce titre n'existe plus sur le serveur." : String((err as Error).message);
            setEtat({ phase: 'erreur', message });
        }
    }, [session, itemId, onSessionEnded]);

    useEffect(() => {
        charger();
    }, [charger]);

    if (etat.phase === 'chargement') return <main className="fiche"><p className="statut">Chargement…</p></main>;
    if (etat.phase === 'erreur') {
        return (
            <main className="fiche">
                <div className="statut">
                    <p>{etat.message}</p>
                    <a className="bouton-discret" href={lien.accueil}>Retour à l'accueil</a>
                </div>
            </main>
        );
    }

    const { item } = etat;
    const fond = backdropOf(item, 1600);
    const affiche = posterOf(item, 480);
    const estSerie = item.Type === 'Series';
    const acteurs = (item.People ?? []).filter(p => p.Type === 'Actor').slice(0, 6);
    const realisation = (item.People ?? []).filter(p => p.Type === 'Director');
    const infos = [
        item.ProductionYear,
        estSerie ? (item.ChildCount ? `${item.ChildCount} saison${item.ChildCount > 1 ? 's' : ''}` : '') : duree(item.RunTimeTicks),
        item.OfficialRating,
        item.CommunityRating ? `Note ${item.CommunityRating.toFixed(1).replace('.', ',')}/10` : ''
    ].filter(Boolean);

    return (
        <main className="fiche">
            {fond && (
                <div className="fiche-fond">
                    <img src={fond} alt="" />
                </div>
            )}

            <div className="fiche-corps">
                <div className="fiche-affiche">{affiche && <img src={affiche} alt={`Affiche de ${item.Name}`} />}</div>

                <div className="fiche-texte">
                    {item.Type === 'Episode' && item.SeriesId && (
                        <a className="fiche-serie" href={lien.titre(item.SeriesId)}>
                            {item.SeriesName} · {libelleEpisode(item)}
                        </a>
                    )}
                    <h1>{item.Name}</h1>
                    {item.OriginalTitle && item.OriginalTitle !== item.Name && <p className="fiche-original">{item.OriginalTitle}</p>}
                    <p className="fiche-infos">{infos.join(' · ')}</p>
                    {item.Genres && item.Genres.length > 0 && <p className="fiche-genres">{item.Genres.join(', ')}</p>}

                    {estSerie ? <ActionsSerie session={session} serie={item} /> : <ActionsTitre item={item} />}

                    {item.Taglines?.[0] && <p className="fiche-accroche">{item.Taglines[0]}</p>}
                    {item.Overview && <p className="fiche-resume">{item.Overview}</p>}

                    {(acteurs.length > 0 || realisation.length > 0) && (
                        <dl className="fiche-equipe">
                            {realisation.length > 0 && (
                                <>
                                    <dt>Réalisation</dt>
                                    <dd>{realisation.map(p => p.Name).join(', ')}</dd>
                                </>
                            )}
                            {acteurs.length > 0 && (
                                <>
                                    <dt>Avec</dt>
                                    <dd>{acteurs.map(p => p.Name).join(', ')}</dd>
                                </>
                            )}
                        </dl>
                    )}
                </div>
            </div>

            {estSerie && <Saisons session={session} serie={item} />}
        </main>
    );
}

function ActionsTitre({ item }: { item: Item }) {
    const position = item.UserData?.PlaybackPositionTicks ?? 0;
    if (position > 0) {
        return (
            <div className="actions">
                <a className="bouton-principal" href={lien.lecture(item.Id)}>
                    Reprendre à {duree(position)}
                </a>
                <a className="bouton-discret" href={lien.lecture(item.Id, true)}>
                    Revoir depuis le début
                </a>
            </div>
        );
    }
    return (
        <div className="actions">
            <a className="bouton-principal" href={lien.lecture(item.Id)}>
                Lecture
            </a>
        </div>
    );
}

function ActionsSerie({ session, serie }: { session: Session; serie: Item }) {
    const [suivant, setSuivant] = useState<Item | null | undefined>(undefined);

    useEffect(() => {
        nextUp(session, serie.Id).then(setSuivant, () => setSuivant(null));
    }, [session, serie.Id]);

    if (!suivant) return null;
    const enCours = (suivant.UserData?.PlaybackPositionTicks ?? 0) > 0;
    return (
        <div className="actions">
            <a className="bouton-principal" href={lien.lecture(suivant.Id)}>
                {enCours ? 'Reprendre' : 'Lecture'} {libelleEpisode(suivant)}
            </a>
        </div>
    );
}

function Saisons({ session, serie }: { session: Session; serie: Item }) {
    const [liste, setListe] = useState<Item[]>([]);
    const [choisie, setChoisie] = useState<string | null>(null);
    const [eps, setEps] = useState<Item[] | null>(null);

    useEffect(() => {
        seasons(session, serie.Id).then(s => {
            setListe(s);
            setChoisie(s[0]?.Id ?? null);
        });
    }, [session, serie.Id]);

    useEffect(() => {
        if (!choisie) return;
        setEps(null);
        episodes(session, serie.Id, choisie).then(setEps);
    }, [session, serie.Id, choisie]);

    if (!liste.length) return null;

    return (
        <section className="saisons" aria-labelledby="saisons-titre">
            <h2 id="saisons-titre">Épisodes</h2>
            <div className="saisons-onglets" role="tablist" aria-label="Saisons">
                {liste.map(s => (
                    <button
                        key={s.Id}
                        type="button"
                        role="tab"
                        aria-selected={s.Id === choisie}
                        className={s.Id === choisie ? 'onglet actif' : 'onglet'}
                        onClick={() => setChoisie(s.Id)}
                    >
                        {s.Name}
                    </button>
                ))}
            </div>

            {!eps && <p className="statut">Chargement des épisodes…</p>}
            {eps && (
                <ol className="episodes">
                    {eps.map(ep => {
                        const img = ep.ImageTags?.Primary ? imageUrl(ep.Id, 'Primary', ep.ImageTags.Primary, 400) : null;
                        const pct = pourcentageVu(ep);
                        return (
                            <li key={ep.Id}>
                                <a className="episode" href={lien.lecture(ep.Id)}>
                                    <span className="episode-image">
                                        {img && <img src={img} alt="" loading="lazy" />}
                                        {pct > 0 && (
                                            <span className="progression">
                                                <span style={{ width: `${pct}%` }} />
                                            </span>
                                        )}
                                    </span>
                                    <span className="episode-texte">
                                        <span className="episode-titre">
                                            {ep.IndexNumber != null && <span className="episode-numero">{ep.IndexNumber}</span>}
                                            {ep.Name}
                                            {ep.UserData?.Played && <span className="episode-vu">Vu</span>}
                                        </span>
                                        <span className="episode-duree">{duree(ep.RunTimeTicks)}</span>
                                        {ep.Overview && <span className="episode-resume">{ep.Overview}</span>}
                                    </span>
                                </a>
                            </li>
                        );
                    })}
                </ol>
            )}
        </section>
    );
}
