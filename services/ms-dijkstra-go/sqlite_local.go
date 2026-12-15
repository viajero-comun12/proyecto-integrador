//go:build sqlite

package main

import (
	"database/sql"
	"fmt"
	"log"

	_ "modernc.org/sqlite"
)

func openSQLiteFallback(sqlitePath string) (*sql.DB, error) {
	dsn := fmt.Sprintf("file:%s?_pragma=busy_timeout(10000)&_pragma=foreign_keys(ON)", sqlitePath)
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("error abriendo SQLite (%s): %w", sqlitePath, err)
	}
	db.SetMaxOpenConns(1)
	if err := db.Ping(); err != nil {
		log.Printf("⚠️ SQLite ping inicial falló (se reintentará por petición): %v", err)
	} else {
		log.Printf("📁 [ms-dijkstra-go] Conectado a SQLite compartido (%s)", sqlitePath)
	}
	return db, nil
}
