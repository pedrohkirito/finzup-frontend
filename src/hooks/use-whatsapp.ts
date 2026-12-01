'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { invalidateQueriesLater } from '@/lib/optimistic-cache';
import type { WhatsAppLinkStart, WhatsAppLinkView, WhatsAppStatus } from '@/types';

export const WHATSAPP_KEY = ['whatsapp'] as const;

export function useWhatsApp() {
  return useQuery({
    queryKey: WHATSAPP_KEY,
    queryFn: () => api.get<WhatsAppStatus>('/whatsapp'),
    // Enquanto espera o código chegar pelo WhatsApp, confere a cada 4 s.
    refetchInterval: (query) => (query.state.data?.link?.status === 'pending' ? 4000 : false),
  });
}

export function useStartWhatsAppLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (phone: string) => api.post<WhatsAppLinkStart>('/whatsapp/link', { phone }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: WHATSAPP_KEY }),
  });
}

export function useUpdateWhatsApp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Pick<WhatsAppLinkView, 'alertsEnabled' | 'weeklyCheckinEnabled' | 'checkinWeekday' | 'checkinHour'>>) => api.patch<WhatsAppLinkView>('/whatsapp', data),
    onMutate: async (data) => {
      await qc.cancelQueries({ queryKey: WHATSAPP_KEY });
      const prev = qc.getQueryData<WhatsAppStatus>(WHATSAPP_KEY);
      if (prev?.link) {
        qc.setQueryData<WhatsAppStatus>(WHATSAPP_KEY, { ...prev, link: { ...prev.link, ...data } });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(WHATSAPP_KEY, ctx.prev);
    },
    onSuccess: (updated) => {
      qc.setQueryData<WhatsAppStatus>(WHATSAPP_KEY, (status) =>
        status?.link ? { ...status, link: { ...status.link, ...updated } } : status,
      );
      invalidateQueriesLater(qc, [WHATSAPP_KEY]);
    },
  });
}

export function useUnlinkWhatsApp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete<{ ok: boolean }>('/whatsapp'),
    onSuccess: () => void qc.invalidateQueries({ queryKey: WHATSAPP_KEY }),
  });
}
