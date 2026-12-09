import { backdropOf, posterOf, type Item } from '../api';
import { pourcentageVu, sousTitre, titre } from '../format';
import { lien } from '../route';

// Teintes des affiches de secours, quand le serveur n'a pas encore d'image.
const TEINTES = ['#3d1f1b', '#5c4319', '#2b3038', '#3a3b20', '#4a3326', '#1f3533'];

function teinte(id: string): string {
    let somme = 0;
    for (const c of id) somme += c.charCodeAt(0);
    return TEINTES[somme % TEINTES.length];
}

function Progression({ item }: { item: Item }) {
    const pct = pourcentageVu(item);
    if (!pct) return null;
    return (
        <span className="progression" aria-label={`Vu à ${Math.round(pct)} %`}>
            <span style={{ width: `${pct}%` }} />
        </span>
    );
}

export function Affiche({ item, carree = false }: { item: Item; carree?: boolean }) {
    const src = posterOf(item, 320);
    return (
        <a className="affiche" href={lien.titre(item.Id)}>
            <div className={carree ? 'affiche-image carree' : 'affiche-image'} style={{ background: teinte(item.Id) }}>
                {src ? <img src={src} alt="" loading="lazy" /> : <span className="affiche-titre">{titre(item)}</span>}
                <Progression item={item} />
            </div>
            <h3>{titre(item)}</h3>
            <p>{sousTitre(item)}</p>
        </a>
    );
}

export function Vignette({ item }: { item: Item }) {
    const src = backdropOf(item, 480) ?? posterOf(item, 480);
    return (
        <a className="vignette" href={lien.lecture(item.Id)}>
            <div className="vignette-image" style={{ background: teinte(item.Id) }}>
                {src && <img src={src} alt="" loading="lazy" />}
                <Progression item={item} />
            </div>
            <h3>{titre(item)}</h3>
            <p>{sousTitre(item)}</p>
        </a>
    );
}
