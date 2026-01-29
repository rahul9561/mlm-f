import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FaUserCircle } from "react-icons/fa";
import DashboardController from "../../controllers/DashboardController";
import axios from "axios";
import axiosRetry from "axios-retry";
import { getUser, getUserChildren, login } from "../../api/api";

axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});

const maxDepth = 3;

const TreeNode = ({ node, onNodeClick, depth = 0, isDesktop }) => {
  return (
    <div className="flex flex-col items-center relative">
      {/* Node Card */}
      <div
        className={`
          bg-[#146c7b]
          ${isDesktop ? "px-4 py-2 w-24" : "px-1 py-1 w-12"}
          rounded-lg shadow-md text-white
          cursor-pointer active:scale-95
          transition-all duration-200 border border-indigo-300
          flex flex-col items-center z-10
        `}
        onClick={() => onNodeClick(node.address || node.name)}
      >
        <FaUserCircle
          className={`text-white ${isDesktop ? "text-3xl mb-1" : "text-base mb-0.5"}`}
        />
        <span
          className={`font-medium text-center break-words leading-tight ${
            isDesktop ? "text-sm" : "text-[9px]"
          }`}
        >
          {node.name}
        </span>
        {node.id && (
          <small
            className={`text-indigo-200 ${
              isDesktop ? "text-xs mt-1" : "text-[8px] mt-0.5"
            }`}
          >
            {node.id} ({node.level})
          </small>
        )}
      </div>

      {/* Children */}
      {node.children && node.children.length > 0 && depth < maxDepth && (
        <>
          <div className={`w-px ${isDesktop ? "h-6" : "h-3"} bg-indigo-300 z-0`} />
          <div className="flex justify-between items-start mt-0 relative">
            <div
              className={`absolute top-0 left-0 right-0 h-px bg-indigo-300 z-0 ${
                isDesktop ? "mx-6" : "mx-1 sm:mx-2"
              }`}
            />
            {node.children.map((child, index) => (
              <div
                key={index}
                className={`flex flex-col items-center relative ${
                  isDesktop ? "px-3" : "px-0.3"
                }`}
              >
                <div className={`w-px ${isDesktop ? "h-6" : "h-3"} bg-indigo-300 z-0`} />
                <TreeNode
                  node={child}
                  onNodeClick={onNodeClick}
                  depth={depth + 1}
                  isDesktop={isDesktop}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

const MyTree = () => {
  const [treeData, setTreeData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDesktop, setIsDesktop] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);

  // NEW: refs + measured size for proper scrolling at any scale
  const contentRef = useRef(null);
  const [contentSize, setContentSize] = useState({ w: 0, h: 0 });

  // ✅ Detect desktop vs mobile
  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 768);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Measure unscaled tree content so the outer wrapper can expose the true scaled size
  useLayoutEffect(() => {
    const measure = () => {
      if (contentRef.current) {
        // measure unscaled content
        const el = contentRef.current;
        const w = el.scrollWidth || el.offsetWidth || 0;
        const h = el.scrollHeight || el.offsetHeight || 0;
        setContentSize({ w, h });
      }
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [treeData, isDesktop]);

  const createEmptyNodeWithChildren = (currentDepth) => {
    const emptyNode = { name: "Empty", children: [], id: null };
    if (currentDepth < maxDepth) {
      emptyNode.children = [
        createEmptyNodeWithChildren(currentDepth + 1),
        createEmptyNodeWithChildren(currentDepth + 1),
      ];
    }
    return emptyNode;
  };

  const buildTreeFromAddress = async (address, currentDepth = 0) => {
    if (!address || address === "0x0000000000000000000000000000000000000000") {
      return createEmptyNodeWithChildren(currentDepth);
    }

    try {
      const userInfo = await getUser(address);
      const shortAddr = address
        ? address.slice(0, 2) + ".." + address.slice(-2)
        : "N/A";

      const nodeData = {
        name: shortAddr,
        id: userInfo?.userId || "N/A",
        address: address,
        level: userInfo.level,
        children: [],
      };

      if (currentDepth < maxDepth) {
        const referrals = await getUserChildren(address);
        const children = [];

        for (let i = 0; i < 2; i++) {
          if (i < referrals.length) {
            const childAddr = referrals[i];
            if (
              childAddr &&
              childAddr !== "0x0000000000000000000000000000000000000000"
            ) {
              try {
                const childNode = await buildTreeFromAddress(
                  childAddr,
                  currentDepth + 1
                );
                children.push(childNode);
              } catch (childErr) {
                console.error(`❌ Failed to build child ${childAddr}:`, childErr);
                children.push(createEmptyNodeWithChildren(currentDepth + 1));
              }
            } else {
              children.push(createEmptyNodeWithChildren(currentDepth + 1));
            }
          } else {
            children.push(createEmptyNodeWithChildren(currentDepth + 1));
          }
        }
        nodeData.children = children;
      }
      return nodeData;
    } catch (err) {
      console.error(`🚨 Error building tree for ${address}:`, err);
      return createEmptyNodeWithChildren(currentDepth);
    }
  };

  const fetchTree = async (customAddress = null) => {
    setIsLoading(true);
    setError(null);

    try {
      const dashboard = await DashboardController.getDashboardData();
      const rootAddress = customAddress || dashboard?.userInfo?.address;
      if (!rootAddress) throw new Error("Root address not found.");

      const tree = await buildTreeFromAddress(rootAddress, 0);
      setTreeData(tree);
    } catch (err) {
      console.error("Failed to load tree:", err);
      setError("Failed to load team tree.");
      const emptyTree = {
        name: "You",
        children: [createEmptyNodeWithChildren(1), createEmptyNodeWithChildren(1)],
        id: null,
      };
      setTreeData(emptyTree);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTree();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNodeClick = (clickedAddress) => {
    if (clickedAddress && clickedAddress !== "Empty" && clickedAddress !== "Error") {
      fetchTree(clickedAddress);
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
      if (!search.startsWith("T") && !search.startsWith("41")) {
        const addr = await login(Number(search));
        if (!addr || addr === "0x0000000000000000000000000000000000000000") {
          throw new Error("No address found for this ID.");
        }
        address = addr.data.walletAddress;
      }
      await fetchTree(address);
    } catch (err) {
      console.error("❌ Search failed:", err);
      setError("Invalid User ID or Address. Please check and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleZoomIn = () => {
    setZoomLevel((prev) => Math.min(prev + 0.2, 2));
  };

  const handleZoomOut = () => {
    setZoomLevel((prev) => Math.max(prev - 0.2, 0.5));
  };

  const handleZoomReset = () => {
    setZoomLevel(1);
  };

  // Effective scale is same as before (desktop keeps 1, mobile uses 0.9 factor)
  const effectiveScale = zoomLevel * (isDesktop ? 1 : 0.9);

  // Compute scaled wrapper size so scroll area matches visual size
  const scaledWidth = Math.max(1, Math.round(contentSize.w * effectiveScale));
  const scaledHeight = Math.max(1, Math.round(contentSize.h * effectiveScale));

  return (
    <div className="bg-black min-h-screen flex flex-col items-center mt-6">
      <h1 className="text-base sm:text-lg font-bold mb-3 text-[#146c7b]">Team Structure</h1>

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="mb-3 w-full max-w-xs flex">
        <input
          type="text"
          placeholder="Enter UserId"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-grow p-1.5 text-xs border text-white border-indigo-400 rounded-l-md focus:outline-none focus:ring-1 focus:ring-indigo-600 bg-transparent"
        />
        <button
          type="submit"
          className="px-2 sm:px-3 py-1.5 bg-[#146c7b] text-white rounded-r-md hover:bg-indigo-700 transition text-xs"
        >
          Search
        </button>
      </form>

      {/* Modern Zoom Controls - Floating */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-1 bg-transparent rounded-xl p-2">
        <button
          onClick={handleZoomIn}
          disabled={zoomLevel >= 2}
          className="w-10 h-10 bg-[#146c7b]/80 hover:bg-[#146c7b] disabled:bg-gray-600/60 disabled:cursor-not-allowed text-white rounded-lg transition-all duration-200 flex items-center justify-center text-lg font-bold shadow-lg hover:shadow-xl active:scale-95 backdrop-blur-sm"
          title="Zoom In"
        >
          +
        </button>
        <button
          onClick={handleZoomReset}
          className="w-10 h-6 bg-gray-700/80 hover:bg-gray-700 text-white rounded-md transition-all duration-200 flex items-center justify-center text-xs font-medium shadow-md hover:shadow-lg active:scale-95 backdrop-blur-sm"
          title={`${Math.round(zoomLevel * 100)}%`}
        >
          {Math.round(zoomLevel * 100)}%
        </button>
        <button
          onClick={handleZoomOut}
          disabled={zoomLevel <= 0.5}
          className="w-10 h-10 bg-[#146c7b]/80 hover:bg-[#146c7b] disabled:bg-gray-600/60 disabled:cursor-not-allowed text-white rounded-lg transition-all duration-200 flex items-center justify-center text-lg font-bold shadow-lg hover:shadow-xl active:scale-95 backdrop-blur-sm"
          title="Zoom Out"
        >
          −
        </button>
      </div>

      {/* Loader / Error / Tree */}
      {isLoading ? (
        <div className="flex justify-center py-4">
          <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-[#146c7b]"></div>
        </div>
      ) : error ? (
        <div className="max-w-xs text-center p-3 rounded-md bg-red-50 border border-red-200">
          <p className="text-red-600 font-medium text-xs">{error}</p>
          <button
            onClick={() => fetchTree()}
            className="mt-2 px-2 py-1 bg-[#146c7b] text-white rounded-md hover:bg-indigo-700 transition text-xs"
          >
            Retry
          </button>
        </div>
      ) : treeData ? (
        <div className="w-full overflow-x-auto overflow-y-auto py-2 touch-pan-x">
          {/* 
            NEW: A measured wrapper that owns the *scaled* dimensions,
            so the scroll area matches what you see after transform.
          */}
          <div
            className="relative mx-auto"
            style={{
              width: `${scaledWidth}px`,
              height: `${scaledHeight}px`,
            }}
          >
            {/* The scaled layer: no negative overflow thanks to top-left origin */}
            <div
              className="absolute top-0 left-0 will-change-transform"
              style={{
                transform: `scale(${effectiveScale})`,
                transformOrigin: "top left",
              }}
            >
              {/* Unscaled content we measure */}
              <div ref={contentRef} className="inline-block">
                <TreeNode
                  node={treeData}
                  onNodeClick={handleNodeClick}
                  isDesktop={isDesktop}
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-gray-500 mt-4 text-xs">No tree data to display.</p>
      )}
    </div>
  );
};

export default MyTree;
