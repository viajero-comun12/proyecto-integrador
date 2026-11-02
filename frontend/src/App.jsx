import React, { useState, useEffect } from 'react';
import MainLayout from './components/plantillas/MainLayout';
import DashboardPage from './pages/DashboardPage';
import DispositivosPage from './pages/DispositivosPage';
import SolicitudesPage from './pages/SolicitudesPage';
import EvaluacionesPage from './pages/EvaluacionesPage';
import CentrosPage from './pages/CentrosPage';
import InventarioPage from './pages/InventarioPage';
import RedFlujoPage from './pages/RedFlujoPage';
import AuditoriaPage from './pages/AuditoriaPage';
import { inventarioService } from './services/centroService';

export function App() {
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [alertsCount, setAlertsCount] = useState(0);

  const loadAlertsCount = async () => {
    try {
      const alertas = await inventarioService.getAlertas();
      const active = (alertas || []).filter(a => a.Activa === 1).length;
      setAlertsCount(active);
    } catch {
      // Ignorar en caso de reconexión
    }
  };

  useEffect(() => {
    loadAlertsCount();
    const interval = setInterval(loadAlertsCount, 15000);
    return () => clearInterval(interval);
  }, []);

  const renderContent = () => {
    switch (currentTab) {
      case 'dashboard':
        return <DashboardPage onNavigate={(tab) => setCurrentTab(tab)} />;
      case 'dispositivos':
        return <DispositivosPage />;
      case 'solicitudes':
        return <SolicitudesPage />;
      case 'evaluaciones':
        return <EvaluacionesPage />;
      case 'centros':
        return <CentrosPage />;
      case 'inventario':
        return <InventarioPage />;
      case 'red':
        return <RedFlujoPage />;
      case 'auditoria':
        return <AuditoriaPage />;
      default:
        return <DashboardPage onNavigate={(tab) => setCurrentTab(tab)} />;
    }
  };

  return (
    <MainLayout
      currentTab={currentTab}
      onSelectTab={setCurrentTab}
      alertsCount={alertsCount}
    >
      {renderContent()}
    </MainLayout>
  );
}

export default App;
