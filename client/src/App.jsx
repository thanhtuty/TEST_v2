import "./App.css";
import { ShopProvider } from "./context/ShopContext";
import LayoutDefault from "./layouts/clients/LayoutDefault";
import { Route, Routes } from "react-router";
import Admin from "./pages/Admin";
export default function App() {
  return (
    <Routes>
      <Route path="/quan-tri/*" element={<Admin />} />
      <Route
        path="*"
        element={
          <ShopProvider>
            <LayoutDefault />
          </ShopProvider>
        }
      />
    </Routes>
  );
}
