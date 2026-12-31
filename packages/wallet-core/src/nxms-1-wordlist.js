/**
 * NovaX Native Vault Mnemonic Standard NXMS-1 fixed dictionary.
 * Index order is immutable: onset-major, then nucleus, then coda.
 * Each term is a six-letter ASCII pronounceable token; this is a dedicated
 * transport vocabulary, not a source of cryptographic entropy.
 */
const ONSETS = ["br","cl","dr","fl","gl","gr","kr","pl","pr","sk","sl","sm","sn","sp","st","tr"]
const NUCLEI = ["aa","ae","ai","ea","ee","ei","oa","oo"]
const CODAS = ["nd","nt","mp","nk","rd","rt","ld","lt","rm","rn","rk","rs","st","sk","ft","th"]

export const NXMS_1_WORDLIST_ID = 'novax-nxms1-en-2048-v1'
export const NXMS_1_WORDLIST = Object.freeze(
  ONSETS.flatMap((onset) => NUCLEI.flatMap((nucleus) => CODAS.map((coda) => onset + nucleus + coda)))
)

if (NXMS_1_WORDLIST.length !== 2048 || new Set(NXMS_1_WORDLIST).size !== 2048) {
  throw new Error('NXMS-1 fixed dictionary integrity check failed')
}
