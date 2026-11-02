import React from 'react';
import Navbar from '../organismos/Navbar';
import Sidebar from '../organismos/Sidebar';

export function MainLayout({
  children,
  currentTab,
  onSelectTab,
  alertsCount = 0
}) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar activeAlertsCount={alertsCount} />
      
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          currentTab={currentTab}
          onSelectTab={onSelectTab}
          alertsCount={alertsCount}
        />

        <main className="flex-1 overflow-y-auto p-6 md:p-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}

export default MainLayout;

