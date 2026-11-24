import React, { useState, useEffect } from 'react';
import { Leaf, Database, Cloud, Settings, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { getBaseUrl, setBaseUrl } from '../../services/api';
import Modal from '../moleculas/Modal';
import Button from '../atomos/Button';
import Input from '../atomos/Input';

export function Navbar({ onToggleSidebar, activeAlertsCount = 0 }) {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [apiUrl, setApiUrl] = useState('');
  const [healthStatus, setHealthStatus] = useState(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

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

  const handleTestConnection = async () => {
    try {
      setTesting(true);
      setTestResult(null);
      const res = await fetch(`${apiUrl.trim().replace(/\/+$/, '')}/health`);
      if (res.ok) {
        const data = await res.json();
        setTestResult({ ok: true, message: `Conexión exitosa con ${data.service}`, data });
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

  return (
    <>
      {/* Franja Institucional UIDE Sólida (Granate #910048, Oro #EAAA00, Azul #002d72) */}
      <div className="flex h-1.5 w-full">
        <div className="w-7/12 bg-[#910048]" />
        <div className="w-2/12 bg-[#EAAA00]" />
        <div className="w-3/12 bg-[#002d72]" />
      </div>

      <header className="h-16 bg-white border-b border-slate-200/80 px-6 flex items-center justify-between sticky top-0 z-30 shadow-xs">
        {/* Identidad Institucional UIDE - Powered by ASU */}
        <div className="flex items-center gap-3.5">
          <img 
            src="/logo-uide.png" 
            alt="UIDE Powered by Arizona State University" 
            className="h-10 w-auto object-contain"
            onError={(e) => {
              // Fallback visual si la imagen no carga
              e.currentTarget.style.display = 'none';
            }}
          />

          <div className="h-8 w-px bg-[#910048]/30 hidden sm:block" />

          <div>
            <div className="flex items-center gap-2">
              <span className="font-black text-lg tracking-tight text-[#002d72]">
                EcoRAEE
              </span>
              <span className="text-xs px-2 py-0.5 rounded font-extrabold bg-[#910048] text-white uppercase tracking-wider shadow-xs">
                Cloud AWS
              </span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium hidden sm:block">
              Trazabilidad y Gestión RAEE · <span className="text-[#910048] font-semibold">UIDE</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Environment & AWS Status Badge */}
          <button
            onClick={() => {
              setApiUrl(getBaseUrl());
              setIsConfigOpen(true);
            }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#eff6ff] hover:bg-[#dbeafe] border border-[#002d72]/20 text-xs text-[#002d72] font-semibold transition-colors cursor-pointer"
            title="Configurar conexión con AWS EC2"
          >
            <Cloud className="w-4 h-4 text-[#002d72]" />
            <span>
              {healthStatus ? (healthStatus.database?.includes('RDS') ? 'AWS RDS + EC2' : 'FastAPI + EC2') : 'Configurar AWS'}
            </span>
            <span
              className={`inline-block w-2.5 h-2.5 rounded-full ${
                healthStatus ? 'bg-[#EAAA00] animate-pulse ring-2 ring-[#EAAA00]/40' : 'bg-rose-500'
              }`}
            />
          </button>

          {/* User Pill UIDE */}
          <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
            <div className="w-8 h-8 rounded-full bg-[#910048] text-[#EAAA00] font-black text-xs flex items-center justify-center shadow-xs border border-[#EAAA00]/40">
              UI
            </div>
            <div className="hidden md:block text-left">
              <p className="text-xs font-bold text-slate-800 leading-tight">Admin UIDE</p>
              <p className="text-[10px] text-slate-500 font-medium">Gestión RAEE ASU</p>
            </div>
          </div>
        </div>
      </header>

      {/* Modal de Conexión AWS */}
      <Modal
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title="Configuración de Conexión AWS (EcoRAEE Cloud)"
        subtitle="Permite conectar este frontend con el backend en Amazon EC2 o localmente"
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsConfigOpen(false)}>
              Cerrar
            </Button>
            <Button variant="primary" onClick={handleSaveConnection}>
              Guardar y Recargar
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <Input
              label="URL Base de la API (Backend en Amazon EC2 o Local)"
              placeholder="http://<IP-PUBLICA-EC2>:5000/api"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Ejemplo para AWS: <code>http://ec2-xx-xx-xx-xx.compute-1.amazonaws.com:5000/api</code> o <code>http://localhost:5000/api</code>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={RefreshCw}
              loading={testing}
              onClick={handleTestConnection}
            >
              Probar Conexión con Servidor
            </Button>
            <button
              type="button"
              onClick={() => setApiUrl('http://localhost:5000/api')}
              className="text-slate-500 hover:text-slate-800 text-xs underline cursor-pointer"
            >
              Restablecer a Localhost
            </button>
          </div>

          {testResult && (
            <div
              className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                testResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <div className="text-xs">
                <p className="font-bold">{testResult.message}</p>
                {testResult.data && (
                  <div className="mt-1 font-mono text-[11px] opacity-80">
                    <p>• Cómputo: {testResult.data.compute || 'EC2'}</p>
                    <p>• Base de Datos: {testResult.data.database}</p>
                    <p>• Almacenamiento: {testResult.data.storage_evidencias}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}

export default Navbar;
