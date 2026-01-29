import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import TronMLMService from "../../blockchain/api/api";
import { initContract } from "../../blockchain/api/contract";
import axios from "axios";
import axiosRetry from "axios-retry";
import { cached } from "../../utils/cached";
import { limit } from "../../utils/rateLimiter";
import {
  getLevelPrice,
  getPriceFromOracle,
  getLevelPriceInSun,
} from "../../api/api";

// Configure axios retry
axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});

const AddMemberPage = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // State declarations
  const [referral, setReferral] = useState("");
  const [packageAmount, setPackageAmount] = useState({ usd: "0", trx: "0" });
  const [walletAddress, setWalletAddress] = useState("");
  const [distributionData, setDistributionData] = useState({
    distributionFee: 0,
    amount: 0,
  });
  const [upgradeAmountTRX, setUpgradeAmountTRX] = useState("0");
  const [distributionAmount, setDistributionAmount] = useState({
    usd: "0",
    trx: "0",
  });
  const [amountFee, setAmountFee] = useState({ usd: "0", trx: "0" });
  const [totalAmount, setTotalAmount] = useState("0");
  const [totalAmountUsdt, setTotalAmountUsdt] = useState({ usd: "0", trx: "0" });

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Handle referral from URL or localStorage
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const refCode = params.get("ref");

    if (refCode) {
      localStorage.setItem("referral", refCode);
      setReferral(refCode);
    } else {
      const savedReferral = localStorage.getItem("referral");
      if (savedReferral) {
        setReferral(savedReferral);
      }
    }
  }, [location.search]);

  // Calculate total amount when distributionData changes
  useEffect(() => {
    if (distributionData.distributionFee && distributionData.amount) {
      const total = (
        Number(distributionData.distributionFee) +
        Number(distributionData.amount)
      ).toFixed(2);
      setTotalAmount(total);
    }
  }, [distributionData]);

  // Fetch initial data
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        // Fetch level price
        const levelPriceResponse = await limit(() =>
          cached("levelPrice(1)", 2000, () => getLevelPrice(1))
        );

        // Fetch oracle price
        const { price } = await limit(() =>
          cached("oraclePrice", 2000, () => getPriceFromOracle())
        );

        const convertSunToUSD = async (sunValue) => {
          const trx = Number(TronMLMService.fromSun(Number(sunValue || 0)));
          const usd = await TronMLMService.usdtFromSun(sunValue);
          return {
            trx: trx.toFixed(2),
            usd: Number(usd).toFixed(2),
          };
        };

        // Set package amount
        const usdtPrice = Number(price);
        const packageResult = await convertSunToUSD(levelPriceResponse.data);
        setPackageAmount(packageResult);

        // Fetch and set upgrade amount
        const levelPriceInSun = await limit(() =>
          cached("getLevelPriceInSun(1)", 2000, () => getLevelPriceInSun(1))
        );
        const priceInSun = levelPriceInSun?.data || 0;
        const upgradeInTRX = Number(TronMLMService.fromSun(Number(priceInSun)));
        setUpgradeAmountTRX(upgradeInTRX.toFixed(2));

        // Initialize contract and get wallet address
        const tron = await initContract();
        const account = tron?.defaultAddress?.base58 || "";
        setWalletAddress(account);

        // Fetch distribution data
        const sponsor =
          referral || localStorage.getItem("referral") || "DEFAULT_SPONSOR";
        const distData = await TronMLMService.getRegisterUser(
          sponsor,
          account,
          priceInSun
        );
        setDistributionData(distData);

        const usdtPriceForNetwork = Number(price); // No division
        const convertSunToUSDForNetwork = (sunValue) => {
          const trx = Number(TronMLMService.fromSun(Number(sunValue)) || 0);
          const usd = trx * usdtPriceForNetwork;
          return {
            trx: trx.toFixed(2),
            usd: usd.toFixed(2),
          };
        };

        // Convert distribution and amount fees
        const distResult = await convertSunToUSDForNetwork(
          distData.distributionFee
        );
        setDistributionAmount(distResult);
        const totalAmountCalc = distData.distributionFee + distData.amount;
        const amountFeeResult = await convertSunToUSDForNetwork(
          distData.amount
        );
        const amountFeeTotalResult = await convertSunToUSDForNetwork(
          totalAmountCalc
        );
        setTotalAmountUsdt(amountFeeTotalResult);
        setAmountFee(amountFeeResult);
      } catch (error) {
        console.error("Error fetching data:", error);
        setErrorMessage("Failed to fetch data. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [referral]);

  // Handle form submission
  const handleSubmit = async () => {
    setLoading(true);
    setErrorMessage("");

    try {
      const dataFinal = await limit(() =>
        cached("getLevelPriceInSun(1)", 2000, () => getLevelPriceInSun(1))
      );

      const response = await TronMLMService.registerUser(
        referral || localStorage.getItem("referral") || "DEFAULT_SPONSOR",
        walletAddress,
        dataFinal.data
      );

      if (response?.status === "success") {
        localStorage.setItem("TokenAddress", walletAddress);
        navigate("/");
      } else {
        throw new Error(response?.message || "Registration failed");
      }
    } catch (error) {
      console.error("Registration failed:", error);
      const backendMessage = error?.response?.data?.message || error?.message;
      let message = "Registration failed";

      if (backendMessage?.includes("TronLink not connected")) {
        message = "❗ Please connect TronLink wallet first.";
      } else if (backendMessage?.includes("canceled")) {
        message = "❗ Transaction was canceled by the user.";
      } else if (backendMessage?.includes("issuer address")) {
        message = "❗ Invalid issuer address. Please check your wallet.";
      } else if (
        backendMessage?.includes("already registered") ||
        backendMessage?.includes("already exists")
      ) {
        message = "❗ You are already registered.";
      } else {
        message = backendMessage;
      }

      setErrorMessage(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-black text-white p-4">
      <div className="bg-[#111] border border-white rounded-2xl shadow-lg p-8 sm:p-10 w-full max-w-md">
        <h2 className="text-2xl sm:text-3xl font-bold mb-6 text-center">
          Create a Wallet
        </h2>

        <div className="mb-4">
          <label className="block text-sm mb-1">Referral</label>
          <input
            type="text"
            value={referral}
            onChange={(e) => setReferral(e.target.value)}
            className="w-full p-3 rounded-lg bg-black border border-white text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-white"
            placeholder="Enter Referral Address"
            readOnly
          />
        </div>

        <div className="mb-4">
          <label className="block text-sm mb-1">Package ($)</label>
          <input
            type="text"
            value={packageAmount.usd}
            className="w-full p-3 rounded-lg bg-black border border-white text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-white"
            placeholder="Enter Package Amount"
            readOnly
          />
        </div>

        <div className="mb-6">
          <label className="block text-sm mb-1">Wallet Address</label>
          <input
            type="text"
            value={walletAddress}
            className="w-full p-3 rounded-lg bg-black border border-white text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-white"
            placeholder="Enter Wallet Address"
            readOnly
          />
        </div>

        <div className="mb-6 p-4 bg-gray-800 rounded-lg border border-gray-600">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-gray-300">Network Fee:</span>
            <span className="text-sm font-semibold text-green-400">
              {(Number(distributionData.distributionFee) / 1000000).toFixed(2)}{" "}
              TRX{` (≈ $${distributionAmount.usd})`}
            </span>
          </div>
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-gray-300">Upgrade Amount:</span>
            <span className="text-sm font-semibold text-blue-400">
              {(Number(distributionData.amount) / 1000000).toFixed(2)} TRX
              {` (≈ $${amountFee.usd})`}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-300">
              Total (Package + Distribution):
            </span>
            <span className="text-sm font-semibold text-yellow-400">
              {(Number(totalAmount) / 1000000).toFixed(2)} TRX{" "}
              {` (≈ $${totalAmountUsdt.usd})`}
            </span>
          </div>
        </div>

        <div>
          <button
            onClick={handleSubmit}
            disabled={loading || !walletAddress}
            className={`w-full py-3 font-semibold rounded-lg transition ${
              loading || !walletAddress
                ? "bg-gray-500 cursor-not-allowed"
                : "bg-white text-black hover:bg-gray-300"
            }`}
          >
            {loading ? "Processing..." : "Register"}
          </button>
          {errorMessage && (
            <p className="mt-2 text-sm text-red-500">{errorMessage}</p>
          )}
        </div>

        <p className="mt-5 text-center text-sm text-gray-400">
          Already have a wallet?{" "}
          <span
            className="underline cursor-pointer hover:text-white"
            onClick={() => navigate("/login")}
          >
            Sign In
          </span>
        </p>
      </div>
    </div>
  );
};

export default AddMemberPage;
