import React, { useState, useEffect } from "react";
import {
  FaUserFriends,
  FaChartLine,
  FaUsers,
  FaWallet,
  FaMoneyBillWave,
} from "react-icons/fa";
import DashboardController from "../controllers/DashboardController";
import DashboardCard from "../components/dashboard/DashboardCard";
import LinkCard from "../components/dashboard/LinkCard";
import UserProfile from "../components/dashboard/UserProfile";
import Leveltest from "./Level/Leveltest";
import LevelBronzeUpgrade from "./Level/levelMatrixUpgrade";
import { useNavigate } from "react-router-dom";

import toast from "react-hot-toast";
import ScrollingTicker from "./ScrollingTicker";

const Dashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [statsData, setStatsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0); // ⬅️ Add this
  const [admin, setAdmin] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const navigate = useNavigate();
  const [addressMatched, setAddressMatched] = useState(true);

  const fetchData = async () => {
    try {
      const data = await DashboardController.getDashboardData();

      // Safely resolve all wallet fields if they are promises
      const wallet = data.wallet || {};

      const resolvedWallet = {};

      for (const key in wallet) {
        if (Object.hasOwn(wallet, key)) {
          const value = wallet[key];

          // Check if the value is a Promise (basic check)
          resolvedWallet[key] = value instanceof Promise ? await value : value;
        }
      }

      // Set the resolved wallet back into the data
      const resolvedData = {
        ...data,
        wallet: resolvedWallet,
      };

      setDashboardData(resolvedData);
      setAdmin(resolvedData?.userInfo?.userType === "admin");

      const address = resolvedData?.userInfo?.address;
      const userAddress = window.tronWeb?.defaultAddress?.base58;
      setAddressMatched(userAddress && address && userAddress === address);

      setLoading(false);
    } catch (error) {
      throw error;
      setLoading(false);
    }
  };


  const fetchStatsData = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BACKEND_URL}/api/v1/globaltime/getUserStats`
      );
      const result = await response.json();
      console.log('result', result)
      if (result.status == "success") setStatsData(result.data);
    } catch (error) {
      console.error(error);
    }
  };
  useEffect(() => {
    fetchStatsData();
  }, [refreshKey]);

  useEffect(() => {
    fetchData();
  }, [refreshKey]); // ⬅️ Refresh when refreshKey changes

  const triggerRefresh = async () => {
    setIsRefreshing(true);
    setRefreshKey((prev) => prev + 1);

    // Optional delay to show loader briefly
    setTimeout(() => {
      setIsRefreshing(false);
    }, 1500);
  };

  useEffect(() => {
    let startY = 0;
    let isPullingDown = false;

    const handleTouchStart = (e) => {
      if (window.scrollY === 0) {
        startY = e.touches[0].clientY;
        isPullingDown = true;
      }
    };

    const handleTouchMove = (e) => {
      if (!isPullingDown) return;

      const currentY = e.touches[0].clientY;
      const distance = currentY - startY;

      if (distance > 60) {
        isPullingDown = false; // prevent multiple triggers
        triggerRefresh();
      }
    };

    const handleTouchEnd = () => {
      isPullingDown = false;
    };

    window.addEventListener("touchstart", handleTouchStart);
    window.addEventListener("touchmove", handleTouchMove);
    window.addEventListener("touchend", handleTouchEnd);

    return () => {
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, []);

  const handleCopyLink = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard!");
    } catch (error) {
      toast.error("Failed to copy!");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-6 mt-12 ">
        <div className="animate-spin rounded-full h-10 w-10 border-t-4 border-b-4 border-[#146c7b]"></div>
      </div>
    );
  }

  if (!dashboardData) {
    return (
      <div className="text-center mt-10">Error loading dashboard data.</div>
    );
  }
  {
    /* Stats Overview Row */
  }

  return (
    <div className="container mx-auto px-0 mt-8 md:mt-16 md:px-4">
      {isRefreshing && (
        <div className="text-center py-2 text-blue-600 font-semibold animate-pulse">
          🔄 Refreshing...
        </div>
      )}
{statsData && <ScrollingTicker data={statsData} />}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        {/* User Profile - 1/3 width on web */}
        <div className="w-full md:w-1/3">
          <UserProfile userData={dashboardData.userInfo} />
        </div>

        {/* LinkCard 1 - 1/3 width on web */}
        <div className="w-full md:w-1/3">
          <LinkCard
            title="Referral Link"
            link={dashboardData.links.contractAddress}
            onCopy={handleCopyLink}
          />
        </div>

        {/* LinkCard 2 - 1/3 width on web */}
        <div className="w-full md:w-1/3">
          <LinkCard
            title="Contract Address"
            link={dashboardData.links.contractAddress}
            onCopy={handleCopyLink}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        <DashboardCard
          icon={FaUserFriends}
          title="Total User"
          value={dashboardData.stats.totalUsers}
        />
        <DashboardCard
          icon={FaChartLine}
          title="Current Level"
          value={dashboardData.stats.currentLevel}
        />
        <DashboardCard
          icon={FaChartLine}
          title="Current Package"
          value={dashboardData.stats.currentMatrix}
        />
        {/* <DashboardCard 
          icon={FaUsers} 
          title="Direct Associate" 
          value={dashboardData.stats.directAssociates} 
        /> */}
      </div>

      {/* Latest Level & Buy Matrix Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {/* <DashboardCard 
          icon={FaChartLine} 
          title="Lastest Level" 
          value={`Level ${dashboardData.levels.latestLevel1}
          : $${dashboardData.levels.latestLevel.price}
          `} 
        /> */}
        <DashboardCard
          icon={FaChartLine}
          title="Direct Referrals"
          value={dashboardData.stats.totalReferals}
        />
        <DashboardCard
          icon={FaChartLine}
          title="Upgrade Level"
          addressMatched={addressMatched}
          value={
            <Leveltest
              key={refreshKey}
              onUpgradeSuccess={triggerRefresh}
              addressMatched={addressMatched}
            />
          }
        />
        <DashboardCard
          icon={FaChartLine}
          title="Upgrade Package"
          addressMatched={addressMatched}
          value={
            <LevelBronzeUpgrade
              key={refreshKey}
              onUpgradeSuccess={triggerRefresh}
              addressMatched={addressMatched}
            />
          }
        />
      </div>

      <h2 className="text-2xl font-bold mb-6">Wallet Overview</h2>

      {/* Wallet Overview First Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4 mb-8">
        {/* {admin ? (
          <DashboardCard
            icon={FaWallet}
            title="Admin Income"
            value={dashboardData.userInfo.adminIncome}
          />
        ) : (
          <DashboardCard
            icon={FaWallet}
            title="Referral Income"
            value={dashboardData.wallet.referralIncome}
          />
        )} */}
        {/* <DashboardCard 
          icon={FaWallet} 
          title="Referral Income" 
          value={dashboardData.wallet.referralIncome} 
        /> */}

        <DashboardCard
          icon={FaWallet}
          title="Referral Income"
          value={`$ ${dashboardData.wallet.referralIncome}`}
        />
        <DashboardCard
          icon={FaMoneyBillWave}
          title="Sponsor Income"
          value={`$ ${dashboardData.wallet.sponsorIncome}`}
        />
        {/* <DashboardCard
  icon={FaChartLine}
  title=" Withdraw"
  value={<Button/>}
        

/> */}
        <DashboardCard
          icon={FaUsers}
          title="Placement Upline"
          value={`$ ${dashboardData.wallet.placementUpline}`}
        />
        <DashboardCard
          icon={FaUsers}
          title="Level Community"
          value={`$ ${dashboardData.wallet.levelCommunity}`}
        />
        {/* <DashboardCard 
          icon={FaSitemap} 
          title="Matrix Referral" 
          value={dashboardData.wallet.matrixReferral} 
        /> */}
      </div>

      {/* Wallet Overview Second Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {/* <DashboardCard 
          icon={FaChartLine} 
          title="Matrix Upgrade" 
          value={dashboardData.wallet.matrixUpgrade} 
        /> */}

        <DashboardCard
          icon={FaUsers}
          title="Global Referral Income"
          value={`$ ${dashboardData.wallet.globalReferralIncome}`}
        />
        <DashboardCard
          icon={FaUsers}
          title="Global Income"
          value={`$ ${dashboardData.wallet.globalIncome}`}
        />
        <DashboardCard
          icon={FaMoneyBillWave}
          title="My Earning"
          value={`$ ${dashboardData.wallet.myEarning}`}
        />

        {/* <DashboardCard
          icon={FaSitemap}
          title="Matrix Income"
          value={dashboardData.wallet.matrixIncome}
        /> */}
      </div>
    </div>
  );
};

export default Dashboard;
