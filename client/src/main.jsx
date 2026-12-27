import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Page } from './components';
import Home from './pages/Home';
import MatchPage from './pages/MatchPage';
import RealMatch from './pages/RealMatch';
import Privacy from './pages/Privacy';
import AdminPage from './pages/Admin';
import { AuthPage, ForgotPage, ResetPage } from './pages/Account';
import './styles.css';

const NotFound = () => <Page><div className="empty">That page does not exist. <Link to="/">Back to live scores</Link></div></Page>;

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/match/:id" element={<MatchPage />} />
      <Route path="/real-match/:id" element={<RealMatch />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/login" element={<AuthPage />} />
      <Route path="/signup" element={<AuthPage signup />} />
      <Route path="/forgot-password" element={<ForgotPage />} />
      <Route path="/reset-password" element={<ResetPage />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  </BrowserRouter>,
);
