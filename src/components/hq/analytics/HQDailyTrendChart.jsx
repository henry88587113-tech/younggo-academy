import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

/**
 * HQDailyTrendChart
 * 일별 학습 추세 (기존 Academy DailyTrendChart 디자인 재사용, recharts).
 */
export default function HQDailyTrendChart({ dailyTrend }) {
  const hasData = dailyTrend.some((d) => d.total_plays > 0);

  const chartData = dailyTrend.map((d) => ({
    ...d,
    label: d.date.slice(5).replace('-', '/'),
  }));

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="w-4 h-4 text-slate-500" />
          <h3 className="text-sm font-semibold text-slate-900">일별 학습 추세</h3>
        </div>
        {!hasData ? (
          <p className="text-sm text-slate-400 text-center py-6">학습 기록이 없습니다.</p>
        ) : (
          <div className="w-full" style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                  }}
                  labelStyle={{ fontWeight: 600 }}
                />
                <Bar
                  dataKey="total_plays"
                  fill="#3b82f6"
                  radius={[4, 4, 0, 0]}
                  name="플레이"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}