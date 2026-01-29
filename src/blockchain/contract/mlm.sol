// SPDX-License-Identifier: GPL-3.0
pragma solidity ^0.8.6;

abstract contract Context {
    function _msgSender() internal view virtual returns (address) {
        return msg.sender;
    }

    function _msgData() internal view virtual returns (bytes calldata) {
        return msg.data;
    }

    function _contextSuffixLength() internal view virtual returns (uint256) {
        return 0;
    }
}

abstract contract Ownable is Context {
    address private _owner;

    error OwnableUnauthorizedAccount(address account);

    error OwnableInvalidOwner(address owner);

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    constructor(address initialOwner) {
        if (initialOwner == address(0)) {
            revert OwnableInvalidOwner(address(0));
        }
        _transferOwnership(initialOwner);
    }

 
    modifier onlyOwner() {
        _checkOwner();
        _;
    }

    function owner() public view virtual returns (address) {
        return _owner;
    }


    function _checkOwner() internal view virtual {
        if (owner() != _msgSender()) {
            revert OwnableUnauthorizedAccount(_msgSender());
        }
    }

   
    function renounceOwnership() public virtual onlyOwner {
        _transferOwnership(address(0));
    }

   
    function transferOwnership(address newOwner) public virtual onlyOwner {
        if (newOwner == address(0)) {
            revert OwnableInvalidOwner(address(0));
        }
        _transferOwnership(newOwner);
    }

   
    function _transferOwnership(address newOwner) internal virtual {
        address oldOwner = _owner;
        _owner = newOwner;
        emit OwnershipTransferred(oldOwner, newOwner);
    }
}


contract BatchPayoutContract is Ownable {

    constructor(address owner_) Ownable(owner_){
    }

    receive() external payable {} // Accept native token (TRX equivalent on Tron)


    // 🟢 Anyone can send funds to contract
    function deposit() external payable {
        require(msg.value > 0, "Send some TRX");
    }

    // 🟢 Admin withdraws specific amount
    function withdraw(uint256 amount) external onlyOwner {
        uint256 bal = address(this).balance;
        require(bal >= amount, "Low balance");
        payable(owner()).transfer(amount);
    }
    // 🟢 Batch transfer from contract to multiple addresses
    function batchPayout(address[] calldata recipients, uint256[] calldata amounts) external onlyOwner {
        uint256 len = recipients.length;
        require(len == amounts.length, "Length mismatch");
    
        uint256 total;
        for (uint256 i = 0; i < len; i++) {
            total += amounts[i];
        }
    
        require(address(this).balance >= total, "Insufficient total balance");
    
        for (uint256 i = 0; i < len; i++) {
            (bool sent, ) = payable(recipients[i]).call{value: amounts[i]}("");
            require(sent, "Transfer failed");
        }
    }

    // 🔍 Helper: View contract balance
    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }
}