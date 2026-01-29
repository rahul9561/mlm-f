import React, { useEffect, useState } from "react";
import { FaUserCircle, FaSearch, FaSpinner } from "react-icons/fa";
import TronMLMService from "../../blockchain/api/api";
import DashboardController from "../../controllers/DashboardController";
import axios from "axios";
import axiosRetry from "axios-retry";
import { getDownlinesByPackage, getPackagePrice, getUser } from "../../api/api";
axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});


const packageNames = {
  0: 'None',
  1: 'Bronze',
  2: 'Silver',
  3: 'Gold',
  4: 'Platinum',
  5: 'Diamond',
  6: 'Blue Diamond',
};

const EMPTY_SLOT = {
  name: "Empty",
  id: "0",
  pkg: "0",
  pkgNumber: 0,
  pkgName: "None",
  amount: 0,
  address: null,
};

const TreeNode = ({ node, onNodeClick }) => {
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
          <p className="font-bold text-xs text-white">${node.pkg}</p>
        </div>
        <FaUserCircle className={`text-2xl mb-1 ${isActive ? 'text-white' : 'text-gray-400'}`} />
        <span className={`font-medium text-xs text-center ${isActive ? 'text-white' : 'text-gray-400'}`}>
          {node.name}
        </span>
        <small className={`text-xs mt-1 ${isActive ? 'text-indigo-200' : 'text-gray-500'}`}>
          ID: {node.id}({node.level})
        </small>
        <small className={`text-xs ${isActive ? 'text-green-300' : 'text-gray-500'}`}>
          {node.pkgName}
        </small>
      </div>
    </div>
  );
};

const TreeRow = ({ nodes, onNodeClick, title }) => {
  const activeNodes = nodes.filter((node) => node.id !== "0");
  const emptySlots = 15 - activeNodes.length;
  const emptyNodes = Array(emptySlots > 0 ? emptySlots : 0).fill(EMPTY_SLOT);
  const allNodes = [...activeNodes, ...emptyNodes];

  return (
    <div className="mb-8">
      <h3 className="text-lg font-semibold text-center mb-4 text-gray-300">
        {title} ({activeNodes.length} members)
      </h3>
      <div className="overflow-x-auto pb-4">
        <div className="flex space-x-4 min-w-max px-4">
          {allNodes.map((node, index) => (
            <TreeNode key={`${index}-${node.address || index}`} node={node} onNodeClick={onNodeClick} />
          ))}
        </div>
      </div>
      <div className="flex justify-center mt-2">
        <p className="text-xs text-gray-500">← Scroll to see all members →</p>
      </div>
    </div>
  );
};

const MyTeamVisual = () => {
  const [currentUser, setCurrentUser] = useState(null);
  const [allDownline, setAllDownline] = useState([]);
  const [filteredDownline, setFilteredDownline] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPackage, setSelectedPackage] = useState("");
  const [userLatestPkg, setUserLatestPkg] = useState(0);

const buildUserData = async (address) => {
  try {
    const userInfo = await getUser(address);

    const packageString = userInfo?.package?.toLowerCase?.() || "none";

    // Find the matching package key regardless of case
    const pkgEntry = Object.entries(packageNames).find(
      ([_, name]) => name.toLowerCase() === packageString
    );

    const pkgNumber = Number(pkgEntry?.[0] || 0);
    const pkgName = packageNames[pkgNumber] || "None";

    const pkgPrice = pkgName !== "None" ? await getPackagePrice(userInfo.package) : 0;
    const pkgAmount = await TronMLMService.usdtFromSun(pkgPrice);
    return {
      name: address.slice(0, 6) + "..." + address.slice(-4),
      id: userInfo?.userId?.toString() || "0",
      level: userInfo.level,
      pkg: pkgAmount || "0",
      pkgNumber,
      pkgName,
      amount: userInfo?.amount || 0,
      address,
    };
  } catch (err) {
    console.error("Error building user data:", err);
    return EMPTY_SLOT;
  }
};




const loadTeamData = async (rootAddress = null, packageFilter = null) => {
  setIsLoading(true);
  setError(null);
  setFilteredDownline([]);
  setAllDownline([]);

  try {
    // ── 1. Resolve the address ────────────────────────────────────────────────
    let targetAddress = rootAddress;
    if (!targetAddress) {
      const dashboard = await DashboardController.getDashboardData();
      targetAddress = dashboard?.userInfo?.address;
    }
    if (!targetAddress) throw new Error("No address found.");

    // ── 2. Fetch current‑user meta ────────────────────────────────────────────
    const user = await buildUserData(targetAddress);
    setCurrentUser(user);
    setUserLatestPkg(user.pkgNumber);

    // ── 3. Gate: user still on pkg 0  ─────────────────────────────────────────
    if (user.pkgNumber === 0) {
      setError("Please upgrade package to view your team.");
      return;
    }

    // ── 4. Decide which level to request ─────────────────────────────────────
    //     “None/0” or null  ➜ default to user’s current package
let effectivePkg =
  packageFilter === null || packageFilter === 0
    ? user.pkgNumber
    : packageFilter;

setSelectedPackage(effectivePkg.toString());

const effectivePkgName = packageNames[effectivePkg] || "None";

const downlineAddresses = await getDownlinesByPackage(
  targetAddress,
  effectivePkgName // send name, not number
);


    const enriched = await Promise.all(
      downlineAddresses.map((addr) => buildUserData(addr))
    );

    setAllDownline(enriched);
    setFilteredDownline(enriched);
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

  // Filter downline based on selected package
  const handlePackageChange = (packageNumber) => {
    setSelectedPackage(packageNumber);
    if (currentUser && currentUser.address) {
      const pkgFilter = packageNumber === "" ? null : parseInt(packageNumber);
      loadTeamData(currentUser.address, pkgFilter);
    }
  };

  // Remove the old useEffect for filtering since we're now filtering at API level
  // useEffect(() => {
  //   if (selectedPackage === "") {
  //     setFilteredDownline(allDownline);
  //   } else {
  //     const filtered = allDownline.filter(node => node.pkgNumber === parseInt(selectedPackage));
  //     setFilteredDownline(filtered);
  //   }
  // }, [selectedPackage, allDownline]);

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
        address = await TronMLMService.getAddressById(Number(search));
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

  // Get available packages for dropdown (current user's package and above)
  const getAvailablePackages = () => {
    const packages = [];
    for (let i = userLatestPkg; i <= 6; i++) {
      packages.push({ value: i, label: packageNames[i] });
    }
    return packages;
  };

  // Get all packages for dropdown display
  const getAllPackages = () => {
    const packages = [];
    for (let i = 0; i <= 6; i++) {
      packages.push({ value: i, label: packageNames[i] });
    }
    return packages;
  };

  return (
    <div className="mt-12 bg-gradient-to-br from-black via-gray-900 to-black text-white min-h-screen">
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-4 bg-gradient-to-r from-[#146c7b] to-[#20a0b8] bg-clip-text text-transparent">
            Global Tree - All Downline
          </h1>
          <p className="text-gray-400">Click on any member to view their team</p>
        </div>

        <div className="mb-8 w-full max-w-2xl mx-auto">

          {/* Package Filter Dropdown */}
          <div className="flex justify-center">
            <select
              value={selectedPackage}
              onChange={(e) => handlePackageChange(e.target.value)}
              className="p-3 border border-indigo-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 bg-gray-800 text-white min-w-[200px]"
            >
              {getAllPackages().map((pkg) => (
                <option key={pkg.value} value={pkg.value}>
                  {pkg.label}
                </option>
              ))}
            </select>
          </div>
        </div>

{isLoading ? (
    <div className="flex justify-center py-6 ">
      <div className="animate-spin rounded-full h-10 w-10 border-t-4 border-b-4 border-[#146c7b]"></div>
    </div>
  )  : error ? (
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
          <>
            {currentUser && (
              <div className="flex justify-center mb-12">
                <div className="flex flex-col items-center bg-gradient-to-br from-[#1a1a1a] to-[#0f0f0f] p-6 rounded-2xl shadow-2xl border border-indigo-500/50">
                  <div className="bg-gradient-to-r from-purple-500 to-pink-500 p-4 rounded-full mb-3 shadow-lg">
                    <p className="text-xl font-bold text-white">${currentUser.pkg}</p>
                  </div>
                  <FaUserCircle className="text-5xl text-indigo-400 mb-3" />
                  <p className="text-lg font-semibold text-white mb-1">{currentUser.name}</p>
                  <p className="text-sm text-indigo-300">ID: {currentUser.id}({currentUser.level})</p>
                  <p className="text-sm text-green-300 mt-1">{currentUser.pkgName}</p>
                </div>
              </div>
            )}

            <TreeRow
              nodes={filteredDownline}
              onNodeClick={handleNodeClick}
              title={selectedPackage ? `${packageNames[selectedPackage]} Package Members` : "All Downline"}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default MyTeamVisual;