import React, { useEffect } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import Header from "./Header";
import { initContract } from "../../blockchain/api/contract";

const Layout = () => {

  const navigate=useNavigate()


  return (
    <>
      <Header />
      <div className="main-content py-6 mt-24 min-h-screen text-white">
        <Outlet />
      </div>
    </>
  );
};

export default Layout;