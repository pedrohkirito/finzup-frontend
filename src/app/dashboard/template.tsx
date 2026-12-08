/** Transição suave entre telas do dashboard (só no celular e sem "reduzir movimento"; ver .page-enter). */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
