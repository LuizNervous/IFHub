import { usePageTitle } from "../hooks/usePageTitle";
import ProjetosSection from "../componets/Projetos/ProjetosSection";

function ProjetosPage() {
  usePageTitle("Acervo de Projetos");
  return <ProjetosSection asPage />;
}

export default ProjetosPage;
