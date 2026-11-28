import React from 'react';

import { Button } from '@/shared/ui/button';

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('PNA render error', error, info);
  }

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-8">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-8 space-y-4">
          <div className="text-xs font-bold uppercase tracking-wider text-rose-600">
            Error de interfaz
          </div>
          <h1 className="text-2xl font-black text-slate-900">
            La pantalla no pudo renderizarse
          </h1>
          <p className="text-sm text-slate-600">
            La información guardada no se perdió. Puedes recargar la vista para continuar.
          </p>
          <pre className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 overflow-auto max-h-40 text-slate-700">
            {this.state.error.message}
          </pre>
          <div className="flex gap-2">
            <Button onClick={() => window.location.reload()}>Recargar aplicación</Button>
            <Button
              variant="outline"
              onClick={() => this.setState({ error: null })}
            >
              Reintentar
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
