import React from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";

import Dashboard from "./pages/Dashboard";
import DownloadPlan from "./pages/DownloadPlan";
import GlobaltimeDashboard from "./components/GloabletimeDasboard";
import MyReferral from "./pages/MyTeam/MyReferral";
import MyTeamTable from "./pages/MyTeam/MyTeam";
import MyTree from "./pages/MyTeam/MyTree";
import SmartMatrix from "./pages/Matrix/SmartMatrix";
import SilverMatrix from "./pages/Matrix/SilverMatrix";
import GlobalIncome from "./pages/MyIncome/MatrixIncome";
import GoldMatrix from "./pages/Matrix/GoldMatrix";
import DiamondMatrix from "./pages/Matrix/DiamondMatrix";
import RoyalMatrix from "./pages/Matrix/RoyalMatrix";
import CrownMatrix from "./pages/Matrix/CrownMatrix";
import LevelIncome from "./pages/MyIncome/LevelIncome";
import MatrixReferralIncome from "./pages/MyIncome/MatrixReferralIncome";
import PlacementUplineIncome from "./pages/MyIncome/PlacementIncome";
import ReferralIncome from "./pages/MyIncome/ReferralIncome";
import SponsorIncome from "./pages/MyIncome/SponsorIncome";
import Layout from "./components/layout/Layout";
import LoginPage from "./components/layout/LoginPage";
import AddMemberPage from "./components/layout/AddMemberPage";
import Leveltest from "./pages/Level/Leveltest";
import RechargeSection from "./pages/Level/RechargeSection";
import WithdrawComponent from "./pages/WithdrawComponent";
import RedirectOnReferral from "./components/layout/RedirectOnReferral";
import MyTeamVisual from "./pages/MyTeam/MyTeamVisual";

import "./App.css";
import AdminIncome from "./pages/MyIncome/AdminIncome";
import { Toaster } from "react-hot-toast";

// ✅ Private Route Component
const PrivateRoute = ({ children }) => {
  const token = localStorage.getItem("TokenAddress");
  const location = useLocation();

  const searchParams = new URLSearchParams(location.search);
  const ref = searchParams.get("ref");

  if (!token) {
    if (ref) {
      localStorage.setItem("ReferralAddress", ref);
      return <Navigate to={`/register?ref=${ref}`} replace />;
    }
    return <Navigate to="/login" replace />;
  }
  return children;
};

function App() {
  return (
    <div className="app ">
            <Toaster position="top-right" />
      <RedirectOnReferral /> {/* Optional but recommended */}
      <Routes>
        {/* 🔓 Public Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<AddMemberPage />} />

        {/* 🔐 Protected Routes */}
        <Route
          path="/"
          element={
            <PrivateRoute>
              <Layout />
            </PrivateRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="withdraw" element={<WithdrawComponent />} />
          <Route path="download-plan" element={<DownloadPlan />} />
          <Route path="my-team" element={<MyTeamTable />} />
          <Route
            path="my-teams"
            element={
              <MyTeamVisual
                topAmount={40}
                team={Array(14).fill({ amount: 40 })}
              />
            }
          />
          <Route path="my-referral" element={<MyReferral />} />
          <Route path="my-tree" element={<MyTree />} />
          <Route path="recharge" element={<RechargeSection />} />

          <Route path="matrix">
            <Route path="smart" element={<SmartMatrix />} />
            <Route path="silver" element={<SilverMatrix />} />
            <Route path="gold" element={<GoldMatrix />} />
            <Route path="royal" element={<RoyalMatrix />} />
            <Route path="diamond" element={<DiamondMatrix />} />
            <Route path="crown" element={<CrownMatrix />} />
          </Route>

          <Route path="my-income">
            <Route path="community" element={<LevelIncome />} />
            <Route path="matrix" element={<GlobalIncome />} />
            <Route path="global-referral" element={<MatrixReferralIncome />} />
            <Route path="placement" element={<PlacementUplineIncome />} />
            <Route path="referral" element={<ReferralIncome />} />
            <Route path="sponsor" element={<SponsorIncome />} />
            <Route path="admin" element={<AdminIncome />} />
          </Route>

          <Route path="level">
            <Route path="level1" element={<Leveltest />} />
          </Route>

          <Route path="dashboard" element={<GlobaltimeDashboard />} />
        </Route>
      </Routes>
    </div>
  );
}

export default App;
