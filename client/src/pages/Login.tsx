import { useState, type FormEvent } from 'react';
import { ApiError, login, type Session } from '../api';
import logo from '../assets/logo.svg';

interface Props {
    onConnected: (session: Session, durable: boolean) => void;
}

function messageErreur(err: unknown): string {
    if (err instanceof ApiError) {
        if (err.status === 401) return "Nom d'utilisateur ou mot de passe incorrect.";
        if (err.status === 0) return err.message;
        return `Connexion impossible : le serveur a répondu ${err.status}.`;
    }
    return 'Connexion impossible pour une raison inconnue.';
}

export default function Login({ onConnected }: Props) {
    const [nom, setNom] = useState('');
    const [motDePasse, setMotDePasse] = useState('');
    const [durable, setDurable] = useState(true);
    const [envoi, setEnvoi] = useState(false);
    const [erreur, setErreur] = useState<string | null>(null);

    async function soumettre(e: FormEvent) {
        e.preventDefault();
        setEnvoi(true);
        setErreur(null);
        try {
            onConnected(await login(nom.trim(), motDePasse), durable);
        } catch (err) {
            setErreur(messageErreur(err));
            setEnvoi(false);
        }
    }

    return (
        <main className="login">
            <section className="login-marque">
                <img src={logo} alt="KrikStream" className="login-logo" />
                <p>Krik ? Krak ! Le serveur est privé : seuls les comptes créés par son administrateur peuvent entrer.</p>
            </section>

            <form className="login-form" onSubmit={soumettre} noValidate>
                <h1>Connexion</h1>

                <label htmlFor="nom">Nom d'utilisateur</label>
                <input
                    id="nom"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={nom}
                    onChange={e => setNom(e.target.value)}
                />

                <label htmlFor="mdp">Mot de passe</label>
                <input
                    id="mdp"
                    type="password"
                    autoComplete="current-password"
                    value={motDePasse}
                    onChange={e => setMotDePasse(e.target.value)}
                />

                <label className="case">
                    <input type="checkbox" checked={durable} onChange={e => setDurable(e.target.checked)} />
                    Rester connecté sur cet appareil
                </label>

                {erreur && <p className="erreur" role="alert">{erreur}</p>}

                <button type="submit" className="bouton-principal" disabled={envoi || !nom.trim()}>
                    {envoi ? 'Connexion…' : 'Se connecter'}
                </button>
            </form>
        </main>
    );
}
