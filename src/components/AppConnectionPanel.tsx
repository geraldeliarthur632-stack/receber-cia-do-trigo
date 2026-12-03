import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Plug,
  Send,
} from 'lucide-react';
import {useMemo, useState} from 'react';

interface AppConnectionPanelProps {
  onGoToOrders: () => void;
}

const GITHUB_APP_URL = 'https://github.com/geraldeliarthur632-stack/Cia-do-Trigo';

export function AppConnectionPanel({onGoToOrders}: AppConnectionPanelProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    orderNumber?: number;
  } | null>(null);

  const origin = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return window.location.origin;
  }, []);

  const webhookUrl = `${origin}/api/orders/webhook`;
  const envLine = `VITE_ORDERS_WEBHOOK_URL=${webhookUrl}`;
  const storeStatusUrl = `${origin}/api/store-status`;
  const catalogUrl = `${origin}/api/catalog`;

  const isDevPreviewUrl = origin.includes('ais-dev-');
  const suggestedSharedUrl = isDevPreviewUrl
    ? origin.replace('ais-dev-', 'ais-pre-') + '/api/orders/webhook'
    : webhookUrl;

  const samplePayload = useMemo(
    () => ({
      createdAt: new Date().toISOString(),
      storeName: 'Panificadora e Confeitaria Cia do Trigo',
      deliveryMode: 'delivery',
      customer: {
        name: 'Pedido Teste (App Cia do Trigo)',
        phone: '(44) 99999-1234',
      },
      address: {
        street: 'Avenida Presidente Kennedy',
        number: '1480',
        neighborhood: 'Centro',
        complement: 'Teste de integração',
      },
      items: [
        {
          itemId: 'x-salada',
          name: 'X-Salada',
          variantLabel: 'Tradicional',
          selectedOptions: ['Sem cebola'],
          notes: 'Pedido simulado pelo painel de conexão',
          quantity: 1,
          unitPrice: 22.0,
          lineTotal: 22.0,
        },
        {
          itemId: 'coca-2l',
          name: 'Coca-Cola 2L',
          quantity: 1,
          unitPrice: 13.0,
          lineTotal: 13.0,
        },
      ],
      payment: {
        category: 'Pix',
        method: 'Pix',
      },
      subtotal: 35.0,
      deliveryFee: 5.0,
      total: 40.0,
      notes: 'Simulação de pedido vindo do app Cia-do-Trigo',
    }),
    []
  );

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  const handleSendTestOrder = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const response = await fetch('/api/orders/webhook', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          ...samplePayload,
          createdAt: new Date().toISOString(),
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        orderNumber?: number;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setTestResult({
          ok: false,
          message: data.error || 'Falha ao enviar pedido de teste para o webhook.',
        });
        return;
      }
      setTestResult({
        ok: true,
        orderNumber: data.orderNumber,
        message: `Pedido teste #${data.orderNumber} recebido via webhook e gravado na fila em tempo real.`,
      });
    } catch {
      setTestResult({
        ok: false,
        message: 'Não foi possível alcançar o endpoint /api/orders/webhook.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      {/* Main Connection Card */}
      <div className="rounded-xl border border-[#E5DDD0] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F2ECE1] pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FFF3E0] text-[#B4691E]">
              <Plug className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[#2C1E16]">
                Conexão com o App de Pedidos (Cia do Trigo)
              </h1>
              <p className="mt-0.5 text-xs text-[#5E4B3E]">
                Este painel recebe automaticamente os pedidos finalizados pelo app{' '}
                <a
                  href={GITHUB_APP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#B4691E] underline underline-offset-2"
                >
                  <span>geraldeliarthur632-stack/Cia-do-Trigo</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                .
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={testing}
            onClick={handleSendTestOrder}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[#B4691E] px-4 text-xs font-bold text-white hover:bg-[#935314] disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{testing ? 'Enviando teste...' : 'Simular pedido do app'}</span>
          </button>
        </div>

        {testResult && (
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs ${
              testResult.ok
                ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#166534]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            <div className="flex items-center gap-2 font-medium">
              {testResult.ok && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
              <span>{testResult.message}</span>
            </div>
            {testResult.ok && (
              <button
                type="button"
                onClick={onGoToOrders}
                className="rounded-md bg-[#166534] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
              >
                Abrir fila de pedidos
              </button>
            )}
          </div>
        )}

        {/* Webhook URL & .env Config */}
        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#2C1E16]">
              URL do Webhook de Recebimento (POST)
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                readOnly
                value={webhookUrl}
                aria-label="URL do Webhook"
                className="h-10 flex-1 rounded-lg border border-[#D9CEBE] bg-[#FAF7F2] px-3 font-mono text-xs text-[#2C1E16]"
              />
              <button
                type="button"
                onClick={() => handleCopy('webhook', webhookUrl)}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#D9CEBE] bg-white px-4 text-xs font-semibold text-[#2C1E16] hover:bg-[#F2ECE1]"
              >
                {copiedField === 'webhook' ? (
                  <>
                    <Check className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                    <span>URL copiada</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copiar URL</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2C1E16]">
              Variável para o projeto <span className="font-mono">Cia-do-Trigo</span> (.env /
              Secrets)
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                readOnly
                value={envLine}
                aria-label="Variável VITE_ORDERS_WEBHOOK_URL"
                className="h-10 flex-1 rounded-lg border border-[#D9CEBE] bg-[#FAF7F2] px-3 font-mono text-xs text-[#2C1E16]"
              />
              <button
                type="button"
                onClick={() => handleCopy('env', envLine)}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#D9CEBE] bg-white px-4 text-xs font-semibold text-[#2C1E16] hover:bg-[#F2ECE1]"
              >
                {copiedField === 'env' ? (
                  <>
                    <Check className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copiar variável</span>
                  </>
                )}
              </button>
            </div>
            {isDevPreviewUrl && (
              <p className="mt-2 rounded-lg border border-[#E8C28B] bg-[#FFFBF5] px-3 py-2 text-xs text-[#8A4609]">
                A URL de desenvolvimento (<span className="font-mono">ais-dev-</span>) bloqueia chamadas
                externas por autenticação/CORS. Clique em <strong>Share / Deploy</strong> no AI Studio
                (para publicar a URL{' '}
                <span className="font-mono font-semibold break-all">{suggestedSharedUrl}</span>) ou
                publique na Vercel e use a URL pública em{' '}
                <span className="font-mono font-semibold">VITE_ORDERS_WEBHOOK_URL</span>.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* How the GitHub app connects */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E5DDD0] bg-white p-5">
          <h2 className="font-display text-base font-bold text-[#2C1E16]">
            Como ativar no app Cia-do-Trigo
          </h2>
          <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#5E4B3E]">
            <li>
              <strong className="text-[#2C1E16]">1. Envio já implementado no app:</strong> o
              repositório{' '}
              <span className="font-mono text-[#2C1E16]">Cia-do-Trigo</span> já possui a função{' '}
              <span className="font-mono text-[#2C1E16]">sendOrderWebhookIfConfigured</span> em{' '}
              <span className="font-mono text-[#2C1E16]">src/services/catalogService.ts</span> e{' '}
              <span className="font-mono text-[#2C1E16]">src/components/CartDrawer.tsx</span>.
            </li>
            <li>
              <strong className="text-[#2C1E16]">2. Configure a variável de ambiente:</strong> no
              projeto <span className="font-mono text-[#2C1E16]">Cia-do-Trigo</span>, adicione{' '}
              <span className="font-mono text-[#2C1E16]">VITE_ORDERS_WEBHOOK_URL</span> apontando
              para o endpoint acima.
            </li>
            <li>
              <strong className="text-[#2C1E16]">3. Recebimento automático:</strong> assim que o
              cliente finalizar o pedido no carrinho do app, o pedido aparece na aba{' '}
              <strong className="text-[#2C1E16]">Pedidos</strong> com a etiqueta{' '}
              <strong className="text-[#2C1E16]">App Cia do Trigo</strong> e alerta sonoro.
            </li>
          </ol>
        </div>

        <div className="rounded-xl border border-[#E5DDD0] bg-white p-5">
          <h2 className="font-display text-base font-bold text-[#2C1E16]">
            Endpoints prontos para sincronização
          </h2>
          <div className="mt-3 space-y-3 text-xs">
            <div className="rounded-lg border border-[#F2ECE1] bg-[#FAF7F2] p-3">
              <p className="font-mono font-bold text-[#2C1E16]">POST /api/orders/webhook</p>
              <p className="mt-0.5 text-[#5E4B3E]">
                Recebe o objeto <span className="font-mono">OrderWebhookPayload</span> enviado pelo
                app de pedidos (suporta CORS entre domínios).
              </p>
            </div>
            <div className="rounded-lg border border-[#F2ECE1] bg-[#FAF7F2] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono font-bold text-[#2C1E16]">GET /api/store-status</p>
                <button
                  type="button"
                  onClick={() => handleCopy('status', storeStatusUrl)}
                  className="text-[11px] font-semibold text-[#B4691E] hover:underline"
                >
                  {copiedField === 'status' ? 'Copiado' : 'Copiar URL'}
                </button>
              </div>
              <p className="mt-0.5 text-[#5E4B3E]">
                Retorna se a loja está aceitando pedidos, taxa de entrega, pedido mínimo e aviso do
                dia.
              </p>
            </div>
            <div className="rounded-lg border border-[#F2ECE1] bg-[#FAF7F2] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono font-bold text-[#2C1E16]">GET /api/catalog</p>
                <button
                  type="button"
                  onClick={() => handleCopy('catalog', catalogUrl)}
                  className="text-[11px] font-semibold text-[#B4691E] hover:underline"
                >
                  {copiedField === 'catalog' ? 'Copiado' : 'Copiar URL'}
                </button>
              </div>
              <p className="mt-0.5 text-[#5E4B3E]">
                Retorna dados de catálogo disponíveis para sincronização com o app externo.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
