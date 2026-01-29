
import MlmABI from '../blockchain/abi/mlm.json';
const appConfig = {
  // Application settings
  app: {
    name: 'EzBit Token ICO',
    logo: '/assets/images/logo.png',
    supportEmail: 'support@.com',
    decimals: 18,
    baseUrl: 'https:.com',
  },
  
  // Contract addresses and ABIs
  contract: {
    addresses: {
      contract_address_testnet:'TSVYzmjg736jhJzxdWvuj4EF8nNTrM7Fvm',
      // contract_address : 'TUVJZLgWdAZP94xJPEJggjgnxseGwxQz3w',
      // contract_address : 'TQs28jYodXR59jEHuLfThVohncnvV2sbyh',
       contract_address : 'TE37mzqeAmTUfcGzb31XfMpNtLyDrSDBak', 

    },
    abis: {
      mlmABI: MlmABI,
    }
  },
  

};

export default appConfig;