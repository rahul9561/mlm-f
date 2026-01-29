import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import DashboardController from "../../controllers/DashboardController";
import TronMLMService from "../../blockchain/api/api";
import axios from "axios";
import axiosRetry from "axios-retry";
import { cached } from "../../utils/cached";
import { limit } from "../../utils/rateLimiter";
import { getPackagePrice, getPackagePriceInSun, getPriceFromOracle, getUser } from "../../api/api";

axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});

function LevelBronzeUpgrade({ refreshKey, onUpgradeSuccess, addressMatched }) {
  const [dashboardData, setDashboardData] = useState(null);
  const [lastUpgrade, setLastUpgrade] = useState("");
  const [showPopup, setShowPopup] = useState(false);
  const [pendingPack, setPendingPack] = useState(null);
  const [pendingUpgradePackage, setPendingUpgradePackage] = useState(null);
  const [requiredAmount, setRequiredAmount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [upgradePreview, setUpgradePreview] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  const navigate = useNavigate();

  const packageNames = {
    0: "None",
    1: "Bronze",
    2: "Silver",
    3: "Gold",
    4: "Platinum",
    5: "Diamond",
    6: "Blue Diamond",
  };

  const getPackageNumberFromMatrix = (matrixName) => {
    const matrixToPackage = {
      none: 0,
      bronze: 1,
      silver: 2,
      gold: 3,
      platinum: 4,
      diamond: 5,
      "blue diamond": 6,
    };
    return matrixToPackage[matrixName.toLowerCase()] || 0;
  };

  const getNextPackageFromMatrix = (currentMatrix) => {
    const currentPackageNum = getPackageNumberFromMatrix(currentMatrix);
    const nextPackage = currentPackageNum + 1;
    return packageNames[nextPackage] || "Next";
  };

  const fetchData = async () => {
    try {
      const data = await DashboardController.getDashboardData();
      setDashboardData(data);
      setLastUpgrade(data?.stats?.currentMatrix || "");
    } catch (error) {
      setMessage({
        type: "error",
        text: error.message || "Failed to fetch dashboard data.",
      });
    }
  };

  useEffect(() => {
    fetchData();
  }, [refreshKey]);

  const fetchUpgradePreview = async (packageName, backendPriceInSun) => {
    setIsLoadingPreview(true);
    try {
      const userAddress = window.tronWeb?.defaultAddress?.base58;
      if (!userAddress) {
        throw new Error("❗ TronLink not connected.");
      }

      const payload = {
        targetLevel: "0",
        targetPackage: packageName.toUpperCase(),
        walletAddress: userAddress,
        msgValue: backendPriceInSun,
      };

      const previewData = await TronMLMService.getUpgradeUser(payload);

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
      console.error("Error fetching upgrade preview:", error);
      setMessage({
        type: "error",
        text: "Failed to load upgrade preview data",
      });
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleUpgradeClick = async () => {
    try {
      setMessage(null);

      const freshData = await DashboardController.getDashboardData();
      const freshMatrix = freshData?.stats?.currentMatrix || "";

      if (freshMatrix.toLowerCase() === "blue diamond") {
        throw new Error(
          "❗ You are already at the maximum Blue Diamond level."
        );
      }

      const currentPackageFromMatrix = getPackageNumberFromMatrix(freshMatrix);
      const nextPackage = currentPackageFromMatrix + 1;
      const packageName = packageNames[nextPackage];

      if (!packageName) {
        throw new Error("❗ Invalid package upgrade path.");
      }

      // ✅ Display value (price in SUN → converted to USD for user)
      const displayPriceInSun = await limit(() =>
        cached(`pkg_price_${packageName}`, 2000, () =>
          getPackagePrice(packageName.toUpperCase())
        )
      );

      const displayPriceInTrx = await limit(() =>
        cached(`usdt_val_${packageName}`, 2000, () =>
          TronMLMService.usdtFromSun(Number(displayPriceInSun))
        )
      );

      // ✅ Actual price to send to backend (from accurate getPackagePriceInSun)
      const backendPriceInSun = await limit(() =>
        cached(`pkg_price_sun_${packageName}`, 2000, () =>
          getPackagePriceInSun(packageName.toUpperCase())
        )
      );

      setPendingPack({
        pack: packageName.toLowerCase(),
        display: packageName,
        amount: displayPriceInTrx,
      });

      setRequiredAmount(backendPriceInSun); // backend price (SUN value)
      setPendingUpgradePackage(nextPackage);
      setShowPopup(true);

      // Fetch upgrade preview data
      await fetchUpgradePreview(packageName, backendPriceInSun);
    } catch (error) {
      console.error("❌ Upgrade validation failed:", error);
      setMessage({
        type: "error",
        text: error?.message || "❌ Something went wrong.",
      });
    }
  };

  const handleConfirmUpgrade = async () => {
    setIsLoading(true);
    try {
      if (!pendingUpgradePackage || !requiredAmount) {
        throw new Error("❗ Missing upgrade details. Please try again.");
      }

      const userAddress = window.tronWeb?.defaultAddress?.base58;
      if (!userAddress) {
        throw new Error("❗ TronLink not connected.");
      }

      const payload = {
        targetLevel: "0",
        targetPackage: pendingPack?.pack?.toUpperCase() || "",
        walletAddress: userAddress,
        msgValue: requiredAmount,
      };

      const response = await TronMLMService.upgradeUser(payload);

      if (response?.status === "success") {
        setMessage({ type: "success", text: "✅ Package Upgrade Successful!" });
        setShowPopup(false);
        setPendingPack(null);
        setUpgradePreview(null);
        onUpgradeSuccess && onUpgradeSuccess();
        navigate(`/`);
      } else {
        throw new Error(response?.message || "Upgrade failed.");
      }
    } catch (error) {
      console.error("❌ Transaction failed:", error);
      setMessage({
        type: "error",
        text:
          error?.response?.data?.message ||
          error.message ||
          "❌ Transaction failed.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClosePopup = () => {
    setShowPopup(false);
    setPendingPack(null);
    setUpgradePreview(null);
  };

  const handleCloseMessage = () => setMessage(null);

  if (!dashboardData) {
    return (
      <div className="flex justify-center items-center">
        <div className="animate-spin h-12 w-12 border-t-4 border-b-2 border-blue-500 rounded-full" />
      </div>
    );
  }

  const nextPackageNameFromMatrix = getNextPackageFromMatrix(lastUpgrade);

  return (
    <div
      className={`flex flex-col items-center justify-center transition-all duration-300 ${
        message ? "backdrop-blur-sm" : ""
      }`}
    >
      {lastUpgrade.toLowerCase() === "blue diamond" ? (
        <div className="px-6 py-0 rounded-lg bg-green-100 border border-green-400 text-green-800 text-lg font-semibold shadow-lg">
          ✅ You are Fully Upgraded to Blue Diamond
        </div>
      ) : (
        <button
          onClick={handleUpgradeClick}
          disabled={isLoading || !addressMatched}
          className={`text-white font-semibold py-0 px-8 rounded-lg transition-all transform focus:outline-none shadow-lg ${
            isLoading || !addressMatched
              ? "opacity-50 cursor-not-allowed bg-gray-400"
              : "hover:scale-105 bg-[#146c7b] hover:bg-teal-800"
          }`}
        >
          {isLoading
            ? "Upgrading..."
            : !addressMatched
            ? "Cannot Upgrade (Wrong Address)"
            : `Upgrade to ${nextPackageNameFromMatrix} Level`}
        </button>
      )}

      {/* Enhanced Confirmation Popup with Preview Data */}
      {showPopup && pendingPack && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70">
          <div className="bg-white text-black p-6 rounded-lg w-96 max-w-md space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold text-center text-blue-600">
              Package Upgrade Confirmation
            </h3>

            <div className="bg-blue-50 p-4 rounded-lg border-l-4 border-blue-500">
              <h4 className="font-semibold text-blue-800 mb-2">
                Upgrade Details
              </h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Current Package:</span>
                  <span className="font-semibold">{lastUpgrade || "None"}</span>
                </div>
                <div className="flex justify-between">
                  <span>New Package:</span>
                  <span className="font-semibold text-blue-600">
                    {pendingPack.display}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Upgrade Cost:</span>
                  <span className="font-semibold">
                    {pendingPack.amount} USDT
                  </span>
                </div>
              </div>
            </div>

            {/* Preview Data Section */}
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
                    <span>Package Amount:</span>
                    <span className="font-semibold">
                      {" "}
                      {upgradePreview.trxAmount} TRX (≈ $
                      {upgradePreview.usdAmount})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Network Fee:</span>
                    <span className="font-semibold">
{upgradePreview.trxNetworkFee} TRX (≈ ${upgradePreview.usdNetworkFee})
                    </span>
                  </div>
                  <hr className="my-2" />
                  <div className="flex justify-between font-bold text-lg">
                    <span>Total Required:</span>
                    <span className="text-red-600">
                      {upgradePreview.trxTotal} TRX (≈ ${upgradePreview.usdTotal})
                    </span>
                  </div>
                </div>

                <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-800">
                  <span className="font-semibold">Note:</span> Distribution fee
                  covers network costs for reward distribution.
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
                onClick={handleConfirmUpgrade}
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

      {message && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black bg-opacity-30 backdrop-blur" />
          <div
            className={`relative p-6 rounded-lg shadow-2xl max-w-md bg-white text-center ${
              message.type === "success"
                ? "border-green-500 text-green-800"
                : "border-red-500 text-red-800"
            } border-2`}
          >
            <p className="font-semibold">{message.text}</p>
            <button
              onClick={handleCloseMessage}
              className="mt-4 px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default LevelBronzeUpgrade;
