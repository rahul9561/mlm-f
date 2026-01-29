import { TronWeb } from "tronweb";
import { Buffer } from "buffer";
window.Buffer = Buffer;
import appConfig from "../../config/appConfig";
let contractInstance = null;
import axios from "axios";

const tronWeb = new TronWeb({
  fullHost: 'https://api.trongrid.io',
  headers: {
    "TRON-PRO-API-KEY": "cbc24174-27e8-49a4-b572-c88ff92878a9"
  }
});

const abi = appConfig.contract.abis.mlmABI;
const contractAddress = appConfig.contract.addresses.contract_address;

export async function initContract() {
  const tronWeb = await connectTronWeb();
  return tronWeb;
}

export async function getContract() {
  if (contractInstance) return contractInstance;
  contractInstance = tronWeb.contract(abi, contractAddress);
  return contractInstance;
}

async function connectTronWeb() {
  if (window.tronWeb && window.tronWeb.ready) {
    const tronWeb =await window.tronWeb;
    return tronWeb;
  } else {
    alert("TronLink not detected. Please open this in TronLink Discover tab.");
  }
}

export async function getReferralPayments(userAddress, page, limit) {
    let fingerprint = null;
    let allEvents = [];

    while (true) {
      const params = { limit: 200 };
      if (fingerprint) params.fingerprint = fingerprint;

      const res = await axios.get(`https://api.trongrid.io/v1/contracts/${contractAddress}/events?event_name=paid`, {
        headers: {
          'accept': 'application/json',
          'TRON-PRO-API-KEY': "05335e0b-3400-41f7-9c7b-2258526d0bbe"
        },
        params
      });

      const events = res.data.data;
      allEvents.push(...events);

      if (!res.data.meta?.fingerprint) break; // no more pages
      fingerprint = res.data.meta.fingerprint;
    }
  const referralPayments = allEvents
    .filter(
      (e) =>
        tronWeb.address.fromHex(e.result.to) === userAddress &&
        e.result.kind === "0"
    )
    .map((e) => ({
      from: tronWeb.address.fromHex(e.result.from),
      to: tronWeb.address.fromHex(e.result.to),
      amountInTRX: tronWeb.fromSun(e.result.amount),
      kind: e.result.kind,
      txHash: e.transaction_id,
      blockNumber: e.block_number,
      block_timestamp: e.block_timestamp,
    }));
   // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginated = referralPayments.slice(startIndex, endIndex);

   return {
    total: referralPayments.length,
    page,
    limit,
    data: paginated,
  };
}

export async function getSponserPayments(userAddress, page, limit) {
    let fingerprint = null;
    let allEvents = [];

    while (true) {
      const params = { limit: 200 };
      if (fingerprint) params.fingerprint = fingerprint;

      const res = await axios.get(`https://api.trongrid.io/v1/contracts/${contractAddress}/events?event_name=paid`, {
        headers: {
          'accept': 'application/json',
          'TRON-PRO-API-KEY': "05335e0b-3400-41f7-9c7b-2258526d0bbe"
        },
        params
      });

      const events = res.data.data;
      allEvents.push(...events);

      if (!res.data.meta?.fingerprint) break; // no more pages
      fingerprint = res.data.meta.fingerprint;
    }
  const referralPayments = allEvents
    .filter(
      (e) =>
        tronWeb.address.fromHex(e.result.to) === userAddress &&
        Number(e.result.kind) === 1
    )
    .map((e) => ({
      from: tronWeb.address.fromHex(e.result.from),
      to: tronWeb.address.fromHex(e.result.to),
      amountInTRX: tronWeb.fromSun(e.result.amount),
      kind: e.result.kind,
      txHash: e.transaction_id,
      blockNumber: e.block_number,
      block_timestamp: e.block_timestamp,
    }));
   // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginated = referralPayments.slice(startIndex, endIndex);

   return {
    total: referralPayments.length,
    page,
    limit,
    data: paginated,
  };
}

export async function getPlacementPayments(userAddress, page, limit) {
    let fingerprint = null;
    let allEvents = [];

    while (true) {
      const params = { limit: 200 };
      if (fingerprint) params.fingerprint = fingerprint;

      const res = await axios.get(`https://api.trongrid.io/v1/contracts/${contractAddress}/events?event_name=paid`, {
        headers: {
          'accept': 'application/json',
          'TRON-PRO-API-KEY': "05335e0b-3400-41f7-9c7b-2258526d0bbe"
        },
        params
      });

      const events = res.data.data;
      allEvents.push(...events);

      if (!res.data.meta?.fingerprint) break; // no more pages
      fingerprint = res.data.meta.fingerprint;
    }
  const referralPayments = allEvents
    .filter(
      (e) => 
        tronWeb.address.fromHex(e.result.to) === userAddress && e.result.kind === "2"

    
    )
    .map((e) => ({
      from: tronWeb.address.fromHex(e.result.from),
      to: tronWeb.address.fromHex(e.result.to),
      amountInTRX: tronWeb.fromSun(e.result.amount),
      kind: e.result.kind,
      txHash: e.transaction_id,
      blockNumber: e.block_number,
      block_timestamp: e.block_timestamp,
    }));
   // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginated = referralPayments.slice(startIndex, endIndex);

   return {
    total: referralPayments.length,
    page,
    limit,
    data: paginated,
  };
}

export async function getCommunityPayments(userAddress, page, limit) {
   let fingerprint = null;
    let allEvents = [];

    while (true) {
      const params = { limit: 200 };
      if (fingerprint) params.fingerprint = fingerprint;

      const res = await axios.get(`https://api.trongrid.io/v1/contracts/${contractAddress}/events?event_name=paid`, {
        headers: {
          'accept': 'application/json',
          'TRON-PRO-API-KEY': "05335e0b-3400-41f7-9c7b-2258526d0bbe"
        },
        params
      });

      const events = res.data.data;
      allEvents.push(...events);

      if (!res.data.meta?.fingerprint) break; // no more pages
      fingerprint = res.data.meta.fingerprint;
    }
  const referralPayments = allEvents
    .filter(
      (e) =>
        tronWeb.address.fromHex(e.result.to) === userAddress &&
        e.result.kind === "3"
    )
    .map((e) => ({
      from: tronWeb.address.fromHex(e.result.from),
      to: tronWeb.address.fromHex(e.result.to),
      amountInTRX: tronWeb.fromSun(e.result.amount),
      kind: e.result.kind,
      txHash: e.transaction_id,
      blockNumber: e.block_number,
      block_timestamp: e.block_timestamp,
    }));
   // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginated = referralPayments.slice(startIndex, endIndex);

   return {
    total: referralPayments.length,
    page,
    limit,
    data: paginated,
  };
}

export async function getGlobalReferralPayments(userAddress, page, limit) {
    let fingerprint = null;
    let allEvents = [];

    while (true) {
      const params = { limit: 200 };
      if (fingerprint) params.fingerprint = fingerprint;

      const res = await axios.get(`https://api.trongrid.io/v1/contracts/${contractAddress}/events?event_name=paid`, {
        headers: {
          'accept': 'application/json',
          'TRON-PRO-API-KEY': "05335e0b-3400-41f7-9c7b-2258526d0bbe"
        },
        params
      });

      const events = res.data.data;
      allEvents.push(...events);

      if (!res.data.meta?.fingerprint) break; // no more pages
      fingerprint = res.data.meta.fingerprint;
    }
  const referralPayments = allEvents.filter(
      (e) =>
        tronWeb.address.fromHex(e.result.to) === userAddress &&
        e.result.kind === "4"
    )
    .map((e) => ({
      from: tronWeb.address.fromHex(e.result.from),
      to: tronWeb.address.fromHex(e.result.to),
      amountInTRX: tronWeb.fromSun(e.result.amount),
      kind: e.result.kind,
      txHash: e.transaction_id,
      blockNumber: e.block_number,
      block_timestamp: e.block_timestamp,
    }));
   // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginated = referralPayments.slice(startIndex, endIndex);

   return {
    total: referralPayments.length,
    page,
    limit,
    data: paginated,
  };
}

export async function getGlobalIncomePayments(userAddress, page, limit) {
  let fingerprint = null;
  let allEvents = [];

  while (true) {
    const params = { limit: 200 };
    if (fingerprint) params.fingerprint = fingerprint;

    const res = await axios.get(`https://api.trongrid.io/v1/contracts/${contractAddress}/events?event_name=paid`, {
      headers: {
        'accept': 'application/json',
        'TRON-PRO-API-KEY': "05335e0b-3400-41f7-9c7b-2258526d0bbe"
      },
      params
    });

    const events = res.data.data;
    allEvents.push(...events);

    if (!res.data.meta?.fingerprint) break; // no more pages
    fingerprint = res.data.meta.fingerprint;
  }
  const referralPayments = allEvents
    .filter(
      (e) =>
        tronWeb.address.fromHex(e.result.to) === userAddress &&
        e.result.kind === "5"
    )
    .map((e) => ({
      from: tronWeb.address.fromHex(e.result.from),
      to: tronWeb.address.fromHex(e.result.to),
      amountInTRX: tronWeb.fromSun(e.result.amount),
      kind: e.result.kind,
      txHash: e.transaction_id,
      blockNumber: e.block_number,
      block_timestamp: e.block_timestamp,
    }));
   // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginated = referralPayments.slice(startIndex, endIndex);

   return {
    total: referralPayments.length,
    page,
    limit,
    data: paginated,
  };
}

export async function getAdminPayments(userAddress,  page, limit ) {

 let fingerprint = null;
  let allEvents = [];

  while (true) {
    const params = { limit: 200 };
    if (fingerprint) params.fingerprint = fingerprint;

    const res = await axios.get(`https://api.trongrid.io/v1/contracts/${contractAddress}/events?event_name=paid`, {
      headers: {
        'accept': 'application/json',
        'TRON-PRO-API-KEY': "05335e0b-3400-41f7-9c7b-2258526d0bbe"
      },
      params
    });

    const events = res.data.data;
    allEvents.push(...events);

    if (!res.data.meta?.fingerprint) break; // no more pages
    fingerprint = res.data.meta.fingerprint;
  }

  const referralPayments = allEvents
    .filter(
      (e) =>
        tronWeb.address.fromHex(e.result.to) === userAddress 
    )
    .map((e) => ({
      from: tronWeb.address.fromHex(e.result.from),
      to: tronWeb.address.fromHex(e.result.to),
      amountInTRX: tronWeb.fromSun(e.result.amount),
      kind: e.result.kind,
      txHash: e.transaction_id,
      blockNumber: e.block_number,
      block_timestamp: e.block_timestamp,
    }));
    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginated = referralPayments.slice(startIndex, endIndex);

   return {
    total: referralPayments.length,
    page,
    limit,
    data: paginated,
  };
}


async function getAllEvents() {
  let fingerprint = null;
  let allEvents = [];

  while (true) {
    const params = { limit: 200 };
    if (fingerprint) params.fingerprint = fingerprint;

    const res = await axios.get(`https://api.trongrid.io/v1/contracts/${contractAddress}/events?event_name=paid`, {
      headers: {
        'accept': 'application/json',
        'TRON-PRO-API-KEY': "05335e0b-3400-41f7-9c7b-2258526d0bbe"
      },
      params
    });

    const events = res.data.data;
    allEvents.push(...events);

    if (!res.data.meta?.fingerprint) break; // no more pages
    fingerprint = res.data.meta.fingerprint;
  }
  return allEvents;
}

