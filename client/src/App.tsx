import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api } from './api';
import { BorrowerPage } from './borrower/BorrowerApp';
import { LoanDetail } from './officer/LoanDetail';
import { Loans } from './officer/Loans';
import { NewLoan } from './officer/NewLoan';
import { OfficerLayout } from './officer/OfficerLayout';
import { Overview } from './officer/Overview';
import { Activity, Checks, Team } from './officer/Pages';
import { Landing } from './pages/Landing';
import { OfferChecker } from './pages/OfferChecker';
import { MyLoanPage } from './borrower/MyLoan';
import { Login } from './pages/Login';
import { setCloudVoice } from './voice/speech';

export function App() {
  // The server says whether a cloud voice is available for languages the browser cannot speak.
  useEffect(() => { api.health().then((h) => setCloudVoice(h.cloudVoice === 'on')).catch(() => undefined); }, []);

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/check" element={<BorrowerPage />} />
      <Route path="/c/:token" element={<BorrowerPage />} />
      <Route path="/my/:token" element={<MyLoanPage />} />
      <Route path="/offer" element={<OfferChecker />} />
      <Route path="/login" element={<Login />} />
      <Route path="/officer" element={<OfficerLayout />}>
        <Route index element={<Overview />} />
        <Route path="loans" element={<Loans />} />
        <Route path="loans/new" element={<NewLoan />} />
        <Route path="loans/:id" element={<LoanDetail />} />
        <Route path="checks" element={<Checks />} />
        <Route path="activity" element={<Activity />} />
        <Route path="team" element={<Team />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
