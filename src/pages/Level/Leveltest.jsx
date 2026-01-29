import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import axiosRetry from "axios-retry";
import DashboardController from "../../controllers/DashboardController";
import TronMLMService from "../../blockchain/api/api";
import { cached } from "../../utils/cached";
import { limit } from "../../utils/rateLimiter";
import {
  getLevelPrice,
  getLevelPriceInSun,
  getPriceFromOracle,
  getUser,
} from "../../api/api";

// Axios retry setup for rate-limit safety
axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});

function Leveltest({ onUpgradeSuccess, addressMatched }) {
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [showPopup, setShowPopup] = useState(false);
  const [pendingUpgradeLevel, setPendingUpgradeLevel] = useState(null);
  const [levelPrice, setLevelPrice] = useState(0);
  const [upgradePreview, setUpgradePreview] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const navigate = useNavigate();

  /** =======================
   * Fetch Dashboard Data
   ======================== */
  const fetchData = useCallback(async () => {
    try {
      const data = await DashboardController.getDashboardData();
      const nextLevel = Number(data?.levels?.latestLevel1 || 0) + 1;

      // Get price from cache/limit
      const res = await limit(() =>
        cached(`levelPrice:${nextLevel}`, 2000, () => getLevelPrice(nextLevel))
      );
      const priceInSun = res?.data || 0;

      // Convert to USDT
      const priceInTRX = await limit(() =>
        cached(`usdtFromSun:${nextLevel}`, 2000, () =>
          TronMLMService.usdtFromSun(priceInSun)
        )
      );

      setLevelPrice(priceInTRX);
      setDashboardData(data);
    } catch (error) {
      console.error("❌ Error loading dashboard data:", error);
      setMessage({ type: "error", text: "Failed to load dashboard data" });
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Auto-hide success message
  useEffect(() => {
    if (message?.type === "success") {
      const timer = setTimeout(() => setMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  /** =======================
   * Constants
   ======================== */
  const currentLevel = Number(dashboardData?.levels?.latestLevel1) || 0;
  const nextLevel = currentLevel + 1;
  const currentPackage = dashboardData?.levels?.package || 0;

  const packageNameMap = {
    1: "Bronze",
    2: "Silver",
    3: "Gold",
    4: "Platinum",
    5: "Diamond",
    6: "Blue Diamond",
  };

  const requiredPackageForLevel = {
    4: 1,
    5: 2,
    6: 3,
    7: 4,
    8: 5,
  };

  /** =======================
   * Fetch Upgrade Preview
   ======================== */
  const fetchUpgradePreview = async (level) => {
    setIsLoadingPreview(true);
    try {
      const userAddress = window.tronWeb?.defaultAddress?.base58 || addressMatched;
      if (!userAddress) throw new Error("❗ TronLink not connected.");

      const feeSun = await getLevelPriceInSun(level);
      const payload = {
        targetLevel: level,
        targetPackage: "NONE",
        walletAddress: userAddress,
        msgValue: feeSun.data,
      };

      const previewData = await TronMLMService.getUpgradeUser(payload);

      // Oracle Price
      const { price } = await limit(() =>
        cached("oraclePrice", 2000, () => getPriceFromOracle())
      );
      const usdtPriceForNetwork = Number(price);

      // Conversion helper
      const convertSunToUSD = (sunValue) => {
        const trx = Number(TronMLMService.fromSun(Number(sunValue)) || 0);
        return {
          trx,
          usd: trx * usdtPriceForNetwork,
        };
      };

      const upgradeAmount = convertSunToUSD(previewData.amount);
      const networkFee = convertSunToUSD(previewData.distributionFee);
      const total = convertSunToUSD(
        previewData.amount + previewData.distributionFee
      );

      setUpgradePreview({
        ...previewData,
        trxAmount: upgradeAmount.trx.toFixed(2),
        usdAmount: upgradeAmount.usd.toFixed(2),
        trxNetworkFee: networkFee.trx.toFixed(2),
        usdNetworkFee: networkFee.usd.toFixed(2),
        trxTotal: total.trx.toFixed(2),
        usdTotal: total.usd.toFixed(2),
      });
    } catch (error) {
      console.error("❌ Error fetching upgrade preview:", error);
      setMessage({ type: "error", text: "Failed to load upgrade preview" });
    } finally {
      setIsLoadingPreview(false);
    }
  };

  /** =======================
   * Upgrade Handlers
   ======================== */
  const handleLevel = async () => {
    if (!addressMatched) {
      setMessage({
        type: "error",
        text: "❗ Cannot upgrade: Wallet address mismatch.",
      });
      return;
    }

    const requiredPackage = requiredPackageForLevel[nextLevel];
    if (requiredPackage && currentPackage < requiredPackage) {
      const requiredName = packageNameMap[requiredPackage] || `Package ${requiredPackage}`;
      setMessage({
        type: "error",
        text: `❗ To upgrade to Level ${nextLevel}, upgrade Matrix to ${requiredName}.`,
      });
      return;
    }

    setPendingUpgradeLevel(nextLevel);
    setShowPopup(true);
    await fetchUpgradePreview(nextLevel);
  };

  const handleConfirm = async () => {
    setIsLoading(true);
    setMessage(null);

    try {
      const userAddress = window.tronWeb?.defaultAddress?.base58 || addressMatched;
      if (!userAddress) throw new Error("❗ TronLink not connected.");

      const user = await getUser(userAddress);
      const userLevel = user.level;

      if (pendingUpgradeLevel !== userLevel + 1) {
        setMessage({
          type: "error",
          text: `❗ You must upgrade sequentially to Level ${userLevel + 1}.`,
        });
        return;
      }

      const feeSun = await getLevelPriceInSun(pendingUpgradeLevel);
      const payload = {
        targetLevel: pendingUpgradeLevel,
        targetPackage: "NONE",
        walletAddress: userAddress,
        msgValue: feeSun.data,
      };

      const response = await TronMLMService.upgradeUser(payload);

      if (response?.status === "success") {
        setMessage({
          type: "success",
          text: `✅ Successfully upgraded to Level ${pendingUpgradeLevel}.`,
        });
        setShowPopup(false);
        setPendingUpgradeLevel(null);
        setUpgradePreview(null);

        await fetchData();
        onUpgradeSuccess && onUpgradeSuccess();
        navigate("/");
      } else {
        throw new Error(response?.message || "Upgrade failed.");
      }
    } catch (error) {
      console.error("❌ Upgrade failed:", error);
      setMessage({
        type: "error",
        text:
          error?.response?.data?.message ||
          error.message ||
          "❌ Transaction failed. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /** =======================
   * UI
   ======================== */
  const handleClosePopup = () => {
    setShowPopup(false);
    setPendingUpgradeLevel(null);
    setUpgradePreview(null);
  };

  const handleCloseMessage = () => setMessage(null);

  if (!dashboardData) {
    return (
      <div className="flex justify-center items-center h-32">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center transition-all duration-300 ${
        message ? "backdrop-blur-sm" : ""
      }`}
    >
      {currentLevel >= 8 ? (
        <div className="px-6 py-0 rounded-lg bg-green-100 border border-green-400 text-green-800 text-lg font-semibold shadow-lg">
          ✅ You are Fully Upgraded (Level 8)
        </div>
      ) : (
        <button
          onClick={handleLevel}
          disabled={isLoading || !addressMatched}
          className={`relative text-white font-semibold py-0 px-8 rounded-lg transition-all transform ${
            addressMatched
              ? "bg-[#146c7b] hover:scale-105 hover:bg-teal-800"
              : "bg-gray-400 cursor-not-allowed opacity-60"
          }`}
        >
          {isLoading
            ? "Upgrading..."
            : addressMatched
            ? `Upgrade To Level ${nextLevel}`
            : "Cannot Upgrade (Wrong Address)"}
        </button>
      )}

      {/* Confirmation Popup */}
      {showPopup && pendingUpgradeLevel && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
          <div className="bg-white text-black p-6 rounded-lg w-96 max-w-md space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold text-center text-blue-600">
              Upgrade Confirmation
            </h3>

            <div className="bg-blue-50 p-4 rounded-lg border-l-4 border-blue-500">
              <h4 className="font-semibold text-blue-800 mb-2">Upgrade Details</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Current Level:</span>
                  <span className="font-semibold">{currentLevel}</span>
                </div>
                <div className="flex justify-between">
                  <span>New Level:</span>
                  <span className="font-semibold text-blue-600">
                    {pendingUpgradeLevel}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Upgrade Cost:</span>
                  <span className="font-semibold">{levelPrice} USDT</span>
                </div>
              </div>
            </div>

            {/* Preview Section */}
            {isLoadingPreview ? (
              <div className="flex justify-center items-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
                <span className="ml-2 text-gray-600">Loading preview...</span>
              </div>
            ) : upgradePreview ? (
              <div className="bg-gray-50 p-4 rounded-lg border">
                <h4 className="font-semibold text-gray-800 mb-3">
                  Transaction Breakdown
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Upgrade Amount:</span>
                    <span className="font-semibold">
                      {upgradePreview.trxAmount} TRX (≈ ${upgradePreview.usdAmount})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Network Fee:</span>
                    <span className="font-semibold">
                      {upgradePreview.trxNetworkFee} TRX (≈ ${upgradePreview.usdNetworkFee})
                    </span>
                  </div>
                  <hr className="my-2" />
                  <div className="flex justify-between font-bold text-sm">
                    <span>Total Required:</span>
                    <span className="text-red-600">
                      {upgradePreview.trxTotal} TRX (≈ ${upgradePreview.usdTotal})
                    </span>
                  </div>
                </div>

                <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-800">
                  <span className="font-semibold">Note:</span> Distribution fee covers network costs for reward distribution.
                </div>
              </div>
            ) : (
              <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                <p className="text-red-600 text-sm text-center">
                  Unable to load upgrade preview. Please try again.
                </p>
              </div>
            )}

            <div className="flex justify-center gap-4 pt-4">
              <button
                className="bg-gray-300 hover:bg-gray-400 px-6 py-2 rounded-lg font-medium transition-colors"
                onClick={handleClosePopup}
                disabled={isLoading}
              >
                Cancel
              </button>
              <button
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={handleConfirm}
                disabled={isLoading || isLoadingPreview || !upgradePreview}
              >
                {isLoading ? (
                  <div className="flex items-center">
                    <svg
                      className="animate-spin h-5 w-5 mr-2 text-white"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Processing...
                  </div>
                ) : (
                  "Confirm Upgrade"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Message Popup */}
      {message && (
        <div className="fixed inset-0 flex items-center justify-center z-50">
          <div className="absolute inset-0 backdrop-blur-md bg-black bg-opacity-30"></div>
          <div
            className={`relative p-8 rounded-xl shadow-2xl max-w-md w-full ${
              message.type === "success"
                ? "bg-green-50 border-2 border-green-500 text-green-800"
                : "bg-red-50 border-2 border-red-500 text-red-800"
            }`}
          >
            <p className="text-center font-semibold text-lg mb-4">{message.text}</p>
            <button
              onClick={handleCloseMessage}
              className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 font-medium"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Leveltest;
