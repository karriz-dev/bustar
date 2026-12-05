# BUSTAR 빌드본 이미지 — apps/web · apps/admin 을 컨테이너 안에서 빌드해 nginx 로 서빙한다.
# 문맥은 build.sh 가 만든 스냅숏 폴더(frontend/ · deploy/static/). 작업 폴더와 호스트 node_modules 는 건드리지 않는다.
# 직접 부르지 말고 deploy/static/build.sh 를 쓴다(태그 · 기록 · 스냅숏을 함께 만든다).
#
# 베이스는 이 PC 에 이미 있는 이미지를 다이제스트로 고정(다시 빌드해도 같은 베이스, 받기 없음).
#   node:24.23.0-trixie-slim (glibc — package-lock 의 linux-x64-gnu 바이너리와 맞음)
#   nginx:stable-alpine = nginx 1.30.6
ARG NODE_IMAGE=node:24.23.0-trixie-slim@sha256:83079001d4ca6bf276035aa1c7b819b9542fc87a858a4fdc52ccc014bbf92143
ARG NGINX_IMAGE=nginx:stable-alpine@sha256:970364228b1e4f932abc22d321932816782cca8a20b85a77552a7cfe9acfb3b5

FROM ${NODE_IMAGE} AS build
WORKDIR /src/frontend
COPY frontend/ ./
# npm ci = package-lock 그대로. 캐시는 BuildKit 캐시에만(이미지에 안 남음).
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund \
 && npm run build -w apps/web -w apps/admin \
 && test -s apps/web/dist/index.html && test -s apps/admin/dist/index.html

FROM ${NGINX_IMAGE}
# 기본 사이트를 지운다(entrypoint 의 IPv6 스크립트도 할 일이 없어진다).
RUN rm -f /etc/nginx/conf.d/default.conf
COPY deploy/static/nginx/nginx.conf /etc/nginx/nginx.conf
COPY deploy/static/nginx/app.conf /etc/nginx/bustar/app.conf
COPY --from=build /src/frontend/apps/web/dist /srv/web
COPY --from=build /src/frontend/apps/admin/dist /srv/admin
# 이미지 안 기록(서빙 경로 밖 — 밖에서 안 보임): build.sh 가 넘긴 값
ARG BUSTAR_BUILD_TAG=unknown
ARG BUSTAR_GIT_REV=unknown
ARG BUSTAR_SOURCE_SHA=unknown
RUN printf 'tag=%s\nrev=%s\nsource_sha256=%s\n' "$BUSTAR_BUILD_TAG" "$BUSTAR_GIT_REV" "$BUSTAR_SOURCE_SHA" > /srv/BUILD \
 && nginx -t
LABEL org.opencontainers.image.title="bustar-static" \
      org.opencontainers.image.source="https://github.com/karriz-dev/bustar" \
      org.opencontainers.image.revision="${BUSTAR_GIT_REV}" \
      dev.bustar.build-tag="${BUSTAR_BUILD_TAG}" \
      dev.bustar.source-sha256="${BUSTAR_SOURCE_SHA}"
EXPOSE 8061 8062
