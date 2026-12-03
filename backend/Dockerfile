# bustar-api — 개발용 이미지(의존성은 vendor/ 에서, 빌드 중 네트워크 없음)
FROM golang:1.26.8-alpine3.24 AS build
WORKDIR /src
ENV CGO_ENABLED=0 GOFLAGS="-mod=vendor -buildvcs=false" GOPROXY=off
COPY . .
RUN go build -trimpath -ldflags="-s -w" -o /out/bustar-api ./cmd/api

FROM alpine:3.24
RUN adduser -D -H -u 10001 bustar
COPY --from=build /out/bustar-api /usr/local/bin/bustar-api
USER bustar
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/bustar-api"]
