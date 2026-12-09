import { logout, type Session } from '../api';
import { lien } from '../route';
import logo from '../assets/logo.svg';

interface Props {
    session: Session;
    onSessionEnded: () => void;
}

export default function Entete({ session, onSessionEnded }: Props) {
    async function deconnecter() {
        // La session locale part même si le serveur ne répond pas.
        await logout(session).catch(() => undefined);
        onSessionEnded();
    }

    return (
        <header className="entete">
            <a href={lien.accueil} aria-label="Accueil KrikStream">
                <img src={logo} alt="KrikStream" className="entete-logo" />
            </a>
            <nav className="entete-compte" aria-label="Compte">
                <span className="entete-nom">{session.userName}</span>
                <button type="button" className="bouton-discret" onClick={deconnecter}>
                    Se déconnecter
                </button>
            </nav>
        </header>
    );
}
