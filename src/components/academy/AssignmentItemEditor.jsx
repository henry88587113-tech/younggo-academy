import React, { useState, useEffect, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, Plus, X } from 'lucide-react';
import * as attendance from '@/lib/academyAttendance';
import { gameCatalog_list, gameConfig_list } from '@/lib/academyQuestions';

/**
 * AssignmentItemEditor
 * DRAFT Assignment 의 필수 학습 Item 구성 전용 Dialog.
 * - 사용 가능한 게임: GameCatalog(ACTIVE) + AcademyGameConfig(enabled) — AcademyGames와 동일 source.
 * - 저장: attendance_saveAssignmentItems desired-state sync (is_required: true 고정).
 * - sequence_no / requirement_type 은 서버 강제 → 전송하지 않는다.
 */

export default function AssignmentItemEditor({ assignment, open, onOpenChange }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [availableGames, setAvailableGames] = useState([]);
  const [items, setItems] = useState([]);
  const [error, setError] = useState(false);

  const isAvailable = useCallback((game, configMap) => {
    if (game.game_code in configMap) return configMap[game.game_code];
    return game.priority === 'P1';
  }, []);

  const load = useCallback(async () => {
    if (!assignment?.id) return;
    setLoading(true);
    setError(false);
    setItems([]);

    const [gRes, cRes, itemsRes] = await Promise.all([
      gameCatalog_list(),
      gameConfig_list(),
      attendance.listAssignmentItems({ assignment_id: assignment.id }),
    ]);

    // available games (same logic as AcademyGames)
    const games = gRes.success ? gRes.data.games || [] : [];
    const configs = cRes.success ? cRes.data.configs || [] : [];
    const configMap = {};
    configs.forEach((c) => { configMap[c.game_code] = c.enabled; });
    const avail = games.filter((g) => g.status === 'ACTIVE' && isAvailable(g, configMap));
    setAvailableGames(avail);

    // existing items
    if (itemsRes && itemsRes.ok) {
      const existing = (itemsRes.items || []).map((it) => ({
        game_code: it.game_code,
        game_name: gameName(avail, it.game_code),
        required_count: it.required_count ?? 1,
        use_accuracy: it.min_accuracy_percent !== null && it.min_accuracy_percent !== undefined,
        min_accuracy_percent: it.min_accuracy_percent ?? 80,
      }));
      setItems(existing);
    } else if (itemsRes && itemsRes.success === false) {
      setError(true);
    }
    setLoading(false);
  }, [assignment, isAvailable]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  function gameName(avail, code) {
    const g = avail.find((x) => x.game_code === code);
    return g?.game_name || code;
  }

  const selectedCodes = new Set(items.map((i) => i.game_code));

  const addGame = (game) => {
    if (selectedCodes.has(game.game_code)) return;
    setItems([
      ...items,
      {
        game_code: game.game_code,
        game_name: game.game_name,
        required_count: 1,
        use_accuracy: false,
        min_accuracy_percent: 80,
      },
    ]);
  };

  const removeItem = (code) => {
    setItems(items.filter((i) => i.game_code !== code));
  };

  const updateItem = (code, patch) => {
    setItems(items.map((i) => (i.game_code === code ? { ...i, ...patch } : i)));
  };

  const handleSave = async () => {
    if (saving || items.length === 0) return;
    setSaving(true);
    const payload = {
      assignment_id: assignment.id,
      items: items.map((it) => ({
        game_code: it.game_code,
        required_count: it.required_count,
        min_accuracy_percent: it.use_accuracy ? it.min_accuracy_percent : null,
        is_required: true,
      })),
    };
    const res = await attendance.saveAssignmentItems(payload);
    setSaving(false);
    if (res && res.ok) {
      toast({ title: '숙제 내용이 저장되었습니다.' });
      onOpenChange(false);
    } else {
      toast({ variant: 'destructive', title: res?.error_message || '숙제 내용을 저장하지 못했습니다.' });
    }
  };

  const unselectedGames = availableGames.filter((g) => !selectedCodes.has(g.game_code));

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>숙제 내용 설정</DialogTitle>
          <p className="text-sm font-medium text-slate-700 mt-1">{assignment?.title}</p>
          <p className="text-xs text-slate-500 mt-1">
            필수 학습으로 사용할 게임과 완료 기준을 설정합니다.
          </p>
          {assignment?.attendance_required && (
            <p className="text-xs text-indigo-600 mt-1">
              이 숙제가 출석 반영 대상이라면 학생이 아래 필수 학습을 모두 완료해야 자동 출석으로 인정됩니다.
            </p>
          )}
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
          </div>
        ) : error ? (
          <div className="py-8 text-center text-sm text-slate-500">
            숙제 내용을 불러오지 못했습니다.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Selected items */}
            {items.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-sm text-slate-400">
                필수 학습 게임을 아래에서 선택해주세요.
              </div>
            ) : (
              <div className="space-y-2">
                {items.map((it, idx) => (
                  <div key={it.game_code} className="rounded-lg border border-slate-200 p-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{it.game_name}</p>
                        <p className="text-xs text-slate-400 font-mono">{it.game_code}</p>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 shrink-0"
                        onClick={() => removeItem(it.game_code)}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="space-y-1 flex-1">
                        <Label className="text-xs">필수 완료 횟수 (1~20)</Label>
                        <Input
                          type="number"
                          min={1}
                          max={20}
                          value={it.required_count}
                          onChange={(e) => {
                            let v = parseInt(e.target.value, 10);
                            if (isNaN(v)) v = 1;
                            v = Math.max(1, Math.min(20, v));
                            updateItem(it.game_code, { required_count: v });
                          }}
                          className="h-8"
                        />
                      </div>
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center justify-between">
                          <Label htmlFor={`acc-${it.game_code}`} className="text-xs">정확도 조건 사용</Label>
                          <Switch
                            id={`acc-${it.game_code}`}
                            checked={it.use_accuracy}
                            onCheckedChange={(v) => updateItem(it.game_code, { use_accuracy: v })}
                          />
                        </div>
                        {it.use_accuracy && (
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            value={it.min_accuracy_percent}
                            onChange={(e) => {
                              let v = parseInt(e.target.value, 10);
                              if (isNaN(v)) v = 80;
                              v = Math.max(0, Math.min(100, v));
                              updateItem(it.game_code, { min_accuracy_percent: v });
                            }}
                            className="h-8"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add games */}
            {unselectedGames.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500">사용 가능한 게임</p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {unselectedGames.map((g) => (
                    <button
                      key={g.game_code}
                      type="button"
                      onClick={() => addGame(g)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-left text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{g.game_name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {items.length === 0 && (
              <p className="text-xs text-amber-600">
                필수 학습 게임을 1개 이상 선택해야 저장할 수 있습니다.
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            취소
          </Button>
          <Button onClick={handleSave} disabled={saving || loading || items.length === 0}>
            {saving ? '저장 중...' : '저장'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}