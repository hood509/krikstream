import { useCallback, useState } from 'react';
import type { Session } from './api';
import { charger, effacer, enregistrer } from './session';
import { useRoute } from './route';
import Login from './pages/Login';
import Home from './pages/Home';
import Fiche from './pages/Fiche';
import Lecteur from './pages/Lecteur';
import Entete from './components/Entete';

export default function App() {
    const [session, setSession] = useState<Session | null>(charger);
    const route = useRoute();

    const finSession = useCallback(() => {
        effacer();
        setSession(null);
    }, []);

    if (!session) {
        return (
            <Login
                onConnected={(s, durable) => {
                    enregistrer(s, durable);
                    setSession(s);
                }}
            />
        );
    }

    if (route.page === 'lecture') {
        return <Lecteur key={route.id} session={session} itemId={route.id} depuisDebut={route.depuisDebut} onSessionEnded={finSession} />;
    }

    return (
        <div className="page">
            <Entete session={session} onSessionEnded={finSession} />
            {route.page === 'titre' ? (
                <Fiche key={route.id} session={session} itemId={route.id} onSessionEnded={finSession} />
            ) : (
                <Home session={session} onSessionEnded={finSession} />
            )}
        </div>
    );
}
