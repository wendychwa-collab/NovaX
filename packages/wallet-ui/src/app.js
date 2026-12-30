import {createVault,generateRecoveryPhrase,unlockVault} from '@novax/wallet-core/vault'
import './styles.css'
function storage(){return{async get(){if(globalThis.chrome?.storage?.local){const x=await chrome.storage.local.get('novax.encryptedVault');return x['novax.encryptedVault']||null}const x=localStorage.getItem('novax.encryptedVault');return x?JSON.parse(x):null},async set(v){if(globalThis.chrome?.storage?.local)await chrome.storage.local.set({'novax.encryptedVault':v});else localStorage.setItem('novax.encryptedVault',JSON.stringify(v))}}}
export function mountNovaXApp(root){const store=storage();let phrase='';let unlocked='';root.innerHTML=`
<main class="shell"><header><div class="logo">N</div><div><b>NovaX</b><small>Self-custody wallet</small></div><span class="tag">TESTNET</span></header>
<section class="hero"><small>YOUR KEYS. YOUR CONTROL.</small><h1>One wallet.<br><i>Five networks.</i></h1><p>本地加密保管，不上传助记词或私钥。</p><p class="engine-note">当前预览先开放 Vault 创建、恢复与解锁。五链地址展示和交易签名仍在浏览器端 WDK 兼容性验收中，尚未开放转账。</p></section>
<section class="panel"><h2>创建测试钱包</h2><p>生成 12 个英文恢复词。请先离线备份，再设置本地 Vault 密码。</p><button id="generate" class="secondary">生成恢复短语</button><textarea id="phrase" rows="3" placeholder="恢复短语只会显示在本页面"></textarea><label><input id="backup" type="checkbox"> 我已离线备份恢复短语</label><input id="newPassword" type="password" placeholder="设置 Vault 密码（至少 10 位）"><button id="save" disabled>加密并保存到本机</button></section>
<section class="panel"><h2>恢复已有钱包</h2><p>输入你的 BIP-39 恢复短语，建立本机加密 Vault。</p><textarea id="restorePhrase" rows="3" placeholder="输入 12 或 24 个英文恢复词"></textarea><input id="restorePassword" type="password" placeholder="设置 Vault 密码（至少 10 位）"><button id="restore" class="secondary">加密并保存</button></section>
<section class="panel"><h2>解锁本机 Vault</h2><input id="unlockPassword" type="password" placeholder="Vault 密码"><button id="unlock">解锁钱包</button><button id="lock" class="secondary" hidden>锁定并清除内存</button><p id="status">尚未解锁</p></section><footer>NovaX · Local-first security · Testnet only</footer><output id="notice" aria-live="polite"></output></main>`
const $=id=>root.querySelector('#'+id),note=s=>$('notice').textContent=s
const save=async(m,p)=>{const v=await createVault(m,p);await store.set(v);phrase='';$('phrase').value='';$('restorePhrase').value='';$('status').textContent='本机加密 Vault 已保存，请使用密码解锁。';note('已加密保存；助记词未上传。')}
$('generate').onclick=()=>{phrase=generateRecoveryPhrase();$('phrase').value=phrase;$('backup').checked=false;$('save').disabled=true;note('请离线备份恢复短语后勾选确认。')}
$('backup').onchange=()=>{$('save').disabled=!($('backup').checked&&phrase)}
$('save').onclick=async()=>{try{await save(phrase,$('newPassword').value)}catch(e){note(e.message)}}
$('restore').onclick=async()=>{try{await save($('restorePhrase').value,$('restorePassword').value)}catch(e){note(e.message)}}
$('unlock').onclick=async()=>{try{const v=await store.get();if(!v)throw Error('本机没有 Vault，请先创建或恢复钱包');unlocked=await unlockVault(v,$('unlockPassword').value);$('status').textContent='已解锁。恢复短语仅保留在当前页面内存中。';$('lock').hidden=false;note('Vault 解锁成功。')}catch(e){unlocked='';note(e.message)}}
$('lock').onclick=()=>{unlocked='';$('unlockPassword').value='';$('status').textContent='已锁定';$('lock').hidden=true;note('已清除当前页面持有的恢复短语引用。')}
window.addEventListener('pagehide',()=>{unlocked='';phrase=''}, {once:true})}
