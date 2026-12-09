import { useState } from 'react';
import type { Session } from './api';
import { charger, effacer, enregistrer } from './session';
import Login from './pages/Login';
import Home from './pages/Home';

export default function App() {
    const [session, setSession] = useState<Session | null>(charger);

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

    return (
        <Home
            session={session}
            onSessionEnded={() => {
                effacer();
                setSession(null);
            }}
        />
    );
}
