// import React, { useEffect, useState } from 'react';
// import TronMLMService from '../../blockchain/api/api';
// import DashboardController from '../../controllers/DashboardController';
// import { getReferralPayments } from '../../blockchain/api/contract';
// import axios from "axios";
// import axiosRetry from "axios-retry";
// import { getUser, getUserChildren } from '../../api/api';

// axiosRetry(axios, {
//   retries: 4,
//   retryDelay: axiosRetry.exponentialDelay,
//   retryCondition: (err) => err?.response?.status === 429,
// });

// const MyTeamTable = () => {
//   const [teamData, setTeamData] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState(null);

//   const maxDepth = 8;

//   const packageNames = {
//     0: 'None',
//     1: 'Bronze',
//     2: 'Silver',
//     3: 'Gold',
//     4: 'Platinum',
//     5: 'Diamond',
//     6: 'Blue Diamond',
//   };

//   // ✅ SAME RECURSIVE LOGIC - Just update state immediately
//   const fetchTeamRecursive = async (address, currentLevel, parentReferralId) => {
//     try {
//       const referrals = await getUserChildren(address);
      
//       console.log('referrals', referrals);

//       for (let childAddress of referrals) {
//         try {
//           const user = await getUser(childAddress);

//           const userData = {
//             level: currentLevel,
//             userId: `${user.userId} (${user.level})`,
//             uplineId: parentReferralId,
//             currentSlot: user.package || packageNames[Number(user.pkg || 0)],
//           };

//           // ✅ KEY CHANGE: Update state immediately when user is found
//           setTeamData(prev => [...prev, userData]);

//           // Recurse deeper if within max depth (SAME LOGIC AS BEFORE)
//           if (currentLevel < maxDepth) {
//             await fetchTeamRecursive(childAddress, currentLevel + 1, user.userId);
//           }
//         } catch (innerErr) {
//           console.error(`Failed to get user for address: ${childAddress}`, innerErr);
//         }
//       }
//     } catch (err) {
//       console.error(`Failed to get referrals for address: ${address}`, err);
//     }
//   };

//   const fetchTeamData = async () => {
//     setLoading(true);
//     setError(null);
//     setTeamData([]); // ✅ Clear previous data

//     try {
//       const dashboard = await DashboardController.getDashboardData();
//       const rootAddress = dashboard?.userInfo?.address;

//       // ✅ SAME RECURSIVE CALL - No collected array needed
//       await fetchTeamRecursive(rootAddress, 1, 'You');
      
//     } catch (err) {
//       console.error('Error loading team data:', err);
//       setError('Failed to load team data.');
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchTeamData();
//   }, []);

//   return (
//     <div className="bg-black px-0 sm:px-4 py-6 mt-12">
//       <div className="bg-white shadow-lg rounded-lg mb-4">
//         <div className="flex items-center bg-[#146c7b] text-white p-3 rounded-t-lg relative">
//           <h2 className="text-lg sm:text-xl font-bold absolute left-4">My Team</h2>
//           <div className="flex-1 flex justify-center">
//             <span className="bg-white text-[#146c7b] px-4 py-1 rounded font-bold shadow">
//               My Team {teamData.length > 0 && `(${teamData.length})`}
//             </span>
//           </div>
//         </div>
//       </div>

//       <div className="overflow-x-auto bg-white rounded-lg shadow">
//         {loading && teamData.length === 0 ? (
//           <div className="flex justify-center py-6">
//             <div className="animate-spin rounded-full h-10 w-10 border-t-4 border-b-4 border-[#146c7b]"></div>
//           </div>
//         ) : error ? (
//           <div className="p-6 text-center text-red-500">{error}</div>
//         ) : teamData.length === 0 && !loading ? (
//           <div className="p-6 text-center text-gray-500">No team data found.</div>
//         ) : (
//           <table className="min-w-[600px] w-full table-auto text-center text-sm sm:text-base">
//             <thead className="bg-[#146c7b] text-white">
//               <tr>
//                 <th className="px-4 py-2">S.No</th>
//                 <th className="px-4 py-2">Level</th>
//                 <th className="px-4 py-2">User ID</th>
//                 <th className="px-4 py-2">Upline ID</th>
//                 <th className="px-4 py-2">Current Package</th>
//               </tr>
//             </thead>
//             <tbody className="divide-y divide-gray-200 text-black">
//               {teamData.map((row, index) => (
//                 <tr key={index}>
//                   <td className="px-4 py-2">{index + 1}</td>
//                   <td className="px-4 py-2">{row.level}</td>
//                   <td className="px-4 py-2">{row.userId}</td>
//                   <td className="px-4 py-2">{row.uplineId}</td>
//                   <td className="px-4 py-2">{row.currentSlot}</td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         )}
//       </div>

//       {/* ✅ Show loading indicator at bottom while fetching more data */}
//       {loading && teamData.length > 0 && (
//         <div className="flex justify-center py-4 bg-white mt-2 rounded-lg">
//           <div className="flex items-center gap-2">
//             <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-[#146c7b]"></div>
//             <span className="text-gray-600">Loading more members...</span>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// };

// export default MyTeamTable;


import React, { useEffect, useState } from 'react';
import TronMLMService from '../../blockchain/api/api';
import DashboardController from '../../controllers/DashboardController';
import { getReferralPayments } from '../../blockchain/api/contract';
import axios from "axios";
import axiosRetry from "axios-retry";
import { getUser, getUserChildren } from '../../api/api';

axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});

const MyTeamTable = () => {
  const [teamData, setTeamData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortOrder, setSortOrder] = useState('asc');

  const maxDepth = 8;

  const packageNames = {
    0: 'None',
    1: 'Bronze',
    2: 'Silver',
    3: 'Gold',
    4: 'Platinum',
    5: 'Diamond',
    6: 'Blue Diamond',
  };

  // ✅ Track processed addresses to prevent duplicates
  const processedAddresses = new Set();

  const fetchTeamRecursive = async (address, currentLevel, parentReferralId) => {
    try {
      const referrals = await getUserChildren(address);
      
      console.log(`Level ${currentLevel}: Found ${referrals.length} referrals for ${parentReferralId}`);

      for (let childAddress of referrals) {
        // ✅ Skip if already processed (prevent duplicates)
        if (processedAddresses.has(childAddress)) {
          console.log(`Skipping duplicate: ${childAddress}`);
          continue;
        }

        try {
          const user = await getUser(childAddress);

          // ✅ Mark as processed
          processedAddresses.add(childAddress);

          const userData = {
            level: currentLevel,
            userId: `${user.userId} (${user.level})`,
            uplineId: parentReferralId,
            currentSlot: user.package || packageNames[Number(user.pkg || 0)],
            address: childAddress, // ✅ Store address for debugging
          };

          // ✅ Update state immediately
          setTeamData(prev => {
            // Double-check no duplicate in state
            const exists = prev.some(item => item.address === childAddress);
            if (exists) {
              console.log(`Already in state: ${childAddress}`);
              return prev;
            }
            return [...prev, userData];
          });

          // Recurse deeper if within max depth
          if (currentLevel < maxDepth) {
            await fetchTeamRecursive(childAddress, currentLevel + 1, user.userId);
          }
        } catch (innerErr) {
          console.error(`Failed to get user for address: ${childAddress}`, innerErr);
        }
      }
    } catch (err) {
      console.error(`Failed to get referrals for address: ${address}`, err);
    }
  };

  const fetchTeamData = async () => {
    setLoading(true);
    setError(null);
    setTeamData([]);
    processedAddresses.clear(); // ✅ Clear processed addresses

    try {
      const dashboard = await DashboardController.getDashboardData();
      const rootAddress = dashboard?.userInfo?.address;

      console.log('Root Address:', rootAddress);
      await fetchTeamRecursive(rootAddress, 1, 'You');
      
    } catch (err) {
      console.error('Error loading team data:', err);
      setError('Failed to load team data.');
    } finally {
      setLoading(false);
    }
  };

  const toggleSortOrder = () => {
    setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
  };

  const getSortedData = () => {
    return [...teamData].sort((a, b) => {
      if (sortOrder === 'asc') {
        return a.level - b.level;
      } else {
        return b.level - a.level;
      }
    });
  };

  // ✅ Get level statistics
  const getLevelStats = () => {
    const stats = {};
    teamData.forEach(item => {
      stats[item.level] = (stats[item.level] || 0) + 1;
    });
    return stats;
  };

  useEffect(() => {
    fetchTeamData();
  }, []);

  const sortedTeamData = getSortedData();
  const levelStats = getLevelStats();

  return (
    <div className="bg-black px-0 sm:px-4 py-6 mt-12">
      <div className="bg-white shadow-lg rounded-lg mb-4">
        <div className="flex items-center bg-[#146c7b] text-white p-3 rounded-t-lg relative">
          <h2 className="text-lg sm:text-xl font-bold absolute left-4">My Team</h2>
          <div className="flex-1 flex justify-center">
            <span className="bg-white text-[#146c7b] px-4 py-1 rounded font-bold shadow">
              My Team {teamData.length > 0 && `(${teamData.length})`}
            </span>
          </div>
        </div>
      </div>

      {/* ✅ Show level breakdown */}
      {teamData.length > 0 && (
        <div className="bg-white rounded-lg shadow mb-4 p-4">
          <h3 className="font-bold text-gray-700 mb-2">Level Breakdown:</h3>
          <div className="flex flex-wrap gap-2">
            {Object.keys(levelStats).sort((a, b) => a - b).map(level => (
              <span key={level} className="bg-[#146c7b] text-white px-3 py-1 rounded text-sm">
                Level {level}: {levelStats[level]} members
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-x-auto bg-white rounded-lg shadow">
        {loading && teamData.length === 0 ? (
          <div className="flex justify-center py-6">
            <div className="animate-spin rounded-full h-10 w-10 border-t-4 border-b-4 border-[#146c7b]"></div>
          </div>
        ) : error ? (
          <div className="p-6 text-center text-red-500">{error}</div>
        ) : teamData.length === 0 && !loading ? (
          <div className="p-6 text-center text-gray-500">No team data found.</div>
        ) : (
          <table className="min-w-[600px] w-full table-auto text-center text-sm sm:text-base">
            <thead className="bg-[#146c7b] text-white">
              <tr>
                <th className="px-4 py-2">S.No</th>
                <th 
                  className="px-4 py-2 cursor-pointer select-none hover:bg-[#0f5560] transition-colors"
                  onClick={toggleSortOrder}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>Level</span>
                    <span className="text-lg">
                      {sortOrder === 'asc' ? '↑' : '↓'}
                    </span>
                  </div>
                </th>
                <th className="px-4 py-2">User ID</th>
                <th className="px-4 py-2">Upline ID</th>
                <th className="px-4 py-2">Current Package</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-black">
              {sortedTeamData.map((row, index) => (
                <tr key={`${row.address}-${index}`}>
                  <td className="px-4 py-2">{index + 1}</td>
                  <td className="px-4 py-2">{row.level}</td>
                  <td className="px-4 py-2">{row.userId}</td>
                  <td className="px-4 py-2">{row.uplineId}</td>
                  <td className="px-4 py-2">{row.currentSlot}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {loading && teamData.length > 0 && (
        <div className="flex justify-center py-4 bg-white mt-2 rounded-lg">
          <div className="flex items-center gap-2">
            <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-[#146c7b]"></div>
            <span className="text-gray-600">Loading more members...</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyTeamTable;