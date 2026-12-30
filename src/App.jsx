import { Suspense, lazy } from "react";
import { Routes, Route } from "react-router-dom";
import Layout from "./componets/Layout/Layout";
import ScrollManager from "./componets/Layout/ScrollManager";
import HomePage from "./pages/HomePage";

const ProjetosPage = lazy(() => import("./pages/ProjetosPage"));
const SobrePage = lazy(() => import("./pages/SobrePage"));
const AdicionarSitePage = lazy(() => import("./pages/AdicionarSitePage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));
const AdminPage = lazy(() => import("./pages/Admin/AdminPage"));
const AdminLoginPage = lazy(() => import("./pages/Admin/AdminLoginPage"));
const AdminResetSenhaPage = lazy(() => import("./pages/Admin/AdminResetSenhaPage"));

function RouteFallback() {
  return (
    <div className="route-fallback" role="status" aria-label="Carregando página">
      <span className="route-fallback__spinner" aria-hidden="true" />
    </div>
  );
}

function App() {
  return (
    <>
      <ScrollManager />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Páginas públicas: dentro do Layout (com o header e o rodapé do site) */}
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="projetos" element={<ProjetosPage />} />
            <Route path="sobre" element={<SobrePage />} />
            <Route path="adicionar-site" element={<AdicionarSitePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* Área administrativa: FORA do Layout (tela própria, sem o menu público) */}
          <Route path="admin" element={<AdminPage />} />
          <Route path="admin/login" element={<AdminLoginPage />} />
          <Route path="admin/redefinir-senha" element={<AdminResetSenhaPage />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default App;