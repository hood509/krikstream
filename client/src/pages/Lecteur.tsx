import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { ApiError, item as chargerItem, preparerLecture, signalerLecture, type Item, type Lecture, type Session } from '../api';
import { DEBIT_MAX, profilAppareil } from '../device';
import { episode, titre } from '../format';
import { lien } from '../route';

interface Props {
    session: Session;
    itemId: string;
    depuisDebut: boolean;
    onSessionEnded: () => void;
}

const TICKS_PAR_SECONDE = 10_000_000;

// Libellé affiché pendant la lecture : ce que le serveur fait du fichier pour cet appareil.
function libelleLecture(lecture: Lecture): string {
    if (lecture.methode === 'DirectPlay') return 'Lecture directe';
    if (lecture.videoRecopiee && lecture.sonRecopie) return 'Réemballé par le serveur, sans perte';
    if (lecture.videoRecopiee) return 'Son converti par le serveur';
    return 'Transcodé par le serveur';
}

type Etat = { phase: 'chargement' } | { phase: 'erreur'; message: string } | { phase: 'pret'; item: Item; lecture: Lecture };

export default function Lecteur({ session, itemId, depuisDebut, onSessionEnded }: Props) {
    const [etat, setEtat] = useState<Etat>({ phase: 'chargement' });
    const video = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        let annule = false;
        Promise.all([chargerItem(session, itemId), preparerLecture(session, itemId, profilAppareil(), DEBIT_MAX)])
            .then(([item, lecture]) => {
                if (!annule) setEtat({ phase: 'pret', item, lecture });
            })
            .catch(err => {
                if (annule) return;
                if (err instanceof ApiError && err.status === 401) return onSessionEnded();
                setEtat({ phase: 'erreur', message: err instanceof Error ? err.message : String(err) });
            });
        return () => {
            annule = true;
        };
    }, [session, itemId, onSessionEnded]);

    // Branche le flux sur la balise <video> et tient le serveur au courant de la lecture.
    useEffect(() => {
        if (etat.phase !== 'pret' || !video.current) return;
        const el = video.current;
        const { item, lecture } = etat;
        const debut = depuisDebut ? 0 : (item.UserData?.PlaybackPositionTicks ?? 0) / TICKS_PAR_SECONDE;
        const position = () => el.currentTime * TICKS_PAR_SECONDE;
        let demarre = false;
        let hls: Hls | null = null;

        // hls.js partout où le navigateur a Media Source Extensions. Certains Chrome annoncent
        // un HLS natif qui échoue ; le lecteur natif ne sert qu'à Safari sur iPhone, sans MSE.
        if (lecture.hls && Hls.isSupported()) {
            // Pas de worker : la politique de sécurité de la page interdit les scripts blob:.
            hls = new Hls({ enableWorker: false, startPosition: debut });
            hls.on(Hls.Events.ERROR, (_e, data) => {
                if (data.fatal) setEtat({ phase: 'erreur', message: `Le flux s'est interrompu (${data.details}).` });
            });
            hls.loadSource(lecture.url);
            hls.attachMedia(el);
        } else if (lecture.hls && el.canPlayType('application/vnd.apple.mpegurl') === '') {
            setEtat({ phase: 'erreur', message: 'Ce navigateur ne sait pas lire le flux vidéo envoyé par le serveur.' });
            return;
        } else {
            el.src = lecture.url;
            el.addEventListener('loadedmetadata', () => {
                if (debut > 0) el.currentTime = debut;
            }, { once: true });
        }

        const signaler = (etape: 'Playing' | 'Playing/Progress' | 'Playing/Stopped') =>
            signalerLecture(session, etape, item.Id, lecture, position(), el.paused).catch(() => undefined);

        const surLecture = () => {
            if (!demarre) {
                demarre = true;
                signaler('Playing');
            } else {
                signaler('Playing/Progress');
            }
        };
        const surPause = () => signaler('Playing/Progress');
        const surFin = () => {
            signaler('Playing/Stopped');
            location.hash = lien.titre(item.SeriesId && item.Type === 'Episode' ? item.SeriesId : item.Id);
        };
        el.addEventListener('playing', surLecture);
        el.addEventListener('pause', surPause);
        el.addEventListener('ended', surFin);
        const minuteur = window.setInterval(() => {
            if (demarre && !el.paused) signaler('Playing/Progress');
        }, 10_000);
        el.play().catch(() => undefined);

        return () => {
            window.clearInterval(minuteur);
            el.removeEventListener('playing', surLecture);
            el.removeEventListener('pause', surPause);
            el.removeEventListener('ended', surFin);
            // Le signal d'arrêt enregistre la position et libère le transcodage côté serveur.
            if (demarre && !el.ended) signaler('Playing/Stopped');
            hls?.destroy();
            el.removeAttribute('src');
            el.load();
        };
    }, [etat, session, depuisDebut]);

    function retour() {
        if (history.length > 1) history.back();
        else location.hash = lien.titre(itemId);
    }

    const item = etat.phase === 'pret' ? etat.item : null;

    return (
        <main className="lecteur">
            <div className="lecteur-barre">
                <button type="button" className="bouton-discret" onClick={retour}>
                    Retour
                </button>
                {item && (
                    <p className="lecteur-titre">
                        {titre(item)}
                        {item.Type === 'Episode' && <span> · {episode(item)} · {item.Name}</span>}
                    </p>
                )}
                {etat.phase === 'pret' && <p className="lecteur-methode">{libelleLecture(etat.lecture)}</p>}
            </div>

            {etat.phase === 'chargement' && <p className="lecteur-statut">Préparation de la lecture…</p>}
            {etat.phase === 'erreur' && (
                <div className="lecteur-statut" role="alert">
                    <p>{etat.message}</p>
                    <button type="button" className="bouton-principal" onClick={retour}>
                        Revenir à la fiche
                    </button>
                </div>
            )}

            {etat.phase === 'pret' && <video ref={video} className="lecteur-video" controls playsInline autoPlay />}
        </main>
    );
}
