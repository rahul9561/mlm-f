import TronMLMService from "../blockchain/api/api";
import { TronWeb } from "tronweb";
import axios from "axios";
import axiosRetry from "axios-retry";
import { cached } from "../utils/cached";
import { limit } from "../utils/rateLimiter";
import { getReferral, gettotalUserCount, getUser, login , getPriceFromOracle} from "../api/api";

// Axios retry config
axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});

// Package names mapping
const packageNames = {
  0: "None",
  1: "Bronze",
  2: "Silver",
  3: "Gold",
  4: "Platinum",
  5: "Diamond",
  6: "Blue Diamond",
};

// Reverse mapping: string → number
const packageValues = Object.entries(packageNames).reduce((acc, [key, value]) => {
  acc[value.toUpperCase()] = Number(key);
  return acc;
}, {});

class UserModel {
  constructor() {
    this.userData = null;
  }

  getUserData() {
    return this.userData;
  }

  async fetchUserData() {
    try {
      const tokenAddress = localStorage.getItem("TokenAddress");
      if (!tokenAddress) throw new Error("Token address not found in localStorage");

      // Get user data
      const userDataResponse = await limit(() =>
        cached(`user:${tokenAddress}`, 2000, () => getUser(tokenAddress))
      );

      const data = userDataResponse;
      if (!data || typeof data !== "object") throw new Error("Invalid user data");

      const pkgNumber = packageValues[data.package?.toUpperCase()] || 0;

      const [referral,totalCount, priceData] = await Promise.all([
        limit(() => cached(`ref:${tokenAddress}`, 2000, () => getReferral(data.walletAddress))),
        limit(() => cached("totalUsers", 2000, () => gettotalUserCount())),
        limit(() => cached("oraclePrice", 2000, () => getPriceFromOracle())),
      ]);

      const { decimals, price } = await limit(() =>
        cached(`oracle_price`, 2000, () => getPriceFromOracle())
      );
      const usdtPrice = Number(price); // No division

      const convertSunToUSD = (sunValue) => {
        const trx = Number(TronMLMService.fromSun(Number(sunValue)) || 0);
        const usd = trx * usdtPrice;
        return {
          trx: trx.toFixed(2),
          usd: usd.toFixed(2),
        };
      };


      
      // ✅ Use price directly if it's already in float format:
      
      // const amountInTRX = TronMLMService.fromSun(Number(payment.amount)); // Converts from SUN to TRX
      // const amountInUSD = amountInTRX * usdtPrice;

      const sponsorIncome = convertSunToUSD(data.income.sponsor);
      const referralIncome = convertSunToUSD(data.income.referral);
      const placementIncome = convertSunToUSD(data.income.placement);
      const totalIncome = convertSunToUSD(data.income.total);
      const communityIncome = convertSunToUSD(data.income.community);
      const globalReferralIncome = convertSunToUSD(data.income.globalReferral);
      const globalIncome = convertSunToUSD(data.income.globalIncome);

      const updatedAtUnix = new Date(data.updatedAt).getTime();
      let currentMatrix = "";
      let isDeactivated = false;

      if (pkgNumber === 0 && updatedAtUnix) {
        const updatedAt = new Date(updatedAtUnix);
        const today = new Date();
        const diffDays = Math.floor((today - updatedAt) / (1000 * 60 * 60 * 24));
        const remainingDaysToDeactivate = 180 - diffDays;

        if (remainingDaysToDeactivate <= 0) {
          currentMatrix = "Deactivated";
          isDeactivated = true;
        } else {
          currentMatrix = `Remaining ${remainingDaysToDeactivate} days to deactivate`;
        }
      }

      const UserID = data.userId ? Number(data.userId) : 0;
      localStorage.setItem("UserID", UserID);

      this.userData = {
        id: UserID,
        referralsCount: referral?.length || 0,
        userType: "Member",
        adminIncome: 0,
        address: data.walletAddress,
        name: "User Name",
        totalUsers: totalCount || 0,
        currentLevel:  Number(data.level) ,
        currentPackage: pkgNumber,
        currentMatrix: currentMatrix || data.package || packageNames[pkgNumber],
        directAssociates: 0,
        latestLevel: {
          level: Number(data.level || 0),
          upgradeLevel: Number(data.level || 0),
          price: 0,
        },
        buyMatrix: {
          type: "Royal",
          price: 0,
        },
        referralIncome: referralIncome.usd,
        sponsorIncome: sponsorIncome.usd,
        levelCommunity: communityIncome.usd,
        globalReferralIncome: globalReferralIncome.usd,
        globalIncome: globalIncome.usd,
        matrixReferral: 0,
        matrixUpgrade: 0,
        myEarning: totalIncome.usd,
        placementUpline: placementIncome.usd,
        matrixIncome: 0,
        referralLink: "",
        contractAddress: data.walletAddress,
      };
    } catch (error) {
    }

    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(this.userData);
      }, 300);
    });
  }

  async updateUserData(newData) {
    return new Promise((resolve) => {
      this.userData = { ...this.userData, ...newData };
      setTimeout(() => {
        resolve(this.userData);
      }, 300);
    });
  }
}

export default new UserModel();





// import TronMLMService from "../blockchain/api/api";
// import { TronWeb } from "tronweb"; // needed only for unit helpers
// import axios from "axios";
// import axiosRetry from "axios-retry";
// axiosRetry(axios, {
//   retries: 4,
//   retryDelay: axiosRetry.exponentialDelay,
//   retryCondition: (err) => err?.response?.status === 429,
// });
// import { cached } from "../utils/cached";
// import { limit } from "../utils/rateLimiter";
// import { getReferral, gettotalUserCount, login } from "../api/api";
// // const privateKey =
// //   "fdabfcdeb0cbba42028c8c70b24f7eae231a313bc09711c749781d0bd12c093d"; // Replace with actual private key
// // const fullHost = "https://api.trongrid.io";

// // const tronWeb = new TronWeb({
// //   fullHost,
// //   headers: {
// //     "TRON-PRO-API-KEY": "05335e0b-3400-41f7-9c7b-2258526d0bbe",
// //   },
// //   privateKey,
// // });
// // src/models/UserModel.js
// class UserModel {
//   constructor() {
//     this.userData = null;
//   }

//   getUserData() {
//     return this.userData;
//   }

//   // In a real application, these methods would make API calls
//   async fetchUserData() {
//     try {
//       const tokenAddress = localStorage.getItem("TokenAddress");
// const packageNames = {
//   0: "None",
//   1: "Bronze",
//   2: "Silver",
//   3: "Gold",
//   4: "Platinum",
//   5: "Diamond",
//   6: "Blue Diamond",
// };

// // Reverse the object: string -> number
// const packageValues = Object.entries(packageNames).reduce((acc, [key, value]) => {
//   acc[value.toUpperCase()] = Number(key); // normalize keys for case-insensitive match
//   return acc;
// }, {});
//       const userData = await limit(() =>
//         cached(`user:${tokenAddress}`, 2000, () =>
//           login(tokenAddress)
//         )
//       );
//       const data = userData.data || {};
//       if (!data) {
//         throw new Error("No user data found");
//       }
//       const pkgNumber = data.pkg ? Number(data.pkg) : 0;

//  const referral = await limit(() =>
//       cached(`ref:${tokenAddress}`, 2000, () =>getReferral(data.walletAddress))
//     );

    
//     const { decimals, price } = await limit(() =>
//       cached("oraclePrice", 2000, () => TronMLMService.getPriceFromOracle())
//  );      // Get price from oracle (USDT price)
//       const usdtPrice = Number(price) / Math.pow(10, Number(decimals));
//       const convertSunToUSD = (sunValue, usdtPrice) => {
//         const trx = Number(TronMLMService.fromSun(Number(sunValue) || 0));
//         const usd = trx * Number(usdtPrice || 0);
//         return {
//           trx: trx.toFixed(2), // TRX value (rounded string)
//           usd: usd.toFixed(2), // USD value (rounded string)
//         };
//       };

//       const sponsorIncome = convertSunToUSD(data.income.sponsor, usdtPrice);
//       const referralIncome = convertSunToUSD(data.income.referral, usdtPrice);
//       const placementIncome = convertSunToUSD(data.income.placement, usdtPrice);
//       const totalplacementIncome = convertSunToUSD(
//         data.income.total,
//         usdtPrice
//       );
//       const communityIncome = convertSunToUSD(data.income.community, usdtPrice);
//       const globalReferralIncome = convertSunToUSD(
//         data.income.globalReferral,
//         usdtPrice
//       );
//       const globalIncome = convertSunToUSD(data.income.globalIncome, usdtPrice);

//       // Get income in TRX
//       const updatedAtUnix = data.updatedAt ? Number(data.updatedAt) : null;
//       let isDeactivated = false;
//       let currentMatrix = "";
//       let remainingDaysToDeactivate = null;

//       if (pkgNumber === 0 && updatedAtUnix) {
//         const updatedAt = new Date(updatedAtUnix * 1000);
//         const today = new Date();

//         // Normalize both dates to 00:00:00 to compare only date parts
//         const normalizeDate = (date) =>
//           new Date(date.getFullYear(), date.getMonth(), date.getDate());

//         const normUpdatedAt = normalizeDate(updatedAt);
//         const normToday = normalizeDate(today);

//         const diffInMs = normToday - normUpdatedAt;
//         const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
//         remainingDaysToDeactivate = 90 - diffInDays;

//         if (remainingDaysToDeactivate <= 0) {
//           currentMatrix = "Deactivated";
//           isDeactivated = true;
//           remainingDaysToDeactivate = 0;
//         } else {
//           currentMatrix =` Remaining ${remainingDaysToDeactivate} days to deactivate`;
//         }
//       }

//      const referralsCount = referral;
//     // const totalCount = await limit(() =>
//     //   cached("totalUsers", 2000, () => gettotalUserCount())
//     // ); 
//       const UserID = data.userId ? Number(data.userId) : 0;
//       localStorage.setItem("UserID", UserID);
// //       this.userData = {
// //         id: data.id ? Number(data.id) : 0,
// //         referralsCount: referralsCount.length || 0,
// //         userType: "Member", // Set as per your business logic (no such field on-chain)
// //         adminIncome: 0, // Not available on-chain? Use 0 or fetch separately
// // address: data.walletAddress,
// //         name: "User Name", // Name not available on-chain
// //         totalUsers: totalCount, // Not available? Maybe fetch from another API
// //         currentLevel: data.level ? Number(data.level) : 0,
// //         currentPackage: pkgNumber,
// //         currentMatrix: currentMatrix || packageNames[pkgNumber],
// //         // currentMatrix: data.pkg ? Number(data.pkg) : 'Not Eligible',
// //         directAssociates: 0, // No directAssociates on-chain
// //         latestLevel: {
// //           level: Number(data.level || 0),
// //           upgradeLevel: Number(data.level || 0),
// //           price: 0, // No price in this struct—fetch separately if needed
// //         },
// //         buyMatrix: {
// //           type: "Royal",
// //           price: 0,
// //         },
// //         referralIncome: referralIncome.usd, // No income here—fetch separately
// //         sponsorIncome: sponsorIncome.usd,
// //         levelCommunity: communityIncome.usd,
// //         globalReferralIncome: globalReferralIncome.usd,
// //         globalIncome: globalIncome.usd,

// //         matrixReferral: 0,
// //         matrixUpgrade: 0,
// //         myEarning: totalplacementIncome.usd,
// //         placementUpline: placementIncome.usd,
// //         matrixIncome: 0,
// //         referralLink: "",
// // contractAddress: data.walletAddress,
// //       };
//   this.userData = {
//   id: data.userId ? Number(data.userId) : 0,
//   referralsCount: referralsCount.length || 0,
//   userType: "Member",
//   adminIncome: 0,
//   address: data.walletAddress,
//   name: "User Name",
//   totalUsers:  2 || 0,
//   currentLevel: data.level ? Number(data.level) : 0,
//   currentPackage: packageValues[data.package.toUpperCase()],
//   currentMatrix: data.package || packageNames[pkgNumber],
//   directAssociates: 0,
//   latestLevel: {
//     level: Number(data.level || 0),
//     upgradeLevel: Number(data.level || 0),
//     price: 0,
//   },
//   buyMatrix: {
//     type: "Royal",
//     price: 0,
//   },
//   referralIncome: referralIncome.usd,
//   sponsorIncome: sponsorIncome.usd,
//   levelCommunity: communityIncome.usd,
//   globalReferralIncome: globalReferralIncome.usd,
//   globalIncome: globalIncome.usd,
//   matrixReferral: 0,
//   matrixUpgrade: 0,
//   myEarning: totalplacementIncome.usd,
//   placementUpline: placementIncome.usd,
//   matrixIncome: 0,
//   referralLink: "",
//   contractAddress: data.walletAddress,
// };

// } catch (error) {
//     }

//     return new Promise((resolve) => {
//       setTimeout(() => {
//         resolve(this.userData);
//       }, 300);
//     });
//   }

//   async updateUserData(newData) {
//     return new Promise((resolve) => {
//       this.userData = { ...this.userData, ...newData };
//       setTimeout(() => {
//         resolve(this.userData);
//       }, 300);
//     });
//   }
// }

// export default new UserModel()
