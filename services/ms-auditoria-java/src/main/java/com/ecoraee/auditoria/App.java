package com.ecoraee.auditoria;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;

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
    private static HikariDataSource dataSource;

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
        HikariConfig config = new HikariConfig();
        config.setPoolName("ecoraee-auditoria-pool");
        config.setConnectionTimeout(5000);
        config.setConnectionTestQuery("SELECT 1");

        if (rawUrl.startsWith("mysql://")) {
            Class.forName("com.mysql.cj.jdbc.Driver");
            URI uri = new URI(rawUrl);
            String dbUser = "";
            String dbPass = "";
            String userInfo = uri.getUserInfo();
            if (userInfo != null && userInfo.contains(":")) {
                String[] parts = userInfo.split(":", 2);
                dbUser = URLDecoder.decode(parts[0], StandardCharsets.UTF_8);
                dbPass = URLDecoder.decode(parts[1], StandardCharsets.UTF_8);
            }
            String host = uri.getHost();
            int port = uri.getPort() > 0 ? uri.getPort() : 3306;
            String dbName = uri.getPath().replaceFirst("^/", "");
            String jdbcUrl = "jdbc:mysql://" + host + ":" + port + "/" + dbName
                    + "?useSSL=false&allowPublicKeyRetrieval=true&connectTimeout=5000&socketTimeout=10000&characterEncoding=UTF-8";

            config.setJdbcUrl(jdbcUrl);
            config.setUsername(dbUser);
            config.setPassword(dbPass);
            config.setMaximumPoolSize(10);
            config.setMinimumIdle(2);
            config.setIdleTimeout(300000);
            config.setMaxLifetime(1200000);
            dbEngine = "mysql";
            dataSource = new HikariDataSource(config);
            System.out.println("📡 [ms-auditoria-java] Pool HikariCP configurado para Amazon RDS MySQL (" + host + ":" + port + "/" + dbName + ")");
        } else {
            Class.forName("org.sqlite.JDBC");
            String sqlitePath = cleanEnv("SQLITE_PATH", "/data/ecoraee.db");
            String jdbcUrl = "jdbc:sqlite:" + sqlitePath + "?busy_timeout=10000";
            config.setJdbcUrl(jdbcUrl);
            config.setMaximumPoolSize(2);
            config.setMinimumIdle(1);
            dbEngine = "sqlite";
            dataSource = new HikariDataSource(config);
            System.out.println("📁 [ms-auditoria-java] Pool HikariCP configurado para SQLite compartido (" + sqlitePath + ")");
        }

        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            if (dataSource != null && !dataSource.isClosed()) {
                dataSource.close();
            }
        }));
    }

    private static Connection getConnection() throws SQLException {
        return dataSource.getConnection();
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
        exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-User-Id, X-User-Name, X-Client-City");
        exchange.getResponseHeaders().set("Access-Control-Expose-Headers", "X-Geo-Warning");
        exchange.getResponseHeaders().set("X-Microservice", "ms-auditoria-java (Java 17)");

        byte[] bytes = gson.toJson(body).getBytes(StandardCharsets.UTF_8);
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }

        String path = exchange.getRequestURI().getPath();
        if (!"/health".equals(path) || status >= 400) {
            boolean geoWarn = exchange.getResponseHeaders().getFirst("X-Geo-Warning") != null;
            Map<String, Object> logEvent = new LinkedHashMap<>();
            logEvent.put("timestamp", java.time.Instant.now().toString());
            logEvent.put("level", (status >= 400 || geoWarn) ? "WARN" : "INFO");
            logEvent.put("service", "ms-auditoria-java");
            logEvent.put("language", "Java 17 (JDK HttpServer)");
            logEvent.put("method", exchange.getRequestMethod());
            logEvent.put("path", path);
            logEvent.put("status", status);
            logEvent.put("client_ip", extractClientIp(exchange));
            String op = exchange.getRequestHeaders().getFirst("X-User-Name");
            String zn = exchange.getRequestHeaders().getFirst("X-Client-City");
            logEvent.put("operator", op != null ? op.trim().toLowerCase() : "admin uide");
            logEvent.put("zone", zn != null ? zn.trim().toLowerCase() : "quito");
            logEvent.put("geo_warning", geoWarn);
            System.out.println(gson.toJson(logEvent));
        }
    }

    private static boolean handleOptions(HttpExchange exchange) throws IOException {
        if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
            exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
            exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
            exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-User-Id, X-User-Name, X-Client-City");
            exchange.getResponseHeaders().set("Access-Control-Expose-Headers", "X-Geo-Warning");
            exchange.sendResponseHeaders(204, -1);
            return true;
        }
        return false;
    }

    private static String extractClientIp(HttpExchange exchange) {
        String raw = exchange.getRequestHeaders().getFirst("X-Forwarded-For");
        if (raw == null || raw.isBlank()) raw = exchange.getRequestHeaders().getFirst("CloudFront-Viewer-Address");
        if (raw == null || raw.isBlank()) raw = exchange.getRequestHeaders().getFirst("X-Real-IP");
        if ((raw == null || raw.isBlank()) && exchange.getRemoteAddress() != null) {
            raw = exchange.getRemoteAddress().getAddress().getHostAddress();
        }
        if (raw == null || raw.isBlank()) return "desconocida";
        if (raw.contains(",")) raw = raw.split(",")[0].trim();
        if (raw.contains(".") && raw.indexOf(':') > 0 && raw.indexOf(':') == raw.lastIndexOf(':')) {
            raw = raw.substring(0, raw.indexOf(':'));
        }
        return raw.trim();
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

            if ("POST".equalsIgnoreCase(exchange.getRequestMethod()) && path.endsWith("/evento")) {
                try {
                    String bodyStr = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                    @SuppressWarnings("unchecked")
                    Map<String, Object> body = gson.fromJson(bodyStr, Map.class);
                    String tabla = body != null && body.get("TablaAfectada") != null ? String.valueOf(body.get("TablaAfectada")).trim() : "Reporte";
                    String accion = body != null && body.get("AccionRealizada") != null ? String.valueOf(body.get("AccionRealizada")).trim().toUpperCase() : "INSERT";
                    String detalle = body != null && body.get("Detalle") != null ? String.valueOf(body.get("Detalle")).trim() : "";
                    if (detalle.isEmpty()) {
                        sendJson(exchange, 400, Map.of("success", false, "message", "Detalle es obligatorio"));
                        return;
                    }
                    String ip = extractClientIp(exchange);
                    String userName = exchange.getRequestHeaders().getFirst("X-User-Name");
                    userName = (userName == null || userName.isBlank()) ? "admin uide" : userName.trim().toLowerCase();
                    String rawCity = exchange.getRequestHeaders().getFirst("X-Client-City");
                    final String city = (rawCity == null || rawCity.isBlank()) ? "quito" : rawCity.trim().toLowerCase();
                    int uid = 1;
                    try {
                        String uidHdr = exchange.getRequestHeaders().getFirst("X-User-Id");
                        if (uidHdr != null && !uidHdr.isBlank()) uid = Integer.parseInt(uidHdr.trim());
                    } catch (NumberFormatException ignored) {}

                    String allowed = cleanEnv("ALLOWED_CITIES", "quito,cumbayá,cumbaya,campus uide,planta norte,planta sur,centro valle").toLowerCase();
                    boolean cityOk = Arrays.stream(allowed.split(",")).map(String::trim).anyMatch(c -> c.equals(city));
                    String ipL = ip.toLowerCase();
                    String extraIps = cleanEnv("ALLOWED_IP_PREFIXES", "").toLowerCase();
                    boolean extraIpOk = !extraIps.isBlank() && Arrays.stream(extraIps.split(","))
                            .map(String::trim)
                            .filter(s -> !s.isEmpty())
                            .anyMatch(ipL::startsWith);
                    boolean ipOk = extraIpOk || ipL.startsWith("127.") || ipL.startsWith("::1") || ipL.startsWith("10.") || ipL.startsWith("172.") || ipL.startsWith("192.168.") || ipL.startsWith("localhost");
                    List<String> reasons = new ArrayList<>();
                    if (!cityOk) reasons.add("ciudad '" + city + "' fuera de zona designada");
                    if (!ipOk) reasons.add("ip externa '" + ip + "' fuera de red autorizada");

                    String meta = "[ip: " + ip + " | operador: " + userName + " | zona: " + city + "]";
                    String fullDetail = detalle + " " + meta;
                    if (!reasons.isEmpty()) {
                        String warn = "ADVERTENCIA FUERA DE ZONA: " + String.join(", ", reasons);
                        fullDetail += " [" + warn + "]";
                        exchange.getResponseHeaders().set("X-Geo-Warning", warn);
                    }

                    String tsExpr = "mysql".equals(dbEngine) ? "CURRENT_TIMESTAMP" : "datetime('now', 'localtime')";
                    String insSql = "INSERT INTO Auditoria (IDUsuario, TablaAfectada, AccionRealizada, FechaHora, Detalle) VALUES (?, ?, ?, " + tsExpr + ", ?)";
                    try (Connection conn = getConnection();
                         PreparedStatement ps = conn.prepareStatement(insSql)) {
                        ps.setInt(1, uid);
                        ps.setString(2, tabla.length() > 60 ? tabla.substring(0, 60) : tabla);
                        ps.setString(3, accion.length() > 20 ? accion.substring(0, 20) : accion);
                        ps.setString(4, fullDetail);
                        ps.executeUpdate();
                    }
                    sendJson(exchange, 201, Map.of("success", true, "microservice", "ms-auditoria-java", "ip", ip, "message", "Evento registrado en auditoría"));
                    return;
                } catch (Exception e) {
                    sendJson(exchange, 500, Map.of("success", false, "message", "Error registrando evento (Java): " + e.getMessage()));
                    return;
                }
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
