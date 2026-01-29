import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import TronMLMService from "../../blockchain/api/api";
import { initContract } from "../../blockchain/api/contract";
import loginImage from "../../assets/loginImage.svg"; // Make sure path is correct
import logo from "../../assets/logo.png"
import axios from "axios";
import axiosRetry from "axios-retry";
axiosRetry(axios, {
  retries: 4,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (err) => err?.response?.status === 429,
});
import { cached } from "../../utils/cached";
import { limit } from "../../utils/rateLimiter";
import { login } from "../../api/api";



const LoginPage = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  let [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Initialize contract on mount
  useEffect(() => {
    const initialize = async () => {
      const connect = await initContract();
    };
    initialize();
  }, []);

const handleLogin = async () => {
  setError(null);
  if (!email) {
    alert('❗ Please enter your User ID');
    return;
  }

  setLoading(true);

  try {
    
  if (email === 1000 || email === '1000') {
    setError('User not found');
    // alert('❗ User not found');
    setLoading(false);
    return;
  }

  // ✅ Convert 'TGT109' to 1000 before any blockchain function is called
  if (email === 'TGT109') {
    localStorage.setItem('admin', '1000');
    email=1000;
    //  setEmail('1000');
  }

    const user = await  login(email);
    if (!user || user === 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb') {
      // alert('❗ User not found');
      setError('User not found');
      setLoading(false);
      return;
    }

    // const user = await TronMLMService.getUser(address);

    if (user.data.userId == email) {
      // ⏰ Inactivity Check
      const hasLower = user.pkg === 0 || user.level === 1 || user.level === 2 || user.level === 3;
      const currentTime = Math.floor(Date.now() / 1000); // Convert ms to seconds
      const inactivityThreshold = 2 * 24 * 60 * 60; // 90 days in seconds

      const isActive = hasLower ? (currentTime - user.updatedAt <= inactivityThreshold) : true;

      if (!isActive) {
        // alert('❗ User inactive for more than 90 days');
        setError('User inactive');
        setLoading(false);
        return;
      }

      localStorage.setItem('TokenAddress', user.data.walletAddress);
            localStorage.setItem('userId', user.data.userId);

      navigate('/');
    } else {
      // alert('❗ Invalid User ID');
      setError('Invalid User ID');
    }
  } catch (err) {
    console.error('Login error:', err);
    const message = (err?.message || '').toLowerCase();

    if (message.includes('no tronlink')) {
      // alert('❗ TronLink is not installed.');
      setError('TronLink not installed.');
    } else if (message.includes('rejected') || message.includes('wallet not connected')) {
      // alert('❗ Wallet not connected.');
      setError('Wallet not connected.');
    } else {
      // alert('❗ Something went wrong. Please try again.');
      setError('Something went wrong.');
    }
  } finally {
    setLoading(false);
  }
};


  const formVariants = {
    hidden: { opacity: 0, y: 50 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
    exit: { opacity: 0, y: -50, transition: { duration: 0.3 } },
  };

  const inputVariants = {
    hidden: { opacity: 0, x: -20 },
    visible: (i) => ({
      opacity: 1,
      x: 0,
      transition: { delay: i * 0.1, duration: 0.4, ease: "easeOut" },
    }),
  };

  const imageVariants = {
    hidden: { opacity: 0, x: 50 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.5, ease: "easeOut" } },
  };

  const spinnerVariants = {
    animate: {
      rotate: 360,
      transition: { repeat: Infinity, duration: 1, ease: "linear" },
    },
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row items-center justify-center p-0 sm:p-2 lg:p-0 bg-gradient-to-br from-gray-50 to-gray-200 overflow-hidden">

      {/* Left Image Section
      <motion.div
        variants={imageVariants}
        initial="hidden"
        animate="visible"
        className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-8 bg-teal-700 rounded-2xl lg:rounded-r-none"
      >
        <img src={loginImage} alt="Login Illustration" className="w-full max-w-xs sm:max-w-sm md:max-w-md" />
      </motion.div> */}

      {/* Right Form Section */}
      <motion.div
        variants={formVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        className=" flex  items-center justify-center m-0 p-4 sm:p-6 bg-white rounded-2xl shadow-xl"
      >
        <div className="w-full max-w-md space-y-6">
  {/* Logo and Welcome Text */}
<div className="flex flex-col items-center justify-center gap-2 mb-4">
  <img src={logo} alt="Logo" className="h-56 w-64 rounded-full object-cover" />
<h1 className="text-lg sm:text-lg font-semibold text-gray-700 text-center">
  Welcome to Tron Global Time 
</h1>

</div>



          {/* <h2 className="text-xl sm:text-xl font-semibold text-center text-gray-800">Login to Your Account</h2> */}

          <div className="space-y-4">
            <motion.div variants={inputVariants} custom={0}>
              <label className="block text-gray-700 text-xl font-semibold mb-2 text-left">User ID:</label>
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter User ID"
                className="w-full px-4 py-2 border border-gray-200 rounded-lg bg-gray-50 text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition duration-300"
                disabled={loading}
              />
            </motion.div>

            {error && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3 }}
                className="text-red-500 text-sm text-center"
              >
                {error}
              </motion.div>
            )}

            <motion.button
              whileHover={{ scale: loading ? 1 : 1.02 }}
              whileTap={{ scale: loading ? 1 : 0.98 }}
              onClick={handleLogin}
              disabled={loading}
              className={`w-full p-3 rounded-lg flex items-center justify-center font-medium transition duration-300 ${
                loading
                  ? "bg-blue-400 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-700 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              }`}
            >
              {loading ? (
                <motion.div
                  variants={spinnerVariants}
                  animate="animate"
                  className="w-6 h-6 border-4 border-t-transparent border-white rounded-full"
                />
              ) : (
                "Login"
              )}
            </motion.button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default LoginPage;
