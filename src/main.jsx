import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { error: null };
    }
    static getDerivedStateFromError(error) {
        return { error };
    }
    componentDidCatch(error, info) {
        console.error('Interact Club runtime error:', error, info);
    }
    render() {
        if (this.state.error) {
            return (
                <div className="min-h-screen flex items-center justify-center p-6" style={{ background: 'var(--bg)', color: 'var(--ink)' }}>
                    <div className="v3-card max-w-md w-full p-7 text-center space-y-4">
                        <h1 className="font-display font-extrabold text-xl">Something went wrong</h1>
                        <p className="text-xs font-mono p-3 rounded-xl text-left break-words" style={{ background: 'var(--bad-soft)', color: 'var(--bad)' }}>
                            {String(this.state.error?.message || this.state.error)}
                        </p>
                        <button type="button" onClick={() => window.location.reload()} className="v3-btn v3-btn-orange w-full py-3">
                            Reload Portal
                        </button>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

const root = createRoot(document.getElementById('root'));
root.render(
    <ErrorBoundary>
        <App />
    </ErrorBoundary>
);
