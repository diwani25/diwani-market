import React from 'react';

class ErrorBoundary extends React.Component {
                                        constructor(props) {
                                                                                super(props);
                                                                                this.state = { hasError: false, error: null, errorInfo: null };
                                        }

                                        static getDerivedStateFromError(error) {
                                                                                return { hasError: true };
                                        }

                                        componentDidCatch(error, errorInfo) {
                                                                                console.error("Uncaught error:", error, errorInfo);
                                                                                this.setState({ error, errorInfo });
                                        }

                                        render() {
                                                                                if (this.state.hasError) {
                                                                                                                        return (
                                                                                                                                                                <div style={{ padding: '20px', fontFamily: 'sans-serif', textAlign: 'center' }}>
                                                                                                                                                                                                        <h1>⚠️ Something went wrong.</h1>
                                                                                                                                                                                                        <p>Please refresh the page. If the issue persists, contact support.</p>
                                                                                                                                                                                                        <details style={{ whiteSpace: 'pre-wrap', textAlign: 'left', background: '#f0f0f0', padding: '10px', borderRadius: '5px' }}>
                                                                                                                                                                                                                                                {this.state.error && this.state.error.toString()}
                                                                                                                                                                                                                                                <br />
                                                                                                                                                                                                                                                {this.state.errorInfo && this.state.errorInfo.componentStack}
                                                                                                                                                                                                        </details>
                                                                                                                                                                </div>
                                                                                                                        );
                                                                                }

                                                                                return this.props.children;
                                        }
}

export default ErrorBoundary;
