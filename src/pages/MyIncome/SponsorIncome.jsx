import React, { useEffect, useState, useCallback, useMemo } from "react";
import DashboardController from "../../controllers/DashboardController";
import TronMLMService from "../../blockchain/api/api";
import axios from "axios";
import axiosRetry from "axios-retry";
import { cached } from "../../utils/cached";
import { limit } from "../../utils/rateLimiter";
import { getPriceFromOracle, getSponsorIncome, getUser } from "../../api/api";

axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});

// Optimized Table Row Component
const OptimizedTableRow = React.memo(({ item, index, currentPage, usdtPrice }) => {
  const [userInfo, setUserInfo] = useState({ userId: "Loading...", level: "1", loaded: false });

  useEffect(() => {
    let mounted = true;

    const fetchUserInfo = async () => {
      try {
        const userResponse = await limit(() =>
          cached(`ref:${item.from}`, 5000, () => getUser(item.from))
        );

        if (mounted) {
          setUserInfo({
            userId: userResponse?.userId || "Unknown",
            level: userResponse?.level || "1",
            loaded: true,
          });
        }
      } catch (err) {
        if (mounted) {
          setUserInfo({ userId: "Unknown", level: "1", loaded: true });
        }
      }
    };

    const timeoutId = setTimeout(fetchUserInfo, index * 50);

    return () => {
      mounted = false;
      clearTimeout(timeoutId);
    };
  }, [item.from, index]);

  const formattedData = useMemo(() => {
    const amountInTRX = TronMLMService.fromSun(Number(item.amount));
    const amountInUSD = amountInTRX * usdtPrice;

    return {
      sno: index + 1 + (currentPage - 1) * 20,
      date: new Date(item.timestamp || item.block_timestamp).toLocaleString("en-GB", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
      income: amountInUSD.toFixed(2),
      transaction: item.txHash || "N/A",
    };
  }, [item, usdtPrice, index, currentPage]);

  return (
    <tr className="even:bg-gray-100 text-black hover:bg-gray-50 transition-colors text-xs sm:text-sm">
      <td className="px-2 sm:px-4 py-3">{formattedData.sno}</td>
      <td className="px-2 sm:px-4 py-3 whitespace-nowrap">{formattedData.date}</td>
      <td className="px-2 sm:px-4 py-3">$ {formattedData.income}</td>
      <td className="px-2 sm:px-4 py-3">
        {userInfo.loaded ? (
          `${userInfo.userId} (${userInfo.level})`
        ) : (
          <div className="inline-flex items-center">
            <div className="animate-pulse bg-gray-300 h-4 w-16 rounded"></div>
          </div>
        )}
      </td>
<td className="px-2 sm:px-4 py-3 break-all">
  <a
    href={
      formattedData.transaction !== "N/A"
        ? `https://tronscan.org/#/transaction/${formattedData.transaction}`
        : "#"
    }
    target={formattedData.transaction !== "N/A" ? "_blank" : "_self"}
    rel="noopener noreferrer"
    className={`px-2 sm:px-3 py-1 sm:py-2 rounded text-xs sm:text-sm transition-colors ${
      formattedData.transaction !== "N/A"
        ? "bg-[#146c7b] text-white hover:bg-teal-800"
        : "bg-[#146c7b] text-white hover:bg-teal-800"
    }`}
  >
    View
  </a>
</td>

    </tr>
  );
});

export default function SponsorIncome() {
  const [currentPageData, setCurrentPageData] = useState([]);
  const [allData, setAllData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [usdtPrice, setUsdtPrice] = useState(1);
  const itemsPerPage = 20;

  const fetchUsdtPrice = useCallback(async () => {
    try {
      const { price } = await limit(() =>
        cached("oracle_price", 30000, () => getPriceFromOracle())
      );
      setUsdtPrice(Number(price));
    } catch (error) {
      console.error("Error fetching USDT price:", error);
      setUsdtPrice(1);
    }
  }, []);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const dashboard = await DashboardController.getDashboardData();
      const userId = dashboard?.userInfo?.id;

      const [response] = await Promise.all([
        getSponsorIncome(userId),
        fetchUsdtPrice(),
      ]);
      const allPayments = response?.data || response || [];

      setAllData(allPayments);
      setTotalItems(response?.total || allPayments.length);

      const startIndex = (currentPage - 1) * itemsPerPage;
      const endIndex = startIndex + itemsPerPage;
      setCurrentPageData(allPayments.slice(startIndex, endIndex));
    } catch (error) {
      console.error("Error fetching sponsor income:", error);
      setCurrentPageData([]);
    } finally {
      setLoading(false);
    }
  }, [currentPage, itemsPerPage, fetchUsdtPrice]);

  const handlePageChange = useCallback(
    (newPage) => {
      if (newPage !== currentPage) {
        setCurrentPage(newPage);
        const startIndex = (newPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        setCurrentPageData(allData.slice(startIndex, endIndex));
      }
    },
    [currentPage, allData, itemsPerPage]
  );

  const handlePrevious = () => {
    if (currentPage > 1) handlePageChange(currentPage - 1);
  };

  const handleNext = () => {
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    if (currentPage < totalPages) handlePageChange(currentPage + 1);
  };

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  const getPageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 5;

    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    return pages;
  };

  const tableRows = useMemo(() => {
    return currentPageData.map((item, index) => (
      <OptimizedTableRow
        key={`${item.txHash || "N/A"}-${currentPage}-${index}`}
        item={item}
        index={index}
        currentPage={currentPage}
        usdtPrice={usdtPrice}
      />
    ));
  }, [currentPageData, currentPage, usdtPrice]);

  return (
    <div className="p-2 max-w-6xl mx-auto mt-12">
      <div className="bg-white shadow-lg rounded-lg mb-4">
        <div className="flex items-center bg-[#146c7b] text-white p-3 rounded-t-lg relative">
          <h2 className="text-lg sm:text-xl font-bold absolute left-2">My Income</h2>
          <div className="flex-1 flex justify-center">
            <span className="bg-white text-[#146c7b] ml-16 sm:ml-0 px-2 py-1 rounded font-bold shadow">
              Sponsor Income
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white shadow-md rounded-b-lg">
        {loading ? (
          <div className="flex flex-col justify-center items-center py-16">
            <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-[#146c7b] mb-4"></div>
            <p className="text-gray-600">Loading page {currentPage}...</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-[650px] w-full text-xs sm:text-sm text-left text-[#146c7b]">
                <thead className="bg-[#146c7b] text-white">
                  <tr>
                    <th className="px-2 sm:px-4 py-3">S.No</th>
                    <th className="px-2 sm:px-4 py-3">Date</th>
                    <th className="px-2 sm:px-4 py-3">Income</th>
                    <th className="px-2 sm:px-4 py-3">From User (ID)</th>
                    <th className="px-2 sm:px-4 py-3">Transaction</th>
                  </tr>
                </thead>
                <tbody>
                  {currentPageData.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="text-center py-8 text-gray-500">
                        No income records found.
                      </td>
                    </tr>
                  ) : (
                    tableRows
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row justify-between items-center p-4 bg-gray-50 border-t gap-4">
                <div className="text-sm text-gray-600 order-2 sm:order-1">
                  Showing {startItem}-{endItem} of {totalItems} records
                </div>

                <div className="flex items-center gap-2 order-1 sm:order-2">
                  <button
                    onClick={handlePrevious}
                    disabled={currentPage === 1}
                    className="px-3 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Previous
                  </button>

                  <div className="flex gap-1">
                    {getPageNumbers().map((pageNum) => (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        className={`px-3 py-2 rounded transition-colors ${
                          pageNum === currentPage
                            ? "bg-[#146c7b] text-white"
                            : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                        }`}
                      >
                        {pageNum}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={handleNext}
                    disabled={currentPage === totalPages}
                    className="px-3 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Next
                  </button>
                </div>

                <div className="text-sm text-gray-600 order-3">
                  Page {currentPage} of {totalPages}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}