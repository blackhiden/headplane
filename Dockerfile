ARG GO_IMAGE=golang:latest
ARG NODE_IMAGE=node:latest

FROM --platform=$BUILDPLATFORM ${GO_IMAGE} AS go-base
WORKDIR /run

ENV TZ="Asia/Jakarta"
RUN [ ! -f /etc/localtime ] && ln -s /usr/share/zoneinfo/$TZ /etc/localtime; 	\
    echo $TZ > /etc/timezone
RUN --mount=type=cache,target=/var/lib/apt/lists,sharing=locked \
    --mount=type=cache,target=/var/cache/apt,sharing=locked \
    set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends build-essential patch
	
COPY go.mod go.sum build.sh ./
COPY patches/ ./patches/
RUN --mount=type=cache,target=/go/pkg/mod \
	--mount=type=cache,target=/root/.cache/go-build \
	--mount=type=bind,source=go.mod,target=go.mod \
	--mount=type=bind,source=go.sum,target=go.sum \
    set -eux; \
	go mod download

COPY cmd/ ./cmd/
COPY internal/ ./internal/

ARG TARGETOS
ARG TARGETARCH
ARG IMAGE_TAG
ARG APP_VERSION=v0.0.0
ARG APP_COMMIT=unknown
ARG BUILD_DATE=1992-03-22

RUN --mount=type=cache,target=/go/pkg/mount \
	--mount=type=cache,target=/root/.cache/go-build \
        set -eux; \
		GOOS=$TARGETOS \
		GOARCH=$TARGETARCH \
		CGO_ENABLED=1 \
		IMAGE_TAG=$IMAGE_TAG \
		./build.sh --wasm --agent --fake-shell --healthcheck \
			--wasm-output /bin/hp_ssh.wasm \
			--agent-output /bin/hp_agent \
			--fake-shell-output /bin/fake-sh \
			--healthcheck-output /bin/hp_healthcheck

RUN chmod +x /bin/hp_ssh.wasm
RUN chmod +x /bin/hp_agent
RUN chmod +x /bin/fake-sh
RUN chmod +x /bin/hp_healthcheck

# Folder needs to exist for later stages
RUN mkdir -p /var/lib/headplane/agent

FROM --platform=$BUILDPLATFORM node:24-slim AS js-base
WORKDIR /run
ARG APP_VERSION=v0.0.0
ARG APP_COMMIT=unknown
ARG BUILD_DATE=1992-03-22

RUN corepack enable
COPY patches ./patches
COPY package.json pnpm-lock.yaml build.sh ./

COPY --from=go-base /bin/hp_ssh.wasm /run/public/hp_ssh.wasm
COPY --from=go-base /bin/wasm_exec.js /run/public/wasm_exec.js
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
	set -eux; \
	./build.sh --app --app-install-only

COPY . .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
	set -eux; \
	HEADPLANE_VERSION=$APP_VERSION \
	HEADPLANE_COMMIT=$APP_COMMIT \
	HEADPLANE_BUILD_TIME=${BUILD_DATE:-$(date -u +%Y-%m-%dT%H:%M:%SZ)} \
	./build.sh --app

FROM gcr.io/distroless/nodejs24-debian13:latest AS final
COPY --from=js-base /run/build /app/build
COPY --from=js-base /run/drizzle /app/drizzle

COPY --from=go-base /bin/hp_agent /usr/libexec/headplane/agent
COPY --from=go-base /var/lib/headplane /var/lib/headplane
COPY --from=go-base /bin/hp_healthcheck /bin/hp_healthcheck

# Fake shell to inform the user that they should use the debug image
COPY --from=go-base /bin/fake-sh /bin/sh
COPY --from=go-base /bin/fake-sh /bin/bash

COPY --from=go-base /bin/hp_healthcheck /bin/hp_healthcheck
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["/bin/hp_healthcheck"]

# Tells Headplane to publish its loopback healthcheck URL to this
# file on startup; `hp_healthcheck` reads it. Docker-only — native
# installs don't ship a consumer.
ENV HEADPLANE_LISTEN_FILE=/tmp/headplane-listen

WORKDIR /app
CMD [ "/app/build/server/index.js" ]

FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS debug-shell
ENV TZ="Asia/Jakarta"
RUN [ ! -f /etc/localtime ] && ln -s /usr/share/zoneinfo/$TZ /etc/localtime; 	\
    echo $TZ > /etc/timezone

RUN --mount=type=cache,target=/var/lib/apt/lists,sharing=locked \
    --mount=type=cache,target=/var/cache/apt,sharing=locked \
    set -eux; \
    apt update -y; \
    apt install -y --no-install-recommends ca-certificates curl; \
    apt-mark showmanual > /savedAptMark.txt
RUN set -eux;   \
    apt-mark auto '.*' > /dev/null ;    \
    apt-mark manual $(cat /savedAptMark.txt) > /dev/null;       \
    apt-get purge -y --auto-remove -o APT::AutoRemove::RecommendsImportant=false;     \
    apt-get clean;     \
    apt-get autoclean;     \
    rm -rf /var/lib/apt/lists/*

COPY --from=js-base /run/build /app/build
COPY --from=js-base /run/drizzle /app/drizzle

COPY --from=go-base /bin/hp_agent /usr/libexec/headplane/agent
COPY --from=go-base /var/lib/headplane /var/lib/headplane
COPY --from=go-base /bin/hp_healthcheck /bin/hp_healthcheck

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["/bin/hp_healthcheck"]

ENV HEADPLANE_LISTEN_FILE=/tmp/headplane-listen

WORKDIR /app
CMD [ "node", "/app/build/server/index.js" ]
