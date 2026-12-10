import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Sparkles, Clock, Gamepad2, ArrowRight } from 'lucide-react';
import { getMyMakeupMissions } from '@/lib/studentLearning';

/**
 * StudentMakeupMissions
 * 원장님이 결석 처리와 함께 발급한 보강 미션([보강] 숙제)을 학생 홈에 보여 준다.
 * 미션이 없으면 아무것도 렌더링하지 않는다.
 */
export default function StudentMakeupMissions() {
  const [missions, setMissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await getMyMakeupMissions();
      if (!active) return;
      if (res && res.ok) setMissions(res.missions || []);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading || missions.length === 0) return null;

  return (
    <Card className="border-amber-200 bg-amber-50/40 shadow-sm">
      <CardContent className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-amber-500 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">📚 보강 미션</p>
            <p className="text-[11px] text-slate-500">선생님이 보낸 10분 복습 미션이에요.</p>
          </div>
          <Badge variant="outline" className="ml-auto text-[10px] border-amber-300 text-amber-700 bg-white">
            {missions.length}건
          </Badge>
        </div>

        <div className="space-y-2">
          {missions.map((m) => (
            <div key={m.id} className="rounded-lg border border-amber-200 bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-slate-800 truncate">{m.title}</p>
                {m.due_at && (
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-amber-700 shrink-0">
                    <Clock className="w-3 h-3" />
                    {String(m.due_at).slice(5, 10).replace('-', '/')}까지
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(m.items || []).map((it) => (
                  <Link
                    key={it.game_code}
                    to={`/student/games/${it.game_code}`}
                    className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
                  >
                    <Gamepad2 className="w-3 h-3" />
                    {it.game_name} {it.required_count}회
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
