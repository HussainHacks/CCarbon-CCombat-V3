import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
import {randomUUID} from 'node:crypto'

// One private browser credential per career. Never include credentials in public snapshots.
export class Garage {
 constructor(path){
  this.path=path
  this.profiles=path&&existsSync(path)?JSON.parse(readFileSync(path,'utf8')):{}
  this.dirty=false
 }
 open(key){
  if(typeof key!=='string'||!Object.hasOwn(this.profiles,key)){
   key=randomUUID()
   this.profiles[key]={balance:1000,earned:0,kills:0,captures:0,wins:0,owned:[],levels:{}}
   this.dirty=true
  }
  return {key,profile:this.profiles[key]}
 }
 buy(key,sku,catalog){
  let account=this.profiles[key],item=catalog.find(i=>i.id===sku)
  if(!item||!account)throw Error('Unknown item')
  const upgrade=account.owned.includes(sku)
  let tier=account.levels[sku]||0
  if(upgrade&&(!item.tunable||tier>=3))throw Error('Already owned')
  let price=upgrade?150*(tier+1):item.price
  if(account.balance<price)throw Error('Insufficient credits')
  account.balance-=price
  if(upgrade)account.levels[sku]=tier+1
  else account.owned.push(sku)
  this.dirty=true
  return account
 }
 save(){
  if(!this.path||!this.dirty)return
  writeFileSync(this.path+'.tmp',JSON.stringify(this.profiles))
  renameSync(this.path+'.tmp',this.path)
  this.dirty=false
 }
}
