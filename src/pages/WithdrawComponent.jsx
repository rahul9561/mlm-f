import React, { useState } from 'react';

const WithdrawComponent = () => {
  const [walletAddress, setWalletAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleWithdraw = async () => {
    if (!walletAddress || !amount) {
      alert("Please enter both wallet address and amount.");
      return;
    }

    setLoading(true);
    try {
      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1500));
      alert(`Withdrawal request sent to ${walletAddress} for ${amount} TRX`);
      setWalletAddress('');
      setAmount('');
      setMessage('');
    } catch (error) {
      throw error;
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
      <div className="bg-[#1a1a1a] rounded-xl shadow-lg p-6 w-full max-w-md space-y-6">
        <h2 className="text-2xl font-bold text-center text-blue-400">Withdraw TRX</h2>

        <div className="flex flex-col space-y-2">
          <label className="text-sm text-gray-300">Wallet Address</label>
          <input
            type="text"
            value={walletAddress}
            onChange={(e) => setWalletAddress(e.target.value)}
            className="bg-gray-800 text-white p-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-400"
            placeholder="Enter wallet address"
          />
        </div>

        <div className="flex flex-col space-y-2">
          <label className="text-sm text-gray-300">Amount (TRX)</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="bg-gray-800 text-white p-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-400"
            placeholder="Enter amount"
          />
        </div>

        <div className="flex flex-col space-y-2">
          <label className="text-sm text-gray-300">Optional Message</label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="bg-gray-800 text-white p-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-400"
            placeholder="Add a message (optional)"
          />
        </div>

        <button
          onClick={handleWithdraw}
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-md mt-4 font-semibold transition-all duration-200"
        >
          {loading ? 'Processing...' : 'Withdraw'}
        </button>
      </div>
    </div>
  );
};

export default WithdrawComponent;
