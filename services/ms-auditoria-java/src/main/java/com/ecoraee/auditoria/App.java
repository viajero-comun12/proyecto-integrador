package com.ecoraee.auditoria;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.Executors;

public class App {
    private static final Gson gson = new GsonBuilder().serializeNulls().create();
    private static String dbEngine = "sqlite";
    private static String jdbcUrl = "";
    private static String dbUser = "";
    private static String dbPass = "";

    private static String cleanEnv(String key, String def) {
        String val = System.getenv(key);
        if (val == null || val.trim().isEmpty()) {
            return def;
        }
        val = val.trim();
        if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.substring(1, val.length() - 1);
        }
        return val.isEmpty() ? def : val;
    }

    private static void initDBConfig() throws Exception {
        String rawUrl = cleanEnv("DATABASE_URL", "");
        if (rawUrl.startsWith("mysql://")) {
            Class.forName("com.mysql.cj.jdbc.Driver");
            URI uri = new URI(rawUrl);
            String userInfo = uri.getUserInfo();
            if (userInfo != null && userInfo.contains(":")) {
                String[] parts = userInfo.split(":", 2);
                dbUser = URLDecoder.decode(parts[0], StandardCharsets.UTF_8);
                dbPass = URLDecoder.decode(parts[1], StandardCharsets.UTF_8);
            }
            String host = uri.getHost();
            int port = uri.getPort() > 0 ? uri.getPort() : 3306;
            String dbName = uri.getPath().replaceFirst("^/", "");
            jdbcUrl = "jdbc:mysql://" + host + ":" + port + "/" + dbName
                    + "?useSSL=false&allowPublicKeyRetrieval=true&connectTimeout=5000&socketTimeout=10000&characterEncoding=UTF-8";
            dbEngine = "mysql";
            System.out.println("📡 [ms-auditoria-java] Configurado para Amazon RDS MySQL (" + host + ":" + port + "/" + dbName + ")");
        } else {
            Class.forName("org.sqlite.JDBC");
            String sqlitePath = cleanEnv("SQLITE_PATH", "/data/ecoraee.db");
            jdbcUrl = "jdbc:sqlite:" + sqlitePath;
            dbEngine = "sqlite";
            System.out.println("📁 [ms-auditoria-java] Configurado para SQLite compartido (" + sqlitePath + ")");
        }
    }

    private static Connection getConnection() throws SQLException {
        if ("mysql".equals(dbEngine)) {
            return DriverManager.getConnection(jdbcUrl, dbUser, dbPass);
        }
        return DriverManager.getConnection(jdbcUrl);
    }

    private static Map<String, String> parseQuery(String query) {
        Map<String, String> params = new HashMap<>();
        if (query == null || query.isEmpty()) return params;
        for (String pair : query.split("&")) {
            int idx = pair.indexOf("=");
            if (idx > 0) {
                String key = URLDecoder.decode(pair.substring(0, idx), StandardCharsets.UTF_8);
                String val = URLDecoder.decode(pair.substring(idx + 1), StandardCharsets.UTF_8);
                params.put(key, val);
            }
        }
        return params;
    }

    private static void sendJson(HttpExchange exchange, int status, Object body) throws IOException {
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type, Authorization");
        exchange.getResponseHeaders().set("X-Microservice", "ms-auditoria-java (Java 17)");

        byte[] bytes = gson.toJson(body).getBytes(StandardCharsets.UTF_8);
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static boolean handleOptions(HttpExchange exchange) throws IOException {
        if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
            exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
            exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
            exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type, Authorization");
            exchange.sendResponseHeaders(204, -1);
            return true;
        }
        return false;
    }

    public static void main(String[] args) throws Exception {
        initDBConfig();
        int port = Integer.parseInt(cleanEnv("PORT", "5004"));

        HttpServer server = HttpServer.create(new InetSocketAddress("0.0.0.0", port), 0);
        server.setExecutor(Executors.newFixedThreadPool(8));

        // Root info
        server.createContext("/", exchange -> {
            if (handleOptions(exchange)) return;
            if (!"/".equals(exchange.getRequestURI().getPath())) {
                sendJson(exchange, 404, Map.of("success", false, "message", "Endpoint no encontrado en ms-auditoria-java"));
                return;
            }
            Map<String, Object> info = new LinkedHashMap<>();
            info.put("service", "EcoRAEE Microservicio de Auditoría e Inmutabilidad");
            info.put("language", "Java 17 (JDK HttpServer + JDBC)");
            info.put("status", "running");
            info.put("database", dbEngine);
            info.put("endpoints", List.of("GET /health", "GET /api/auditoria"));
            sendJson(exchange, 200, info);
        });

        // Health Check
        server.createContext("/health", exchange -> {
            if (handleOptions(exchange)) return;
            boolean dbConnected = false;
            try (Connection conn = getConnection();
                 Statement st = conn.createStatement();
                 ResultSet rs = st.executeQuery("SELECT 1")) {
                dbConnected = rs.next();
            } catch (Exception ignored) {
            }
            Map<String, Object> health = new LinkedHashMap<>();
            health.put("status", "UP");
            health.put("service", "ms-auditoria-java");
            health.put("display_name", "Auditoría y Cumplimiento");
            health.put("language", "Java 17");
            health.put("port", port);
            health.put("db_engine", dbEngine);
            health.put("db_connected", dbConnected);
            health.put("timestamp", Instant.now().toString());
            sendJson(exchange, 200, health);
        });

        // GET /api/auditoria
        server.createContext("/api/auditoria", exchange -> {
            if (handleOptions(exchange)) return;

            String path = exchange.getRequestURI().getPath();
            if (path.endsWith("/health")) {
                Map<String, Object> health = new LinkedHashMap<>();
                health.put("status", "UP");
                health.put("service", "ms-auditoria-java");
                health.put("language", "Java 17");
                sendJson(exchange, 200, health);
                return;
            }

            Map<String, String> q = parseQuery(exchange.getRequestURI().getRawQuery());
            String tabla = q.get("tabla");
            String accion = q.get("accion");
            int limit = 50;
            try {
                if (q.containsKey("limit")) {
                    limit = Math.max(1, Math.min(500, Integer.parseInt(q.get("limit"))));
                }
            } catch (NumberFormatException ignored) {
            }

            StringBuilder sql = new StringBuilder("""
                SELECT
                    a.IDAuditoria,
                    a.TablaAfectada,
                    a.AccionRealizada,
                    a.FechaHora,
                    a.Detalle,
                    u.IDUsuario,
                    u.Nombre as NombreUsuario,
                    u.Correo as CorreoUsuario,
                    r.NombreRol
                FROM Auditoria a
                LEFT JOIN Usuario u ON a.IDUsuario = u.IDUsuario
                LEFT JOIN Rol r ON u.IDRol = r.IDRol
                WHERE 1=1
            """);
            List<Object> params = new ArrayList<>();
            if (tabla != null && !tabla.isEmpty()) {
                sql.append(" AND a.TablaAfectada = ?");
                params.add(tabla);
            }
            if (accion != null && !accion.isEmpty()) {
                sql.append(" AND a.AccionRealizada = ?");
                params.add(accion);
            }
            sql.append(" ORDER BY a.IDAuditoria DESC LIMIT ?");
            params.add(limit);

            try (Connection conn = getConnection();
                 PreparedStatement ps = conn.prepareStatement(sql.toString())) {
                for (int i = 0; i < params.size(); i++) {
                    Object p = params.get(i);
                    if (p instanceof Integer) {
                        ps.setInt(i + 1, (Integer) p);
                    } else {
                        ps.setString(i + 1, String.valueOf(p));
                    }
                }
                List<Map<String, Object>> logs = new ArrayList<>();
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) {
                        Map<String, Object> row = new LinkedHashMap<>();
                        row.put("IDAuditoria", rs.getInt("IDAuditoria"));
                        row.put("TablaAfectada", rs.getString("TablaAfectada"));
                        row.put("AccionRealizada", rs.getString("AccionRealizada"));
                        row.put("FechaHora", rs.getString("FechaHora"));
                        row.put("Detalle", rs.getString("Detalle"));
                        int uid = rs.getInt("IDUsuario");
                        row.put("IDUsuario", rs.wasNull() ? null : uid);
                        row.put("NombreUsuario", rs.getString("NombreUsuario"));
                        row.put("CorreoUsuario", rs.getString("CorreoUsuario"));
                        row.put("NombreRol", rs.getString("NombreRol"));
                        logs.add(row);
                    }
                }
                Map<String, Object> resp = new LinkedHashMap<>();
                resp.put("success", true);
                resp.put("microservice", "ms-auditoria-java");
                resp.put("count", logs.size());
                resp.put("data", logs);
                sendJson(exchange, 200, resp);
            } catch (Exception e) {
                sendJson(exchange, 500, Map.of("success", false, "message", "Error consultando auditoría (Java): " + e.getMessage()));
            }
        });

        server.start();
        System.out.println("🚀 [ms-auditoria-java] Microservicio Java 17 de Auditoría escuchando en :" + port);
    }
}
