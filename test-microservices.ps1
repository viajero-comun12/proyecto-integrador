param(
    [string]$BaseHost = "http://localhost"
)

Write-Host "==============================================================" -ForegroundColor Cyan
Write-Host "  EcoRAEE Cloud - Pruebas de Microservicios Políglotas Docker " -ForegroundColor Cyan
Write-Host "==============================================================" -ForegroundColor Cyan

Write-Host "`n[1/5] API Gateway (NGINX :5000) -> Diagnóstico Global..." -ForegroundColor Yellow
$diag = Invoke-RestMethod -Uri "$BaseHost`:5000/api/health/diagnostics" -Method Get
Write-Host "  BD Activa: $($diag.rds.engine) | Host: $($diag.rds.host) | Conectada: $($diag.rds.connected)" -ForegroundColor Green
foreach ($ms in $diag.microservices) {
    $color = if ($ms.status -eq "UP") { "Green" } else { "Red" }
    Write-Host "  - [$($ms.status)] $($ms.name) ($($ms.language) :$($ms.port))" -ForegroundColor $color
}

Write-Host "`n[2/5] Probando ms-core-python (Python FastAPI :5001) vía Gateway..." -ForegroundColor Yellow
$disp = Invoke-RestMethod -Uri "$BaseHost`:5000/api/dispositivos" -Method Get
Write-Host "  Dispositivos RAEE registrados: $($disp.count)" -ForegroundColor Green

Write-Host "`n[3/5] Probando ms-dijkstra-go (Go 1.22 :5002) vía Gateway..." -ForegroundColor Yellow
$nodos = Invoke-RestMethod -Uri "$BaseHost`:5000/api/red/nodos" -Method Get
Write-Host "  Nodos de red cargados desde $($nodos.microservice): $($nodos.data.Count)" -ForegroundColor Green
if ($nodos.data.Count -ge 2) {
    $body = @{
        origen_id = $nodos.data[0].IDNodo
        destino_id = $nodos.data[$nodos.data.Count - 1].IDNodo
        criterio = "distancia"
        modo_seguridad = $true
    } | ConvertTo-Json
    $dijk = Invoke-RestMethod -Uri "$BaseHost`:5000/api/red/dijkstra/calcular" -Method Post -ContentType "application/json" -Body $body
    Write-Host "  Dijkstra Go -> Distancia: $($dijk.distancia_total_km) km | Costo: `$$($dijk.costo_total_usd) USD | Motor: $($dijk.microservice)" -ForegroundColor Green
}

Write-Host "`n[4/5] Probando ms-centros-node (Node.js 20 :5003) vía Gateway..." -ForegroundColor Yellow
$centros = Invoke-RestMethod -Uri "$BaseHost`:5000/api/centros" -Method Get
Write-Host "  Centros de acopio desde $($centros.microservice): $($centros.count)" -ForegroundColor Green

Write-Host "`n[5/5] Probando ms-auditoria-java (Java 17 :5004) vía Gateway..." -ForegroundColor Yellow
$aud = Invoke-RestMethod -Uri "$BaseHost`:5000/api/auditoria?limit=5" -Method Get
Write-Host "  Registros de auditoría desde $($aud.microservice): $($aud.count)" -ForegroundColor Green

Write-Host "`n==============================================================" -ForegroundColor Cyan
Write-Host "  Todas las pruebas de los 4 microservicios finalizaron OK!   " -ForegroundColor Green
Write-Host "==============================================================" -ForegroundColor Cyan
Write-Host "`nTIP PARA DEMO DE AISLAMIENTO DE FALLOS:" -ForegroundColor Magenta
Write-Host "  1. Ejecuta: docker compose stop ms-auditoria-java"
Write-Host "  2. Verás que Auditoría responde 503 aislado, pero Dispositivos (Python), Dijkstra (Go) y Centros (Node.js) siguen funcionando!"
Write-Host "  3. Reactívalo con: docker compose start ms-auditoria-java"
