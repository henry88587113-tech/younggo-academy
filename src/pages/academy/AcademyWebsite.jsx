import React, { useState, useEffect, useCallback } from 'react';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import {
  academySite_getMyConfig,
  academySite_saveMyConfig,
  TEMPLATE_OPTIONS,
} from '@/lib/academySite';
import { academy_updateMyBranding } from '@/lib/academyAccess';
import { getAcademyTheme } from '@/lib/academyThemes';
import WebsiteLogoUpload from '@/components/academy-website/WebsiteLogoUpload';
import WebsiteColorPalette from '@/components/academy-website/WebsiteColorPalette';
import TemplateMiniature from '@/components/academy-website/TemplateMiniature';
import WebsiteProgramsEditor from '@/components/academy-website/WebsiteProgramsEditor';
import WebsiteAddressSettings from '@/components/academy-website/WebsiteAddressSettings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import {
  Save,
  Eye,
  Globe,
  Lock,
  Palette,
  Building2,
  FileText,
  Settings2,
  CheckCircle2,
  Circle,
  Loader2,
  ExternalLink,
  Copy,
  MessageCircle,
  BookOpen,
  Link2,
} from 'lucide-react';

export default function AcademyWebsite() {
  const { academy, academy_code, refresh } = useCurrentAcademy();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState(null);
  const [enabledGames, setEnabledGames] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await academySite_getMyConfig();
    if (res.success) {
      setConfig(res.data.config);
      setEnabledGames(res.data.enabled_games || []);
    } else {
      toast({ variant: 'destructive', title: res.error_message });
    }
    setLoading(false);
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (k, v) => setConfig((c) => ({ ...c, [k]: v }));

  /**
   * 사이트 브랜드(로고·대표색)를 Academy 엔티티에도 반영한다.
   * 학생 사이드바·원장 대시보드·PWA 앱 아이콘이 공개 사이트와 같은 로고/색을 쓰게 하기 위함.
   */
  const syncBrandToAcademy = async (cfg) => {
    if (!academy || !cfg) return;
    const next = {
      academy_name: academy.academy_name,
      logo_url: cfg.logo_url || '',
      primary_color: cfg.primary_color || academy.primary_color,
      secondary_color: cfg.secondary_color || academy.secondary_color,
    };
    const unchanged =
      next.logo_url === (academy.logo_url || '') &&
      next.primary_color === academy.primary_color &&
      next.secondary_color === academy.secondary_color;
    if (unchanged) return;
    try {
      await academy_updateMyBranding(next);
      if (refresh) await refresh();
    } catch (e) {
      /* 사이트 설정 저장은 성공했으므로 브랜드 동기화 실패는 치명적이지 않다 */
    }
  };

  const handleSave = async (override) => {
    if (!config) return;
    setSaving(true);
    const payload = { ...config };
    if (override) Object.assign(payload, override);
    const res = await academySite_saveMyConfig(payload);
    setSaving(false);
    if (res.success) {
      setConfig(res.data.config);
      await syncBrandToAcademy(res.data.config);
      toast({ title: '저장되었습니다.' });
    } else {
      toast({ variant: 'destructive', title: res.error_message });
    }
  };

  /** 템플릿 카드 클릭 → 테마의 추천 색상까지 함께 적용하고 바로 저장한다. */
  const handleSelectTemplate = async (t) => {
    if (!config || saving) return;
    const next = {
      ...config,
      template_id: t.id,
      primary_color: t.palette.primary,
      secondary_color: t.palette.secondary,
    };
    setConfig(next);
    setSaving(true);
    const res = await academySite_saveMyConfig(next);
    setSaving(false);
    if (res.success) {
      setConfig(res.data.config);
      await syncBrandToAcademy(res.data.config);
      toast({ title: `${t.name} 템플릿을 적용했습니다.` });
    } else {
      toast({ variant: 'destructive', title: res.error_message || '템플릿 적용에 실패했습니다.' });
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    const res = await academySite_saveMyConfig({ ...config, published: true });
    setSaving(false);
    if (res.success) {
      setConfig(res.data.config);
      toast({ title: '사이트가 공개되었습니다.' });
    } else {
      toast({ variant: 'destructive', title: res.error_message });
    }
  };

  const handleUnpublish = async () => {
    setSaving(true);
    const res = await academySite_saveMyConfig({ ...config, published: false });
    setSaving(false);
    if (res.success) {
      setConfig(res.data.config);
      toast({ title: '비공개로 전환되었습니다.' });
    } else {
      toast({ variant: 'destructive', title: res.error_message });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!config) {
    return <div className="py-20 text-center text-slate-400">설정을 불러올 수 없습니다.</div>;
  }

  const publicUrl = academy_code ? `/a/${academy_code}` : '';

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">홈페이지 관리</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            학원 공개 홈페이지 설정 및 게시 관리
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href="#/academy/website/preview" target="_blank" rel="noreferrer">
              <Eye className="w-4 h-4 mr-1.5" />
              미리보기
            </a>
          </Button>
          {config.published && publicUrl ? (
            <Button variant="outline" size="sm" asChild>
              <a href={`#/a/${academy_code}`} target="_blank" rel="noreferrer">
                <ExternalLink className="w-4 h-4 mr-1.5" />
                공개 사이트
              </a>
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              <ExternalLink className="w-4 h-4 mr-1.5" />
              공개 사이트
            </Button>
          )}
          {config.published ? (
            <Button variant="outline" size="sm" onClick={handleUnpublish} disabled={saving}>
              <Lock className="w-4 h-4 mr-1.5" />
              비공개
            </Button>
          ) : (
            <Button size="sm" onClick={handlePublish} disabled={saving}>
              <Globe className="w-4 h-4 mr-1.5" />
              공개
            </Button>
          )}
        </div>
      </div>

      {/* Published Status Banner */}
      <div
        className={`flex items-center gap-2 px-4 py-3 rounded-lg border ${
          config.published
            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
            : 'bg-amber-50 border-amber-200 text-amber-700'
        }`}
      >
        {config.published ? (
          <>
            <Globe className="w-4 h-4" />
            <span className="text-sm font-medium">공개 중</span>
            {publicUrl && (
              <div className="ml-auto flex items-center gap-2">
                <a
                  href={`#/a/${academy_code}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs underline flex items-center gap-1"
                >
                  #/a/{academy_code} <ExternalLink className="w-3 h-3" />
                </a>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2"
                  onClick={() => {
                    const fullUrl = window.location.origin + window.location.pathname + `#/a/${academy_code}`;
                    navigator.clipboard?.writeText(fullUrl).then(() => {
                      toast({ title: '공개 주소가 복사되었습니다.' });
                    }).catch(() => {
                      toast({ variant: 'destructive', title: '복사에 실패했습니다.' });
                    });
                  }}
                >
                  <Copy className="w-3 h-3" />
                  복사
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            <Lock className="w-4 h-4" />
            <span className="text-sm font-medium">비공개 — 일반 사용자가 접근할 수 없습니다</span>
          </>
        )}
      </div>

      {/* A-0. 🌐 사이트 주소 · 도메인 설정 — 슬러그 즉시 변경 / 개인 도메인 접수 */}
      <WebsiteAddressSettings config={config} onConfigChange={setConfig} />

      {/* A. Template Selection — 10종 프리미엄 테마 */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-400" />
              홈페이지 템플릿 10종
            </CardTitle>
            <p className="text-xs text-slate-500 mt-1">
              카드를 누르면 그 테마의 히어로·타이포·카드 질감과 추천 색상이 함께 적용되고 바로 저장됩니다.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600 shrink-0">
            현재: {getAcademyTheme(config.template_id).name}
          </span>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {TEMPLATE_OPTIONS.map((t) => {
              const isActive = config.template_id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTemplate(t)}
                  disabled={saving}
                  aria-pressed={isActive}
                  data-template={t.id}
                  className={`group relative rounded-xl border-2 p-3 text-left transition-all disabled:opacity-70 ${
                    isActive
                      ? 'border-slate-900 bg-slate-50 shadow-sm'
                      : 'border-slate-200 hover:border-slate-400 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-sm font-semibold text-slate-900 truncate min-w-0">{t.name}</span>
                    {isActive ? (
                      <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-bold text-white bg-slate-900 rounded-full px-2 py-0.5">
                        <CheckCircle2 className="w-3 h-3" /> 적용됨
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400 group-hover:text-slate-600">클릭 → 적용</span>
                    )}
                  </div>
                  <TemplateMiniature templateId={t.id} />
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: t.palette.primary }} />
                    <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: t.palette.secondary }} />
                    <span className="text-[10px] text-slate-500">{t.tag}</span>
                    <span className="ml-auto text-[10px] font-mono text-slate-300">{t.id}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5 leading-snug">{t.desc}</p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* B. Brand Settings */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Palette className="w-4 h-4 text-slate-400" />
            브랜드 설정
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <WebsiteLogoUpload
            label="학원 로고 (상단)"
            hint="공개 홈페이지 헤더·푸터, 학생 앱 아이콘, 학생 홈 사이드바에 같은 로고가 표시됩니다."
            value={config.logo_url}
            onChange={(v) => set('logo_url', v)}
            size={80}
          />
          <WebsiteLogoUpload
            label="Footer 로고 (없으면 상단 로고 사용)"
            hint="푸터에만 다른 로고를 쓰고 싶을 때만 올려 주세요."
            value={config.footer_logo_url}
            onChange={(v) => set('footer_logo_url', v)}
            size={64}
          />
          <WebsiteColorPalette
            primary={config.primary_color}
            secondary={config.secondary_color}
            onChange={({ primary, secondary }) => {
              set('primary_color', primary);
              set('secondary_color', secondary);
            }}
          />
          <WebsiteLogoUpload
            label="대표 이미지 (히어로)"
            hint="테마에 따라 히어로 오른쪽/아래에 가로 비율로 표시됩니다. (로고와 별개)"
            value={config.hero_image_url}
            onChange={(v) => set('hero_image_url', v)}
            square={false}
            maxSize={1200}
            size={80}
            accept="image/png,image/jpeg,image/webp"
          />
        </CardContent>
      </Card>

      {/* C. Basic Info */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-400" />
            학원 기본정보
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>사이트 제목 *</Label>
              <Input
                value={config.site_title || ''}
                onChange={(e) => set('site_title', e.target.value)}
                placeholder="예: 플레이온 영어학원"
              />
            </div>
            <div className="space-y-1.5">
              <Label>부제목</Label>
              <Input
                value={config.site_subtitle || ''}
                onChange={(e) => set('site_subtitle', e.target.value)}
                placeholder="예: 게임으로 배우는 즐거운 영어"
              />
            </div>
            <div className="space-y-1.5">
              <Label>전화번호 *</Label>
              <Input
                value={config.phone || ''}
                onChange={(e) => set('phone', e.target.value)}
                placeholder="02-000-0000"
              />
            </div>
            <div className="space-y-1.5">
              <Label>주소 *</Label>
              <Input
                value={config.address || ''}
                onChange={(e) => set('address', e.target.value)}
                placeholder="학원 주소"
              />
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label>사업자명</Label>
                <Input
                  value={config.business_name || ''}
                  onChange={(e) => set('business_name', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>대표자명</Label>
                <Input
                  value={config.representative_name || ''}
                  onChange={(e) => set('representative_name', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>사업자등록번호</Label>
                <Input
                  value={config.business_registration_number || ''}
                  onChange={(e) => set('business_registration_number', e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
              <div>
                <span className="text-sm font-medium text-slate-700">사업자정보 공개</span>
                <p className="text-xs text-slate-400">Footer에 사업자 정보 표시</p>
              </div>
              <Switch
                checked={!!config.business_info_visible}
                onCheckedChange={(v) => set('business_info_visible', v)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* D. Intro Content */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-400" />
            소개 콘텐츠
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>대표 소개 제목 *</Label>
            <Input
              value={config.intro_title || ''}
              onChange={(e) => set('intro_title', e.target.value)}
              placeholder="예: 왜 플레이온 영어학원인가요?"
            />
          </div>
          <div className="space-y-1.5">
            <Label>소개 문구 *</Label>
            <Textarea
              value={config.intro_text || ''}
              onChange={(e) => set('intro_text', e.target.value)}
              placeholder="학원 소개를 입력하세요"
              rows={4}
            />
          </div>
        </CardContent>
      </Card>

      {/* E. 교육 프로그램 */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-slate-400" />
            교육 프로그램
          </CardTitle>
        </CardHeader>
        <CardContent>
          <WebsiteProgramsEditor
            programs={config.programs || []}
            onChange={(programs) => set('programs', programs)}
          />
          <p className="text-xs text-slate-400 mt-3">최대 6개까지 등록 가능합니다. 프로그램명이 없는 항목은 저장 시 자동 삭제됩니다.</p>
        </CardContent>
      </Card>

      {/* F. 상담/연락 설정 */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-slate-400" />
            상담/연락 설정
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>상담 안내 문구</Label>
            <Textarea
              value={config.consultation_text || ''}
              onChange={(e) => set('consultation_text', e.target.value)}
              placeholder="상담에 대한 안내 문구를 입력하세요"
              rows={2}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>상담 전화번호</Label>
              <Input
                value={config.consultation_phone || ''}
                onChange={(e) => set('consultation_phone', e.target.value)}
                placeholder="전화 상담용 번호 (없으면 기본 전화번호 사용)"
              />
            </div>
            <div className="space-y-1.5">
              <Label>운영시간</Label>
              <Input
                value={config.business_hours_text || ''}
                onChange={(e) => set('business_hours_text', e.target.value)}
                placeholder="예: 평일 14:00-22:00 / 토 10:00-18:00"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>카카오 상담 링크</Label>
              <Input
                value={config.kakao_url || ''}
                onChange={(e) => set('kakao_url', e.target.value)}
                placeholder="https://pf.kakao.com/..."
              />
            </div>
            <div className="space-y-1.5">
              <Label>네이버 지도 링크</Label>
              <Input
                value={config.naver_map_url || ''}
                onChange={(e) => set('naver_map_url', e.target.value)}
                placeholder="https://map.naver.com/..."
              />
            </div>
          </div>
          <p className="text-xs text-slate-400">외부 링크는 http:// 또는 https:// 로 시작해야 합니다.</p>
        </CardContent>
      </Card>

      {/* G. 외부 채널 (SNS/블로그) */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Link2 className="w-4 h-4 text-slate-400" />
            외부 채널 (SNS/블로그)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>인스타그램</Label>
            <Input
              value={config.instagram_url || ''}
              onChange={(e) => set('instagram_url', e.target.value)}
              placeholder="https://instagram.com/..."
            />
          </div>
          <div className="space-y-1.5">
            <Label>블로그</Label>
            <Input
              value={config.blog_url || ''}
              onChange={(e) => set('blog_url', e.target.value)}
              placeholder="https://blog.naver.com/..."
            />
          </div>
          <div className="space-y-1.5">
            <Label>유튜브</Label>
            <Input
              value={config.youtube_url || ''}
              onChange={(e) => set('youtube_url', e.target.value)}
              placeholder="https://youtube.com/..."
            />
          </div>
          <p className="text-xs text-slate-400">외부 링크는 http:// 또는 https:// 로 시작해야 합니다. 입력한 채널만 Footer에 표시됩니다.</p>
        </CardContent>
      </Card>

      {/* H. PLAYON Feature Visibility */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-slate-400" />
            PLAYON 기능 노출 설정
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[
            { key: 'show_student_login', label: '학생 로그인', desc: '학생 로그인 CTA 표시' },
            { key: 'show_games', label: '게임 학습', desc: 'PLAYON 영어 학습게임 안내' },
            { key: 'show_ranking', label: '랭킹', desc: '랭킹 안내 표시' },
            { key: 'show_contact', label: '상담/문의', desc: '연락처 정보 표시' },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5"
            >
              <div className="flex items-center gap-2">
                {config[item.key] ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-300" />
                )}
                <div>
                  <span className="text-sm font-medium text-slate-700">{item.label}</span>
                  <p className="text-xs text-slate-400">{item.desc}</p>
                </div>
              </div>
              <Switch
                checked={!!config[item.key]}
                onCheckedChange={(v) => set(item.key, v)}
              />
            </div>
          ))}
          {config.show_games && enabledGames.length === 0 && (
            <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              활성화된 게임이 없습니다. 게임관리에서 게임을 활성화해주세요.
            </p>
          )}
          {config.show_games && enabledGames.length > 0 && (
            <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              활성 게임: {enabledGames.map((g) => g.game_name).join(', ')}
            </div>
          )}
        </CardContent>
      </Card>

      {/* F. Save Bar */}
      <div className="sticky bottom-4 flex justify-end">
        <Button onClick={() => handleSave()} disabled={saving} className="shadow-lg">
          {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Save className="w-4 h-4 mr-1.5" />}
          저장
        </Button>
      </div>
    </div>
  );
}