import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelectedAcademy } from '@/contexts/SelectedAcademyContext';
import { Button } from '@/components/ui/button';
import { Users, Gamepad2, BarChart3, Upload, ScrollText } from 'lucide-react';

/**
 * AcademyQuickActions
 * 학원 상세에서 해당 학원 기준 HQ 기능으로 이동.
 * 모든 경로는 /hq/* (Academy Portal /academy/* 이동 금지).
 * 이동 전 SelectedAcademy 설정 — 목적지 페이지가 해당 학원 필터로 시작.
 * SelectedAcademy는 필터 편의 상태이며 authorization 아님.
 */
const ACTIONS = [
  { path: '/hq/students', label: '학생 보기', icon: Users },
  { path: '/hq/games', label: '게임 설정 보기', icon: Gamepad2 },
  { path: '/hq/analytics', label: '통계 보기', icon: BarChart3 },
  { path: '/hq/csv-import', label: 'CSV 업로드', icon: Upload },
  { path: '/hq/logs', label: '로그 보기', icon: ScrollText },
];

export default function AcademyQuickActions({ academy }) {
  const navigate = useNavigate();
  const { selectAcademy } = useSelectedAcademy();

  const handleNavigate = (path) => {
    selectAcademy({
      id: academy.id,
      academy_code: academy.academy_code,
      academy_name: academy.academy_name,
      primary_color: academy.primary_color,
    });
    navigate(path);
  };

  return (
    <div className="flex flex-wrap gap-2">
      {ACTIONS.map((action) => {
        const Icon = action.icon;
        return (
          <Button
            key={action.path}
            variant="outline"
            size="sm"
            onClick={() => handleNavigate(action.path)}
          >
            <Icon className="w-4 h-4 mr-1.5" />
            {action.label}
          </Button>
        );
      })}
    </div>
  );
}