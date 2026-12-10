import { base44 } from '@/api/base44Client';

/**
 * CSV Import 클라이언트 헬퍼.
 * academy_id 결정은 서버에서 이루어지므로 클라이언트에서 전달하지 않는다.
 * HQ 업로드 시에만 selected academy_id 를 전달한다.
 */
async function invoke(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload);
    return res?.data ?? res;
  } catch (e) {
    return {
      success: false,
      error_code: 'INVOKE-FAILED',
      error_message: e?.message || '요청에 실패했습니다.',
    };
  }
}

export const csv_createBatch = (p) => invoke('csv_createBatch', p);
export const csv_parseAndValidate = (p) => invoke('csv_parseAndValidate', p);
export const csv_confirmImport = (p) => invoke('csv_confirmImport', p);
export const csv_getMyHistory = (p) => invoke('csv_getMyHistory', p || {});
export const csv_hqGetHistory = (p) => invoke('csv_hqGetHistory', p || {});
export const csv_cancelBatch = (p) => invoke('csv_cancelBatch', p);