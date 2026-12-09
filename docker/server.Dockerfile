# Serveur KrikStream, compilé depuis server/, avec l'interface d'administration (web/).

FROM node:24-alpine AS admin
WORKDIR /src
COPY web/package.json web/package-lock.json web/.npmrc ./
RUN npm ci --no-audit
COPY web/ ./
RUN npm run build:production

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS serveur
WORKDIR /src
COPY server/ ./
RUN dotnet publish Jellyfin.Server/Jellyfin.Server.csproj -c Release -o /app --self-contained false \
    -p:DebugType=None -p:DebugSymbols=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*
COPY --from=serveur /app /app
COPY --from=admin /src/dist /app/web
RUN mkdir -p /config /cache /media && chown app:app /config /cache
USER app
VOLUME ["/config", "/cache"]
EXPOSE 8096
ENTRYPOINT ["dotnet", "/app/jellyfin.dll", \
    "--datadir", "/config", "--cachedir", "/cache", \
    "--webdir", "/app/web", "--ffmpeg", "/usr/bin/ffmpeg"]
