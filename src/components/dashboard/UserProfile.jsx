import React from 'react';

const UserProfile = ({ userData }) => {
  return (
    <div className="w-full max-w-md text-center mx-auto p-4 sm:p-6 bg-[#146c7b] rounded-lg shadow-lg text-white">
      <h2 className="text-xl sm:text-2xl font-bold mb-1">
        Hello, <span className="text-[#00FFD1]"></span>
      </h2>
      
      <p className="text-sm text-gray-200 mb-1">
        ID: <span className="text-white font-medium">{userData.id || '—'}</span>
      </p>
      
      <p className="text-sm text-gray-200 mb-1 break-all">
        Address: <span className="text-white font-medium">
          {userData.address ? `${userData.address.slice(0, 4)}...${userData.address.slice(-4)}` : '—'}
        </span>
      </p>
      
      <p className="text-xs text-gray-200 italic mt-2">
        It’s good to see you again!
      </p>
    </div>
  );
};

export default UserProfile;
