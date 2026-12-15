//go:build !sqlite

package main

import (
	"database/sql"
	"fmt"
)

func openSQLiteFallback(sqlitePath string) (*sql.DB, error) {
	return nil, fmt.Errorf("DATABASE_URL (mysql://...) es requerido en este build AWS ligero sin SQLite (compile con -tags sqlite para uso local)")
}
