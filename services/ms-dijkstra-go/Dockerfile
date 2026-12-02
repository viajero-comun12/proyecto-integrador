# Build stage
FROM golang:1.22-alpine AS build

WORKDIR /app

COPY go.mod .
COPY main.go .
RUN go mod tidy && CGO_ENABLED=0 GOOS=linux go build -ldflags="-w -s" -o ms-dijkstra-go .

# Run stage
FROM alpine:3.19
RUN apk add --no-cache ca-certificates tzdata

WORKDIR /app
COPY --from=build /app/ms-dijkstra-go .

EXPOSE 5002

CMD ["./ms-dijkstra-go"]
