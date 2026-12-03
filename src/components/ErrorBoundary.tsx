import {Component, ErrorInfo, ReactNode} from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage =
        'Não foi possível concluir a operação. Tente recarregar a página ou verificar suas permissões de acesso.';
      if (this.state.message.includes('Quota exceeded')) {
        friendlyMessage =
          'A cota diária do banco de dados foi atingida. Tente novamente mais tarde.';
      } else if (this.state.message.includes('Missing or insufficient permissions')) {
        friendlyMessage =
          'Você não tem permissão para acessar esta operação com a conta atual.';
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-4 text-[#2C1E16]">
          <div className="w-full max-w-md rounded-xl border border-[#E5DDD0] bg-white p-6">
            <h1 className="font-display text-xl font-bold text-[#2C1E16]">
              Algo deu errado
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#5E4B3E]">{friendlyMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-[#B4691E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#935314]"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
