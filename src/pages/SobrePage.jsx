import { usePageTitle } from "../hooks/usePageTitle";
import Sobre from "../componets/Sobre/Sobre";

function SobrePage() {
  usePageTitle("O Livro do Projeto");
  return <Sobre />;
}

export default SobrePage;
