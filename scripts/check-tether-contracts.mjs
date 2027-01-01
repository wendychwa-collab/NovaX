const source = 'https://tether.to/en/supported-protocols/'
const expected = {
  ethereum: '0xdac17f958d2ee523a2206206994597c13d831ec7',
  tron: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
  solana: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'
}

const response = await fetch(source, { headers: { 'user-agent': 'NovaX-contract-monitor/1.0' } })
if (!response.ok) throw new Error(`Tether official source returned HTTP ${response.status}`)
const html = await response.text()
const links = [...html.matchAll(/https?:\\/\\/[^"'\\s<>]+/g)].map(match => match[0].replace(/&amp;/g, '&'))
const found = {
  ethereum: links.find(url => /etherscan\\.io\\/token\\//i.test(url))?.match(/0x[a-f0-9]{40}/i)?.[0] ?? null,
  tron: links.find(url => /tronscan\\.org\\/#\\/token20\\//i.test(url))?.split('/').pop() ?? null,
  solana: links.find(url => /explorer\\.solana\\.com\\/address\\//i.test(url))?.split('/').pop() ?? null
}
const normalize = value => value && value.startsWith('0x') ? value.toLowerCase() : value
const changes = Object.entries(expected).filter(([chain, address]) => normalize(found[chain]) !== normalize(address))
const output = { source, checkedAt: new Date().toISOString(), expected, found, changes }
console.log(JSON.stringify(output, null, 2))
if (process.env.GITHUB_OUTPUT) {
  const fs = await import('node:fs')
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changes.length > 0}\\nreport<<EOF\\n${JSON.stringify(output, null, 2)}\\nEOF\\n`)
}
if (changes.length) process.exitCode = 2
