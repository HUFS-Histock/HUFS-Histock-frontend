import { Navigate, Route, Routes } from "react-router-dom";
import Home from "./features/home/Home";
import Service from "./features/service/Service";
import Guide from "./features/home/guide/Guide";
import Method from "./features/home/method/Method";
import HomeLayOut from "./features/home/HomeLayout";

export default function App() {
  return (
    <Routes>
      <Route element={<HomeLayOut/>}>
        <Route path="/" element={<Home/>}/>
        <Route path="/guide" element={<Guide/>}/>
        <Route path="/method" element={<Method/>}/>
      </Route>
      <Route path="/index.html" element={<Navigate to="/" replace />} />
      <Route path="/service" element={<Service/>}/>
    </Routes>
  );
}
