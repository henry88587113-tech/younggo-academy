import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Sparkles, Send, Copy, Check, Bot, Wand2, Lock, Loader2, ArrowRight } from 'lucide-react';
import { copyText } from '@/lib/parentReport';
import { HQ_QUICK_COMMANDS, loadHqAssistantData, buildHqAnswer } from '@/lib/hqAiAssistant';

/**
 * HqAiAssistant — 본사(HQ) 헤더 AI 비서 드로어.
 *
 * 원장님 AI 비서와 같은 위치·스타일(헤더의 사용자 정보 앞 ✨ AI 비서 버튼).
 * 외부 LLM 호출 없이 내장 명령 파서로 즉시 응답한다 (과금 0원).
 */
export default function HqAiAssistant() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const dataRef = useRef(null);
  const loadedRef = useRef(false);
  const bottomRef = useRef(null);

  const loadData = useCallback(async () => {
    if (loadedRef.current && dataRef.current) return dataRef.current;
    const data = await loadHqAssistantData();
    dataRef.current = data;
    loadedRef.current = true;
    return data;
  }, []);

  useEffect(() => {
    if (!open) return;
    if (messages.length === 0) {
      setMessages([
        {
          id: 'welcome',
          role: 'bot',
          text: '안녕하세요, PLAYON HQ 관리자님.\n가맹점 승인 대기부터 학원·학생 요약, 문항 현황까지 본사 자료로 바로 확인해 드릴게요.\n아래 추천 질문을 눌러 보세요.',
          chips: HQ_QUICK_COMMANDS,
        },
      ]);
      loadData();
    }
  }, [open, messages.length, loadData]);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, busy]);

  const pushBot = (payload) => {
    const id = `bot-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    setMessages((m) => [...m, { id, role: 'bot', ...payload }]);
  };

  async function onCopy(id, text) {
    const ok = await copyText(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  }

  async function ask(raw) {
    const question = String(raw || '').trim();
    if (!question || busy) return;
    setInput('');
    setMessages((m) => [...m, { id: `me-${Date.now()}`, role: 'user', text: question }]);
    setBusy(true);
    try {
      const data = await loadData();
      pushBot(buildHqAnswer(question, data));
    } catch (e) {
      pushBot({ text: '본사 자료를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' });
    } finally {
      setBusy(false);
    }
  }

  function goTo(link) {
    setOpen(false);
    navigate(link.to);
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          data-testid="hq-ai-assistant-trigger"
          className="gap-1.5 border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 hover:text-indigo-800 shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span className="hidden sm:inline">AI 비서</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col gap-0">
        <SheetHeader className="px-5 py-4 border-b border-slate-200 shrink-0">
          <SheetTitle className="text-base flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </span>
            본사 AI 비서
          </SheetTitle>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Badge variant="outline" className="text-[10px] border-emerald-200 text-emerald-700 bg-emerald-50">
              기본 포함
            </Badge>
            내장 명령 파서 · 외부 LLM 호출 없음
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50" data-testid="hq-ai-answers">
          {messages.map((m) => (
            <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              {m.role === 'bot' ? (
                <div className="max-w-[92%] space-y-2">
                  <div className="rounded-2xl rounded-tl-md bg-white border border-slate-200 px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <Bot className="w-3.5 h-3.5 text-indigo-500" />
                      <span className="text-[10px] font-semibold text-indigo-500">본사 AI 비서</span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-slate-700 whitespace-pre-wrap">{m.text}</p>
                    {m.copyText && (
                      <button
                        type="button"
                        onClick={() => onCopy(m.id, m.copyText)}
                        className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800"
                      >
                        {copiedId === m.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedId === m.id ? '복사됨' : '복사'}
                      </button>
                    )}
                    {m.links && m.links.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {m.links.map((l) => (
                          <button
                            key={l.to}
                            type="button"
                            onClick={() => goTo(l)}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                          >
                            {l.label}
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {m.chips && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.chips.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => ask(c)}
                          className="rounded-full bg-white border border-indigo-200 px-2.5 py-1 text-[11px] text-indigo-700 hover:bg-indigo-50"
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-indigo-600 px-4 py-2.5 text-[13px] leading-relaxed text-white shadow-sm">
                  {m.text}
                </div>
              )}
            </div>
          ))}

          {busy && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-tl-md bg-white border border-slate-200 px-3.5 py-2.5 shadow-sm flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                본사 자료를 확인하는 중…
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="shrink-0 border-t border-slate-200 bg-white px-3 pt-2.5 pb-6">
          <div className="flex flex-wrap gap-1.5 pb-2.5 max-h-[72px] overflow-y-auto">
            {HQ_QUICK_COMMANDS.map((c) => (
              <button
                key={c}
                type="button"
                data-testid={`hq-chip-${c}`}
                onClick={() => ask(c)}
                disabled={busy}
                className="rounded-full border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  ask(input);
                }
              }}
              placeholder="예) 승인 대기 가맹점"
              className="text-sm"
            />
            <Button size="icon" onClick={() => ask(input)} disabled={busy || !input.trim()}>
              <Send className="w-4 h-4" />
            </Button>
          </div>
          <p className="mt-1.5 text-[10px] text-slate-400 flex items-center gap-1">
            <Wand2 className="w-3 h-3" />
            내장 명령 파서로 즉시 응답합니다.
            <span className="inline-flex items-center gap-0.5 text-slate-300">
              <Lock className="w-2.5 h-2.5" />
              외부 LLM 키 연결 슬롯 준비됨
            </span>
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
