# Build stage
FROM golang:1.22-alpine AS build

WORKDIR /app

ARG ENABLE_SQLITE=false

COPY go.mod .
COPY *.go ./
RUN if [ "$ENABLE_SQLITE" = "true" ]; then \
      go mod tidy && CGO_ENABLED=0 GOOS=linux go build -tags sqlite -ldflags="-w -s" -o ms-dijkstra-go . ; \
    else \
      go mod download github.com/go-sql-driver/mysql && go mod tidy && CGO_ENABLED=0 GOOS=linux go build -ldflags="-w -s" -o ms-dijkstra-go . ; \
    fi

# Run stage
FROM alpine:3.19
RUN apk add --no-cache ca-certificates tzdata

WORKDIR /app
COPY --from=build /app/ms-dijkstra-go .

EXPOSE 5002

CMD ["./ms-dijkstra-go"]
