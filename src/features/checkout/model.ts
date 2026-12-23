import locations from '@/data/bangladesh.json';
import lawn from '@/assets/lawn.jpg';
import scarf from '@/assets/scarf.jpg';
import tote from '@/assets/tote.jpg';
import { z } from 'zod';

export const divisions = ['Dhaka','Chattogram','Rajshahi','Khulna','Barishal','Sylhet','Rangpur','Mymensingh'];
export const locationData: Record<string, Record<string, string[]>> = locations;
export const districtsFor = (division: string) => Object.keys(locationData[division] ?? {}).sort();
export const areasFor = (division: string, district: string) => [...(locationData[division]?.[district] ?? []), 'Other Area'];
export type Product = {id:string;name:string;image:string;color:string;size:string;price:number;quantity:number;selected:boolean};
export const initialCart: Product[] = [
 {id:'1',name:'Zebaish Digital and Embroidered Lawn — Premium Three-Piece Collection with Detailed Floral Work',image:lawn,color:'Multicolor',size:'Standard',price:2350,quantity:1,selected:true},
 {id:'2',name:'Classic Everyday Cotton Scarf with Soft Breathable Fabric',image:scarf,color:'Olive',size:'One size',price:850,quantity:1,selected:true},
 {id:'3',name:'Minimal Everyday Tote Bag — Durable Reusable Shopping Bag',image:tote,color:'Sand',size:'Medium',price:450,quantity:1,selected:true}
];
export function openingCart(saved: Product[]): Product[] {
 const products = saved.length > 0 ? saved : initialCart;
 return products.map(p=>({...p,image:initialCart.find(item=>item.id===p.id)?.image??p.image}));
}
export type Address = {fullName:string;phone:string;division:string;district:string;area:string;otherArea:string;street:string;postcode:string;landmark:string;notes:string;label:'Home'|'Office'};
export type SavedAddress = Address & {id:string;isDefault:boolean};
export const blankAddress: Address = {fullName:'',phone:'',division:'',district:'',area:'',otherArea:'',street:'',postcode:'',landmark:'',notes:'',label:'Home'};
const sampleDefault: SavedAddress = {id:'sample-dhaka-home',isDefault:true,fullName:'Ayesha Rahman',phone:'01712345678',division:'Dhaka',district:'Dhaka',area:'Dhanmondi',otherArea:'',street:'House 18, Road 7, Dhanmondi',postcode:'1209',landmark:'Near Dhanmondi Lake',notes:'',label:'Home'};
const sampleOffice: SavedAddress = {id:'sample-dhaka-office',isDefault:false,fullName:'Ayesha Rahman',phone:'01712345678',division:'Dhaka',district:'Dhaka',area:'Gulshan',otherArea:'',street:'House 24, Road 12, Gulshan 1',postcode:'1212',landmark:'',notes:'Call on arrival',label:'Office'};
export const sampleAddressBook: SavedAddress[] = [sampleDefault,sampleOffice];
export const paymentNames = {cod:'Cash on Delivery',bkash:'bKash',nagad:'Nagad',online:'Card / Online Payment'};
export type Payment = keyof typeof paymentNames;
export type Coupon = 'SHOLOK10'|'SAVE100'|null;
export const money = (value: number) => `৳ ${value.toLocaleString('en-BD',{maximumFractionDigits:2})}`;

// Illustrative prototype rates only; these are not Sholok's actual delivery prices.
export const deliveryChargeConfig = {
 sampleRatesOnly: true,
 dhakaCity: 80,
 dhakaDivision: 120,
 otherDivisions: 150,
 unavailableDistricts: ['Bandarban','Rangamati','Khagrachhari'] as string[],
};
export function delivery(address: Pick<Address,'division'|'district'>) {
 if (!divisions.includes(address.division) || !districtsFor(address.division).includes(address.district)) return {fee:0,available:false,estimate:'Select a valid district to see the delivery estimate.',region:'Sample delivery rates only'};
 if (deliveryChargeConfig.unavailableDistricts.includes(address.district)) return {fee:0,available:false,estimate:'Delivery is not available in this sample zone.',region:'This address is outside the configured sample coverage'};
 const fee=address.division==='Dhaka'?(address.district==='Dhaka'?deliveryChargeConfig.dhakaCity:deliveryChargeConfig.dhakaDivision):deliveryChargeConfig.otherDivisions;
 return {fee,available:true,estimate:address.division==='Dhaka'?'Estimated delivery in 2–3 business days':'Estimated delivery in 3–7 business days',region:'Illustrative sample rate · not an actual Sholok delivery price'};
}
export const clampQuantity = (quantity:number) => Math.min(20,Math.max(1,Math.trunc(quantity)||1));
export function totals(cart:Product[], address:Pick<Address,'division'|'district'>, coupon:Coupon) {
 const selected=cart.filter(p=>p.selected);
 const subtotal=selected.reduce((sum,p)=>sum+p.price*p.quantity,0);
 const count=selected.reduce((sum,p)=>sum+p.quantity,0);
 const shipping=delivery(address).fee;
 const discount=coupon==='SHOLOK10' ? Math.round(subtotal*10)/100 : coupon==='SAVE100' ? Math.min(100,subtotal) : 0;
 return {subtotal,count,shipping,discount,total:Math.max(0,subtotal+shipping-discount)};
}
export function validateCoupon(input:string, hasItems:boolean): {coupon:Coupon;message:string;valid:boolean} {
 const code=input.trim().toUpperCase();
 if (!code) return {coupon:null,message:'Enter a promo code first.',valid:false};
 if (!hasItems) return {coupon:null,message:'Select at least one product before applying a code.',valid:false};
 if (code==='SHOLOK10'||code==='SAVE100') return {coupon:code,message:code==='SHOLOK10'?'Code applied — 10% discount on items.':'Code applied — ৳ 100 discount on items.',valid:true};
 return {coupon:null,message:'This promo code is invalid.',valid:false};
}
export const validPhone = (phone:string) => /^(?:\+?880|0)1[3-9]\d{8}$/.test(phone.replace(/[\s()-]/g,''));
export const addressSchema = z.object({
 fullName:z.string().trim().min(1,'Please enter your full name.').max(100,'Name must be 100 characters or fewer.'),
 phone:z.string().trim().refine(validPhone,'Enter a valid Bangladesh mobile number (01XXXXXXXXX or +8801XXXXXXXXX).'),
 division:z.string().refine(value=>divisions.includes(value),'Please select your division.'),
 district:z.string().refine((value)=>Boolean(value),'Please select a district in your division.'),
 area:z.string().min(1,'Please select your area / upazila.'),
 otherArea:z.string().max(100,'Locality must be 100 characters or fewer.'),
 street:z.string().trim().min(1,'Please enter your house, road or block details.').max(250,'Address must be 250 characters or fewer.'),
 postcode:z.string().max(20,'Post code must be 20 characters or fewer.'),
 landmark:z.string().max(150,'Landmark must be 150 characters or fewer.'),
 notes:z.string().max(300,'Instructions must be 300 characters or fewer.'),
 label:z.enum(['Home','Office']),
}).superRefine((address,ctx)=>{
 if(!districtsFor(address.division).includes(address.district))ctx.addIssue({code:'custom',path:['district'],message:'Please select a district in your division.'});
 if(!areasFor(address.division,address.district).includes(address.area))ctx.addIssue({code:'custom',path:['area'],message:'Please select an area / upazila.'});
 if(address.area==='Other Area'&&!address.otherArea.trim())ctx.addIssue({code:'custom',path:['otherArea'],message:'Please enter your locality.'});
});
export function validateAddress(address:Address):Partial<Record<keyof Address,string>> {
 const result=addressSchema.safeParse(address);
 if(result.success)return {};
 const errors:Partial<Record<keyof Address,string>>={};
 for(const issue of result.error.issues){const key=issue.path[0];if(typeof key==='string'&&key in blankAddress&&!errors[key as keyof Address])errors[key as keyof Address]=issue.message;}
 return errors;
}
export type Order = {id:string;date:string;address:Address;products:Product[];payment:Payment;coupon:Coupon;status:'Simulated';subtotal:number;count:number;shipping:number;discount:number;total:number};
export function orderId(existing:Pick<Order,'id'>[], date=new Date()) {
 const day=`${date.getFullYear()}${String(date.getMonth()+1).padStart(2,'0')}${String(date.getDate()).padStart(2,'0')}`;
 const prefix=`SHL-${day}-`;
 const sequence=Math.max(0,...existing.filter(o=>o.id.startsWith(prefix)).map(o=>Number(o.id.slice(prefix.length))||0))+1;
 return `${prefix}${String(sequence).padStart(6,'0')}`;
}
export const keys={cart:'sholok_cart',address:'sholok_checkout_address',addressBook:'sholok_address_book',selectedAddress:'sholok_selected_address',preferences:'sholok_checkout_preferences',coupon:'sholok_checkout_coupon',orders:'sholok_orders',state:'sholok_checkout_state'};
export function readStorage<T>(key:string,fallback:T,valid:(value:unknown)=>boolean=()=>true):T {
 try {const raw=localStorage.getItem(key);if(!raw)return fallback;const record=JSON.parse(raw);return record.version===1&&valid(record.data)?record.data as T:fallback;} catch {return fallback;}
}
export function writeStorage(key:string,data:unknown):boolean {
 try {localStorage.setItem(key,JSON.stringify({version:1,data}));return true;}catch{return false;}
}
export function removeStorage(key:string) {try{localStorage.removeItem(key);}catch{/* Storage may be unavailable. */}}
export function isCart(value:unknown):value is Product[] {
 return Array.isArray(value)&&value.every(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&typeof p.color==='string'&&typeof p.size==='string'&&typeof p.image==='string'&&Number.isFinite(p.price)&&p.price>=0&&Number.isInteger(p.quantity)&&p.quantity>=1&&p.quantity<=20&&typeof p.selected==='boolean');
}
export function isAddress(value:unknown):value is Address {
 if(!value||typeof value!=='object')return false;
 const record=value as Record<string,unknown>;
 return Object.keys(blankAddress).every(key=>typeof record[key]==='string'||(key==='postcode'&&record[key]===undefined))&&['Home','Office'].includes(record['label'] as string);
}
export function isSavedAddresses(value:unknown):value is SavedAddress[] {
 return Array.isArray(value)&&value.every(a=>isAddress(a)&&typeof (a as SavedAddress).id==='string'&&typeof (a as SavedAddress).isDefault==='boolean')&&(value.length===0||value.filter(a=>a.isDefault).length===1);
}
export function isOrders(value:unknown):value is Order[] {return Array.isArray(value)&&value.every(o=>o&&typeof o.id==='string'&&typeof o.date==='string'&&isAddress(o.address)&&isCart(o.products)&&o.payment in paymentNames&&Number.isFinite(o.total));}
export function normalizeAddress(address:Address):Address {return {...blankAddress,...address};}