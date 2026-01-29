// import { getContract } from './contract';
import {TronWeb} from "tronweb";              // needed only for unit helpers
import appConfig from '../../config/appConfig';
import axios from "axios";
import dotenv from 'dotenv';
import { API } from "../../api/api";
const abi =appConfig.contract.abis.mlmABI ;
const contractAddress = appConfig.contract.addresses.contract_address;
const contractAddresstestnet = appConfig.contract.addresses.contract_address_testnet;
// const privateKeytestnet = import.meta.env.VITE_PRIVATE_KEY_TESTNET;

const privateKey = import.meta.env.VITE_PRIVATE_KEY;
const publicKey = import.meta.env.VITE_PUBLIC_KEY;
const fullHost = 'https://api.trongrid.io';
let contractInstance = null;

export const getContract = async () => {
  if (!window.tronWeb || !window.tronWeb.defaultAddress.base58) {
    throw new Error("TronLink not connected.");
  }

  if (!contractInstance) {
    contractInstance = await window.tronWeb.contract(
      appConfig.contract.abis.mlmABI,
      appConfig.contract.addresses.contract_address
    );
  }

  return contractInstance;
};

const tronWeb = new TronWeb({
  fullHost,
  privateKey
});

const owner_address = tronWeb.defaultAddress.base58
// ✅ Optional: Check if address is derived properly


/** Helper: TRX ⇄ Sun ------------------------------------------------------ */
const trxToSun  = (trx)  => TronWeb.toSun(trx);        // 1 TRX → 1 000 000 Sun
const sunToTrx  = (sun)  => TronWeb.fromSun(sun);      // 1 000 000 Sun → 1 TRX
const DECIMALS  = 6;

/** Main service class ------------------------------------------------------ */
export default class TronMLMService {
  /* ---------- Internal: fetch contract singleton ---------- */
  static async _c() {
    return await getContract();            // always the same instance
  }

  /* ---------- READ‑ONLY (view) calls ---------------------- */



  static async sunToTrx(sun) {
    return  TronWeb.fromSun(sun)
  }


  /* ---------- STATE‑CHANGING transactions ---------------- */
  static async getRegisterUser(sponsorAddr, userAddress, price) {
    try {
      const tronWeb = new TronWeb({
        fullHost:'https://nile.trongrid.io',
        privateKey,
      });
       const c = await tronWeb.contract(
          appConfig.contract.abis.mlmABI,
          appConfig.contract.addresses.contract_address_testnet
        );
      const callerAddr = tronWeb.address.fromPrivateKey(privateKey);
      const adminAddress = await c.owner().call({ from: callerAddr });
      console.log('adminAddress :>> ', adminAddress);

      const base58Address = tronWeb.address.fromHex(adminAddress);

      let amount = [2500000,Number(price)]; // Add admin base payout
      let address = [base58Address,sponsorAddr];


      const adminTronWeb = new TronWeb({ fullHost: 'https://nile.trongrid.io', privateKey });
      const adminContract = await adminTronWeb.contract(abi, contractAddresstestnet);

      const adminAddressHex = adminTronWeb.address.toHex(base58Address);
      const ENERGY_PRICE_SUN = 100;
      const BANDWIDTH_PRICE_SUN = 1000;
      const feeLimitSun = 20_000_000;
      const callValueSun = 0;
      const toHex = (addr) => adminTronWeb.address.toHex(addr);
      const functionSelector = 'batchPayout(address[],uint256[])';
      const parameter = [
        { type: 'address[]', value: address.map(toHex) },
        { type: 'uint256[]', value: amount.map(String) },
      ];
      for (let i = 0; i < address.length; i++) {
        const element = address[i];
        const details = await tronWeb.trx.getAccount(element);
        if (!details || !details.address) {
          const oneTrxInSun = tronWeb.toSun(.5); // 1 TRX = 1,000,000 SUN
          await adminTronWeb.trx.sendTransaction(
            element,   // jisko bhejna hai
            oneTrxInSun,
            privateKey
          );
        }
      }
      // Simulate constant call to check revert & correctness
      try {
        await adminTronWeb.transactionBuilder.triggerConstantContract(
          adminContract['address'],
          functionSelector,
          { callValue: callValueSun },
          parameter,
          base58Address
        );
      } catch (error) {
        console.log('error2222222222 :>> ', error);
      }
      // Estimate energy required
      const energyEst = await adminTronWeb.transactionBuilder.estimateEnergy(
        adminContract['address'],
        functionSelector,
        { feeLimit: feeLimitSun, callValue: callValueSun, shouldPollResponse: false },
        parameter,
        base58Address
      );
      const energyRequired = Number(energyEst.energy_required || 0);      
      // Build trigger transaction to measure bandwidth
      const triggerRes = await adminTronWeb.transactionBuilder.triggerSmartContract(
        adminContract['address'],
        functionSelector,
        { feeLimit: feeLimitSun, callValue: callValueSun },
        parameter,
        base58Address
      );
      if (!triggerRes.transaction) throw new Error('Failed to build transaction');
      const unsignedTx = triggerRes.transaction;

      // Sign to calculate signature size
      const signedTx = await adminTronWeb.trx.sign(unsignedTx);
      const rawHex = signedTx.raw_data_hex || unsignedTx.raw_data_hex || '';
      const rawBytes = rawHex.length / 2;
      const sigBytes = Array.isArray(signedTx.signature)
        ? signedTx.signature.reduce((a, s) => a + (s.length || 0), 0) / 2
        : 0;
      const envelopeOverhead = 50;
      const bandwidthBytes = Math.ceil(rawBytes + sigBytes + envelopeOverhead);
      // Get account resource limits & usage
      const res = await adminTronWeb.trx.getAccountResources(adminAddressHex);
      const acct = await adminTronWeb.trx.getAccount(adminAddressHex);
      const freeBandwidthLimit = Number(res?.freeNetLimit ?? 0);
      const stakedBandwidthLimit = Number(res?.NetLimit ?? 0);
      const energyLimit = Number(res?.EnergyLimit ?? 0);
      const freeBandwidthUsed = Number(acct?.free_net_usage ?? 0);
      const stakedBandwidthUsed = Number(acct?.net_usage ?? 0);
      const energyUsage = Number(acct?.energy_usage ?? 0);
      const availBandwidth =
        Math.max(stakedBandwidthLimit - stakedBandwidthUsed, 0) +
        Math.max(freeBandwidthLimit - freeBandwidthUsed, 0);
      const availEnergy = Math.max(energyLimit - energyUsage, 0);
      // Calculate deficit
      const energyDeficit = Math.max(energyRequired - availEnergy, 0);
      const bandwidthDeficit = Math.max(bandwidthBytes - availBandwidth, 0);
      // Calculate burn in SUN
      const energyBurnSun = energyDeficit * ENERGY_PRICE_SUN;
      const bandwidthBurnSun = bandwidthDeficit * BANDWIDTH_PRICE_SUN;
      const totalBurnSun = energyBurnSun + bandwidthBurnSun;
      const cappedBurnSun = Math.min(totalBurnSun, feeLimitSun);
      // Calculate fee in TRX (1 TRX = 1,000,000 SUN)
      // const adminFeeTRX = tronWeb.fromSun(cappedBurnSun);
      return {
        amount: Number(price),
        distributionFee: Number(cappedBurnSun)+ Number(250000),
        totalFee: Number(price) + Number(cappedBurnSun)+ Number(250000),
      };
    } catch (e) {
      console.error('Error estimating upgrade fee:', e);
      throw e;
    }
  }
  // static async getRegisterUser(sponsorAddr, userAddress, price) {
  //   try {
  //     const c = await this._c();
  //     const adminAddress = await c.owner().call();
  //     const base58Address = tronWeb.address.fromHex(adminAddress);
  //     let amount = [2500000,Number(price)]; // Add admin base payout
  //     let address = [base58Address,sponsorAddr];


  //     const adminTronWeb = new TronWeb({ fullHost: `https://late-attentive-water.tron-mainnet.quiknode.pro/2d2a3864814f2b598ace62d9dff5eac6291c0baa/`, privateKey });
  //     const adminContract = await adminTronWeb.contract(abi, contractAddress);
  //     const adminAddressHex = adminTronWeb.address.toHex(base58Address);
  //     const ENERGY_PRICE_SUN = 100;
  //     const BANDWIDTH_PRICE_SUN = 1000;
  //     const feeLimitSun = 20_000_000;
  //     const callValueSun = 0;
  //     const toHex = (addr) => adminTronWeb.address.toHex(addr);
  //     const functionSelector = 'batchPayout(address[],uint256[])';
  //     const parameter = [
  //       { type: 'address[]', value: address.map(toHex) },
  //       { type: 'uint256[]', value: amount.map(String) },
  //     ];
  //     const contractHex = adminTronWeb.address.toHex(contractAddress);

  //     // Simulate constant call to check revert & correctness
  //     try {
  //       await adminTronWeb.transactionBuilder.triggerConstantContract(
  //           contractHex,
  //           functionSelector,
  //           { feeLimit: feeLimitSun, callValue: callValueSun, shouldPollResponse: false },
  //           parameter,
  //           adminTronWeb.address.toHex(base58Address)
  //       );
  //     } catch (error) {
  //       console.log('error  11111111111111111111:>> ', error);
  //     }
  //     // Estimate energy required
  //     const energyEst = await adminTronWeb.transactionBuilder.estimateEnergy(
  //         contractHex,
  //         functionSelector,
  //         { feeLimit: feeLimitSun, callValue: callValueSun, shouldPollResponse: false },
  //         parameter,
  //         adminTronWeb.address.toHex(base58Address)
  //       );
  //     const energyRequired = Number(energyEst.energy_required || 0);

  //     // Build trigger transaction to measure bandwidth
  //     const triggerRes = await adminTronWeb.transactionBuilder.triggerSmartContract(
  //       contractHex,
  //       functionSelector,
  //       { feeLimit: feeLimitSun, callValue: callValueSun },
  //       parameter,
  //       adminTronWeb.address.toHex(base58Address)
  //     );
  //     if (!triggerRes.transaction) throw new Error('Failed to build transaction');
  //     const unsignedTx = triggerRes.transaction;

  //     // Sign to calculate signature size
  //     const signedTx = await adminTronWeb.trx.sign(unsignedTx);
  //     const rawHex = signedTx.raw_data_hex || unsignedTx.raw_data_hex || '';
  //     const rawBytes = rawHex.length / 2;
  //     const sigBytes = Array.isArray(signedTx.signature)
  //     ? signedTx.signature.reduce((a, s) => a + (s.length || 0), 0) / 2
  //     : 0;
  //     const envelopeOverhead = 50;
  //     const bandwidthBytes = Math.ceil(rawBytes + sigBytes + envelopeOverhead);

  //     // Get account resource limits & usage
  //     const res = await adminTronWeb.trx.getAccountResources(adminAddressHex);
  //     const acct = await adminTronWeb.trx.getAccount(base58Address);
  //     const freeBandwidthLimit = Number(res?.freeNetLimit ?? 0);
  //     const stakedBandwidthLimit = Number(res?.NetLimit ?? 0);
  //     const energyLimit = Number(res?.EnergyLimit ?? 0);
  //     const freeBandwidthUsed = Number(acct?.free_net_usage ?? 0);
  //     const stakedBandwidthUsed = Number(acct?.net_usage ?? 0);
  //     const energyUsage = Number(acct?.energy_usage ?? 0);
  //     const availBandwidth =
  //       Math.max(stakedBandwidthLimit - stakedBandwidthUsed, 0) +
  //       Math.max(freeBandwidthLimit - freeBandwidthUsed, 0);
  //     const availEnergy = Math.max(energyLimit - energyUsage, 0);
  //     // Calculate deficit
  //     const energyDeficit = Math.max(energyRequired - availEnergy, 0);
  //     const bandwidthDeficit = Math.max(bandwidthBytes - availBandwidth, 0);
  //     // Calculate burn in SUN
  //     const energyBurnSun = energyDeficit * ENERGY_PRICE_SUN;
  //     const bandwidthBurnSun = bandwidthDeficit * BANDWIDTH_PRICE_SUN;
  //     const totalBurnSun = energyBurnSun + bandwidthBurnSun;
  //     const cappedBurnSun = Math.min(totalBurnSun, feeLimitSun);
  //     console.log('cappedBurnSun :>> ', cappedBurnSun);
  //     // Calculate fee in TRX (1 TRX = 1,000,000 SUN)
  //     // const adminFeeTRX = tronWeb.fromSun(cappedBurnSun);
  //     // console.log('cappedBurnSun :>> ', cappedBurnSun);
  //     return {
  //       amount: Number(price),
  //       distributionFee: Number(cappedBurnSun),
  //       totalFee: Number(price) + Number(cappedBurnSun),
  //     };
  //   } catch (e) {
  //     console.error('Error estimating upgrade fee:', e);
  //     throw e;
  //   }
  // }
  /**
   * Register under a sponsor. `sponsorAddr` must already be registered.
   * Automatically pulls level‑1 fee from the contract storage.
   */
  static async registerUser(sponsorAddr, userAddress, price) {
    const c = await this._c();
    const balanceInSun = await tronWeb.trx.getBalance(userAddress);
    let AdminFeeData= await this.getRegisterUser(sponsorAddr, userAddress, price)
    const adminFee = Number(AdminFeeData.distributionFee);
    // console.log('adminFee :>> ', adminFee);
    if ( (Number(price) + Number(adminFee)) > Number(balanceInSun) ) {
      throw new Error("❌ Not enough balance.");
    }
    const response = await axios.get(`${API}/getUserByWallet?walletAddress=${userAddress}`);
    if(response.data.data.length != 0){
      throw new Error("User already exist.");
    }

    const adminAddress = await c.owner().call();
    const base58Address = tronWeb.address.fromHex(adminAddress);
    const adminBalanceInSun = await tronWeb.trx.getBalance(adminAddress);
    if (Number(adminBalanceInSun) < Number(20000000)) {
      throw new Error("❗ Contact admin: Contract funding too low.");
    }
    try {
      const tx = await c.deposit().send({
        callValue: (Number(price) + Number(adminFee)), // price must be in SUN
        shouldPollResponse: false
      });
      const response = await axios.post(`${API}/register`, {
        sponsorAddr,
        userAddress,
        price: String(price), // send as string to match backend format
      });
      let data = response.data.data.incomeRecord;
      let amount = [];
      let address = [];
      amount.push(adminFee);
      address.push(base58Address);
      for (let i = 0; i < data.length; i++) {
        const element = data[i];
        amount.push(element.amount);
        address.push(element.recipient);
      }
      // ✅ Create a **fresh TronWeb instance with admin's private key**
      const adminTronWeb = new TronWeb({
        fullHost,
        privateKey
      });
      // ✅ Use adminTronWeb to get contract instance for signing
      const adminContract = await adminTronWeb.contract(abi, contractAddress);
      await adminContract.batchPayout(address, amount).send({
        shouldPollResponse: false,
        feeLimit: 20_000_000
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  static async getUpgradeUser(payload) {
    try {
       const tronWeb = new TronWeb({
        fullHost:'https://nile.trongrid.io',
        privateKey,
      });
      const c = await tronWeb.contract(
        appConfig.contract.abis.mlmABI,
        appConfig.contract.addresses.contract_address_testnet
      );

      // Preview upgrade API call
      const response = await axios.put(`${API}/previewUpgrade`, {
        targetLevel: payload.targetLevel,
        targetPackage: payload.targetPackage,
        walletAddress: payload.walletAddress,
        msgValue: parseInt(payload.msgValue),
      });

      let data = response.data.data.incomeLogs;

      // Merge payouts by recipient
      const merged = Object.values(
        data.reduce((acc, item) => {
          const receiver = item.recipient.toLowerCase();
          if (!acc[receiver]) {
            acc[receiver] = { ...item };
          } else {
            acc[receiver].amount = (
              Number(acc[receiver].amount) + Number(item.amount)
            ).toFixed(0);
          }
          return acc;
        }, {})
      );

      const adminAddress = await c.owner().call();
      const base58Address = tronWeb.address.fromHex(adminAddress);

      let amount = [2500000]; // Add admin base payout
      let address = [base58Address];

      for (const element of merged) {
        amount.push(parseInt(element.amount));
        address.push(element.recipient);
      }

      const adminTronWeb = new TronWeb({ fullHost: 'https://nile.trongrid.io', privateKey });
      const adminContract = await adminTronWeb.contract(abi, contractAddresstestnet);
      const adminAddressHex = adminTronWeb.address.toHex(base58Address);
      const ENERGY_PRICE_SUN = 100;
      const BANDWIDTH_PRICE_SUN = 1000;
      const feeLimitSun = 20_000_000;
      const callValueSun = 0;
      const toHex = (addr) => adminTronWeb.address.toHex(addr);
      const functionSelector = 'batchPayout(address[],uint256[])';
      const parameter = [
        { type: 'address[]', value: address.map(toHex) },
        { type: 'uint256[]', value: amount.map(String) },
      ];
      const contractHex = adminTronWeb.address.toHex(contractAddresstestnet);
      for (let i = 0; i < address.length; i++) {
        const element = address[i];
        const details = await tronWeb.trx.getAccount(element);
        if (!details || !details.address) {
          const oneTrxInSun = tronWeb.toSun(.5); // 1 TRX = 1,000,000 SUN
          await adminTronWeb.trx.sendTransaction(
            element,   // jisko bhejna hai
            oneTrxInSun,
            privateKey
          );
        }
      }
      // Simulate constant call to check revert & correctness
      try {
        await adminTronWeb.transactionBuilder.triggerConstantContract(
          contractHex,
          functionSelector,
          { feeLimit: feeLimitSun, callValue: callValueSun, shouldPollResponse: false },
          parameter,
          adminTronWeb.address.toHex(base58Address)
        );
        
      } catch (error) {
        console.log('error  11111111111111111111:>> ', error);
      }
      // Estimate energy required
      const energyEst = await adminTronWeb.transactionBuilder.estimateEnergy(
        contractHex,
        functionSelector,
        { feeLimit: feeLimitSun, callValue: callValueSun, shouldPollResponse: false },
        parameter,
        adminTronWeb.address.toHex(base58Address)
      );
      const energyRequired = Number(energyEst.energy_required || 0);

      // Build trigger transaction to measure bandwidth
      const triggerRes = await adminTronWeb.transactionBuilder.triggerSmartContract(
        contractHex,
        functionSelector,
        { feeLimit: feeLimitSun, callValue: callValueSun },
        parameter,
        adminTronWeb.address.toHex(base58Address)
      );
      if (!triggerRes.transaction) throw new Error('Failed to build transaction');
      const unsignedTx = triggerRes.transaction;

      // Sign to calculate signature size
      const signedTx = await adminTronWeb.trx.sign(unsignedTx);
      const rawHex = signedTx.raw_data_hex || unsignedTx.raw_data_hex || '';
      const rawBytes = rawHex.length / 2;
      const sigBytes = Array.isArray(signedTx.signature)
        ? signedTx.signature.reduce((a, s) => a + (s.length || 0), 0) / 2
        : 0;
      const envelopeOverhead = 50;
      const bandwidthBytes = Math.ceil(rawBytes + sigBytes + envelopeOverhead);
      // Get account resource limits & usage
      const res = await adminTronWeb.trx.getAccountResources(adminAddressHex);
      const acct = await adminTronWeb.trx.getAccount(base58Address);
      const freeBandwidthLimit = Number(res?.freeNetLimit ?? 0);
      const stakedBandwidthLimit = Number(res?.NetLimit ?? 0);
      const energyLimit = Number(res?.EnergyLimit ?? 0);
      const freeBandwidthUsed = Number(acct?.free_net_usage ?? 0);
      const stakedBandwidthUsed = Number(acct?.net_usage ?? 0);
      const energyUsage = Number(acct?.energy_usage ?? 0);
      const availBandwidth =
        Math.max(stakedBandwidthLimit - stakedBandwidthUsed, 0) +
        Math.max(freeBandwidthLimit - freeBandwidthUsed, 0);
      const availEnergy = Math.max(energyLimit - energyUsage, 0);
      // Calculate deficit
      const energyDeficit = Math.max(energyRequired - availEnergy, 0);
      const bandwidthDeficit = Math.max(bandwidthBytes - availBandwidth, 0);
      // Calculate burn in SUN
      const energyBurnSun = energyDeficit * ENERGY_PRICE_SUN;
      const bandwidthBurnSun = bandwidthDeficit * BANDWIDTH_PRICE_SUN;
      const totalBurnSun = energyBurnSun + bandwidthBurnSun;
      const cappedBurnSun = Math.min(totalBurnSun, feeLimitSun);
      // Calculate fee in TRX (1 TRX = 1,000,000 SUN)
      // const adminFeeTRX = tronWeb.fromSun(cappedBurnSun);
      return {
        amount: Number(payload.msgValue),
        distributionFee: Number(cappedBurnSun)+ Number(250000),
        totalFee: Number(payload.msgValue) + Number(cappedBurnSun)+ Number(250000),
      };
    } catch (e) {
      console.error('Error estimating upgrade fee:', e);
      throw e;
    }
  }

  // static async getUpgradeUser(payload) {
  //   try {
  //     const c = await this._c();

  //     // Preview upgrade API call
  //     const response = await axios.put(`${API}/previewUpgrade`, {
  //       targetLevel: payload.targetLevel,
  //       targetPackage: payload.targetPackage,
  //       walletAddress: payload.walletAddress,
  //       msgValue: parseInt(payload.msgValue),
  //     });

  //     let data = response.data.data.incomeLogs;

  //     // Merge payouts by recipient
  //     const merged = Object.values(
  //       data.reduce((acc, item) => {
  //         const receiver = item.recipient.toLowerCase();
  //         if (!acc[receiver]) {
  //           acc[receiver] = { ...item };
  //         } else {
  //           acc[receiver].amount = (
  //             Number(acc[receiver].amount) + Number(item.amount)
  //           ).toFixed(0);
  //         }
  //         return acc;
  //       }, {})
  //     );

  //     const adminAddress = await c.owner().call();
  //     const base58Address = tronWeb.address.fromHex(adminAddress);

  //     let amount = [2500000]; // Add admin base payout
  //     let address = [base58Address];

  //     for (const element of merged) {
  //       amount.push(parseInt(element.amount));
  //       address.push(element.recipient);
  //     }

  //     const adminTronWeb = new TronWeb({ fullHost: `https://late-attentive-water.tron-mainnet.quiknode.pro/2d2a3864814f2b598ace62d9dff5eac6291c0baa/`, privateKey });
  //     const adminContract = await adminTronWeb.contract(abi, contractAddress);
  //     const adminAddressHex = adminTronWeb.address.toHex(base58Address);
  //     const ENERGY_PRICE_SUN = 100;
  //     const BANDWIDTH_PRICE_SUN = 1000;
  //     const feeLimitSun = 20_000_000;
  //     const callValueSun = 0;
  //     const toHex = (addr) => adminTronWeb.address.toHex(addr);
  //     const functionSelector = 'batchPayout(address[],uint256[])';
  //     const parameter = [
  //       { type: 'address[]', value: address.map(toHex) },
  //       { type: 'uint256[]', value: amount.map(String) },
  //     ];
  //     const contractHex = adminTronWeb.address.toHex(contractAddress);

  //     // Simulate constant call to check revert & correctness
  //     try {
  //       await adminTronWeb.transactionBuilder.triggerConstantContract(
  //         contractHex,
  //         functionSelector,
  //         { feeLimit: feeLimitSun, callValue: callValueSun, shouldPollResponse: false },
  //         parameter,
  //         adminTronWeb.address.toHex(base58Address)
  //       );
        
  //     } catch (error) {
  //       console.log('error  11111111111111111111:>> ', error);
  //     }
  //     // Estimate energy required
  //     const energyEst = await adminTronWeb.transactionBuilder.estimateEnergy(
  //       contractHex,
  //       functionSelector,
  //       { feeLimit: feeLimitSun, callValue: callValueSun, shouldPollResponse: false },
  //       parameter,
  //       adminTronWeb.address.toHex(base58Address)
  //     );
  //     const energyRequired = Number(energyEst.energy_required || 0);

  //     // Build trigger transaction to measure bandwidth
  //     const triggerRes = await adminTronWeb.transactionBuilder.triggerSmartContract(
  //       contractHex,
  //       functionSelector,
  //       { feeLimit: feeLimitSun, callValue: callValueSun },
  //       parameter,
  //       adminTronWeb.address.toHex(base58Address)
  //     );
  //     if (!triggerRes.transaction) throw new Error('Failed to build transaction');
  //     const unsignedTx = triggerRes.transaction;

  //     // Sign to calculate signature size
  //     const signedTx = await adminTronWeb.trx.sign(unsignedTx);
  //     const rawHex = signedTx.raw_data_hex || unsignedTx.raw_data_hex || '';
  //     const rawBytes = rawHex.length / 2;
  //     const sigBytes = Array.isArray(signedTx.signature)
  //       ? signedTx.signature.reduce((a, s) => a + (s.length || 0), 0) / 2
  //       : 0;
  //     const envelopeOverhead = 50;
  //     const bandwidthBytes = Math.ceil(rawBytes + sigBytes + envelopeOverhead);
  //     // Get account resource limits & usage
  //     const res = await adminTronWeb.trx.getAccountResources(adminAddressHex);
  //     const acct = await adminTronWeb.trx.getAccount(base58Address);
  //     const freeBandwidthLimit = Number(res?.freeNetLimit ?? 0);
  //     const stakedBandwidthLimit = Number(res?.NetLimit ?? 0);
  //     const energyLimit = Number(res?.EnergyLimit ?? 0);
  //     const freeBandwidthUsed = Number(acct?.free_net_usage ?? 0);
  //     const stakedBandwidthUsed = Number(acct?.net_usage ?? 0);
  //     const energyUsage = Number(acct?.energy_usage ?? 0);
  //     const availBandwidth =
  //       Math.max(stakedBandwidthLimit - stakedBandwidthUsed, 0) +
  //       Math.max(freeBandwidthLimit - freeBandwidthUsed, 0);
  //     const availEnergy = Math.max(energyLimit - energyUsage, 0);
  //     // Calculate deficit
  //     const energyDeficit = Math.max(energyRequired - availEnergy, 0);
  //     const bandwidthDeficit = Math.max(bandwidthBytes - availBandwidth, 0);
  //     // Calculate burn in SUN
  //     const energyBurnSun = energyDeficit * ENERGY_PRICE_SUN;
  //     const bandwidthBurnSun = bandwidthDeficit * BANDWIDTH_PRICE_SUN;
  //     const totalBurnSun = energyBurnSun + bandwidthBurnSun;
  //     const cappedBurnSun = Math.min(totalBurnSun, feeLimitSun);
  //     // Calculate fee in TRX (1 TRX = 1,000,000 SUN)
  //     // const adminFeeTRX = tronWeb.fromSun(cappedBurnSun);
  //     return {
  //       amount: Number(payload.msgValue),
  //       distributionFee: Number(cappedBurnSun),
  //       totalFee: Number(payload.msgValue) + Number(cappedBurnSun),
  //     };
  //   } catch (e) {
  //     console.error('Error estimating upgrade fee:', e);
  //     throw e;
  //   }
  // }

  /**
   * Upgrade **level** – pass (targetLevel, 0)  
   * Upgrade **package** – pass (0, targetPackageEnum)
   */
  static async upgradeUser(payload) {

    const c = await this._c();
    const balanceInSun = await tronWeb.trx.getBalance(payload.walletAddress);
    let adminFee = 0; // 2.35 TRX fee coverage

    if (true) {
      const response = await axios.put(`${API}/previewUpgrade`, {
        targetLevel: payload.targetLevel,
        targetPackage: payload.targetPackage,
        walletAddress: payload.walletAddress,
        msgValue: parseInt(payload.msgValue),
      });
      let data = response.data.data.incomeLogs;
      // Merge same receiver address
      const merged = Object.values(
        data.reduce((acc, item) => {
          const receiver = item.recipient; // lowercase to avoid case mismatch
          if (!acc[receiver]) {
            acc[receiver] = { ...item }; // clone first entry
          } else {
            acc[receiver].amount = ((Number(acc[receiver].amount) + Number(item.amount)).toFixed(2)).toString(); // sum the amount
          }
          return acc;
        }, {})
      );
      let AdminFeeData= await this.getUpgradeUser(payload)
      adminFee = Number(AdminFeeData.distributionFee);
    }
    if ( (Number(payload.msgValue)+ Number(adminFee)) > Number(balanceInSun) ) {
      throw new Error("❌ Not enough balance.");
    }

    const response = await axios.get(`${API}/getUserByWallet?walletAddress=${payload.walletAddress}`);
    if(response.data.data.length == 0){
      throw new Error("User not exist.");
    }

    const adminAddress = await c.owner().call();
    const base58Address = tronWeb.address.fromHex(adminAddress);
    const adminBalanceInSun = await tronWeb.trx.getBalance(adminAddress);
    if (Number(adminBalanceInSun) < Number(20000000)) {
      throw new Error("❗ Contact admin: Contract funding too low.");
    }
    try {
      const tx = await c.deposit().send({
        callValue: (Number(payload.msgValue)+ Number(adminFee)), 
        shouldPollResponse: false
      });
      const response = await axios.put(`${API}/upgrade`, {
        targetLevel: payload.targetLevel,
        targetPackage: payload.targetPackage,
        walletAddress: payload.walletAddress,
        msgValue: parseInt(payload.msgValue),
      });
      let data = response.data.data.incomeLogs;
      const merged = Object.values(
        data.reduce((acc, item) => {
          const receiver = item.recipient; // lowercase to avoid case mismatch
          if (!acc[receiver]) {
            acc[receiver] = { ...item }; // clone first entry
          } else {
            acc[receiver].amount = ((Number(acc[receiver].amount) + Number(item.amount)).toFixed(2)).toString(); // sum the amount
          }
          return acc;
        }, {})
      );
      let amount = [];
      let address = [];
      amount.push(adminFee);
      address.push(base58Address)
      for (let i = 0; i < merged.length; i++) {
        const element = merged[i];
        amount.push(parseInt(element.amount));
        address.push(element.recipient);
      }
      // ✅ Create a **fresh TronWeb instance with admin's private key**
      const adminTronWeb = new TronWeb({
        fullHost,
        privateKey
      });
      // ✅ Use adminTronWeb to get contract instance for signing
      const adminContract = await adminTronWeb.contract(abi, contractAddress);
      await adminContract.batchPayout(address, amount).send({
        shouldPollResponse: false,
        feeLimit: 50_000_000
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  }



  /* ---------- Utility ---------------------------------------------------- */

  /** Convert TRX value to Sun for UI convenience */
  static toSun(trxAmount) { return trxToSun(trxAmount); }

  /** Convert Sun value to human‑readable TRX */
  static fromSun(sunAmount) { return sunToTrx(sunAmount); }

  static async usdtFromSun(value) {
    if (!value) return '0';
    return (Number(value) / 1e8).toString();
  }
}

