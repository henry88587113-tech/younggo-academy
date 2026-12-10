import React from 'react';
import { Phone, MapPin, Sparkles, MessageCircle, Clock, Navigation } from 'lucide-react';
import SectionBadge from './SectionBadge';

/**
 * AcademyContactSection
 * TEMPLATE-01~06 공통 CONTACT 섹션.
 * show_contact=true이고 연락처 정보가 있을 때만 표시.
 * consultation_phone → phone 우선순위로 CTA.
 * kakao_url, naver_map_url 버튼 추가.
 * business_hours_text, consultation_text 표시.
 */
export default function AcademyContactSection({ config, primaryBg, primaryText, secondaryBg }) {
  if (!config.show_contact) return null;

  const contactPhone = config.consultation_phone || config.phone;
  const hasPhone = !!contactPhone;
  const hasAddress = !!config.address;
  const hasHours = !!config.business_hours_text;
  const hasConsultText = !!config.consultation_text;
  const hasKakao = !!config.kakao_url;
  const hasMap = !!config.naver_map_url;

  if (!hasPhone && !hasAddress && !hasHours && !hasConsultText && !hasKakao && !hasMap) return null;

  return (
    <section className="py-16 sm:py-20 bg-slate-50">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          <SectionBadge icon={Sparkles} label="CONTACT" primaryText={primaryText} secondaryBg={secondaryBg} />
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">상담 및 문의</h2>
          {hasConsultText && (
            <p className="text-sm text-slate-500 mt-3 max-w-xl mx-auto whitespace-pre-line">
              {config.consultation_text}
            </p>
          )}
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4">
          {hasPhone && (
            <a href={`tel:${contactPhone}`} className="flex items-center gap-4 group">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={primaryBg}>
                <Phone className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wider">전화</p>
                <p className="text-lg font-semibold text-slate-900 group-hover:underline" style={primaryText}>
                  {contactPhone}
                </p>
              </div>
            </a>
          )}
          {hasHours && (
            <div className="flex items-center gap-4 pt-4 border-t border-slate-100">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={primaryBg}>
                <Clock className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wider">운영시간</p>
                <p className="text-base text-slate-700 whitespace-pre-line">{config.business_hours_text}</p>
              </div>
            </div>
          )}
          {hasAddress && (
            <div className="flex items-center gap-4 pt-4 border-t border-slate-100">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={primaryBg}>
                <MapPin className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wider">주소</p>
                <p className="text-base text-slate-700">{config.address}</p>
              </div>
            </div>
          )}
          {(hasKakao || hasMap) && (
            <div className="flex flex-wrap gap-3 pt-4 border-t border-slate-100">
              {hasKakao && (
                <a
                  href={config.kakao_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm text-white transition-opacity hover:opacity-80"
                  style={primaryBg}
                >
                  <MessageCircle className="w-4 h-4" />
                  카카오 상담
                </a>
              )}
              {hasMap && (
                <a
                  href={config.naver_map_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm border-2 transition-opacity hover:opacity-80"
                  style={{ ...primaryText, borderColor: 'var(--academy-primary)' }}
                >
                  <Navigation className="w-4 h-4" />
                  오시는 길
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}