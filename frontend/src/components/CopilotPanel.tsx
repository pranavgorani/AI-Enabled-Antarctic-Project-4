import React, { useState } from 'react';
import { Bot, Send, Download, ChevronDown, ChevronUp, ShieldCheck, BookOpen, Sparkles } from 'lucide-react';
import { apiFetch } from '../services/api';
import { CopilotResponse } from '../types/cryovanta';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meta?: CopilotResponse;
  timestamp: string;
}

const SUGGESTED_QUESTIONS = [
  'Why was this route selected?',
  'Compare the available route alternatives.',
  'What is the predicted sea-ice concentration?',
  'Explain the current iceberg drift model.',
  'How does the vessel ice class affect the risk score?',
  'Explain the uncertainty in this forecast.',
  'Generate a mission briefing.',
  'Which data sources are available?',
  'Identify missing or outdated observations.',
  'Explain the POLARIS calculation.',
];

interface CopilotPanelProps {
  compact?: boolean;
  missionSummaryContext?: string;
}

export const CopilotPanel: React.FC<CopilotPanelProps> = ({ compact = false }) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [history, setHistory] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'CRYOVANTA COPILOT ready. Ask about route selection, sea-ice forecasts, iceberg Monte Carlo corridors, Lindqvist fuel physics, POLARIS RIO, or data provenance.',
      timestamp: new Date().toISOString(),
    },
  ]);

  const submitQuery = async (qText?: string) => {
    const query = (qText ?? input).trim();
    if (!query || loading) return;
    setInput('');

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: new Date().toISOString(),
    };
    setHistory((prev) => [...prev, userTurn]);
    setLoading(true);

    try {
      const { data } = await apiFetch<CopilotResponse>('/api/ai/query', {
        method: 'POST',
        body: JSON.stringify({ query }),
      });

      const assistantTurn: ChatTurn = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.answer || (data as unknown as { response?: string }).response || 'No response available.',
        meta: data,
        timestamp: data.timestamp || new Date().toISOString(),
      };
      setHistory((prev) => [...prev, assistantTurn]);
    } catch (err) {
      setHistory((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: `Unable to reach CRYOVANTA Copilot API (${err instanceof Error ? err.message : 'offline'}). Verify backend connectivity or cached observations.`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const exportConversation = () => {
    const lines = [
      '# CRYOVANTA COPILOT — Grounded Research Conversation Summary',
      `Exported: ${new Date().toISOString()}`,
      'Disclaimer: Research & hackathon decision-support prototype. Not certified for sole navigation.',
      '',
      ...history.map((h) => `## ${h.role.toUpperCase()} (${h.timestamp})\n${h.text}\n`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cryovanta_copilot_summary.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`glacier-card rounded-2xl flex flex-col ${compact ? 'h-full' : 'min-h-[600px]'}`}>
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#DCE8EF] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center text-[#0891B2]">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-heading font-bold text-sm text-[#102D43]">CRYOVANTA COPILOT</h3>
            <p className="text-[11px] text-[#52677A]">Grounded Scientific Evidence Engine</p>
          </div>
        </div>
        <button
          onClick={exportConversation}
          className="px-2.5 py-1.5 rounded-lg border border-[#DCE8EF] hover:bg-[#E0F2FE] text-xs font-medium text-[#102D43] inline-flex items-center gap-1 cursor-pointer"
          title="Export Conversation Summary"
        >
          <Download className="w-3.5 h-3.5 text-[#0891B2]" />
          {!compact && <span>Export Summary</span>}
        </button>
      </div>

      {/* Suggested Questions */}
      <div className="px-4 py-2.5 border-b border-[#DCE8EF] bg-[#F7FAFC] flex gap-1.5 overflow-x-auto">
        {(compact ? SUGGESTED_QUESTIONS.slice(0, 4) : SUGGESTED_QUESTIONS).map((q) => (
          <button
            key={q}
            onClick={() => submitQuery(q)}
            className="px-2.5 py-1 rounded-full bg-white hover:bg-[#E0F2FE] border border-[#DCE8EF] text-[11px] font-medium text-[#0369A1] whitespace-nowrap cursor-pointer transition"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat History */}
      <div className={`flex-1 overflow-y-auto p-4 space-y-3 ${compact ? 'max-h-[420px]' : 'max-h-[520px]'}`}>
        {history.map((turn) => (
          <div
            key={turn.id}
            className={`rounded-xl p-3.5 text-xs ${
              turn.role === 'user'
                ? 'bg-[#E0F2FE] border border-[#BAE6FD] ml-6 text-[#102D43]'
                : 'bg-white border border-[#DCE8EF] mr-2 text-[#102D43]'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5 text-[10px] font-mono-data text-[#52677A]">
              <span className="font-bold uppercase">
                {turn.role === 'user' ? 'Expedition Operator' : 'CRYOVANTA COPILOT'}
              </span>
              {turn.meta && (
                <span className="inline-flex items-center gap-1 text-[#059669] font-semibold">
                  <ShieldCheck className="w-3 h-3" />
                  Conf: {Math.round((turn.meta.confidence || 0.9) * 100)}% • {turn.meta.data_mode}
                </span>
              )}
            </div>

            <div className="whitespace-pre-wrap leading-relaxed font-mono-data text-[11.5px]">
              {turn.text}
            </div>

            {turn.meta && (
              <div className="mt-2.5 pt-2 border-t border-[#DCE8EF] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {(turn.meta.tools_called || []).map((t) => (
                      <span
                        key={t}
                        className="px-1.5 py-0.5 rounded bg-[#F7FAFC] border border-[#DCE8EF] font-mono-data text-[10px] text-[#0369A1]"
                      >
                        {t}()
                      </span>
                    ))}
                  </div>
                  <button
                    onClick={() => setExpandedId(expandedId === turn.id ? null : turn.id)}
                    className="text-[11px] font-semibold text-[#0891B2] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>{expandedId === turn.id ? 'Hide Scientific Evidence' : 'Inspect Evidence & Assumptions'}</span>
                    {expandedId === turn.id ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                </div>

                {expandedId === turn.id && turn.meta.epistemic_breakdown && (
                  <div className="p-3 rounded-lg bg-[#F7FAFC] border border-[#DCE8EF] space-y-2 text-[11px]">
                    <div>
                      <span className="font-bold text-[#059669]">Observed / Baseline Facts: </span>
                      <span className="text-[#52677A]">{turn.meta.epistemic_breakdown.observed_facts.join(' | ')}</span>
                    </div>
                    {turn.meta.epistemic_breakdown.model_predictions.length > 0 && (
                      <div>
                        <span className="font-bold text-[#0891B2]">Model Predictions: </span>
                        <span className="text-[#52677A]">{turn.meta.epistemic_breakdown.model_predictions.join(' | ')}</span>
                      </div>
                    )}
                    <div>
                      <span className="font-bold text-[#D97706]">Simulated Data: </span>
                      <span className="text-[#52677A]">{turn.meta.epistemic_breakdown.simulated_data.join(' | ')}</span>
                    </div>
                    <div>
                      <span className="font-bold text-[#102D43]">Assumptions: </span>
                      <span className="text-[#52677A]">{turn.meta.epistemic_breakdown.assumptions.join(' | ')}</span>
                    </div>
                    <div>
                      <span className="font-bold text-[#DC2626]">Missing Information: </span>
                      <span className="text-[#52677A]">{turn.meta.epistemic_breakdown.missing_information.join(' | ')}</span>
                    </div>
                    <div>
                      <span className="font-bold text-[#0369A1]">Citations: </span>
                      <span className="font-mono-data text-[#52677A]">{turn.meta.epistemic_breakdown.citations.join(' • ')}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="p-3 rounded-xl bg-[#E0F2FE]/50 border border-[#BAE6FD] text-xs font-mono-data text-[#0369A1] inline-flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            <span>Querying grounded environmental models...</span>
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuery();
        }}
        className="p-3 border-t border-[#DCE8EF] bg-white rounded-b-2xl flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask CRYOVANTA COPILOT..."
          aria-label="Ask CRYOVANTA COPILOT"
          className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] text-xs text-[#102D43] placeholder-[#52677A]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-4 py-2.5 rounded-xl bg-[#0891B2] hover:bg-[#0369A1] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[44px]"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Ask</span>
        </button>
      </form>
    </div>
  );
};
