#!/usr/bin/env python3
"""Independent NovaX Scheme-A address KAT reference.

Uses Python stdlib for HMAC/SHA-2, secp256k1 point arithmetic, Keccak-256,
Base58Check and Bech32. Ed25519 public-key encoding is delegated to the
independent OpenSSL-backed cryptography package. No NovaX Rust code is loaded.
"""
import hashlib, hmac, json
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

P=0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F
N=0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141
G=(0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798,
   0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8)
def inv(x,m): return pow(x,-1,m)
def point_add(a,b):
    if a is None: return b
    if b is None: return a
    x1,y1=a; x2,y2=b
    if x1==x2 and (y1+y2)%P==0: return None
    slope=((3*x1*x1)*inv(2*y1,P) if a==b else (y2-y1)*inv((x2-x1)%P,P))%P
    x3=(slope*slope-x1-x2)%P
    return x3,(slope*(x1-x3)-y1)%P
def point_mul(k):
    result=None; point=G
    while k:
        if k&1: result=point_add(result,point)
        point=point_add(point,point); k >>= 1
    return result
def compressed_pub(point):
    x,y=point
    return bytes([2+(y&1)])+x.to_bytes(32,"big")
def uncompressed_pub(point):
    x,y=point
    return b"\x04"+x.to_bytes(32,"big")+y.to_bytes(32,"big")
def bip32_private(seed,path):
    digest=hmac.new(b"Bitcoin seed",seed,hashlib.sha512).digest()
    key=int.from_bytes(digest[:32],"big"); chain=digest[32:]
    for index in path:
        data=(b"\0"+key.to_bytes(32,"big") if index>=2**31
              else compressed_pub(point_mul(key)))+index.to_bytes(4,"big")
        digest=hmac.new(chain,data,hashlib.sha512).digest()
        key=(int.from_bytes(digest[:32],"big")+key)%N
        if key==0: raise ValueError("invalid BIP32 child")
        chain=digest[32:]
    return key
def keccak256(data):
    rc=[1,0x8082,0x800000000000808a,0x8000000080008000,0x808b,0x80000001,
        0x8000000080008081,0x8000000000008009,0x8a,0x88,0x80008009,0x8000000a,
        0x8000808b,0x800000000000008b,0x8000000000008089,0x8000000000008003,
        0x8000000000008002,0x8000000000000080,0x800a,0x800000008000000a,
        0x8000000080008081,0x8000000000008080,0x80000001,0x8000000080008008]
    rot=[[0,36,3,41,18],[1,44,10,45,2],[62,6,43,15,61],
         [28,55,25,21,56],[27,20,39,8,14]]
    mask=(1<<64)-1; rate=136
    padded=bytearray(data); padded.append(1)
    padded.extend(b"\0"*((rate-1-len(padded)%rate)%rate)); padded.append(0x80)
    a=[[0]*5 for _ in range(5)]
    for off in range(0,len(padded),rate):
        block=padded[off:off+rate]
        for i in range(rate//8): a[i%5][i//5]^=int.from_bytes(block[i*8:i*8+8],"little")
        for round_constant in rc:
            col=[a[x][0]^a[x][1]^a[x][2]^a[x][3]^a[x][4] for x in range(5)]
            d=[col[(x-1)%5]^(((col[(x+1)%5]<<1)|(col[(x+1)%5]>>63))&mask) for x in range(5)]
            for x in range(5):
                for y in range(5): a[x][y]^=d[x]
            b=[[0]*5 for _ in range(5)]
            for x in range(5):
                for y in range(5):
                    v=a[x][y]; r=rot[x][y]
                    b[y][(2*x+3*y)%5]=(((v<<r)|(v>>(64-r)))&mask) if r else v
            for x in range(5):
                for y in range(5): a[x][y]=b[x][y]^((~b[(x+1)%5][y])&b[(x+2)%5][y])
            a[0][0]^=round_constant
    return b"".join(a[i%5][i//5].to_bytes(8,"little") for i in range(25))[:32]
def b58(data):
    alphabet="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
    value=int.from_bytes(data,"big"); out=""
    while value: value,r=divmod(value,58); out=alphabet[r]+out
    return "1"*(len(data)-len(data.lstrip(b"\0")))+out
def base58check(payload):
    checksum=hashlib.sha256(hashlib.sha256(payload).digest()).digest()[:4]
    return b58(payload+checksum)
def convertbits(data):
    acc=bits=0; result=[]
    for value in data:
        acc=(acc<<8)|value; bits+=8
        while bits>=5:
            bits-=5; result.append((acc>>bits)&31)
    if bits: result.append((acc<<(5-bits))&31)
    return result
def bech32(hrp,data):
    charset="qpzry9x8gf2tvdw0s3jn54khce6mua7l"
    generators=[0x3b6a57b2,0x26508e6d,0x1ea119fa,0x3d4233dd,0x2a1462b3]
    expanded=[ord(x)>>5 for x in hrp]+[0]+[ord(x)&31 for x in hrp]
    check=1
    for value in expanded+data+[0]*6:
        top=check>>25; check=((check&0x1ffffff)<<5)^value
        for i,g in enumerate(generators):
            if (top>>i)&1: check^=g
    check^=1
    return hrp+"1"+"".join(charset[x] for x in data+[(check>>(5*(5-i)))&31 for i in range(6)])
def eth_address(pub):
    lower=keccak256(pub[1:])[-20:].hex(); digest=keccak256(lower.encode()).hex()
    return "0x"+"".join(ch.upper() if ch in "abcdef" and int(digest[i],16)>=8 else ch for i,ch in enumerate(lower))
def derive():
    seed=bytes(range(32)); h=lambda x:x+(1<<31)
    eth_key=bip32_private(seed,[h(44),h(60),h(0),0,0])
    eth_pub=uncompressed_pub(point_mul(eth_key))
    eth=eth_address(eth_pub)
    tron_key=bip32_private(seed,[h(44),h(195),h(0),0,0])
    tron_pub=uncompressed_pub(point_mul(tron_key))
    tron=base58check(b"\x41"+keccak256(tron_pub[1:])[-20:])
    btc_key=bip32_private(seed,[h(84),h(1),h(0),0,0])
    btc_pub=compressed_pub(point_mul(btc_key))
    witness=hashlib.new("ripemd160",hashlib.sha256(btc_pub).digest()).digest()
    btc=bech32("tb",[0]+convertbits(witness))
    digest=hmac.new(b"ed25519 seed",seed,hashlib.sha512).digest()
    key,chain=digest[:32],digest[32:]
    for index in [h(44),h(501),h(0),h(0)]:
        digest=hmac.new(chain,b"\0"+key+index.to_bytes(4,"big"),hashlib.sha512).digest()
        key,chain=digest[:32],digest[32:]
    sol= b58(Ed25519PrivateKey.from_private_bytes(key).public_key().public_bytes(Encoding.Raw,PublicFormat.Raw))
    return {"root_hex":seed.hex(),"account_index":0,
      "paths":{"ethereum":"m/44'/60'/0'/0/0","bnb":"m/44'/60'/0'/0/0",
               "tron":"m/44'/195'/0'/0/0","bitcoin":"m/84'/1'/0'/0/0",
               "solana":"m/44'/501'/0'/0'"},
      "addresses":{"ethereum_sepolia":eth,"bnb_testnet":eth,"tron_shasta":tron,
                   "bitcoin_testnet":btc,"solana_devnet":sol}}
EXPECTED = {
    "ethereum_sepolia": "0x919538116b4F25f1CE01429fd9Ed7964556bf565",
    "bnb_testnet": "0x919538116b4F25f1CE01429fd9Ed7964556bf565",
    "tron_shasta": "TWDz8ZY4KGNzqp8sskaZUKKNkymW3TfU53",
    "bitcoin_testnet": "tb1q05fktjrqrr5ze7ntzukj0g0wrj5he0xmdk7a5j",
    "solana_devnet": "CuzTwnSW4kZrTz6hGmLgfdmNDwq18nJpmJvAgDizacU1",
}
if __name__=="__main__":
    result=derive()
    assert result["addresses"] == EXPECTED, "independent Scheme-A KAT mismatch"
    print(json.dumps(result,indent=2,sort_keys=True))
