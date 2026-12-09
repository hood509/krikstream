# KrikStream

KrikStream est un serveur multimédia à héberger soi-même : films, séries, musique et photos, servis depuis sa propre machine.

Le projet part de Jellyfin 12.4 (serveur et interface web). Il en garde l'API, si bien que les applications compatibles Jellyfin (Android, iOS, Android TV, Infuse, Swiftfin, Kodi…) se connectent à un serveur KrikStream sans modification.

## Contenu du dépôt

- `client/` : l'interface KrikStream que voient les utilisateurs (React, TypeScript, Vite). Elle est écrite pour KrikStream et parle au serveur par son API.
- `server/` : le serveur, en C# (.NET 10), repris de [jellyfin/jellyfin](https://github.com/jellyfin/jellyfin).
- `web/` : l'ancienne interface, reprise de [jellyfin/jellyfin-web](https://github.com/jellyfin/jellyfin-web). Elle ne sert plus qu'à l'administration du serveur.

L'historique complet des deux projets d'origine est conservé.

## Compiler

Serveur (SDK .NET 10) :

```sh
cd server
dotnet build Jellyfin.Server/Jellyfin.Server.csproj -c Release
```

Interface KrikStream (Node 24) :

```sh
cd client
npm ci
npm run dev        # http://localhost:5173, appels /api relayés vers http://localhost:8096
npm run build      # fichiers statiques dans client/dist
```

`KRIKSTREAM_SERVER` change l'adresse du serveur utilisée en développement. En production, le reverse proxy sert `client/dist` et relaie `/api/` vers le serveur.

Interface d'administration (Node 24 et npm 11) :

```sh
cd web
npm ci
npm run build:production
```

## Serveur de test avec Docker

```sh
docker compose up -d --build
```

- Interface KrikStream : http://localhost:8080
- Administration (création des comptes, bibliothèques) : http://localhost:8096/web/, ouverte seulement depuis la machine qui fait tourner Docker.

Au premier lancement, passer par l'administration pour créer le compte administrateur, puis ajouter une bibliothèque qui pointe vers `/media`. Par défaut, `/media` correspond au dossier `docker-data/media` ; pour utiliser un autre dossier :

```sh
KRIKSTREAM_MEDIA=/chemin/vers/mes/films docker compose up -d
```

Pour des médias sur un NAS partagé en NFS (Synology par exemple), ajouter `docker-compose.nas.yml`. Le partage est monté en lecture seule dans `/nas` :

```sh
NAS_IP=192.168.1.20 NAS_PATH=/volume1/video \
  docker compose -f docker-compose.yml -f docker-compose.nas.yml up -d
```

Sur un Synology dont les dossiers partagés sont gérés par ACL, le NFS refuse souvent l'accès. Le montage SMB avec un compte dédié en lecture seule est alors plus simple : créer l'utilisateur dans DSM, puis renseigner `NAS_IP`, `NAS_SMB_PATH`, `NAS_USER` et `NAS_PASSWORD` dans `.env` et lancer :

```sh
docker compose -f docker-compose.yml -f docker-compose.smb.yml up -d
```

Les réglages et le cache du serveur sont gardés dans `docker-data/config` et `docker-data/cache`. `KRIKSTREAM_PORT` change le port de l'interface.

## Récupérer les mises à jour de Jellyfin

```sh
git subtree pull --prefix=server https://github.com/jellyfin/jellyfin.git <tag>
git subtree pull --prefix=web https://github.com/jellyfin/jellyfin-web.git <tag>
```

Remplacer `<tag>` par la version voulue, par exemple `v12.5`.

## Licence

KrikStream est distribué sous licence GNU GPL version 2, comme Jellyfin (voir `LICENSE`). Le code d'origine reste la propriété de ses auteurs, listés dans `server/CONTRIBUTORS.md` et `web/CONTRIBUTORS.md`. KrikStream n'est ni affilié à Jellyfin ni soutenu par le projet Jellyfin.
