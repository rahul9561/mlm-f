import React, { useEffect, useState } from "react";
import { FaUserCircle, FaSearch, FaSpinner } from "react-icons/fa";
import TronMLMService from "../../blockchain/api/api";
import DashboardController from "../../controllers/DashboardController";
import axios from "axios";
import axiosRetry from "axios-retry";
axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});
import { cached } from "../../utils/cached";
import { limit } from "../../utils/rateLimiter";

const EMPTY_SLOT = {
  name: "Empty",
  id: "0",
  pkg: "0",
  amount: 0,
  address: null
};

const TreeNode = ({ node, depth = 0, onNodeClick }) => {
  const isActive = node.id !== "0" && node.name !== "Empty";
  
  return (
    <div className="flex flex-col items-center relative min-w-[100px] mx-2">
      <div
        className={`
          ${isActive 
            ? 'bg-gradient-to-br from-[#146c7b] to-[#0f5a66] cursor-pointer hover:from-[#1a7a8a] hover:to-[#136066] shadow-lg hover:shadow-xl' 
            : 'bg-gradient-to-br from-gray-700 to-gray-800 cursor-not-allowed'
          }
          p-3 rounded-xl transition-all duration-300 border 
          ${isActive ? 'border-indigo-400/50 hover:border-indigo-300' : 'border-gray-600/50'}
          flex flex-col items-center z-10 min-w-[90px]
        `}
        onClick={() => isActive && onNodeClick(node)}
      >
        <div className="bg-gradient-to-r from-purple-500 to-pink-500 p-2 rounded-full mb-2 shadow-md">
          <p className="font-bold text-xs text-white">
            ${node.pkg}
          </p>
        </div>
        <FaUserCircle className={`text-2xl mb-1 ${isActive ? 'text-white' : 'text-gray-400'}`} />
        <span className={`font-medium text-xs text-center ${isActive ? 'text-white' : 'text-gray-400'}`}>
          {node.name}
        </span>
        <small className={`text-xs mt-1 ${isActive ? 'text-indigo-200' : 'text-gray-500'}`}>
          ID: {node.id}
        </small>
      </div>
    </div>
  );
};

const TreeRow = ({ nodes, depth, onNodeClick, title }) => {
  const activeNodes = nodes.filter(node => node.id !== "0");
  const emptySlots = 14 - activeNodes.length;
  const emptyNodes = Array(emptySlots).fill(EMPTY_SLOT);
  const allNodes = [...activeNodes, ...emptyNodes];

  return (
    <div className="mb-8">
      <h3 className="text-lg font-semibold text-center mb-4 text-gray-300">
        {title} ({activeNodes.length}/14 slots filled)
      </h3>
      <div className="overflow-x-auto pb-4">
        <div className="flex space-x-4 min-w-max px-4">
          {allNodes.map((node, index) => (
            <TreeNode
              key={`${depth}-${index}`}
              node={node}
              depth={depth}
              onNodeClick={onNodeClick}
            />
          ))}
        </div>
      </div>
      <div className="flex justify-center mt-2">
        <p className="text-xs text-gray-500">
          ← Scroll to see all members →
        </p>
      </div>
    </div>
  );
};

const MyTeamVisual = () => {
  const [currentUser, setCurrentUser] = useState(null);
  const [level1Team, setLevel1Team] = useState([]);
  const [level2Team, setLevel2Team] = useState([]);
  const [level3Team, setLevel3Team] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  const buildUserData = async (address) => {
    try {
      const userInfo = await limit(() =>
                  cached("totalUsers", 2000, () =>  TronMLMService.getUser(address)));
      const pkgPrice = userInfo?.pkg ? await limit(() =>
                  cached("totalUsers", 2000, () =>  TronMLMService.packagePrice(userInfo.pkg))) : 0;
      const pkgAmount = await limit(() =>
                  cached("totalUsers", 2000, () =>  TronMLMService.usdtFromSun(pkgPrice)));

      return {
        name: address.slice(0, 6) + "..." + address.slice(-4),
        id: userInfo?.id?.toString() || "0",
        pkg: pkgAmount || "0",
        amount: userInfo?.amount || 0,
        address: address
      };
    } catch (err) {
      console.error("Error building user data:", err);
      return EMPTY_SLOT;
    }
  };

  const loadTeamData = async (rootAddress = null) => {
    setIsLoading(true);
    setError(null);

    try {
      let targetAddress = rootAddress;
      
      if (!targetAddress) {
        const dashboard = await DashboardController.getDashboardData();
        targetAddress = dashboard?.userInfo?.address;
      }

      if (!targetAddress) throw new Error("No address found.");

      // Load current user
      const currentUserData = await buildUserData(targetAddress);
      setCurrentUser(currentUserData);

      // Load Level 1 (direct referrals)
      const level1Referrals = await limit(() =>
                  cached("totalUsers", 2000, () =>  TronMLMService.getReferral(targetAddress)));
      const level1Data = await Promise.all(
        level1Referrals.map(addr => buildUserData(addr))
      );
      setLevel1Team(level1Data);

      // Load Level 2 (referrals of level 1)
      const level2Promises = level1Referrals.map(async (addr) => {
        const referrals = await limit(() =>
                  cached("totalUsers", 2000, () =>  TronMLMService.getReferral(addr)));
        return Promise.all(referrals.map(refAddr => buildUserData(refAddr)));
      });
      const level2Results = await Promise.all(level2Promises);
      const level2Data = level2Results.flat();
      setLevel2Team(level2Data);

      // Load Level 3 (referrals of level 2)
      const level3Promises = level2Data.map(async (user) => {
        if (user.address) {
          const referrals = await limit(() =>
                  cached("totalUsers", 2000, () =>  TronMLMService.getReferral(user.address)));
          return Promise.all(referrals.map(refAddr => buildUserData(refAddr)));
        }
        return [];
      });
      const level3Results = await Promise.all(level3Promises);
      const level3Data = level3Results.flat();
      setLevel3Team(level3Data);

    } catch (err) {
      console.error("Failed to load team:", err);
      setError("Failed to load team data. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTeamData();
  }, []);

  const handleNodeClick = (node) => {
    if (node.address && node.id !== "0") {
      loadTeamData(node.address);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    const search = searchTerm.trim();

    if (!search) return;

    setIsLoading(true);
    setError(null);

    try {
      let address = search;

      if (!search.startsWith("T")) {
        address = await limit(() =>
                  cached("totalUsers", 2000, () =>  TronMLMService.getAddressById(Number(search))));
        if (!address || address === "0x0000000000000000000000000000000000000000") {
          throw new Error("No address found for this ID.");
        }
      }

      await loadTeamData(address);
    } catch (err) {
      console.error("Search failed:", err);
      setError("Invalid User ID or Address. Please check and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const totalActiveMembers = level1Team.filter(u => u.id !== "0").length + 
                           level2Team.filter(u => u.id !== "0").length + 
                           level3Team.filter(u => u.id !== "0").length;

  return (
    <div className="bg-gradient-to-br from-black via-gray-900 to-black text-white min-h-screen">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-4 bg-gradient-to-r from-[#146c7b] to-[#20a0b8] bg-clip-text text-transparent">
            Team Tree Structure
          </h1>
          <p className="text-gray-400">Click on any active member to view their tree</p>
        </div>

        {/* Search */}
        <div className="mb-8 w-full max-w-md mx-auto flex">
          <input
            type="text"
            placeholder="Enter User ID or Address"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSearch(e)}
            className="flex-grow p-3 border border-indigo-400 rounded-l-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 bg-gray-800 text-white"
          />
          <button
            onClick={handleSearch}
            disabled={isLoading}
            className="px-6 py-3 bg-[#146c7b] text-white rounded-r-lg hover:bg-[#1a7a8a] transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? <FaSpinner className="animate-spin" /> : <FaSearch />}
          </button>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64">
            <FaSpinner className="animate-spin text-4xl text-[#146c7b] mb-4" />
            <p className="text-[#146c7b] text-lg">Loading team data...</p>
          </div>
        ) : error ? (
          <div className="max-w-md mx-auto text-center p-6 rounded-xl bg-red-900/30 border border-red-500/50">
            <p className="text-red-400 font-medium mb-4">{error}</p>
            <button
              onClick={() => loadTeamData()}
              className="px-6 py-2 bg-[#146c7b] text-white rounded-lg hover:bg-[#1a7a8a] transition"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Current User */}
            {currentUser && (
              <div className="flex justify-center mb-12">
                <div className="flex flex-col items-center bg-gradient-to-br from-[#1a1a1a] to-[#0f0f0f] p-6 rounded-2xl shadow-2xl border border-indigo-500/50">
                  <div className="bg-gradient-to-r from-purple-500 to-pink-500 p-4 rounded-full mb-3 shadow-lg">
                    <p className="text-xl font-bold text-white">
                      ${currentUser.pkg}
                    </p>
                  </div>
                  <FaUserCircle className="text-5xl text-indigo-400 mb-3" />
                  <p className="text-lg font-semibold text-white mb-1">
                    {currentUser.name}
                  </p>
                  <p className="text-sm text-indigo-300">
                    ID: {currentUser.id}
                  </p>
                </div>
              </div>
            )}

            {/* Level 1 Team */}
            <TreeRow
              nodes={level1Team}
              depth={1}
              onNodeClick={handleNodeClick}
              title="Level 1 - Direct Referrals"
            />

            {/* Level 2 Team */}
            <TreeRow
              nodes={level2Team}
              depth={2}
              onNodeClick={handleNodeClick}
              title="Level 2 - Second Generation"
            />

            {/* Level 3 Team */}
            <TreeRow
              nodes={level3Team}
              depth={3}
              onNodeClick={handleNodeClick}
              title="Level 3 - Third Generation"
            />

            {/* Stats */}
            <div className="bg-gradient-to-r from-[#1a1a1a] to-[#0f0f0f] rounded-2xl p-6 border border-indigo-500/30 shadow-xl">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                <div className="space-y-2">
                  <p className="text-3xl font-bold text-[#146c7b]">
                    {totalActiveMembers}
                  </p>
                  <p className="text-sm text-gray-400">Total Active</p>
                </div>
                <div className="space-y-2">
                  <p className="text-3xl font-bold text-[#146c7b]">
                    {level1Team.filter(u => u.id !== "0").length}
                  </p>
                  <p className="text-sm text-gray-400">Level 1</p>
                </div>
                <div className="space-y-2">
                  <p className="text-3xl font-bold text-[#146c7b]">
                    {level2Team.filter(u => u.id !== "0").length}
                  </p>
                  <p className="text-sm text-gray-400">Level 2</p>
                </div>
                <div className="space-y-2">
                  <p className="text-3xl font-bold text-[#146c7b]">
                    {level3Team.filter(u => u.id !== "0").length}
                  </p>
                  <p className="text-sm text-gray-400">Level 3</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyTeamVisual;