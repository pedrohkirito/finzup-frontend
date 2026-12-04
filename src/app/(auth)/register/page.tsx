'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuthScreenSkeleton } from '@/components/layout/page-skeletons';

export default function RegisterPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/?checkout=1');
  }, [router]);

  return (
    <AuthScreenSkeleton />
  );
}
