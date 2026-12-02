import React, { useState, useEffect } from 'react';
import Navbar from '../organismos/Navbar';
import Sidebar from '../organismos/Sidebar';

export function MainLayout({
  children,
  currentTab,
  onSelectTab,
  alertsCount = 0
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Cerrar el menú móvil automáticamente al cambiar a pantalla de escritorio
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSelectTab = (tabId) => {
    onSelectTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans overflow-x-hidden">
      <Navbar
        activeAlertsCount={alertsCount}
        onToggleSidebar={() => setMobileMenuOpen((prev) => !prev)}
        isSidebarOpen={mobileMenuOpen}
      />

      <div className="flex flex-1 min-w-0 relative">
        <Sidebar
          currentTab={currentTab}
          onSelectTab={handleSelectTab}
          alertsCount={alertsCount}
          isOpen={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
        />

        <main className="flex-1 min-w-0 w-full px-3.5 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
          <div className="max-w-7xl mx-auto w-full min-w-0">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export default MainLayout;
