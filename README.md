# KrikStream

KrikStream est un serveur multimédia à héberger soi-même : films, séries, musique et photos, servis depuis sa propre machine.

Le projet part de Jellyfin 12.4 (serveur et interface web). Il en garde l'API, si bien que les applications compatibles Jellyfin (Android, iOS, Android TV, Infuse, Swiftfin, Kodi…) se connectent à un serveur KrikStream sans modification.

## Contenu du dépôt

- `server/` : le serveur, en C# (.NET 10), repris de [jellyfin/jellyfin](https://github.com/jellyfin/jellyfin).
- `web/` : l'interface web, en TypeScript et React, reprise de [jellyfin/jellyfin-web](https://github.com/jellyfin/jellyfin-web).

L'historique complet des deux projets d'origine est conservé.

## Compiler

Serveur (SDK .NET 10) :

```sh
cd server
dotnet build Jellyfin.Server/Jellyfin.Server.csproj -c Release
```

Interface web (Node 24 et npm 11) :

```sh
cd web
npm ci
npm run build:production
```

## Récupérer les mises à jour de Jellyfin

```sh
git subtree pull --prefix=server https://github.com/jellyfin/jellyfin.git <tag>
git subtree pull --prefix=web https://github.com/jellyfin/jellyfin-web.git <tag>
```

Remplacer `<tag>` par la version voulue, par exemple `v12.5`.

## Licence

KrikStream est distribué sous licence GNU GPL version 2, comme Jellyfin (voir `LICENSE`). Le code d'origine reste la propriété de ses auteurs, listés dans `server/CONTRIBUTORS.md` et `web/CONTRIBUTORS.md`. KrikStream n'est ni affilié à Jellyfin ni soutenu par le projet Jellyfin.
