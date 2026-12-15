import React, { useState, useEffect } from 'react';
import {
  Database,
  Cloud,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Menu,
  X,
  HardDrive,
  Bell,
  Server
} from 'lucide-react';
import { getBaseUrl, setBaseUrl } from '../../services/api';
import { getClientOriginMeta } from '../../services/inputNormalizer';
import Modal from '../moleculas/Modal';
import Button from '../atomos/Button';
import Input from '../atomos/Input';

export function Navbar({ onToggleSidebar, isSidebarOpen = false, activeAlertsCount = 0 }) {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [apiUrl, setApiUrl] = useState('');
  const [healthStatus, setHealthStatus] = useState(null);
  const [diagnostics, setDiagnostics] = useState(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [meshLoading, setMeshLoading] = useState(false);
  const [meshResult, setMeshResult] = useState(null);

  useEffect(() => {
    setApiUrl(getBaseUrl());
    checkConnection();
  }, []);

  const checkConnection = async () => {
    try {
      const res = await fetch(`${getBaseUrl()}/health`);
      if (res.ok) {
        const data = await res.json();
        setHealthStatus(data);
      } else {
        setHealthStatus(null);
      }
    } catch {
      setHealthStatus(null);
    }
  };

  const loadDiagnostics = async (targetBaseUrl) => {
    const base = (targetBaseUrl || getBaseUrl()).trim().replace(/\/+$/, '');
    try {
      setDiagLoading(true);
      const res = await fetch(`${base}/health/diagnostics`);
      if (res.ok) {
        const data = await res.json();
        setDiagnostics(data);
      } else {
        setDiagnostics(null);
      }
    } catch {
      setDiagnostics(null);
    } finally {
      setDiagLoading(false);
    }
  };

  const handleOpenModal = () => {
    const current = getBaseUrl();
    setApiUrl(current);
    setTestResult(null);
    setMeshResult(null);
    setIsConfigOpen(true);
    loadDiagnostics(current);
  };

  const handleRunMeshTest = async () => {
    const base = (apiUrl || getBaseUrl()).trim().replace(/\/+$/, '');
    try {
      setMeshLoading(true);
      const originMeta = getClientOriginMeta();
      const res = await fetch(`${base}/microservices/mesh-test`, {
        headers: {
          'X-User-Id': String(originMeta.userId || 1),
          'X-User-Name': originMeta.userName || 'admin uide',
          'X-Client-City': originMeta.city || 'quito',
        },
      });
      if (res.ok) {
        const data = await res.json();
        setMeshResult(data);
      } else {
        setMeshResult({ error: `HTTP ${res.status}` });
      }
    } catch (e) {
      setMeshResult({ error: e.message });
    } finally {
      setMeshLoading(false);
    }
  };

  const handleTestConnection = async () => {
    try {
      setTesting(true);
      setTestResult(null);
      const cleanUrl = apiUrl.trim().replace(/\/+$/, '');
      const res = await fetch(`${cleanUrl}/health`);
      if (res.ok) {
        const data = await res.json();
        setTestResult({ ok: true, message: `Conexión exitosa con ${data.service}`, data });
        await loadDiagnostics(cleanUrl);
      } else {
        setTestResult({ ok: false, message: `El servidor respondió con código ${res.status}` });
      }
    } catch (e) {
      setTestResult({ ok: false, message: `Error conectando con ${apiUrl}: ${e.message}` });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveConnection = () => {
    setBaseUrl(apiUrl.trim());
    setIsConfigOpen(false);
    checkConnection();
    window.location.reload();
  };

  const isRdsLive = healthStatus?.database_live?.is_rds || healthStatus?.database?.includes('RDS');

  return (
    <>
      {/* Franja Institucional UIDE Sólida (Granate #910048, Oro #EAAA00, Azul #002d72) */}
      <div className="flex h-1.5 w-full sticky top-0 z-40">
        <div className="w-7/12 bg-[#910048]" />
        <div className="w-2/12 bg-[#EAAA00]" />
        <div className="w-3/12 bg-[#002d72]" />
      </div>

      <header className="h-14 sm:h-16 bg-white border-b border-slate-200/80 px-3 sm:px-6 flex items-center justify-between gap-2 sticky top-1.5 z-30 shadow-xs">
        {/* Izquierda: Botón Menú Móvil + Identidad Institucional UIDE */}
        <div className="flex items-center gap-2 sm:gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="lg:hidden p-2 -ml-1 rounded-lg text-[#002d72] hover:bg-slate-100 active:bg-slate-200 transition-colors cursor-pointer shrink-0"
            aria-label={isSidebarOpen ? 'Cerrar navegación' : 'Abrir navegación'}
          >
            {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          <img
            src="/logo-uide.png"
            alt="UIDE Powered by Arizona State University"
            className="h-8 sm:h-10 w-auto object-contain hidden sm:block shrink-0"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
          <img
            src="/isotipo-uide.png"
            alt="UIDE"
            className="h-7 w-7 object-contain sm:hidden shrink-0"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />

          <div className="h-8 w-px bg-[#910048]/30 hidden sm:block shrink-0" />

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="font-black text-base sm:text-lg tracking-tight text-[#002d72] truncate">
                EcoRAEE
              </span>
              <span className="text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 rounded font-extrabold bg-[#910048] text-white uppercase tracking-wider shadow-xs shrink-0">
                AWS
              </span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium hidden md:block truncate">
              Trazabilidad y Gestión RAEE · <span className="text-[#910048] font-semibold">UIDE</span>
            </p>
          </div>
        </div>

        {/* Derecha: Estado AWS en Vivo + Perfil */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={handleOpenModal}
            className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
              healthStatus
                ? isRdsLive
                  ? 'bg-[#eff6ff] hover:bg-[#dbeafe] border-[#002d72]/30 text-[#002d72]'
                  : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-800'
            }`}
            title="Ver estado en vivo de AWS (RDS, S3, SNS) y configurar conexión EC2"
          >
            <Cloud className="w-4 h-4 shrink-0" />
            <span className="hidden xs:inline sm:inline">
              {healthStatus
                ? isRdsLive
                  ? 'RDS + EC2'
                  : 'SQLite Local'
                : 'Sin Conexión'}
            </span>
            <span
              className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
                healthStatus
                  ? isRdsLive
                    ? 'bg-emerald-500 animate-pulse ring-2 ring-emerald-300'
                    : 'bg-[#EAAA00] animate-pulse ring-2 ring-[#EAAA00]/40'
                  : 'bg-rose-500'
              }`}
            />
          </button>

          {/* User Pill UIDE */}
          <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-slate-200">
            <div className="w-8 h-8 rounded-full bg-[#910048] text-[#EAAA00] font-black text-xs flex items-center justify-center shadow-xs border border-[#EAAA00]/40">
              UI
            </div>
            <div className="hidden lg:block text-left">
              <p className="text-xs font-bold text-slate-800 leading-tight">Admin UIDE</p>
              <p className="text-[10px] text-slate-500 font-medium">Gestión RAEE ASU</p>
            </div>
          </div>
        </div>
      </header>

      {/* Modal de Conexión y Diagnóstico AWS en Vivo */}
      <Modal
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title="Monitor AWS en Vivo y Conexión EC2"
        subtitle="Verifica en tiempo real si estás conectado a Amazon RDS, S3 y SNS"
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsConfigOpen(false)}>
              Cerrar
            </Button>
            <Button variant="primary" onClick={handleSaveConnection}>
              Guardar URL y Recargar
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          {/* Bloque de URL API */}
          <div>
            <Input
              label="URL Base de la API (Backend en Amazon EC2 o Local)"
              placeholder="http://<IP-PUBLICA-EC2>:5000/api"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Ejemplo AWS: <code className="break-all">http://54.xx.xx.xx:5000/api</code>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={RefreshCw}
              loading={testing || diagLoading}
              onClick={handleTestConnection}
            >
              Verificar RDS / S3 / SNS ahora
            </Button>
            <button
              type="button"
              onClick={() => setApiUrl('http://localhost:5000/api')}
              className="text-slate-500 hover:text-slate-800 text-xs underline cursor-pointer"
            >
              Restablecer a Localhost
            </button>
          </div>

          {testResult && !testResult.ok && (
            <div className="p-3 rounded-xl border bg-rose-50 border-rose-200 text-rose-900 flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <p className="font-semibold break-all">{testResult.message}</p>
            </div>
          )}

          {/* Panel de Diagnóstico Real de Servicios AWS */}
          {diagnostics && (
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <Server className="w-4 h-4 text-[#002d72]" />
                  Estado Real en Tiempo Real (Consultado al Backend)
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  {new Date(diagnostics.timestamp).toLocaleTimeString()}
                </span>
              </div>

              {/* 1. Amazon RDS / Base de datos */}
              <div
                className={`p-3.5 rounded-xl border ${
                  diagnostics.rds?.connected && diagnostics.rds?.is_rds
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : diagnostics.rds?.connected
                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                    : 'bg-rose-50 border-rose-200 text-rose-950'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="font-bold flex items-center gap-1.5">
                    <Database className="w-4 h-4 shrink-0" />
                    Base de Datos: {diagnostics.rds?.is_rds ? `Amazon RDS (${diagnostics.rds.engine.toUpperCase()})` : 'SQLite Local (NO es RDS)'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    diagnostics.rds?.connected ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                  }`}>
                    {diagnostics.rds?.connected ? 'Conectada' : 'Error'}
                  </span>
                </div>
                <p className="font-mono text-[11px] break-all opacity-90">
                  Host: <strong>{diagnostics.rds?.host}</strong> · BD: <strong>{diagnostics.rds?.database_name}</strong>
                </p>
                {diagnostics.rds?.counts && (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mt-2.5 text-center">
                    {Object.entries(diagnostics.rds.counts).map(([tbl, count]) => (
                      <div key={tbl} className="bg-white/80 border border-black/10 rounded-lg py-1.5 px-1">
                        <div className="font-mono font-black text-sm text-slate-900">{count}</div>
                        <div className="text-[9px] font-semibold text-slate-600 truncate">{tbl}</div>
                      </div>
                    ))}
                  </div>
                )}
                {diagnostics.rds?.last_audit && (
                  <div className="mt-2.5 p-2 rounded-lg bg-white/80 border border-black/10 text-[11px]">
                    <span className="font-bold text-slate-700">Última escritura registrada en esta BD: </span>
                    <span className="font-mono text-[#910048] font-bold">
                      #{diagnostics.rds.last_audit.IDAuditoria} [{diagnostics.rds.last_audit.AccionRealizada} {diagnostics.rds.last_audit.TablaAfectada}]
                    </span>{' '}
                    <span className="text-slate-700">{diagnostics.rds.last_audit.Detalle}</span>
                  </div>
                )}
                {diagnostics.rds?.error && (
                  <p className="mt-2 text-rose-700 font-semibold break-all">Error: {diagnostics.rds.error}</p>
                )}
              </div>

              {/* 1b. Amazon ElastiCache (Redis) */}
              {diagnostics.elasticache && (
                <div
                  className={`p-3 rounded-xl border ${
                    diagnostics.elasticache.connected
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold flex items-center gap-1.5">
                      <Database className="w-4 h-4 shrink-0 text-[#910048]" />
                      Amazon ElastiCache (Redis): <code className="font-mono text-[11px]">{diagnostics.elasticache.host}</code>
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      diagnostics.elasticache.connected ? 'bg-emerald-600 text-white' : 'bg-slate-500 text-white'
                    }`}>
                      {diagnostics.elasticache.connected
                        ? `Activo (${diagnostics.elasticache.hits} HIT / ${diagnostics.elasticache.misses} MISS)`
                        : 'Directo a RDS'}
                    </span>
                  </div>
                  {diagnostics.elasticache.error && (
                    <p className="mt-1 text-[11px] text-slate-600 break-all">
                      {diagnostics.elasticache.error}
                    </p>
                  )}
                </div>
              )}

              {/* 2. Amazon S3 */}
              <div
                className={`p-3 rounded-xl border ${
                  diagnostics.s3?.connected
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold flex items-center gap-1.5">
                    <HardDrive className="w-4 h-4 shrink-0" />
                    Amazon S3 Evidencias: <code className="font-mono">{diagnostics.s3?.bucket}</code>
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    diagnostics.s3?.connected ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                  }`}>
                    {diagnostics.s3?.connected ? `Conectado (${diagnostics.s3.objects_count} archivos)` : 'Requiere Ajuste'}
                  </span>
                </div>
                {diagnostics.s3?.error && (
                  <p className="mt-1.5 text-[11px] font-medium text-amber-900 break-all">
                    Motivo: {diagnostics.s3.error}
                  </p>
                )}
              </div>

              {/* 3. Amazon SNS */}
              <div
                className={`p-3 rounded-xl border ${
                  diagnostics.sns?.connected && diagnostics.sns?.subscriptions_confirmed > 0
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold flex items-center gap-1.5">
                    <Bell className="w-4 h-4 shrink-0" />
                    Amazon SNS Notificaciones
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    diagnostics.sns?.connected && diagnostics.sns?.subscriptions_confirmed > 0
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-600 text-white'
                  }`}>
                    {diagnostics.sns?.connected
                      ? `${diagnostics.sns.subscriptions_confirmed} confirmada(s) / ${diagnostics.sns.subscriptions_pending} pendiente(s)`
                      : 'No Activo'}
                  </span>
                </div>
                {diagnostics.sns?.topic_arn && (
                  <p className="mt-1 font-mono text-[10px] break-all opacity-80">
                    ARN: {diagnostics.sns.topic_arn}
                  </p>
                )}
                {diagnostics.sns?.error && (
                  <p className="mt-1.5 text-[11px] font-medium text-amber-900 break-all">
                    Detalle: {diagnostics.sns.error}
                  </p>
                )}
              </div>

              {/* 4. Malla de Microservicios Políglotas (Docker) */}
              {diagnostics.microservices && diagnostics.microservices.length > 0 && (
                <div className="p-3.5 rounded-xl border border-[#002d72]/20 bg-[#eff6ff]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <span className="font-bold text-[#002d72] flex items-center gap-1.5">
                      <Server className="w-4 h-4 shrink-0" />
                      Microservicios Políglotas (ECS Fargate / Docker)
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono font-bold text-[#002d72]">
                        {diagnostics.microservices.filter(m => m.status === 'UP').length}/{diagnostics.microservices.length} activos
                      </span>
                      <button
                        type="button"
                        onClick={handleRunMeshTest}
                        disabled={meshLoading}
                        className="px-2.5 py-1 rounded-lg bg-[#910048] hover:bg-[#720038] text-white text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {meshLoading ? 'Orquestando...' : 'Probar Mesh Inter-Servicios'}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {diagnostics.microservices.map((ms) => (
                      <div
                        key={ms.id}
                        className={`p-2.5 rounded-lg border bg-white flex items-start justify-between gap-2 ${
                          ms.status === 'UP' ? 'border-emerald-200' : 'border-rose-300 bg-rose-50/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-xs truncate">{ms.name}</p>
                          <p className="font-mono text-[10px] text-[#910048] font-semibold">
                            {ms.language} · :{ms.port}
                            {ms.latency_ms != null && ` · ${ms.latency_ms} ms`}
                          </p>
                          <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{ms.domain}</p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
                            ms.status === 'UP' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                          }`}
                        >
                          {ms.status}
                        </span>
                      </div>
                    ))}
                  </div>

                  {meshResult && (
                    <div className="mt-3 pt-3 border-t border-[#002d72]/15 space-y-2">
                      {meshResult.error ? (
                        <p className="text-[11px] font-semibold text-rose-700">
                          Error ejecutando prueba de comunicación: {meshResult.error}
                        </p>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-extrabold text-[#002d72]">
                              Orquestación distribuida (Python → Node → Go → Java) · IP {meshResult.caller_ip}
                            </span>
                            <span className="font-mono font-bold text-[#910048]">
                              {meshResult.services_healthy} OK · {meshResult.total_latency_ms} ms total
                            </span>
                          </div>
                          <div className="space-y-1.5">
                            {(meshResult.hops || []).map((hop) => (
                              <div
                                key={hop.step}
                                className={`px-2.5 py-1.5 rounded-lg border text-[11px] flex flex-wrap items-center justify-between gap-2 ${
                                  hop.status === 'OK'
                                    ? 'bg-white border-emerald-200 text-slate-800'
                                    : 'bg-amber-50 border-amber-300 text-amber-950'
                                }`}
                              >
                                <div className="min-w-0">
                                  <span className="font-mono font-bold text-[#002d72]">
                                    #{hop.step} {hop.service}
                                  </span>{' '}
                                  <span className="text-slate-500">({hop.endpoint})</span>
                                  <p className="text-[10px] text-slate-600">{hop.summary}</p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px]">
                                  <span className="text-slate-500">{hop.latency_ms} ms</span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded font-bold ${
                                      hop.status === 'OK'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-200 text-amber-900'
                                    }`}
                                  >
                                    CB: {hop.circuit_breaker}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}

export default Navbar;
