import { Loader2, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { normalizeAppError } from '@/src/lib/errors';
import { sendInteractiveMessage, sendTemplateMessage } from '@/src/services/interactive.service';
import type {
  InteractiveListSection,
  InteractiveProductSection,
  InteractiveReplyButton,
  OutboundInteractivePayload,
} from '@/src/types/message.types';

type BuilderTab =
  | 'button'
  | 'list'
  | 'product'
  | 'product_list'
  | 'location_request_message'
  | 'flow'
  | 'template';

interface InteractiveBuilderModalProps {
  open: boolean;
  onClose: () => void;
  conversationId: string;
  recipientWaId: string;
}

const TAB_LABELS: Array<{ id: BuilderTab; label: string }> = [
  { id: 'button', label: 'Reply Buttons' },
  { id: 'list', label: 'List Message' },
  { id: 'product', label: 'Single Product' },
  { id: 'product_list', label: 'Multi Product' },
  { id: 'location_request_message', label: 'Location Request' },
  { id: 'flow', label: 'WhatsApp Flow' },
  { id: 'template', label: 'Template' },
];

export function InteractiveBuilderModal({
  open,
  onClose,
  conversationId,
  recipientWaId,
}: InteractiveBuilderModalProps) {
  const [tab, setTab] = useState<BuilderTab>('button');
  const [headerText, setHeaderText] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [footerText, setFooterText] = useState('');

  // Reply Buttons (max 3)
  const [buttons, setButtons] = useState<InteractiveReplyButton[]>([
    { type: 'reply', reply: { id: 'btn_1', title: 'Ya, Setuju' } },
    { type: 'reply', reply: { id: 'btn_2', title: 'Tanya Admin' } },
  ]);

  // List Message
  const [listButtonLabel, setListButtonLabel] = useState('Pilih Menu');
  const [listSections, setListSections] = useState<InteractiveListSection[]>([
    {
      title: 'Layanan Utama',
      rows: [
        { id: 'row_1', title: 'Cek Pesanan', description: 'Lihat status pengiriman terkini' },
        { id: 'row_2', title: 'Hubungi CS', description: 'Bicara dengan agen kami' },
      ],
    },
  ]);

  // Product & Multi Product
  const [catalogId, setCatalogId] = useState('');
  const [productRetailerId, setProductRetailerId] = useState('');
  const [productSections, setProductSections] = useState<InteractiveProductSection[]>([
    { title: 'Produk Pilihan', product_items: [{ product_retailer_id: '' }] },
  ]);

  // Flow
  const [flowId, setFlowId] = useState('');
  const [flowToken, setFlowToken] = useState(`flow-${Date.now()}`);
  const [flowCta, setFlowCta] = useState('Buka Formulir');
  const [flowAction, setFlowAction] = useState<'navigate' | 'data_exchange'>('navigate');
  const [flowScreen, setFlowScreen] = useState('START');
  const [flowMode, setFlowMode] = useState<'published' | 'draft'>('published');

  // Template
  const [templateName, setTemplateName] = useState('hello_world');
  const [templateLang, setTemplateLang] = useState('en_US');
  const [templateBodyParams, setTemplateBodyParams] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const queryClient = useQueryClient();

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      if (tab === 'template') {
        const paramsList = templateBodyParams
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean);

        await sendTemplateMessage(recipientWaId, {
          name: templateName.trim(),
          language: { code: templateLang.trim() },
          ...(paramsList.length > 0
            ? {
                components: [
                  {
                    type: 'body',
                    parameters: paramsList.map((text) => ({ type: 'text', text })),
                  },
                ],
              }
            : {}),
        });
      } else {
        let payload: OutboundInteractivePayload;
        const optHeader = headerText.trim()
          ? { type: 'text' as const, text: headerText.trim() }
          : undefined;
        const optFooter = footerText.trim() ? { text: footerText.trim() } : undefined;

        switch (tab) {
          case 'button':
            payload = {
              type: 'button',
              ...(optHeader ? { header: optHeader } : {}),
              body: { text: bodyText.trim() },
              ...(optFooter ? { footer: optFooter } : {}),
              action: { buttons },
            };
            break;

          case 'list':
            payload = {
              type: 'list',
              ...(optHeader ? { header: optHeader } : {}),
              body: { text: bodyText.trim() },
              ...(optFooter ? { footer: optFooter } : {}),
              action: {
                button: listButtonLabel.trim(),
                sections: listSections,
              },
            };
            break;

          case 'product':
            payload = {
              type: 'product',
              ...(bodyText.trim() ? { body: { text: bodyText.trim() } } : {}),
              ...(optFooter ? { footer: optFooter } : {}),
              action: {
                catalog_id: catalogId.trim(),
                product_retailer_id: productRetailerId.trim(),
              },
            };
            break;

          case 'product_list':
            payload = {
              type: 'product_list',
              header: { type: 'text', text: headerText.trim() },
              body: { text: bodyText.trim() },
              ...(optFooter ? { footer: optFooter } : {}),
              action: {
                catalog_id: catalogId.trim(),
                sections: productSections,
              },
            };
            break;

          case 'location_request_message':
            payload = {
              type: 'location_request_message',
              body: { text: bodyText.trim() },
              action: { name: 'send_location' },
            };
            break;

          case 'flow':
            payload = {
              type: 'flow',
              ...(optHeader ? { header: optHeader } : {}),
              body: { text: bodyText.trim() },
              ...(optFooter ? { footer: optFooter } : {}),
              action: {
                name: 'flow',
                parameters: {
                  flow_message_version: '3',
                  flow_id: flowId.trim(),
                  flow_token: flowToken.trim(),
                  flow_cta: flowCta.trim(),
                  flow_action: flowAction,
                  mode: flowMode,
                  ...(flowAction === 'navigate' && flowScreen.trim()
                    ? { flow_action_payload: { screen: flowScreen.trim() } }
                    : {}),
                },
              },
            };
            break;
        }

        await sendInteractiveMessage(recipientWaId, payload);
      }

      await queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      onClose();
    } catch (err) {
      setErrorMsg(normalizeAppError(err).userMessage);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center sm:p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[90vh] rounded-t-2xl sm:rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[var(--wa-border)] flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-semibold text-[var(--wa-text-primary)]">
              Interactive Message Builder
            </h2>
            <p className="text-xs text-[var(--wa-text-secondary)] font-mono-tabular">
              Tujuan: +{recipientWaId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup builder"
            className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[var(--wa-text-secondary)] hover:bg-[var(--wa-hover)] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Subtype Selector */}
        <div className="px-4 py-2.5 border-b border-[var(--wa-border)] bg-[var(--wa-panel-muted)] overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5 min-w-max">
            {TAB_LABELS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setErrorMsg(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'bg-[var(--wa-green)] text-white shadow-xs'
                    : 'bg-[var(--wa-panel)] text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)] border border-[var(--wa-border)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 min-h-0 overflow-y-auto wa-scroll p-5 space-y-4"
        >
          {tab !== 'template' && (
            <>
              {(tab === 'button' ||
                tab === 'list' ||
                tab === 'product_list' ||
                tab === 'flow') && (
                <div>
                  <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                    Header Text {tab === 'product_list' ? '*' : '(Opsional)'}
                  </label>
                  <input
                    type="text"
                    required={tab === 'product_list'}
                    maxLength={60}
                    value={headerText}
                    onChange={(e) => setHeaderText(e.target.value)}
                    placeholder="Judul singkat pesan"
                    className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm text-[var(--wa-text-primary)]"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                  Body Text {tab === 'product' ? '(Opsional)' : '*'}
                </label>
                <textarea
                  rows={3}
                  required={tab !== 'product'}
                  maxLength={1024}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  placeholder="Tulis isi pesan utama untuk pelanggan..."
                  className="mt-1 w-full p-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm text-[var(--wa-text-primary)] resize-none"
                />
              </div>

              {tab !== 'location_request_message' && (
                <div>
                  <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                    Footer Text (Opsional)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={footerText}
                    onChange={(e) => setFooterText(e.target.value)}
                    placeholder="Catatan kaki singkat"
                    className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm text-[var(--wa-text-primary)]"
                  />
                </div>
              )}
            </>
          )}

          {/* Reply Buttons Fields */}
          {tab === 'button' && (
            <div className="space-y-2.5 pt-2 border-t border-[var(--wa-border)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--wa-text-primary)]">
                  Tombol Balasan (Maksimal 3 sesuai Meta)
                </span>
                {buttons.length < 3 && (
                  <button
                    type="button"
                    onClick={() =>
                      setButtons((prev) => [
                        ...prev,
                        {
                          type: 'reply',
                          reply: { id: `btn_${prev.length + 1}`, title: '' },
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--wa-green)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah Tombol
                  </button>
                )}
              </div>

              {buttons.map((btn, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    required
                    value={btn.reply.id}
                    onChange={(e) =>
                      setButtons((prev) =>
                        prev.map((b, i) =>
                          i === idx ? { ...b, reply: { ...b.reply, id: e.target.value } } : b
                        )
                      )
                    }
                    placeholder="ID tombol"
                    className="sm:col-span-4 h-9 px-2.5 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-xs font-mono-tabular"
                  />
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={btn.reply.title}
                    onChange={(e) =>
                      setButtons((prev) =>
                        prev.map((b, i) =>
                          i === idx ? { ...b, reply: { ...b.reply, title: e.target.value } } : b
                        )
                      )
                    }
                    placeholder="Label tombol (maks 20 karakter)"
                    className="sm:col-span-7 h-9 px-2.5 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-xs"
                  />
                  {buttons.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setButtons((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Hapus tombol"
                      className="sm:col-span-1 h-9 w-9 rounded-lg flex items-center justify-center text-red-600 hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* List Message Fields */}
          {tab === 'list' && (
            <div className="space-y-3 pt-2 border-t border-[var(--wa-border)]">
              <div>
                <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                  Label Tombol Daftar * (maks 20 karakter)
                </label>
                <input
                  type="text"
                  required
                  maxLength={20}
                  value={listButtonLabel}
                  onChange={(e) => setListButtonLabel(e.target.value)}
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm"
                />
              </div>

              {listSections.map((sec, sIdx) => (
                <div
                  key={sIdx}
                  className="p-3 rounded-xl bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={sec.title || ''}
                      onChange={(e) =>
                        setListSections((prev) =>
                          prev.map((s, i) => (i === sIdx ? { ...s, title: e.target.value } : s))
                        )
                      }
                      placeholder="Judul Section"
                      className="flex-1 h-9 px-2.5 rounded-lg bg-[var(--wa-panel)] border border-[var(--wa-border)] text-xs font-medium"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setListSections((prev) =>
                          prev.map((s, i) =>
                            i === sIdx
                              ? {
                                  ...s,
                                  rows: [
                                    ...s.rows,
                                    {
                                      id: `row_${s.rows.length + 1}`,
                                      title: '',
                                      description: '',
                                    },
                                  ],
                                }
                              : s
                          )
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--wa-green)] px-2 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Row
                    </button>
                  </div>

                  {sec.rows.map((row, rIdx) => (
                    <div key={rIdx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        required
                        value={row.id}
                        onChange={(e) =>
                          setListSections((prev) =>
                            prev.map((s, i) =>
                              i === sIdx
                                ? {
                                    ...s,
                                    rows: s.rows.map((r, j) =>
                                      j === rIdx ? { ...r, id: e.target.value } : r
                                    ),
                                  }
                                : s
                            )
                          )
                        }
                        placeholder="ID"
                        className="sm:col-span-3 h-8 px-2 rounded bg-[var(--wa-panel)] border border-[var(--wa-border)] text-xs font-mono-tabular"
                      />
                      <input
                        type="text"
                        required
                        maxLength={24}
                        value={row.title}
                        onChange={(e) =>
                          setListSections((prev) =>
                            prev.map((s, i) =>
                              i === sIdx
                                ? {
                                    ...s,
                                    rows: s.rows.map((r, j) =>
                                      j === rIdx ? { ...r, title: e.target.value } : r
                                    ),
                                  }
                                : s
                            )
                          )
                        }
                        placeholder="Judul (maks 24)"
                        className="sm:col-span-4 h-8 px-2 rounded bg-[var(--wa-panel)] border border-[var(--wa-border)] text-xs"
                      />
                      <input
                        type="text"
                        maxLength={72}
                        value={row.description || ''}
                        onChange={(e) =>
                          setListSections((prev) =>
                            prev.map((s, i) =>
                              i === sIdx
                                ? {
                                    ...s,
                                    rows: s.rows.map((r, j) =>
                                      j === rIdx ? { ...r, description: e.target.value } : r
                                    ),
                                  }
                                : s
                            )
                          )
                        }
                        placeholder="Deskripsi opsional"
                        className="sm:col-span-4 h-8 px-2 rounded bg-[var(--wa-panel)] border border-[var(--wa-border)] text-xs"
                      />
                      {sec.rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setListSections((prev) =>
                              prev.map((s, i) =>
                                i === sIdx
                                  ? { ...s, rows: s.rows.filter((_, j) => j !== rIdx) }
                                  : s
                              )
                            )
                          }
                          className="sm:col-span-1 h-8 w-8 flex items-center justify-center text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* Product & Product List */}
          {(tab === 'product' || tab === 'product_list') && (
            <div className="space-y-3 pt-2 border-t border-[var(--wa-border)]">
              <div>
                <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                  Meta Catalog ID *
                </label>
                <input
                  type="text"
                  required
                  value={catalogId}
                  onChange={(e) => setCatalogId(e.target.value)}
                  placeholder="123456789012345"
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm font-mono-tabular"
                />
              </div>

              {tab === 'product' ? (
                <div>
                  <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                    Product Retailer ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={productRetailerId}
                    onChange={(e) => setProductRetailerId(e.target.value)}
                    placeholder="SKU-001"
                    className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm font-mono-tabular"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  {productSections.map((sec, sIdx) => (
                    <div
                      key={sIdx}
                      className="p-3 rounded-xl bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={sec.title || ''}
                          onChange={(e) =>
                            setProductSections((prev) =>
                              prev.map((s, i) => (i === sIdx ? { ...s, title: e.target.value } : s))
                            )
                          }
                          placeholder="Judul Bagian Katalog"
                          className="flex-1 h-9 px-2.5 rounded bg-[var(--wa-panel)] border border-[var(--wa-border)] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setProductSections((prev) =>
                              prev.map((s, i) =>
                                i === sIdx
                                  ? {
                                      ...s,
                                      product_items: [
                                        ...s.product_items,
                                        { product_retailer_id: '' },
                                      ],
                                    }
                                  : s
                              )
                            )
                          }
                          className="text-xs font-medium text-[var(--wa-green)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Produk
                        </button>
                      </div>
                      {sec.product_items.map((item, pIdx) => (
                        <div key={pIdx} className="flex items-center gap-2">
                          <input
                            type="text"
                            required
                            value={item.product_retailer_id}
                            onChange={(e) =>
                              setProductSections((prev) =>
                                prev.map((s, i) =>
                                  i === sIdx
                                    ? {
                                        ...s,
                                        product_items: s.product_items.map((p, j) =>
                                          j === pIdx
                                            ? { product_retailer_id: e.target.value }
                                            : p
                                        ),
                                      }
                                    : s
                                )
                              )
                            }
                            placeholder="Product Retailer ID (SKU)"
                            className="flex-1 h-8 px-2.5 rounded bg-[var(--wa-panel)] border border-[var(--wa-border)] text-xs font-mono-tabular"
                          />
                          {sec.product_items.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setProductSections((prev) =>
                                  prev.map((s, i) =>
                                    i === sIdx
                                      ? {
                                          ...s,
                                          product_items: s.product_items.filter(
                                            (_, j) => j !== pIdx
                                          ),
                                        }
                                      : s
                                  )
                                )
                              }
                              className="h-8 w-8 flex items-center justify-center text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Flow */}
          {tab === 'flow' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--wa-border)]">
              <div>
                <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                  Flow ID *
                </label>
                <input
                  type="text"
                  required
                  value={flowId}
                  onChange={(e) => setFlowId(e.target.value)}
                  placeholder="1234567890"
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                  Flow Token *
                </label>
                <input
                  type="text"
                  required
                  value={flowToken}
                  onChange={(e) => setFlowToken(e.target.value)}
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                  Flow CTA *
                </label>
                <input
                  type="text"
                  required
                  maxLength={30}
                  value={flowCta}
                  onChange={(e) => setFlowCta(e.target.value)}
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                  Flow Action
                </label>
                <select
                  value={flowAction}
                  onChange={(e) =>
                    setFlowAction(e.target.value as 'navigate' | 'data_exchange')
                  }
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm"
                >
                  <option value="navigate">navigate</option>
                  <option value="data_exchange">data_exchange</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                  Initial Screen ID
                </label>
                <input
                  type="text"
                  value={flowScreen}
                  onChange={(e) => setFlowScreen(e.target.value)}
                  placeholder="START"
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                  Mode
                </label>
                <select
                  value={flowMode}
                  onChange={(e) => setFlowMode(e.target.value as 'published' | 'draft')}
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm"
                >
                  <option value="published">published</option>
                  <option value="draft">draft</option>
                </select>
              </div>
            </div>
          )}

          {/* Template */}
          {tab === 'template' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                    Nama Template *
                  </label>
                  <input
                    type="text"
                    required
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="hello_world"
                    className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                    Kode Bahasa *
                  </label>
                  <input
                    type="text"
                    required
                    value={templateLang}
                    onChange={(e) => setTemplateLang(e.target.value)}
                    placeholder="id / en_US"
                    className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm font-mono-tabular"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                  Parameter Body (Opsional, 1 baris per variabel)
                </label>
                <textarea
                  rows={3}
                  value={templateBodyParams}
                  onChange={(e) => setTemplateBodyParams(e.target.value)}
                  placeholder={'Nilai variabel {{1}}\nNilai variabel {{2}}'}
                  className="mt-1 w-full p-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm resize-none"
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <p className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--wa-border)]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--wa-text-secondary)] hover:bg-[var(--wa-hover)] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--wa-green)] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Kirim via afdila-interaktif
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
