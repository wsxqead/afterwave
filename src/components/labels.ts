import type { ResearchStatus, VerificationStatus } from '@/types';

export const researchLabel: Record<ResearchStatus, string> = { pending: '원작 연구 전', researching: '연구 중', verified: '연구 완료' };
export const verificationLabel: Record<VerificationStatus, string> = {
  unconfirmed: '이름 미확정',
  'search-summary': '이름 일부 확인',
  verified: '공식 확인',
};
