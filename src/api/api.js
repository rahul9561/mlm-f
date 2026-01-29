import axios from "axios";
import { parseUnits, formatUnits } from "viem/utils";

export const API = `${import.meta.env.VITE_API_BACKEND_URL}/api/v1/globaltime`;
const BLOCKHAINAPI = "https://gloablcalc-uc5h.onrender.com/api/v1/globaltime";

export const login = async (Credential) => {
  try {
    const response = await fetch(`${API}/getUser?userId=${Credential}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });
    return await response.json();
  } catch (error) {
    throw error; // Re-throw the error for further handling
  }
};

export const addMember = async ({ email, password, sponsorId }) => {
  try {
    const response = await axios.post(
      `${API}/user/register?sponsor=${sponsorId}`,
      {
        email,
        password,
      }
    );
    return response.data; // or return response if you prefer full object
  } catch (error) {
    throw error.response?.data || { message: "Unknown error occurred" };
  }
};

export const getUserProfile = async () => {
  const token = localStorage.getItem("token");
  if (!token) {
    throw new Error("No token found");
  }

  try {
    const response = await fetch(`${API}/getuser/bytoken`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `${token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
};

// export const getUserChildren = async (userId) => {
//   const token = localStorage.getItem("token");

//   if (!token) {
//     throw new Error("No token found");
//   }
//   if (!userId) {
//     throw new Error("No user ID provided");
//   }
//   try {
//     const response = await fetch(`${API}/binarystructure/${userId}`, {
//       method: "GET",
//       headers: {
//         "Content-type": "application/json",
//         Authorization: `${token}`,
//       },
//     });

//     if (!response.ok) {
//       throw new Error(`HTTP error! status: ${response.status}`);
//     }

//     return await response.json();
//   } catch (error) {
//     throw error;
//   }
// };

export const upgradeLevel = async (level1) => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("No token found");
  }
  if (!level1) {
    throw new Error("No user ID provided");
  }
  try {
    const response = await fetch(`${API}/upgrade/user?level=${level1}`, {
      method: "PUT",
      headers: {
        "Content-type": "Application/json",
        Authorization: `${token}`,
      },
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Upgrade failed.");
    }

    return data;
  } catch (error) {
    throw error;
  }
};

export const upgradeBronzLevel = async (pack) => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("No token found");
  }

  try {
    const response = await fetch(`${API}/upgrade/user?level=${pack}`, {
      method: "PUT",
      headers: {
        "Content-type": "Application/json",
        Authorization: `${token}`,
      },
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "Upgrade failed.");
    }

    return data;
  } catch (error) {
    throw error;
  }
};

export const confirmTransaction = async (amount) => {
  if (!amount || isNaN(amount) || Number(amount) <= 0) {
    throw new Error("Invalid amount. Must be a positive number.");
  }

  const amountInSun = parseUnits(amount.toString(), 6); // 💡 "6" = decimals for TRX
  const token = localStorage.getItem("token");
  if (!token) throw new Error("No token found");

  try {
    const response = await fetch(`${BLOCKHAINAPI}/transaction/deposit`, {
      method: "POST",
      headers: {
        "Content-type": "application/json",
        Authorization: `${token}`,
      },
      body: JSON.stringify({ amount: amountInSun.toString() }), // ✅ wrap it in object
    });
    return await response.json();
  } catch (error) {
    throw error;
  }
};


// api.js
export const ConfirmRecharge = async (txId, level) => {
  const token = localStorage.getItem('token');
  try {
    const response = await fetch(`${BLOCKHAINAPI}/transaction/deposit/confirmed?txId=${txId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `${token}`,
      },
      body: JSON.stringify({level:level})
    });

    
    if (!response.ok) {
      throw new Error("Recharge confirmation (level) failed");
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
};

// api.js
export const ConfirmRechargePack = async (txId, pack) => {
  const token = localStorage.getItem('token');
  try {
    const response = await fetch(`${API}/transaction/deposit/confirmed?txId=${txId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `${token}`,
      },
      body:JSON.stringify({level:encodeURIComponent(pack)})
    });

    if (!response.ok) {
      throw new Error("Recharge confirmation (pack) failed");
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
};


// export const getReferral = async (walletAddress) => {

//   if (!walletAddress) {
//     throw new Error("No walletAddress provided");
//   } 
//   try { 
//     const response = await fetch(`${API}/getReferrals?walletAddress=${walletAddress}`, {
//       method: "GET",
//       headers: {  
//         "Content-type": "application/json",
//       },
//     }); 
//     if (!response.ok) {
//       throw new Error(`HTTP error! status: ${response.status}`);
//     }

//     return await response.json();
//   } catch (error) {
//     throw error;
//   } 
//   };


  export const getLevelPrice = async (level) => {
    if (!level) {
      throw new Error("No level provided");
    } 
    try {
      const response = await fetch(`${API}/levelPrice?lvl=${level}`, {
        method: "GET",
        headers: {
          "Content-type": "application/json",
        },
      }); 
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return await response.json();
    }
    catch (error) {
      throw error;
    }
  };

  export const getLevelPriceInSun = async (level) => {
    if (!level) {
      throw new Error("No level provided");
    } 
    try {
      const response = await fetch(`${API}/getLevelPriceInSun?lvl=${level}`, {
        method: "GET",
        headers: {
          "Content-type": "application/json",
        },
      }); 
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return await response.json();
    }
    catch (error) {
      throw error;
    }
  };


export const getPackagePrice = async (pkg) => {
  if (!pkg) {
    throw new Error("No package provided");
  }
  try {


    const response = await fetch(`${API}/packagePrice?package=${pkg}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const responseData = await response.json();
    return responseData.data
  } catch (error) {
    throw error;
  } 
};

export const getPackagePriceInSun = async (pkg) => {
  if (!pkg) {
    throw new Error("No package provided");
  }
  try {


    const response = await fetch(`${API}/getPackagePriceInSun?pkg=${pkg}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const responseData = await response.json();

    return responseData.data
  } catch (error) {
    throw error;
  } 
};


export const getPriceFromOracle= async()=>{
  try {
    const response = await fetch(`${API}/getPriceFromOracle`, {
      method: "GET",  
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);  
    }
    const data = await response.json(); 
    return {
      decimals: data.data.decimals || 6, // Default to 6 if not provided
      price: data.data.price || "0", // Default to "0" if not provided
    };
  } catch (error) {
    throw error;
  }
}


export const gettotalUserCount = async () => {
  try {
    const response = await fetch(`${API}/gettotalUserCount`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const res= await response.json();
    return await res.data.totalUsers;
  } catch (error) {
    throw error;
  }   
};


export const getReferrals= async (walletAddress) => {
  if (!walletAddress) {
    throw new Error("No walletAddress provided");
  }
  try {
    const response = await fetch(`${API}/getReferrals?walletAddress=${walletAddress}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  }
  catch (error) {
    throw error;
  }   
};


export const getUserChildren =async(walletAddress)=>{
  if (!walletAddress) {
    throw new Error("No walletAddress provided");
  } 
  try {
    const response = await fetch(`${API}/getChildren?walletAddress=${walletAddress}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const res=await response.json();
    return res.data || [];
  } catch (error) {
    throw error;
  } 

}

export const getUser = async (walletAddress) => {
  if (!walletAddress) {
    throw new Error("No walletAddress provided");
  } 
  try {
    const response = await fetch(`${API}/getUserByWallet?walletAddress=${walletAddress}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    }); 
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const res = await response.json();
    return res.data || {};
  } catch (error) { 

    throw error;
  } 
};


export const getReferral= async (walletAddress) => {
  if (!walletAddress) {
    throw new Error("No walletAddress provided");
  }
  try {
    const response = await fetch(`${API}/getReferrals?walletAddress=${walletAddress}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const res = await response.json();
    return res.data || [];
  } catch (error) {
    throw error;
  }
};

export const getReferralIncome = async (userId) => {
  if (!userId) {
    throw new Error("No walletAddress provided");
  }
  try {
    const response = await fetch(`${API}/getReferralTransaction?userId=${userId}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const res = await response.json();
    return res.data || [];
  }
  catch (error) {
    throw error;
  }
};


export const getSponsorIncome = async (userId) => {
  if (!userId) {
    throw new Error("No walletAddress provided");
  }
  try {
    const response = await fetch(`${API}/getSponsorTransaction?userId=${userId}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const res = await response.json();
    return res.data || [];
  }
  catch (error) {
    throw error;
  }
};

export const getAdminIncome = async (userId) => {
  if (!userId) {
    throw new Error("No walletAddress provided");
  }
  try {
    const response = await fetch(`${API}/getAdminTransaction?userId=${userId}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const res = await response.json();
    return res.data || [];
  }
  catch (error) {
    throw error;
  }
};

export const getPlaceMentUplineIncome = async (userId) => {
  if (!userId) {
    throw new Error("No walletAddress provided");
  }
  try {
    const response = await fetch(`${API}/getPlacementTransaction?userId=${userId}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const res = await response.json();
    return res.data || [];
  }
  catch (error) {
    throw error;
  }
};

export const getCommunityIncome = async (userId) => {
  if (!userId) {
    throw new Error("No walletAddress provided");
  }
  try {
    const response = await fetch(`${API}/getCommunityTransaction?userId=${userId}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const res = await response.json();
    return res.data || [];
  }
  catch (error) {
    throw error;
  }
};

export const getGlobalReferralIncome = async (userId) => {
  if (!userId) {
    throw new Error("No walletAddress provided");
  }
  try {
    const response = await fetch(`${API}/getGlobalReferralTransaction?userId=${userId}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const res = await response.json();
    return res.data || [];
  }
  catch (error) {
    throw error;
  }
};

export const getGlobalIncome = async (userId) => {
  if (!userId) {
    throw new Error("No walletAddress provided");
  }
  try {
    const response = await fetch(`${API}/getGlobalIncomeTransaction?userId=${userId}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const res = await response.json();
    return res.data || [];
  }
  catch (error) {
    throw error;
  }
};

export const getDownlinesByPackage= async ( walletAddress,pkg)=>{
try {
    const response = await fetch(`${API}/getDownlinesByPackage?walletAddress=${walletAddress}&pkg=${pkg}`, {
      method: "GET",
      headers: {
        "Content-type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const res = await response.json();
    return res.data || [];
  }
  catch (error) {
    throw error;
  }
}