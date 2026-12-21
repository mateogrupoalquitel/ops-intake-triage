import { useState } from 'react';
import Dashboard from './components/Dashboard.jsx';
import OrderForm from './components/OrderForm.jsx';

// Navegación simple por estado: { view: 'dashboard' } | { view: 'form', orderId?: number }
export default function App() {
  const [route, setRoute] = useState({ view: 'dashboard' });
  const [flash, setFlash] = useState(null);

  const goDashboard = (message) => {
    setFlash(message || null);
    setRoute({ view: 'dashboard' });
  };

  return (
    <div className="app">
      <header className="topbar">
        <h1 onClick={() => goDashboard()}>Ops Intake &amp; Triage</h1>
        {route.view === 'dashboard' && (
          <button className="btn primary" onClick={() => setRoute({ view: 'form' })}>
            + Nuevo pedido
          </button>
        )}
      </header>
      <main>
        {route.view === 'dashboard' ? (
          <Dashboard
            flash={flash}
            onDismissFlash={() => setFlash(null)}
            onEdit={(id) => setRoute({ view: 'form', orderId: id })}
          />
        ) : (
          <OrderForm orderId={route.orderId} onDone={goDashboard} onCancel={() => goDashboard()} />
        )}
      </main>
    </div>
  );
}
