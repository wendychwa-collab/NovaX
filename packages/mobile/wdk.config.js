module.exports = {
  networks: {
    bitcoin: { package: '@tetherto/wdk-wallet-btc' },
    ethereum: { package: '@tetherto/wdk-wallet-evm' },
    bnb: { package: '@tetherto/wdk-wallet-evm' },
    tron: { package: '@tetherto/wdk-wallet-tron' },
    solana: { package: '@tetherto/wdk-wallet-solana' }
  }
}
