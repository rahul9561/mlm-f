import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import axiosRetry from "axios-retry";
import TronMLMService from "../../blockchain/api/api";
import { cached } from "../../utils/cached";
import { limit } from "../../utils/rateLimiter";
import { getLevelPrice, getPackagePrice } from "../../api/api";

// Retry axios if rate limited (429)
axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});

const DashboardCard = ({ icon, title, value, color = "primary" }) => {
  const Icon = icon;
  const navigate = useNavigate();
  const [price, setPrice] = useState(null);
  const [loading, setLoading] = useState(false);

  const formattedValue =
    typeof value === "number"
      ? value
      : typeof value === "string"
      ? value.charAt(0).toUpperCase() + value.slice(1)
      : value;

  const getMatrixNumber = (matrixValue) => {
    if (typeof matrixValue === "number") return matrixValue;
    const matrixMap = {
      none: 0,
      bronze: 1,
      silver: 2,
      gold: 3,
      platinum: 4,
      diamond: 5,
      "blue diamond": 6,
    };
    return matrixMap[matrixValue?.toLowerCase()] || 0;
  };

  useEffect(() => {
    const fetchPrice = async () => {
      try {
        if (title === "Current Level" && typeof value === "number") {
          setLoading(true);

          const res = await limit(() =>
            cached(`levelPrice:${value}`, 2000, () => getLevelPrice(value))
          );

          const priceInSun = res?.data || 0;

          const priceInTRX = await limit(() =>
            cached(`usdtFromSun:${value}`, 2000, () =>
              TronMLMService.usdtFromSun(priceInSun)
            )
          );

          setPrice(priceInTRX);
        } else if (title === "Current Matrix") {
          const matrixMap = {
            none: 0,
            bronze: 1,
            silver: 2,
            gold: 3,
            platinum: 4,
            diamond: 5,
            "blue diamond": 6,
          };

          const matrixNumber = matrixMap[String(value)?.toLowerCase()] || 0;

          if (matrixNumber > 0) {
            setLoading(true);
            try {
              const priceInSun = await limit(() =>
                cached(`matrixPrice_${matrixNumber}`, 2000, () =>
                  getPackagePrice(matrixNumber)
                )
              );

              const priceInTRX = await limit(() =>
                cached(`matrixPrice_usdt_${matrixNumber}`, 2000, () =>
                  TronMLMService.usdtFromSun(priceInSun)
                )
              );

              setPrice(priceInTRX);
            } catch (err) {
              console.error(
                `Failed to fetch matrix price for ${value} (mapped to ${matrixNumber})`,
                err
              );
              setPrice("N/A");
            } finally {
              setLoading(false);
            }
          }
        }
      } catch (error) {
        console.error(`Error fetching price for ${title}:`, error);
        setPrice("N/A");
      } finally {
        setLoading(false);
      }
    };

    fetchPrice();
  }, [title, value]);

  const handleClick = () => {
    if (formattedValue === "Withdraw") {
      navigate("/withdraw");
    }
  };

  return (
    <div className="bg-white rounded-lg p-4 text-black shadow-lg">
      <div className="flex items-center mb-2 justify-center">
        <Icon className="text-primary text-2xl mr-2" />
        <h3 className="text-xl font-bold">{title}</h3>
      </div>

      <div
        onClick={handleClick}
        className={`bg-[#146c7b] text-white text-center py-2 px-4 rounded-md font-bold text-xl ${
          formattedValue === "Withdraw"
            ? "cursor-pointer hover:bg-[#0f5a66]"
            : ""
        }`}
      >
        {title === "Current Level" || title === "Current Matrix" ? (
          <div className="flex items-center justify-between">
            <span>
              {title === "Current Level"
                ? `Level ${formattedValue}`
                : formattedValue}
            </span>
            <span className="text-sm">
              {loading ? (
                <span className="text-gray-300">Loading...</span>
              ) : price ? (
                <span className="text-green-300">${price}</span>
              ) : null}
            </span>
          </div>
        ) : (
          <div>{formattedValue}</div>
        )}
      </div>
    </div>
  );
};

export default DashboardCard;
