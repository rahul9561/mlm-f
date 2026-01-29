import { useNavigate } from "react-router-dom";



function Button() {
    const navigate=useNavigate();

    return (
        <button onClick={() => navigate('/withdraw')}>
            Withdraw
        </button>
    );
}

export default Button;
