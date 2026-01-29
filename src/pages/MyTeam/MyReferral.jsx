import React, { useEffect, useState, useMemo, useCallback } from 'react';
import TronMLMService from '../../blockchain/api/api';
import DashboardController from '../../controllers/DashboardController';
import axios from "axios";
import axiosRetry from "axios-retry";
import { getReferral, getUser } from '../../api/api';

axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});

// Memoized Row Component for better performance
const ReferralRow = React.memo(({ referral, index }) => {
  const [userInfo, setUserInfo] = useState({
    userId: 'Loading...',
    level: '',
    regDate: 'Loading...',
    loaded: false
  });

  useEffect(() => {
    let mounted = true;

    const fetchUserData = async () => {
      try {
        const userData = await getUser(referral);

        if (mounted) {
          setUserInfo({
            userId: userData.userId || 'N/A',
            level: userData.level || '',
            regDate: userData.registeredAt
              ? new Date(userData.registeredAt).toLocaleString('en-GB', {
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                  timeZone: 'Asia/Kolkata',
                })
              : 'N/A',
            loaded: true
          });
        }
      } catch (err) {
        console.error(`❌ Error fetching user for ${referral}:`, err);
        if (mounted) {
          setUserInfo({
            userId: 'N/A',
            level: '',
            regDate: 'N/A',
            loaded: true
          });
        }
      }
    };

    // Stagger requests to avoid rate limiting
    const timeoutId = setTimeout(fetchUserData, index * 50);

    return () => {
      mounted = false;
      clearTimeout(timeoutId);
    };
  }, [referral, index]);

  return (
    <tr className="border-b text-black hover:bg-gray-100 transition-colors">
      <td className="px-4 py-2">{index + 1}</td>
      <td className="px-4 py-2">
        {userInfo.loaded ? (
          `${userInfo.userId}${userInfo.level ? `(${userInfo.level})` : ''}`
        ) : (
          <div className="inline-flex items-center">
            <div className="animate-pulse bg-gray-300 h-4 w-24 rounded"></div>
          </div>
        )}
      </td>
      <td className="px-4 py-2">
        {userInfo.loaded ? (
          userInfo.regDate
        ) : (
          <div className="inline-flex items-center">
            <div className="animate-pulse bg-gray-300 h-4 w-32 rounded"></div>
          </div>
        )}
      </td>
    </tr>
  );
});

const MyReferral = () => {
  const [referralAddresses, setReferralAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  
  const itemsPerPage = 25;

  useEffect(() => {
    const fetchReferralData = async () => {
      setLoading(true);
      setError(null);

      try {
        const dashboard = await DashboardController.getDashboardData();
        const userAddress = dashboard?.userInfo?.address;
        
        if (!userAddress) {
          throw new Error("User address not found.");
        }

        // Only fetch referral addresses initially
        const referrals = await getReferral(userAddress);
        
        // Store addresses and let rows fetch their own data
        setReferralAddresses(referrals);
      } catch (err) {
        console.error("❌ Failed to fetch referral data:", err);
        setError("Failed to load referral data.");
        setReferralAddresses([]);
      } finally {
        setLoading(false);
      }
    };

    fetchReferralData();
  }, []);

  // Pagination calculations
  const totalPages = Math.ceil(referralAddresses.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentReferrals = referralAddresses.slice(startIndex, endIndex);

  const handlePageChange = useCallback((newPage) => {
    setCurrentPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handlePrevious = () => {
    if (currentPage > 1) handlePageChange(currentPage - 1);
  };

  const handleNext = () => {
    if (currentPage < totalPages) handlePageChange(currentPage + 1);
  };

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

  // Memoized table rows
  const tableRows = useMemo(() => {
    return currentReferrals.map((address, index) => (
      <ReferralRow
        key={`${address}-${currentPage}`}
        referral={address}
        index={startIndex + index}
      />
    ));
  }, [currentReferrals, currentPage, startIndex]);

  return (
    <div className="bg-black px-0 sm:px-4 sm:py-6 py-0 mt-12">
      <div className="bg-white shadow-lg rounded-lg mb-4">
        <div className="flex items-center bg-[#146c7b] text-white p-3 rounded-t-lg relative">
          <h2 className="text-lg sm:text-xl font-bold absolute left-4">My Team</h2>
          <div className="flex-1 flex justify-center">
            <span className="bg-white text-[#146c7b] px-4 py-1 rounded font-bold shadow">
              My Referral
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        {loading ? (
          <div className="flex flex-col justify-center items-center py-16">
            <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-[#146c7b] mb-4"></div>
            <p className="text-gray-600">Loading referral data...</p>
          </div>
        ) : error ? (
          <div className="p-6 text-center text-red-500">{error}</div>
        ) : referralAddresses.length === 0 ? (
          <div className="p-6 text-center text-gray-500">No referral data found.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-[500px] w-full text-sm sm:text-base text-left border-collapse">
                <thead className="bg-[#146c7b] text-white">
                  <tr>
                    <th className="px-4 py-2">S.No</th>
                    <th className="px-4 py-2">User ID</th>
                    <th className="px-4 py-2">Registration Date</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row justify-between items-center p-4 bg-gray-50 border-t gap-4">
                <div className="text-sm text-gray-600 order-2 sm:order-1">
                  Showing {startIndex + 1}-{Math.min(endIndex, referralAddresses.length)} of {referralAddresses.length} referrals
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
                            ? 'bg-[#146c7b] text-white'
                            : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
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
};

export default MyReferral;