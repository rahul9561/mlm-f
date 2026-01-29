import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const RedirectOnReferral = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ref = params.get('ref');

    // 🔑 Only navigate if current path is not already /register
    if (ref && !location.pathname.includes('/register')) {
      navigate(`/register?ref=${ref}`, { replace: true });
    }
  }, [location.search, location.pathname, navigate]);  // ✅ Proper dependencies

  return null;
};

export default RedirectOnReferral;
