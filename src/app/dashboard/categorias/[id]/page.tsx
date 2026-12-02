import { CategoryDetail } from '@/components/categories/category-detail';

export default async function CategoriaDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CategoryDetail categoryId={id} />;
}
