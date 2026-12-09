# Interface KrikStream (client/) servie par nginx, qui relaie /api/ vers le serveur.

FROM node:24-alpine AS build
WORKDIR /src
COPY client/package.json client/package-lock.json client/.npmrc ./
RUN npm ci --no-audit
COPY client/ ./
ARG VITE_ADMIN_URL=/web/
ENV VITE_ADMIN_URL=$VITE_ADMIN_URL
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 8080
