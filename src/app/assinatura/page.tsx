import { Suspense } from 'react';
import AssinaturaPageContent from './page-content';
import { CheckoutPageSkeleton } from '@/components/layout/page-skeletons';

export default function AssinaturaPage() {
  return (
    <Suspense
      fallback={
        <CheckoutPageSkeleton />
      }
    >
      <AssinaturaPageContent />
    </Suspense>
  );
}

