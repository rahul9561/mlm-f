import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { FaBars, FaTimes, FaChevronDown, FaChevronUp } from "react-icons/fa";
import TronMLMService from "../../blockchain/api/api";
import DashboardController from "../../controllers/DashboardController";
import pdf from "../../assets/tronglobaltime.pdf";
import axios from "axios";
import axiosRetry from "axios-retry";
axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});
import { cached } from "../../utils/cached";
import { limit } from "../../utils/rateLimiter";
import { getLevelPrice, getPackagePrice } from "../../api/api";

const NavBar = () => {
  const location = useLocation();
  const [openSubmenu, setOpenSubmenu] = useState(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [dashboardData, setDashboardData] = useState(null);
  const [levelPrices, setLevelPrices] = useState({});
  const [matrixPrices, setMatrixPrices] = useState({});
  const [hoveredLevel, setHoveredLevel] = useState(null);
  const [currentMatrixPrice, setCurrentMatrixPrice] = useState(null);

  // Helper function to delay execution
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await DashboardController.getDashboardData();
        const currentLevel = Number(data.levels.latestLevel);
        const currentMatrix = Number(data.levels.package);
        setHoveredLevel(currentLevel);
        setCurrentMatrixPrice(currentMatrix);
        setDashboardData(data);

        // Fetch all level prices with rate limiting
        // Helper function for delay
        const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

        const levelPricesInSun = [];

        for (let i = 0; i < 8; i++) {
          try {
            await delay(i * 200); // Add delay to avoid rate limiting
            const price = await limit(() =>
              cached(`levelPrice_${i + 1}`, 2000, () => getLevelPrice(i + 1))
            );

            // Handle potential API response object
            const extractedPrice =
              typeof price === "object" && price?.data ? price.data : price;

            levelPricesInSun.push(extractedPrice);
          } catch (error) {
            console.error(`Level price failed at level ${i + 1}`, error);
            levelPricesInSun.push(0); // fallback
          }
        }

        const levelPricesInTRX = [];

        for (let i = 0; i < levelPricesInSun.length; i++) {
          try {
            await delay(i * 150); // Add delay to avoid rate limiting
            const trx = await limit(() =>
              cached(`levelPrice_usdt_${i + 1}`, 2000, () =>
                TronMLMService.usdtFromSun(levelPricesInSun[i])
              )
            );

            levelPricesInTRX.push(trx);
          } catch (error) {
            console.error(`USDT conversion failed for level ${i + 1}`, error);
            levelPricesInTRX.push(0);
          }
        }

        const levelPriceObj = {};
        levelPricesInTRX.forEach((price, index) => {
          levelPriceObj[index + 1] = price;
        });
        setLevelPrices(levelPriceObj);

        const packageNames = {
          1: "Bronze",
          2: "Silver",
          3: "Gold",
          4: "Platinum",
          5: "Diamond",
          6: "Blue Diamond",
        };

        const matrixPriceObj = {};

        for (let i = 1; i <= 6; i++) {
          const packageName = packageNames[i];

          try {
            await delay(500); // Delay between requests

            const priceInSun = await limit(() =>
              cached(
                `packagePrice_${i}`,
                2000,
                () => getPackagePrice(packageName.toUpperCase()) // Send "SILVER", etc.
              )
            );

            await delay(300); // Delay before conversion

            const priceInTRX = await limit(() =>
              cached(`matrixPrice_usdt_${i}`, 2000, () =>
                TronMLMService.usdtFromSun(priceInSun)
              )
            );

            matrixPriceObj[i] = priceInTRX; // 👈 key is number (1,2,3...)
          } catch (error) {
            console.error(`❌ Matrix price failed for ${packageName}`, error);
            matrixPriceObj[i] = 0;
          }
        }

        setMatrixPrices(matrixPriceObj);
      } catch (error) {
        console.error("Error fetching dashboard or prices:", error);
      }
    };

    fetchData();
  }, []);

  const isActive = (path, submenu) => {
    if (location.pathname === path) return true;
    if (submenu) {
      return submenu.some((sub) => location.pathname === sub.path);
    }
    return false;
  };

  const toggleSubmenu = (menu) => {
    setOpenSubmenu(openSubmenu === menu ? null : menu);
  };

  const toggleMobileNav = () => {
    setIsMobileNavOpen(!isMobileNavOpen);
    setOpenSubmenu(null);
  };

  const isAdmin = localStorage.getItem("admin") === "1000";

  // Base submenu
  const incomeSubmenu = [
    { name: "Referral Income", path: "/my-income/referral" },
    { name: "Sponsor Income", path: "/my-income/sponsor" },
    { name: "Placement Income", path: "/my-income/placement" },
    { name: "Community Income", path: "/my-income/community" },
    { name: "Gloabal Referral Income", path: "/my-income/global-referral" },
    { name: "Global Income", path: "/my-income/matrix" },
  ];

  // Conditionally add admin-only item
  if (isAdmin) {
    incomeSubmenu.push({ name: "Admin Income", path: "/my-income/admin" });
  }

  const menuItems = [
    {
      name: "Dashboard",
      path: "/",
    },
    {
      name: "My Team",
      submenu: [
        { name: "My Team", path: "/my-team" },
        { name: "My Referral", path: "/my-referral" },
        { name: "My Tree", path: "/my-tree" },
        { name: "My Team Visual", path: "/my-teams" },
      ],
    },
    {
      name: "Level",
      submenu: Array.from({ length: 8 }, (_, i) => ({
        name: `Level ${i + 1}`,
      })),
    },
    {
      name: "Global",
      submenu: [
        { name: "Bronze ", matrixNumber: 1 },
        { name: "Silver", matrixNumber: 2 },
        { name: "Gold ", matrixNumber: 3 },
        { name: "Platinum ", matrixNumber: 4 },
        { name: "Diamond ", matrixNumber: 5 },
        { name: "Blue Diamond", matrixNumber: 6 },
      ],
    },
    {
      name: "My Income",
      path: "/my-income/referral",
      submenu: incomeSubmenu,
    },
    {
      name: "Download Plan",
      external: true,
      url: pdf,
    },
  ];

  return (
    <nav className="bg-gradient-to-r from-black to-gray-900 text-white shadow-lg w-full z-50">
      {/* Mobile Header */}
      <div className="md:hidden px-4 py-3 flex justify-between items-center border-b border-gray-700">
        <span className="text-xl font-semibold">Menu</span>
        <button
          onClick={toggleMobileNav}
          className="text-white text-2xl focus:outline-none"
        >
          {isMobileNavOpen ? <FaTimes /> : <FaBars />}
        </button>
      </div>

      {/* Mobile Sidebar Nav */}
      <div
        className={`fixed top-0 left-0 h-full w-64 bg-gradient-to-b from-gray-800 to-gray-900 z-50 transform ${
          isMobileNavOpen ? "translate-x-0" : "-translate-x-full"
        } transition-transform duration-300 ease-in-out md:hidden`}
      >
        <div className="px-4 py-4 border-b border-gray-700 flex justify-between items-center">
          <span className="text-xl font-bold">Navigation</span>
          <button
            onClick={toggleMobileNav}
            className="text-white text-2xl focus:outline-none"
          >
            <FaTimes />
          </button>
        </div>
        <ul className="flex flex-col p-4 space-y-2">
          {menuItems.map((item) => {
            const active = isActive(item.path, item.submenu);
            return (
              <li key={item.name}>
                <div className="flex justify-between items-center">
                  {item.external ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`block px-4 py-2 rounded-md text-base font-medium ${
                        active
                          ? "bg-[#146c7b] text-white"
                          : "hover:bg-[#146c7b]"
                      }`}
                      onClick={() => toggleMobileNav()}
                    >
                      {item.name}
                    </a>
                  ) : (
                    <Link
                      to={item.path}
                      className={`block px-4 py-2 rounded-md text-base font-medium ${
                        active
                          ? "bg-[#146c7b] text-white"
                          : "hover:bg-[#146c7b]"
                      }`}
                      onClick={() => {
                        if (item.submenu) {
                          toggleSubmenu(item.name);
                        } else {
                          toggleMobileNav();
                        }
                      }}
                    >
                      {item.name}
                    </Link>
                  )}
                  {item.submenu && (
                    <button
                      onClick={() => toggleSubmenu(item.name)}
                      className="px-2"
                    >
                      {openSubmenu === item.name ? (
                        <FaChevronUp />
                      ) : (
                        <FaChevronDown />
                      )}
                    </button>
                  )}
                </div>
                {item.submenu && openSubmenu === item.name && (
                  <ul className="ml-4 mt-1 space-y-1">
                    {item.submenu.map((subItem, idx) => {
                      const levelNumber = idx + 1;
                      const isLevel = item.name === "Level";
                      const isMatrix = item.name === "Global";
                      const matrixNumber = subItem.matrixNumber || idx + 1;
                      const isCurrentOrBelow = isLevel
                        ? hoveredLevel >= levelNumber
                        : isMatrix
                        ? currentMatrixPrice >= matrixNumber
                        : false;
                      return (
                        <li key={subItem.name}>
                          <Link
                            to={subItem.path}
                            onClick={toggleMobileNav}
                            className={`block px-4 py-1 text-sm rounded-md ${
                              isCurrentOrBelow
                                ? "text-green-400 font-semibold"
                                : "text-white"
                            }`}
                          >
                            {subItem.name}
                            {isLevel && levelPrices[levelNumber] && (
                              <span className="ml-2 text-xs">
                                (${levelPrices[levelNumber]})
                              </span>
                            )}
                            {isMatrix && matrixPrices[matrixNumber] && (
                              <span className="ml-2 text-xs">
                                (${matrixPrices[matrixNumber]})
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Desktop Navigation */}
      <ul className="hidden md:flex md:justify-center px-8 py-3 space-x-24">
        {menuItems.map((item) => {
          const active = isActive(item.path, item.submenu);
          return (
            <li key={item.name} className="relative group">
              {item.external ? (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`px-4 py-2 rounded-md font-medium text-xl ${
                    active ? "bg-[#146c7b] text-white" : "hover:bg-[#146c7b]"
                  }`}
                >
                  {item.name}
                </a>
              ) : (
                <Link
                  to={item.path}
                  className={`px-4 py-2 rounded-md font-medium text-xl ${
                    active ? "bg-[#146c7b] text-white" : "hover:bg-[#146c7b]"
                  }`}
                >
                  {item.name}
                </Link>
              )}
              {item.submenu && (
                <ul className="absolute hidden group-hover:block top-full mt-1 left-1/2 transform -translate-x-1/2 bg-white text-black shadow-lg rounded-md w-56 z-50">
                  {item.submenu.map((subItem, idx) => {
                    const levelNumber = idx + 1;
                    const isLevel = item.name === "Level";
                    const isMatrix = item.name === "Global";
                    const matrixNumber = subItem.matrixNumber || idx + 1;
                    const isCurrentOrBelow = isLevel
                      ? hoveredLevel >= levelNumber
                      : isMatrix
                      ? currentMatrixPrice >= matrixNumber
                      : false;
                    return (
                      <li key={subItem.name}>
                        <Link
                          to={subItem.path}
                          className={`flex justify-between items-center px-4 py-2 text-sm rounded-md ${
                            isCurrentOrBelow
                              ? "text-green-500 font-semibold"
                              : "text-black"
                          } hover:bg-[#146c7b]`}
                        >
                          <span>{subItem.name}</span>
                          {isLevel && levelPrices[levelNumber] && (
                            <span className="text-xs">
                              (${levelPrices[levelNumber]})
                            </span>
                          )}
                          {isMatrix && matrixPrices[matrixNumber] && (
                            <span className="text-xs">
                              (${matrixPrices[matrixNumber]})
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default NavBar;
