import React from "react";
import {
  FaTrophy,
  FaBox,
  FaDollarSign,
  FaUsers,
} from "react-icons/fa";

const ScrollingTicker = ({ data }) => {
  console.log('data', data)
  const tickerItems = [
    { icon: FaUsers, label: "Total Users", value: data.totalUsers },
    ...Object.entries(data.packageCounts)
      .filter(([key]) => key !== "NONE")
      .map(([key, value]) => ({
        icon: FaBox,
        label: `${key} Users`,
        value,
      })),
  ];

  // Duplicate for seamless scroll
  const duplicatedItems = [...tickerItems, ...tickerItems];

  return (
    <div className="bg-gradient-to-r from-[#146c7b] to-[#1a8a9c] text-white py-3 mb-6 overflow-hidden shadow-lg rounded-lg">
      <div className="ticker-wrapper">
        <div className="ticker-content">
          {duplicatedItems.map((item, index) => (
            <div
              key={index}
              className="ticker-item inline-flex items-center gap-2 px-10 border-r-2 border-white/30"
            >
              <item.icon className="text-xl flex-shrink-0" />
              <span className="font-semibold whitespace-nowrap">{item.label}:</span>
              <span className="font-bold text-yellow-300 whitespace-nowrap">{item.value}</span>
            </div>
          ))}
        </div>
      </div>

      <style jsx>{`
        .ticker-wrapper {
          width: 100%;
          overflow: hidden;
          position: relative;
        }

        .ticker-content {
          display: inline-flex;
          white-space: nowrap;
          animation: scroll 60s linear infinite;
        }

        /* The key fix: translate full width instead of 50% */
        @keyframes scroll {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-100%);
          }
        }

        .ticker-content:hover {
          animation-play-state: paused;
        }
      `}</style>
    </div>
  );
};

export default ScrollingTicker;
